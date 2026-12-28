import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import {
  canTransition,
  EDITOR_TRIAGE_TARGETS,
} from "@/lib/submissions/state";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const triageSchema = z.object({
  status: z.enum(EDITOR_TRIAGE_TARGETS),
  triageNotes: z.string().trim().max(2000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["EDITOR", "ADMIN"]);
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

  const parsed = triageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid review decision." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: schema.submissions.id,
        status: schema.submissions.status,
      })
      .from(schema.submissions)
      .where(eq(schema.submissions.id, id))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    if (!canTransition(existing.status, parsed.data.status, auth.user.role)) {
      return NextResponse.json(
        {
          error: `Cannot transition submission from ${existing.status} to ${parsed.data.status}.`,
        },
        { status: 409 }
      );
    }

    const updated = await db
      .update(schema.submissions)
      .set({
        status: parsed.data.status,
        triageNotes: parsed.data.triageNotes ?? null,
        triagedBy: auth.user.id,
        triagedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.submissions.id, id))
      .returning();

    await writeAuditLog({
      actorId: auth.user.id,
      action: "SUBMISSION_TRIAGED",
      targetType: "submission",
      targetId: id,
      metadata: {
        fromStatus: existing.status,
        toStatus: parsed.data.status,
      },
    });

    return NextResponse.json({ submission: updated[0] });
  } catch (err) {
    console.error("POST /api/editor/submissions/[id]/triage error:", err);
    return NextResponse.json(
      { error: "Unable to save review decision." },
      { status: 500 }
    );
  }
}
