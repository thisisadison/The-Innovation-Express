import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  canonicalizeEmailForRateLimit,
  normalizeEmail,
} from "@/lib/domains/classifier";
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

export const dynamic = "force-dynamic";

const schemaBody = z.object({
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

  const parsed = schemaBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  const ip = getClientIp(req);
  const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!turnstile.ok) {
    return NextResponse.json({ error: turnstile.error }, { status: 400 });
  }

  const parsedEmail = normalizeEmail(parsed.data.email);
  if (!parsedEmail.valid) {
    return NextResponse.json({ error: parsedEmail.error }, { status: 400 });
  }

  try {
    const canonicalEmail = canonicalizeEmailForRateLimit(parsedEmail.email);
    const cooldown = await checkRateLimit(`rst:cool:${canonicalEmail}`, 1, 60);
    if (!cooldown.allowed) {
      return NextResponse.json(
        { error: `Please wait ${cooldown.retryAfterSeconds}s before requesting another code.` },
        { status: 429 }
      );
    }

    const ipLimit = await checkRateLimit(`rst:ip:${hashIpAddress(ip)}`, 10, 3600);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429 }
      );
    }

    // Always return generic success message to prevent email enumeration
    const db = getDb();
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, parsedEmail.email))
      .limit(1);

    if (existing.length > 0) {
      const quota = await reserveDailyEmailQuota();
      if (!quota.allowed) {
        return NextResponse.json(
          { error: "Daily email quota reached. Please try again tomorrow (UTC)." },
          { status: 503 }
        );
      }

      const { code } = await issueOtp(parsedEmail.email, "PASSWORD_RESET");
      const mail = buildOtpEmail("PASSWORD_RESET", code);
      try {
        await sendEmail({ to: parsedEmail.email, ...mail });
      } catch (err) {
        await releaseDailyEmailQuota();
        console.error("Failed to send reset email:", err);
      }
    }

    return NextResponse.json({
      sent: true,
      message:
        "If an account exists for that email, a 6-digit password reset code has been sent.",
    });
  } catch (err) {
    console.error("request-reset error:", err);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
