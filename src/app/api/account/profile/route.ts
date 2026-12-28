import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiUser } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  institutionName: z.string().trim().max(180).optional().or(z.literal("")),
  orcid: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "ORCID format should be 0000-0000-0000-0000.")
    .optional()
    .or(z.literal("")),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile details." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const updated = await db
      .update(schema.users)
      .set({
        fullName: parsed.data.fullName,
        institutionName: parsed.data.institutionName || null,
        orcid: parsed.data.orcid || null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, auth.user.id))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        fullName: schema.users.fullName,
        role: schema.users.role,
        institutionName: schema.users.institutionName,
        verifiedDomain: schema.users.verifiedDomain,
        domainStatus: schema.users.domainStatus,
        orcid: schema.users.orcid,
        createdAt: schema.users.createdAt,
      });

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ACCOUNT_PROFILE_UPDATED",
      targetType: "user",
      targetId: auth.user.id,
    });

    return NextResponse.json({ user: updated[0] });
  } catch (err) {
    console.error("PATCH /api/account/profile error:", err);
    return NextResponse.json(
      { error: "Unable to update profile right now." },
      { status: 500 }
    );
  }
}
