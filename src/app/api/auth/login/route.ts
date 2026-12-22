import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { normalizeEmail } from "@/lib/domains/classifier";
import { hashIpAddress, verifyPassword } from "@/lib/auth/crypto";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/email/quota";
import { getClientIp } from "@/lib/request";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().min(3).max(254),
  password: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  const parsedEmail = normalizeEmail(parsed.data.email);
  if (!parsedEmail.valid) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  try {
    const ip = getClientIp(req);
    const ipLimit = await checkRateLimit(
      `login:ip:${hashIpAddress(ip)}`,
      15,
      15 * 60
    );
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429 }
      );
    }

    const db = getDb();
    const rows = await db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        passwordHash: schema.users.passwordHash,
        fullName: schema.users.fullName,
        role: schema.users.role,
        institutionName: schema.users.institutionName,
        verifiedDomain: schema.users.verifiedDomain,
        domainStatus: schema.users.domainStatus,
        orcid: schema.users.orcid,
      })
      .from(schema.users)
      .where(eq(schema.users.email, parsedEmail.email))
      .limit(1);

    const user = rows[0];
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const validPassword = await verifyPassword(
      parsed.data.password,
      user.passwordHash
    );
    if (!validPassword) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const session = await createSession(user.id, {
      ip,
      userAgent: req.headers.get("user-agent") || undefined,
    });
    await setSessionCookie(session.token, session.expiresAt);

    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_LOGIN",
      targetType: "user",
      targetId: user.id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        institutionName: user.institutionName,
        verifiedDomain: user.verifiedDomain,
        domainStatus: user.domainStatus,
        orcid: user.orcid,
      },
    });
  } catch (err) {
    console.error("login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
