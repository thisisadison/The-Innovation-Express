import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { USER_ROLES } from "@/db/schema";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const roleSchema = z.object({
  role: z.enum(USER_ROLES),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role value." }, { status: 400 });
  }

  try {
    const db = getDb();
    const updated = await db
      .update(schema.users)
      .set({ role: parsed.data.role, updatedAt: new Date() })
      .where(eq(schema.users.id, id))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        role: schema.users.role,
      });

    if (updated.length === 0) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ADMIN_USER_ROLE_CHANGED",
      targetType: "user",
      targetId: id,
      metadata: { newRole: parsed.data.role },
    });

    return NextResponse.json({ user: updated[0] });
  } catch (err) {
    console.error("PATCH /api/admin/users/[id]/role error:", err);
    return NextResponse.json(
      { error: "Unable to update user role." },
      { status: 500 }
    );
  }
}
