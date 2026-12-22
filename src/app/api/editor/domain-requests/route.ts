import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiRole(["EDITOR", "ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const db = getDb();
    const requests = await db
      .select({
        id: schema.domainRequests.id,
        domain: schema.domainRequests.domain,
        institutionClaimed: schema.domainRequests.institutionClaimed,
        evidenceUrl: schema.domainRequests.evidenceUrl,
        status: schema.domainRequests.status,
        reviewNotes: schema.domainRequests.reviewNotes,
        reviewedAt: schema.domainRequests.reviewedAt,
        createdAt: schema.domainRequests.createdAt,
        userId: schema.users.id,
        userEmail: schema.users.email,
        userName: schema.users.fullName,
      })
      .from(schema.domainRequests)
      .innerJoin(schema.users, eq(schema.domainRequests.userId, schema.users.id))
      .orderBy(desc(schema.domainRequests.createdAt));

    return NextResponse.json({ requests });
  } catch (err) {
    console.error("GET /api/editor/domain-requests error:", err);
    return NextResponse.json(
      { error: "Unable to load domain requests." },
      { status: 500 }
    );
  }
}
