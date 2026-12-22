import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  institutionName: z.string().trim().max(180).optional(),
  country: z.string().trim().max(10).optional(),
  reviewNotes: z.string().trim().max(1000).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["EDITOR", "ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid review payload." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const updatedReq = await db
      .update(schema.domainRequests)
      .set({
        status: parsed.data.decision,
        reviewedBy: auth.user.id,
        reviewNotes: parsed.data.reviewNotes || null,
        reviewedAt: new Date(),
      })
      .where(
        and(
          eq(schema.domainRequests.id, id),
          eq(schema.domainRequests.status, "PENDING")
        )
      )
      .returning();

    const domainReq = updatedReq[0];
    if (!domainReq) {
      return NextResponse.json(
        { error: "Pending domain request not found or already reviewed." },
        { status: 404 }
      );
    }

    const finalInstitutionName =
      parsed.data.institutionName || domainReq.institutionClaimed;

    if (parsed.data.decision === "APPROVED") {
      // 1-click allowlist addition for future colleagues from the same domain
      await db
        .insert(schema.institutionDomains)
        .values({
          domain: domainReq.domain.toLowerCase(),
          institutionName: finalInstitutionName,
          country: parsed.data.country || null,
          tier: "ALLOW",
          matchType: "EXACT_OR_SUBDOMAIN",
          source: "MANUAL",
          addedBy: auth.user.id,
        })
        .onConflictDoUpdate({
          target: schema.institutionDomains.domain,
          set: {
            institutionName: finalInstitutionName,
            country: parsed.data.country || null,
            tier: "ALLOW",
            matchType: "EXACT_OR_SUBDOMAIN",
            source: "MANUAL",
            addedBy: auth.user.id,
          },
        });

      // Upgrade requesting user and any other pending authors sharing this domain
      await db
        .update(schema.users)
        .set({
          domainStatus: "APPROVED",
          institutionName: finalInstitutionName,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.users.verifiedDomain, domainReq.domain.toLowerCase()),
            eq(schema.users.domainStatus, "PENDING_REVIEW")
          )
        );
    } else {
      await db
        .update(schema.users)
        .set({
          domainStatus: "REJECTED",
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, domainReq.userId));
    }

    await writeAuditLog({
      actorId: auth.user.id,
      action:
        parsed.data.decision === "APPROVED"
          ? "DOMAIN_REQUEST_APPROVED"
          : "DOMAIN_REQUEST_REJECTED",
      targetType: "domain_request",
      targetId: domainReq.id,
      metadata: {
        domain: domainReq.domain,
        institutionName: finalInstitutionName,
      },
    });

    return NextResponse.json({ request: domainReq });
  } catch (err) {
    console.error("POST /api/editor/domain-requests/[id]/review error:", err);
    return NextResponse.json(
      { error: "Unable to process domain request review." },
      { status: 500 }
    );
  }
}
