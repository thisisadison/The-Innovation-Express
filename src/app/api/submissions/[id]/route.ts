import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  canAccessSubmission,
  requireApiRole,
  requireApiUser,
} from "@/lib/auth/guards";
import { deleteStoredObject } from "@/lib/storage/provider";
import { isValidJournalSlug } from "@/lib/journals";
import { runAutomatedScreening } from "@/lib/screening";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const patchSubmissionSchema = z.object({
  journalSlug: z.string().min(2).max(80).optional(),
  title: z.string().trim().min(5).max(300).optional(),
  abstract: z.string().trim().min(30).max(5000).optional(),
  significancePitch: z.string().trim().min(20).max(2000).optional(),
  coAuthors: z.string().trim().max(1000).optional().nullable(),
  orcid: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "Invalid ORCID format.")
    .optional()
    .or(z.literal(""))
    .nullable(),
  action: z.enum(["SAVE_DRAFT", "SUBMIT"]).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        authorId: schema.submissions.authorId,
        journalSlug: schema.submissions.journalSlug,
        title: schema.submissions.title,
        abstract: schema.submissions.abstract,
        significancePitch: schema.submissions.significancePitch,
        coAuthors: schema.submissions.coAuthors,
        orcid: schema.submissions.orcid,
        status: schema.submissions.status,
        manuscriptKey: schema.submissions.manuscriptKey,
        manuscriptFilename: schema.submissions.manuscriptFilename,
        manuscriptSizeBytes: schema.submissions.manuscriptSizeBytes,
        manuscriptMime: schema.submissions.manuscriptMime,
        screeningJson: schema.submissions.screeningJson,
        triageNotes: schema.submissions.triageNotes,
        triagedAt: schema.submissions.triagedAt,
        submittedAt: schema.submissions.submittedAt,
        createdAt: schema.submissions.createdAt,
        updatedAt: schema.submissions.updatedAt,
        authorName: schema.users.fullName,
        authorEmail: schema.users.email,
        authorInstitution: schema.users.institutionName,
        authorDomain: schema.users.verifiedDomain,
        authorDomainStatus: schema.users.domainStatus,
      })
      .from(schema.submissions)
      .innerJoin(schema.users, eq(schema.submissions.authorId, schema.users.id))
      .where(eq(schema.submissions.id, id))
      .limit(1);

    const submission = rows[0];
    if (!submission) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    if (!canAccessSubmission(auth.user, submission.authorId)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    return NextResponse.json({
      submission: {
        ...submission,
        hasManuscript: Boolean(submission.manuscriptKey),
        manuscriptKey: undefined,
      },
    });
  } catch (err) {
    console.error("GET /api/submissions/[id] error:", err);
    return NextResponse.json(
      { error: "Unable to load submission." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = patchSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  if (parsed.data.journalSlug && !isValidJournalSlug(parsed.data.journalSlug)) {
    return NextResponse.json({ error: "Invalid journal slug." }, { status: 400 });
  }

  try {
    const db = getDb();
    const existingRows = await db
      .select()
      .from(schema.submissions)
      .where(eq(schema.submissions.id, id))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    if (!canAccessSubmission(auth.user, existing.authorId)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Only draft submissions can be edited by authors." },
        { status: 409 }
      );
    }

    const updateValues: Partial<typeof schema.submissions.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.journalSlug !== undefined)
      updateValues.journalSlug = parsed.data.journalSlug;
    if (parsed.data.title !== undefined) updateValues.title = parsed.data.title;
    if (parsed.data.abstract !== undefined)
      updateValues.abstract = parsed.data.abstract;
    if (parsed.data.significancePitch !== undefined)
      updateValues.significancePitch = parsed.data.significancePitch;
    if (parsed.data.coAuthors !== undefined)
      updateValues.coAuthors = parsed.data.coAuthors || null;
    if (parsed.data.orcid !== undefined)
      updateValues.orcid = parsed.data.orcid || null;

    if (parsed.data.action === "SUBMIT") {
      const screening = await runAutomatedScreening({
        id: existing.id,
        journalSlug: updateValues.journalSlug ?? existing.journalSlug,
        title: updateValues.title ?? existing.title,
        abstract: updateValues.abstract ?? existing.abstract,
        significancePitch:
          updateValues.significancePitch ?? existing.significancePitch,
      });

      // State-guarded atomic transition prevents double-submit races
      const transitioned = await db
        .update(schema.submissions)
        .set({
          ...updateValues,
          status: screening.nextStatus,
          screeningJson: screening.result,
          submittedAt: new Date(),
        })
        .where(
          and(
            eq(schema.submissions.id, id),
            eq(schema.submissions.status, "DRAFT")
          )
        )
        .returning();

      if (transitioned.length === 0) {
        return NextResponse.json(
          { error: "Submission has already been submitted." },
          { status: 409 }
        );
      }

      await writeAuditLog({
        actorId: auth.user.id,
        action: "SUBMISSION_SUBMITTED",
        targetType: "submission",
        targetId: id,
        metadata: { status: transitioned[0].status },
      });

      return NextResponse.json({ submission: transitioned[0] });
    }

    const updated = await db
      .update(schema.submissions)
      .set(updateValues)
      .where(
        and(
          eq(schema.submissions.id, id),
          eq(schema.submissions.status, "DRAFT")
        )
      )
      .returning();

    return NextResponse.json({ submission: updated[0] });
  } catch (err) {
    console.error("PATCH /api/submissions/[id] error:", err);
    return NextResponse.json(
      { error: "Unable to update submission." },
      { status: 500 }
    );
  }
}

/**
 * Permanently deletes a submission and its stored manuscript file (if any).
 * Restricted to EDITOR and ADMIN roles. Always writes a permanent audit log entry.
 */
export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["EDITOR", "ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        authorId: schema.submissions.authorId,
        journalSlug: schema.submissions.journalSlug,
        title: schema.submissions.title,
        status: schema.submissions.status,
        manuscriptKey: schema.submissions.manuscriptKey,
        manuscriptFilename: schema.submissions.manuscriptFilename,
        manuscriptSizeBytes: schema.submissions.manuscriptSizeBytes,
      })
      .from(schema.submissions)
      .where(eq(schema.submissions.id, id))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    // Delete stored manuscript object BEFORE removing DB row to avoid orphaned KV/S3 files
    if (existing.manuscriptKey) {
      await deleteStoredObject(existing.manuscriptKey);
    }

    await db.delete(schema.submissions).where(eq(schema.submissions.id, id));

    await writeAuditLog({
      actorId: auth.user.id,
      action: "SUBMISSION_DELETED",
      targetType: "submission",
      targetId: id,
      metadata: {
        title: existing.title,
        journalSlug: existing.journalSlug,
        status: existing.status,
        authorId: existing.authorId,
        manuscriptFilename: existing.manuscriptFilename,
        freedBytes: existing.manuscriptSizeBytes,
      },
    });

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error("DELETE /api/submissions/[id] error:", err);
    return NextResponse.json(
      { error: "Unable to delete submission." },
      { status: 500 }
    );
  }
}
