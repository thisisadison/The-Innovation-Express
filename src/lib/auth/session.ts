import { cookies } from "next/headers";
import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { DomainStatus, OtpPurpose, UserRole } from "@/db/schema";
import {
  generateOtpCode,
  generateSessionToken,
  hashIpAddress,
  hashOtpCode,
  hashSessionToken,
  safeEqualHex,
} from "./crypto";

export const SESSION_COOKIE_NAME = "ie_session";
export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_MAX_ATTEMPTS = 5;

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  institutionName: string | null;
  verifiedDomain: string;
  domainStatus: DomainStatus;
  emailVerifiedAt: Date | null;
  orcid: string | null;
  createdAt: Date;
}

export function isCookieSecure(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return process.env.NODE_ENV === "production";
}

export async function createSession(
  userId: string,
  meta?: { ip?: string; userAgent?: string }
): Promise<{ token: string; expiresAt: Date }> {
  const db = getDb();
  const { token, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(schema.sessions).values({
    userId,
    tokenHash,
    ipHash: meta?.ip ? hashIpAddress(meta.ip) : null,
    userAgent: meta?.userAgent ? meta.userAgent.slice(0, 255) : null,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function setSessionCookie(
  token: string,
  expiresAt: Date
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isCookieSecure(),
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isCookieSecure(),
    maxAge: 0,
  });
}

export async function deleteSessionByToken(token: string): Promise<void> {
  const db = getDb();
  const tokenHash = hashSessionToken(token);
  await db
    .delete(schema.sessions)
    .where(eq(schema.sessions.tokenHash, tokenHash));
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  const db = getDb();
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function getSessionUserFromToken(
  token: string | undefined
): Promise<SessionUser | null> {
  if (!token) return null;

  const db = getDb();
  const tokenHash = hashSessionToken(token);
  const now = new Date();

  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      fullName: schema.users.fullName,
      role: schema.users.role,
      institutionName: schema.users.institutionName,
      verifiedDomain: schema.users.verifiedDomain,
      domainStatus: schema.users.domainStatus,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      orcid: schema.users.orcid,
      createdAt: schema.users.createdAt,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(
      and(
        eq(schema.sessions.tokenHash, tokenHash),
        gt(schema.sessions.expiresAt, now)
      )
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionUserFromToken(token);
}

/**
 * Generates and stores a hashed 6-digit OTP in Postgres, invalidating prior
 * unconsumed OTPs for the same email + purpose.
 */
export async function issueOtp(
  email: string,
  purpose: OtpPurpose
): Promise<{ code: string; expiresAt: Date }> {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const code = generateOtpCode();
  const codeHash = hashOtpCode(normalizedEmail, purpose, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  // Expire older unconsumed OTPs for this email & purpose
  await db
    .update(schema.emailOtps)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(schema.emailOtps.email, normalizedEmail),
        eq(schema.emailOtps.purpose, purpose),
        isNull(schema.emailOtps.consumedAt)
      )
    );

  await db.insert(schema.emailOtps).values({
    email: normalizedEmail,
    purpose,
    codeHash,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    expiresAt,
  });

  return { code, expiresAt };
}

export type VerifyOtpResult =
  | { ok: true }
  | { ok: false; reason: "NOT_FOUND" | "EXPIRED" | "TOO_MANY_ATTEMPTS" | "INVALID_CODE" };

/**
 * Race-safe OTP verification using single-statement atomic SQL updates
 * (compatible with both `pg` and stateless `neon-http`).
 */
export async function verifyAndConsumeOtp(
  email: string,
  purpose: OtpPurpose,
  code: string
): Promise<VerifyOtpResult> {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const now = new Date();

  const latestRows = await db
    .select({
      id: schema.emailOtps.id,
      expiresAt: schema.emailOtps.expiresAt,
      attempts: schema.emailOtps.attempts,
      maxAttempts: schema.emailOtps.maxAttempts,
    })
    .from(schema.emailOtps)
    .where(
      and(
        eq(schema.emailOtps.email, normalizedEmail),
        eq(schema.emailOtps.purpose, purpose),
        isNull(schema.emailOtps.consumedAt)
      )
    )
    .orderBy(desc(schema.emailOtps.createdAt))
    .limit(1);

  const latest = latestRows[0];
  if (!latest) return { ok: false, reason: "NOT_FOUND" };
  if (latest.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, reason: "EXPIRED" };
  }
  if (latest.attempts >= latest.maxAttempts) {
    return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  }

  // Atomic attempt increment prevents concurrent brute-force requests from slipping past maxAttempts
  const updated = await db
    .update(schema.emailOtps)
    .set({ attempts: sql`${schema.emailOtps.attempts} + 1` })
    .where(
      and(
        eq(schema.emailOtps.id, latest.id),
        isNull(schema.emailOtps.consumedAt),
        gt(schema.emailOtps.expiresAt, now),
        lt(schema.emailOtps.attempts, schema.emailOtps.maxAttempts)
      )
    )
    .returning({
      id: schema.emailOtps.id,
      codeHash: schema.emailOtps.codeHash,
    });

  if (updated.length === 0) {
    return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  }

  const expectedHash = hashOtpCode(normalizedEmail, purpose, code);
  if (!safeEqualHex(updated[0].codeHash, expectedHash)) {
    return { ok: false, reason: "INVALID_CODE" };
  }

  // Atomic single-use consume
  const consumed = await db
    .update(schema.emailOtps)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(schema.emailOtps.id, updated[0].id),
        isNull(schema.emailOtps.consumedAt)
      )
    )
    .returning({ id: schema.emailOtps.id });

  if (consumed.length === 0) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  return { ok: true };
}
