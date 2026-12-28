import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  canSubmitFastTrack,
  isEditorOrAdmin,
  requireApiUser,
} from "@/lib/auth/guards";
import { isValidJournalSlug } from "@/lib/journals";
import { SUBMISSION_STATUSES, type SubmissionStatus } from "@/db/schema";
import { runAutomatedScreening } from "@/lib/screening";
import { writeAuditLog } from "@/lib/audit";
import {
  buildPaginationMeta,
  escapeLikePattern,
  parsePagination,
} from "@/lib/pagination";

export const dynamic = "force-dynamic";

const createSubmissionSchema = z.object({
  journalSlug: z.string().min(2).max(80),
  title: z.string().trim().min(5, "Title must be at least 5 characters.").max(300),
  abstract: z
    .string()
    .trim()
    .min(30, "Abstract must be at least 30 characters.")
    .max(5000),
  significancePitch: z
    .string()
    .trim()
    .min(20, "Significance statement must be at least 20 characters.")
    .max(2000),
  coAuthors: z.string().trim().max(1000).optional(),
  orcid: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "Invalid ORCID format.")
    .optional()
    .or(z.literal("")),
  submitImmediately: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const db = getDb();
    const sp = req.nextUrl.searchParams;
    const statusParam = sp.get("status") || "";
    const journalParam = sp.get("journalSlug") || "";
    const qRaw = (sp.get("q") || "").trim().slice(0, 120);
    const { page, pageSize, offset } = parsePagination(sp, 20, 50);

    const conditions: SQL[] = [];
    if (!isEditorOrAdmin(auth.user.role)) {
      // Anti-IDOR: authors only ever see their own submissions
      conditions.push(eq(schema.submissions.authorId, auth.user.id));
    }

    if (statusParam === "ACTIVE") {
      conditions.push(
        inArray(schema.submissions.status, [
          "IN_TRIAGE",
          "SUBMITTED",
          "SCREENING",
        ])
      );
    } else if (statusParam === "ARCHIVED") {
      conditions.push(
        inArray(schema.submissions.status, [
          "FAST_TRACKED",
          "TRANSFER",
          "STANDARD_TRACK",
          "DECLINED",
        ])
      );
    } else if (
      statusParam &&
      (SUBMISSION_STATUSES as readonly string[]).includes(statusParam)
    ) {
      conditions.push(
        eq(schema.submissions.status, statusParam as SubmissionStatus)
      );
    }

    if (journalParam && isValidJournalSlug(journalParam)) {
      conditions.push(eq(schema.submissions.journalSlug, journalParam));
    }

    if (qRaw) {
      const pattern = `%${escapeLikePattern(qRaw)}%`;
      const searchCond = or(
        ilike(schema.submissions.title, pattern),
        ilike(schema.users.fullName, pattern),
        ilike(schema.users.email, pattern),
        ilike(schema.users.institutionName, pattern),
        ilike(schema.users.verifiedDomain, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const countQuery = db
      .select({ value: count() })
      .from(schema.submissions)
      .innerJoin(schema.users, eq(schema.submissions.authorId, schema.users.id));

    const dataQuery = db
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
      .innerJoin(schema.users, eq(schema.submissions.authorId, schema.users.id));

    const [totalRows, rows] = await Promise.all([
      whereClause ? countQuery.where(whereClause) : countQuery,
      (whereClause ? dataQuery.where(whereClause) : dataQuery)
        .orderBy(desc(schema.submissions.createdAt))
        .limit(pageSize)
        .offset(offset),
    ]);

    const total = Number(totalRows[0]?.value ?? 0);
    return NextResponse.json({
      submissions: rows,
      pagination: buildPaginationMeta(total, page, pageSize),
    });
  } catch (err) {
    console.error("GET /api/submissions error:", err);
    return NextResponse.json(
      { error: "Unable to load submissions." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  if (!canSubmitFastTrack(auth.user)) {
    return NextResponse.json(
      {
        error:
          "Your institutional domain is pending editorial approval. Once approved, you can submit Fast-Track papers.",
      },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid submission data." },
      { status: 400 }
    );
  }

  if (!isValidJournalSlug(parsed.data.journalSlug)) {
    return NextResponse.json(
      { error: "Please select a valid Innovation journal." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const shouldSubmit = Boolean(parsed.data.submitImmediately);

    const inserted = await db
      .insert(schema.submissions)
      .values({
        authorId: auth.user.id,
        journalSlug: parsed.data.journalSlug,
        title: parsed.data.title,
        abstract: parsed.data.abstract,
        significancePitch: parsed.data.significancePitch,
        coAuthors: parsed.data.coAuthors || null,
        orcid: parsed.data.orcid || auth.user.orcid || null,
        status: shouldSubmit ? "SUBMITTED" : "DRAFT",
        submittedAt: shouldSubmit ? new Date() : null,
      })
      .returning();

    let submission = inserted[0];

    if (shouldSubmit) {
      const screening = await runAutomatedScreening({
        id: submission.id,
        journalSlug: submission.journalSlug,
        title: submission.title,
        abstract: submission.abstract,
        significancePitch: submission.significancePitch,
      });

      const advanced = await db
        .update(schema.submissions)
        .set({
          status: screening.nextStatus,
          screeningJson: screening.result,
          updatedAt: new Date(),
        })
        .where(eq(schema.submissions.id, submission.id))
        .returning();

      if (advanced[0]) submission = advanced[0];
    }

    await writeAuditLog({
      actorId: auth.user.id,
      action: shouldSubmit ? "SUBMISSION_CREATED_SUBMITTED" : "SUBMISSION_DRAFT_CREATED",
      targetType: "submission",
      targetId: submission.id,
      metadata: { journalSlug: submission.journalSlug, status: submission.status },
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (err) {
    console.error("POST /api/submissions error:", err);
    return NextResponse.json(
      { error: "Unable to create submission." },
      { status: 500 }
    );
  }
}
