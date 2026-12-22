import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { normalizeEmail } from "@/lib/domains/classifier";
import { classifyDomainFromDb } from "@/lib/domains/service";
import { hashPassword } from "@/lib/auth/crypto";
import {
  createSession,
  setSessionCookie,
  verifyAndConsumeOtp,
} from "@/lib/auth/session";
import { getClientIp } from "@/lib/request";
import { getPgErrorCode } from "@/lib/utils";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  email: z.string().min(3).max(254),
  otpCode: z.string().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(128),
  fullName: z.string().trim().min(2, "Full name is required.").max(120),
  institutionClaimed: z.string().trim().max(180).optional(),
  evidenceUrl: z
    .string()
    .trim()
    .url("Evidence URL must start with https:// or http://")
    .optional()
    .or(z.literal("")),
  orcid: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "ORCID format should be 0000-0000-0000-0000.")
    .optional()
    .or(z.literal("")),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message || "Invalid registration details.";
    return NextResponse.json({ error: firstError }, { status: 400 });
  }

  const parsedEmail = normalizeEmail(parsed.data.email);
  if (!parsedEmail.valid) {
    return NextResponse.json({ error: parsedEmail.error }, { status: 400 });
  }

  try {
    const classification = await classifyDomainFromDb(parsedEmail.domain);
    if (classification.tier === "BLOCK") {
      return NextResponse.json({ error: classification.reason }, { status: 403 });
    }

    const otpResult = await verifyAndConsumeOtp(
      parsedEmail.email,
      "REGISTER",
      parsed.data.otpCode
    );

    if (!otpResult.ok) {
      const msgMap = {
        NOT_FOUND: "No active verification code found. Please request a new code.",
        EXPIRED: "This verification code has expired. Please request a new code.",
        TOO_MANY_ATTEMPTS:
          "Too many incorrect attempts. Please request a new verification code.",
        INVALID_CODE: "Incorrect verification code. Please check your email and try again.",
      } as const;
      return NextResponse.json(
        { error: msgMap[otpResult.reason] },
        { status: 400 }
      );
    }

    const db = getDb();
    const passwordHash = await hashPassword(parsed.data.password);
    const domainStatus =
      classification.tier === "ALLOW" ? "APPROVED" : "PENDING_REVIEW";
    const resolvedInstitution =
      classification.institutionName ||
      parsed.data.institutionClaimed ||
      parsedEmail.domain;

    const inserted = await db
      .insert(schema.users)
      .values({
        email: parsedEmail.email,
        passwordHash,
        fullName: parsed.data.fullName,
        role: "AUTHOR",
        institutionName: resolvedInstitution,
        verifiedDomain: parsedEmail.domain,
        domainStatus,
        emailVerifiedAt: new Date(),
        orcid: parsed.data.orcid || null,
      })
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        fullName: schema.users.fullName,
        role: schema.users.role,
        institutionName: schema.users.institutionName,
        verifiedDomain: schema.users.verifiedDomain,
        domainStatus: schema.users.domainStatus,
        orcid: schema.users.orcid,
      });

    const user = inserted[0];

    // Amber domain -> create a 1-click approval request for editors
    if (domainStatus === "PENDING_REVIEW") {
      await db.insert(schema.domainRequests).values({
        domain: parsedEmail.domain,
        userId: user.id,
        institutionClaimed:
          parsed.data.institutionClaimed || parsedEmail.domain,
        evidenceUrl: parsed.data.evidenceUrl || null,
        status: "PENDING",
      });
    }

    const session = await createSession(user.id, {
      ip: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
    });
    await setSessionCookie(session.token, session.expiresAt);

    await writeAuditLog({
      actorId: user.id,
      action:
        domainStatus === "APPROVED"
          ? "AUTH_USER_REGISTERED_APPROVED"
          : "AUTH_USER_REGISTERED_PENDING_DOMAIN",
      targetType: "user",
      targetId: user.id,
      metadata: {
        domain: parsedEmail.domain,
        matchedRule: classification.matchedRule,
      },
    });

    return NextResponse.json(
      {
        user,
        domainPendingReview: domainStatus === "PENDING_REVIEW",
      },
      { status: 201 }
    );
  } catch (err) {
    if (getPgErrorCode(err) === "23505") {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }
    console.error("register error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration right now." },
      { status: 500 }
    );
  }
}
