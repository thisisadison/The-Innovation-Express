import { NextResponse } from "next/server";
import { and, count, inArray, isNotNull, lt, or, sql } from "drizzle-orm";
import { getDb, getDatabaseDriver, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { getTodayEmailQuota } from "@/lib/email/quota";
import { getEmailProviderName } from "@/lib/email/provider";
import { getStorageProviderName } from "@/lib/storage/provider";

export const dynamic = "force-dynamic";

const RESOLVED_STATUSES = [
  "FAST_TRACKED",
  "TRANSFER",
  "STANDARD_TRACK",
  "DECLINED",
] as const;

export async function GET() {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const db = getDb();
    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

    const [
      quota,
      userCountRows,
      domainCountRows,
      subStatsRows,
      fileStatsRows,
      expiredSessionRows,
      expiredOtpRows,
      staleRateRows,
      purgeableFileRows,
      oldAuditRows,
    ] = await Promise.all([
      getTodayEmailQuota(),
      db.select({ value: count() }).from(schema.users),
      db.select({ value: count() }).from(schema.institutionDomains),
      db.select({ value: count() }).from(schema.submissions),
      db
        .select({
          files: count(),
          bytes: sql<number>`COALESCE(SUM(${schema.submissions.manuscriptSizeBytes}), 0)`,
        })
        .from(schema.submissions)
        .where(isNotNull(schema.submissions.manuscriptKey)),
      db
        .select({ value: count() })
        .from(schema.sessions)
        .where(lt(schema.sessions.expiresAt, now)),
      db
        .select({ value: count() })
        .from(schema.emailOtps)
        .where(
          or(
            lt(schema.emailOtps.expiresAt, now),
            and(
              isNotNull(schema.emailOtps.consumedAt),
              lt(schema.emailOtps.consumedAt, dayAgo)
            )
          )
        ),
      db
        .select({ value: count() })
        .from(schema.rateLimits)
        .where(lt(schema.rateLimits.windowStart, twoHoursAgo)),
      db
        .select({
          files: count(),
          bytes: sql<number>`COALESCE(SUM(${schema.submissions.manuscriptSizeBytes}), 0)`,
        })
        .from(schema.submissions)
        .where(
          and(
            isNotNull(schema.submissions.manuscriptKey),
            inArray(schema.submissions.status, [...RESOLVED_STATUSES]),
            lt(schema.submissions.updatedAt, thirtyDaysAgo)
          )
        ),
      db
        .select({ value: count() })
        .from(schema.auditLogs)
        .where(lt(schema.auditLogs.createdAt, ninetyDaysAgo)),
    ]);

    return NextResponse.json({
      runtime: {
        dbDriver: getDatabaseDriver(),
        emailProvider: getEmailProviderName(),
        storageProvider: getStorageProviderName(),
      },
      quota,
      stats: {
        totalUsers: Number(userCountRows[0]?.value ?? 0),
        totalDomains: Number(domainCountRows[0]?.value ?? 0),
        totalSubmissions: Number(subStatsRows[0]?.value ?? 0),
        totalManuscriptFiles: Number(fileStatsRows[0]?.files ?? 0),
        totalManuscriptBytes: Number(fileStatsRows[0]?.bytes ?? 0),
      },
      housekeeping: {
        expiredSessionsCount: Number(expiredSessionRows[0]?.value ?? 0),
        expiredOtpsCount: Number(expiredOtpRows[0]?.value ?? 0),
        staleRateLimitsCount: Number(staleRateRows[0]?.value ?? 0),
        purgeableFiles30dCount: Number(purgeableFileRows[0]?.files ?? 0),
        purgeableFiles30dBytes: Number(purgeableFileRows[0]?.bytes ?? 0),
        oldAuditLogs90dCount: Number(oldAuditRows[0]?.value ?? 0),
      },
    });
  } catch (err) {
    console.error("GET /api/admin/overview error:", err);
    return NextResponse.json(
      { error: "Unable to load admin overview." },
      { status: 500 }
    );
  }
}
