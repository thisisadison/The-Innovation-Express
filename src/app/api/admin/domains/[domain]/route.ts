import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ domain: string }> }
) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  const { domain } = await context.params;
  const cleanDomain = decodeURIComponent(domain).trim().toLowerCase();

  try {
    const db = getDb();
    const deleted = await db
      .delete(schema.institutionDomains)
      .where(eq(schema.institutionDomains.domain, cleanDomain))
      .returning({ domain: schema.institutionDomains.domain });

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Domain rule not found." }, { status: 404 });
    }

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ADMIN_DOMAIN_DELETED",
      targetType: "institution_domain",
      targetId: cleanDomain,
    });

    return NextResponse.json({ deleted: cleanDomain });
  } catch (err) {
    console.error("DELETE /api/admin/domains/[domain] error:", err);
    return NextResponse.json(
      { error: "Unable to delete domain rule." },
      { status: 500 }
    );
  }
}
