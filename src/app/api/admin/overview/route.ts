import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { getDb, getDatabaseDriver, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { getTodayEmailQuota } from "@/lib/email/quota";
import { getEmailProviderName } from "@/lib/email/provider";
import { getStorageProviderName } from "@/lib/storage/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const db = getDb();
    const [quota, domains, users, logs] = await Promise.all([
      getTodayEmailQuota(),
      db
        .select()
        .from(schema.institutionDomains)
        .orderBy(schema.institutionDomains.tier, schema.institutionDomains.domain),
      db
        .select({
          id: schema.users.id,
          email: schema.users.email,
          fullName: schema.users.fullName,
          role: schema.users.role,
          institutionName: schema.users.institutionName,
          verifiedDomain: schema.users.verifiedDomain,
          domainStatus: schema.users.domainStatus,
          createdAt: schema.users.createdAt,
        })
        .from(schema.users)
        .orderBy(desc(schema.users.createdAt))
        .limit(100),
      db
        .select()
        .from(schema.auditLogs)
        .orderBy(desc(schema.auditLogs.createdAt))
        .limit(50),
    ]);

    return NextResponse.json({
      runtime: {
        dbDriver: getDatabaseDriver(),
        emailProvider: getEmailProviderName(),
        storageProvider: getStorageProviderName(),
      },
      quota,
      domains,
      users,
      auditLogs: logs,
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Unable to load admin overview." },
      { status: 500 }
    );
  }
}
