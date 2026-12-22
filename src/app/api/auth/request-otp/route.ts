import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  canonicalizeEmailForRateLimit,
  normalizeEmail,
} from "@/lib/domains/classifier";
import { classifyDomainFromDb } from "@/lib/domains/service";
import {
  checkRateLimit,
  releaseDailyEmailQuota,
  reserveDailyEmailQuota,
} from "@/lib/email/quota";
import { buildOtpEmail, sendEmail } from "@/lib/email/provider";
import { hashIpAddress } from "@/lib/auth/crypto";
import { issueOtp } from "@/lib/auth/session";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { getClientIp } from "@/lib/request";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const requestOtpSchema = z.object({
  email: z.string().min(3).max(254),
  turnstileToken: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = requestOtpSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  const ip = getClientIp(req);
  const turnstile = await verifyTurnstileToken(parsedBody.data.turnstileToken, ip);
  if (!turnstile.ok) {
    return NextResponse.json({ error: turnstile.error }, { status: 400 });
  }

  const parsedEmail = normalizeEmail(parsedBody.data.email);
  if (!parsedEmail.valid) {
    return NextResponse.json({ error: parsedEmail.error }, { status: 400 });
  }

  try {
    // 1. Classify domain BEFORE consuming any email quota or rate-limit slot
    const classification = await classifyDomainFromDb(parsedEmail.domain);
    if (classification.tier === "BLOCK") {
      return NextResponse.json(
        {
          error: classification.reason,
          classification,
        },
        { status: 403 }
      );
    }

    // 2. Check if user already registered
    const db = getDb();
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, parsedEmail.email))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    // 3. Per-email cooldown (60s), per-email hourly cap (5/hr), and per-IP cap (10/hr)
    const canonicalEmail = canonicalizeEmailForRateLimit(parsedEmail.email);
    const ipHash = hashIpAddress(ip);

    const cooldown = await checkRateLimit(`otp:cool:${canonicalEmail}`, 1, 60);
    if (!cooldown.allowed) {
      return NextResponse.json(
        {
          error: `Please wait ${cooldown.retryAfterSeconds}s before requesting another code.`,
        },
        { status: 429 }
      );
    }

    const emailHour = await checkRateLimit(`otp:emhr:${canonicalEmail}`, 5, 3600);
    if (!emailHour.allowed) {
      return NextResponse.json(
        {
          error: "Too many verification codes requested for this email. Please try again later.",
        },
        { status: 429 }
      );
    }

    const ipHour = await checkRateLimit(`otp:iphr:${ipHash}`, 10, 3600);
    if (!ipHour.allowed) {
      return NextResponse.json(
        {
          error: "Too many verification requests from this network. Please try again later.",
        },
        { status: 429 }
      );
    }

    // 4. Atomic global daily email quota reservation (protects free-tier email limits)
    const quota = await reserveDailyEmailQuota();
    if (!quota.allowed) {
      return NextResponse.json(
        {
          error:
            "Daily verification email quota has been reached. Please try again tomorrow (UTC) or contact the editorial office.",
        },
        { status: 503 }
      );
    }

    // 5. Issue hashed OTP & dispatch email (release quota if send fails)
    const { code, expiresAt } = await issueOtp(parsedEmail.email, "REGISTER");
    const emailPayload = buildOtpEmail("REGISTER", code);

    try {
      await sendEmail({
        to: parsedEmail.email,
        ...emailPayload,
      });
    } catch (sendErr) {
      await releaseDailyEmailQuota();
      console.error("Failed to send OTP email:", sendErr);
      return NextResponse.json(
        { error: "Failed to deliver verification email. Please try again shortly." },
        { status: 502 }
      );
    }

    await writeAuditLog({
      actorId: null,
      action: "AUTH_OTP_REQUESTED",
      targetType: "email",
      targetId: parsedEmail.domain,
      metadata: { purpose: "REGISTER", tier: classification.tier },
    });

    return NextResponse.json({
      sent: true,
      email: parsedEmail.email,
      expiresAt: expiresAt.toISOString(),
      classification,
      message:
        "A 6-digit verification code has been sent to your institutional email. It expires in 10 minutes.",
    });
  } catch (err) {
    console.error("request-otp error:", err);
    return NextResponse.json(
      { error: "Unable to process OTP request right now." },
      { status: 500 }
    );
  }
}
