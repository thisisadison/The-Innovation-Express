import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

export function getUtcDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD
}

export function getConfiguredDailyQuota(): number {
  const raw = Number(process.env.EMAIL_DAILY_QUOTA ?? 90);
  if (!Number.isFinite(raw) || raw < 1) return 90;
  return Math.floor(raw);
}

/**
 * Pure helper for checking daily quota headroom (used in tests and status views).
 */
export function evaluateQuotaDecision(
  sentCount: number,
  dailyLimit: number
): { allowed: boolean; remaining: number } {
  const remaining = Math.max(0, dailyLimit - sentCount);
  return { allowed: sentCount < dailyLimit, remaining };
}

/**
 * Pure helper for fixed-window rate limiting evaluation.
 */
export function evaluateRateLimitWindow(
  existing: { windowStart: Date; count: number } | null,
  limit: number,
  windowSeconds: number,
  now: Date = new Date()
): { allowed: boolean; nextCount: number; retryAfterSeconds: number } {
  const windowMs = windowSeconds * 1000;
  if (!existing || now.getTime() - existing.windowStart.getTime() >= windowMs) {
    return { allowed: true, nextCount: 1, retryAfterSeconds: 0 };
  }
  if (existing.count >= limit) {
    const elapsedMs = now.getTime() - existing.windowStart.getTime();
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - elapsedMs) / 1000));
    return { allowed: false, nextCount: existing.count, retryAfterSeconds };
  }
  return { allowed: true, nextCount: existing.count + 1, retryAfterSeconds: 0 };
}

/**
 * Atomically reserves 1 unit from today's global email quota in Postgres.
 * Uses a single `INSERT ... ON CONFLICT ... DO UPDATE ... WHERE` statement so
 * concurrent serverless instances can never exceed `dailyLimit`.
 */
export async function reserveDailyEmailQuota(
  dayUtc: string = getUtcDayKey(),
  dailyLimit: number = getConfiguredDailyQuota()
): Promise<{ allowed: boolean; sentCount: number; dailyLimit: number }> {
  const db = getDb();

  // First ensure row exists without incrementing if already created
  await db
    .insert(schema.emailQuotaDaily)
    .values({
      dayUtc,
      sentCount: 0,
      dailyLimit,
    })
    .onConflictDoNothing({ target: schema.emailQuotaDaily.dayUtc });

  // Atomic conditional increment
  const updated = await db
    .update(schema.emailQuotaDaily)
    .set({
      sentCount: sql`${schema.emailQuotaDaily.sentCount} + 1`,
      dailyLimit,
      updatedAt: new Date(),
    })
    .where(
      sql`${schema.emailQuotaDaily.dayUtc} = ${dayUtc} AND ${schema.emailQuotaDaily.sentCount} < ${dailyLimit}`
    )
    .returning({
      sentCount: schema.emailQuotaDaily.sentCount,
      dailyLimit: schema.emailQuotaDaily.dailyLimit,
    });

  if (updated.length > 0) {
    return {
      allowed: true,
      sentCount: updated[0].sentCount,
      dailyLimit: updated[0].dailyLimit,
    };
  }

  const current = await db
    .select({
      sentCount: schema.emailQuotaDaily.sentCount,
      dailyLimit: schema.emailQuotaDaily.dailyLimit,
    })
    .from(schema.emailQuotaDaily)
    .where(eq(schema.emailQuotaDaily.dayUtc, dayUtc))
    .limit(1);

  return {
    allowed: false,
    sentCount: current[0]?.sentCount ?? dailyLimit,
    dailyLimit: current[0]?.dailyLimit ?? dailyLimit,
  };
}

/**
 * Releases a reserved email quota slot if the upstream email provider fails.
 */
export async function releaseDailyEmailQuota(
  dayUtc: string = getUtcDayKey()
): Promise<void> {
  const db = getDb();
  await db
    .update(schema.emailQuotaDaily)
    .set({
      sentCount: sql`GREATEST(0, ${schema.emailQuotaDaily.sentCount} - 1)`,
      updatedAt: new Date(),
    })
    .where(eq(schema.emailQuotaDaily.dayUtc, dayUtc));
}

export async function getTodayEmailQuota(): Promise<{
  dayUtc: string;
  sentCount: number;
  dailyLimit: number;
  remaining: number;
}> {
  const db = getDb();
  const dayUtc = getUtcDayKey();
  const defaultLimit = getConfiguredDailyQuota();

  const rows = await db
    .select({
      sentCount: schema.emailQuotaDaily.sentCount,
      dailyLimit: schema.emailQuotaDaily.dailyLimit,
    })
    .from(schema.emailQuotaDaily)
    .where(eq(schema.emailQuotaDaily.dayUtc, dayUtc))
    .limit(1);

  const sentCount = rows[0]?.sentCount ?? 0;
  const dailyLimit = rows[0]?.dailyLimit ?? defaultLimit;
  return {
    dayUtc,
    sentCount,
    dailyLimit,
    remaining: Math.max(0, dailyLimit - sentCount),
  };
}

/**
 * Atomic Postgres fixed-window rate limiter (works on both `pg` and `neon-http`).
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSeconds: number; count: number }> {
  const db = getDb();
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowSeconds * 1000);

  const rows = await db
    .insert(schema.rateLimits)
    .values({
      key,
      windowStart: now,
      count: 1,
    })
    .onConflictDoUpdate({
      target: schema.rateLimits.key,
      set: {
        windowStart: sql`CASE WHEN ${schema.rateLimits.windowStart} <= ${cutoff} THEN ${now} ELSE ${schema.rateLimits.windowStart} END`,
        count: sql`CASE WHEN ${schema.rateLimits.windowStart} <= ${cutoff} THEN 1 ELSE ${schema.rateLimits.count} + 1 END`,
      },
    })
    .returning({
      windowStart: schema.rateLimits.windowStart,
      count: schema.rateLimits.count,
    });

  const row = rows[0];
  if (!row) return { allowed: true, retryAfterSeconds: 0, count: 1 };

  if (row.count > limit) {
    const elapsedMs = now.getTime() - row.windowStart.getTime();
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowSeconds * 1000 - elapsedMs) / 1000)
    );
    return { allowed: false, retryAfterSeconds, count: row.count };
  }

  return { allowed: true, retryAfterSeconds: 0, count: row.count };
}
