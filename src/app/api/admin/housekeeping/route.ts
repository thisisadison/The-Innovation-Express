import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNotNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { deleteStoredObject } from "@/lib/storage/provider";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const RESOLVED_STATUSES = [
  "FAST_TRACKED",
  "TRANSFER",
  "STANDARD_TRACK",
  "DECLINED",
] as const;

const housekeepingSchema = z.object({
  action: z.enum([
    "PRUNE_EXPIRED_AUTH",
    "PURGE_OLD_FILES",
    "PRUNE_OLD_AUDIT_LOGS",
  ]),
  olderThanDays: z.number().int().min(7).max(3650).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = housekeepingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid housekeeping action." },
      { status: 400 }
    );
  }

  const db = getDb();
  const now = new Date();

  try {
    if (parsed.data.action === "PRUNE_EXPIRED_AUTH") {
      const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

      const [deletedSessions, deletedOtps, deletedLimits] = await Promise.all([
        db
          .delete(schema.sessions)
          .where(lt(schema.sessions.expiresAt, now))
          .returning({ id: schema.sessions.id }),
        db
          .delete(schema.emailOtps)
          .where(
            or(
              lt(schema.emailOtps.expiresAt, now),
              and(
                isNotNull(schema.emailOtps.consumedAt),
                lt(schema.emailOtps.consumedAt, dayAgo)
              )
            )
          )
          .returning({ id: schema.emailOtps.id }),
        db
          .delete(schema.rateLimits)
          .where(lt(schema.rateLimits.windowStart, twoHoursAgo))
          .returning({ key: schema.rateLimits.key }),
      ]);

      const summary = {
        deletedSessions: deletedSessions.length,
        deletedOtps: deletedOtps.length,
        deletedRateLimits: deletedLimits.length,
      };

      await writeAuditLog({
        actorId: auth.user.id,
        action: "ADMIN_HOUSEKEEPING_AUTH_PRUNED",
        targetType: "system",
        metadata: summary,
      });

      return NextResponse.json({ ok: true, ...summary });
    }

    if (parsed.data.action === "PURGE_OLD_FILES") {
      const days = Math.max(7, parsed.data.olderThanDays ?? 30);
      const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

      // Process at most 50 objects per call to stay comfortably inside Worker CPU/timeout limits
      const candidates = await db
        .select({
          id: schema.submissions.id,
          manuscriptKey: schema.submissions.manuscriptKey,
          manuscriptSizeBytes: schema.submissions.manuscriptSizeBytes,
        })
        .from(schema.submissions)
        .where(
          and(
            isNotNull(schema.submissions.manuscriptKey),
            inArray(schema.submissions.status, [...RESOLVED_STATUSES]),
            lt(schema.submissions.updatedAt, cutoff)
          )
        )
        .limit(50);

      let purgedCount = 0;
      let freedBytes = 0;

      for (const item of candidates) {
        if (!item.manuscriptKey) continue;
        await deleteStoredObject(item.manuscriptKey);
        await db
          .update(schema.submissions)
          .set({
            manuscriptKey: null,
            manuscriptFilename: null,
            manuscriptSizeBytes: null,
            manuscriptMime: null,
            updatedAt: new Date(),
          })
          .where(eq(schema.submissions.id, item.id));
        purgedCount++;
        freedBytes += item.manuscriptSizeBytes ?? 0;
      }

      await writeAuditLog({
        actorId: auth.user.id,
        action: "ADMIN_HOUSEKEEPING_FILES_PURGED",
        targetType: "system",
        metadata: { olderThanDays: days, purgedCount, freedBytes },
      });

      return NextResponse.json({ ok: true, purgedCount, freedBytes });
    }

    // PRUNE_OLD_AUDIT_LOGS
    const days = Math.max(30, parsed.data.olderThanDays ?? 90);
    const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    const deleted = await db
      .delete(schema.auditLogs)
      .where(lt(schema.auditLogs.createdAt, cutoff))
      .returning({ id: schema.auditLogs.id });

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ADMIN_HOUSEKEEPING_AUDIT_PRUNED",
      targetType: "system",
      metadata: { olderThanDays: days, deletedLogs: deleted.length },
    });

    return NextResponse.json({ ok: true, deletedLogs: deleted.length });
  } catch (err) {
    console.error("POST /api/admin/housekeeping error:", err);
    return NextResponse.json(
      { error: "Housekeeping action failed." },
      { status: 500 }
    );
  }
}
