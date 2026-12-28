import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiUser } from "@/lib/auth/guards";
import {
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "@/lib/auth/crypto";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(128),
  newPassword: z
    .string()
    .min(10, "New password must be at least 10 characters.")
    .max(128),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid password input." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const rows = await db
      .select({ passwordHash: schema.users.passwordHash })
      .from(schema.users)
      .where(eq(schema.users.id, auth.user.id))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const ok = await verifyPassword(
      parsed.data.currentPassword,
      existing.passwordHash
    );
    if (!ok) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const nextHash = await hashPassword(parsed.data.newPassword);
    await db
      .update(schema.users)
      .set({ passwordHash: nextHash, updatedAt: new Date() })
      .where(eq(schema.users.id, auth.user.id));

    // Revoke all OTHER sessions while keeping the current browser signed in
    const cookieStore = await cookies();
    const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (currentToken) {
      const currentHash = hashSessionToken(currentToken);
      await db
        .delete(schema.sessions)
        .where(
          and(
            eq(schema.sessions.userId, auth.user.id),
            ne(schema.sessions.tokenHash, currentHash)
          )
        );
    }

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ACCOUNT_PASSWORD_CHANGED",
      targetType: "user",
      targetId: auth.user.id,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/account/password error:", err);
    return NextResponse.json(
      { error: "Unable to change password right now." },
      { status: 500 }
    );
  }
}
