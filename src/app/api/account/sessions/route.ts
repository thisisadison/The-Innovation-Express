import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireApiUser } from "@/lib/auth/guards";
import { hashSessionToken } from "@/lib/auth/crypto";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const cookieStore = await cookies();
    const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const currentHash = currentToken ? hashSessionToken(currentToken) : "";

    const db = getDb();
    const rows = await db
      .select({
        id: schema.sessions.id,
        tokenHash: schema.sessions.tokenHash,
        userAgent: schema.sessions.userAgent,
        createdAt: schema.sessions.createdAt,
        expiresAt: schema.sessions.expiresAt,
      })
      .from(schema.sessions)
      .where(
        and(
          eq(schema.sessions.userId, auth.user.id),
          gt(schema.sessions.expiresAt, new Date())
        )
      )
      .orderBy(desc(schema.sessions.createdAt));

    // Never expose tokenHash to the client
    const sessions = rows.map((row) => ({
      id: row.id,
      userAgent: row.userAgent,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      isCurrent: row.tokenHash === currentHash,
    }));

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("GET /api/account/sessions error:", err);
    return NextResponse.json(
      { error: "Unable to load active sessions." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const cookieStore = await cookies();
    const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!currentToken) {
      return NextResponse.json({ error: "No active session cookie." }, { status: 400 });
    }
    const currentHash = hashSessionToken(currentToken);

    const db = getDb();
    const deleted = await db
      .delete(schema.sessions)
      .where(
        and(
          eq(schema.sessions.userId, auth.user.id),
          ne(schema.sessions.tokenHash, currentHash)
        )
      )
      .returning({ id: schema.sessions.id });

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ACCOUNT_OTHER_SESSIONS_REVOKED",
      targetType: "user",
      targetId: auth.user.id,
      metadata: { revokedCount: deleted.length },
    });

    return NextResponse.json({ revokedCount: deleted.length });
  } catch (err) {
    console.error("DELETE /api/account/sessions error:", err);
    return NextResponse.json(
      { error: "Unable to revoke other sessions." },
      { status: 500 }
    );
  }
}
