import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { normalizeEmail } from "@/lib/domains/classifier";
import { hashPassword } from "@/lib/auth/crypto";
import {
  clearSessionCookie,
  revokeAllUserSessions,
  verifyAndConsumeOtp,
} from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const resetSchema = z.object({
  email: z.string().min(3).max(254),
  otpCode: z.string().regex(/^\d{6}$/, "Enter the 6-digit reset code."),
  newPassword: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(128),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const parsedEmail = normalizeEmail(parsed.data.email);
  if (!parsedEmail.valid) {
    return NextResponse.json({ error: parsedEmail.error }, { status: 400 });
  }

  try {
    const otpResult = await verifyAndConsumeOtp(
      parsedEmail.email,
      "PASSWORD_RESET",
      parsed.data.otpCode
    );
    if (!otpResult.ok) {
      return NextResponse.json(
        { error: "Invalid or expired reset code." },
        { status: 400 }
      );
    }

    const db = getDb();
    const passwordHash = await hashPassword(parsed.data.newPassword);
    const updated = await db
      .update(schema.users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(schema.users.email, parsedEmail.email))
      .returning({ id: schema.users.id });

    if (updated.length > 0) {
      // Revoke every existing session across all devices
      await revokeAllUserSessions(updated[0].id);
      await writeAuditLog({
        actorId: updated[0].id,
        action: "AUTH_PASSWORD_RESET",
        targetType: "user",
        targetId: updated[0].id,
      });
    }

    await clearSessionCookie();
    return NextResponse.json({
      ok: true,
      message: "Password updated. Please sign in with your new password.",
    });
  } catch (err) {
    console.error("reset-password error:", err);
    return NextResponse.json(
      { error: "Unable to reset password right now." },
      { status: 500 }
    );
  }
}
