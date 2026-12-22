import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const addDomainSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])$/,
      "Enter a valid domain name (e.g., eso.org or edu.cn)."
    ),
  institutionName: z.string().trim().min(2).max(180),
  country: z.string().trim().max(16).optional(),
  tier: z.enum(["ALLOW", "BLOCK"]),
  matchType: z.enum(["EXACT_OR_SUBDOMAIN", "SUFFIX"]).default("EXACT_OR_SUBDOMAIN"),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = addDomainSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid domain rule." },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const inserted = await db
      .insert(schema.institutionDomains)
      .values({
        domain: parsed.data.domain,
        institutionName: parsed.data.institutionName,
        country: parsed.data.country || null,
        tier: parsed.data.tier,
        matchType: parsed.data.matchType,
        source: "MANUAL",
        addedBy: auth.user.id,
      })
      .onConflictDoUpdate({
        target: schema.institutionDomains.domain,
        set: {
          institutionName: parsed.data.institutionName,
          country: parsed.data.country || null,
          tier: parsed.data.tier,
          matchType: parsed.data.matchType,
          source: "MANUAL",
          addedBy: auth.user.id,
        },
      })
      .returning();

    await writeAuditLog({
      actorId: auth.user.id,
      action: "ADMIN_DOMAIN_UPSERTED",
      targetType: "institution_domain",
      targetId: parsed.data.domain,
      metadata: {
        tier: parsed.data.tier,
        matchType: parsed.data.matchType,
      },
    });

    return NextResponse.json({ domain: inserted[0] }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/domains error:", err);
    return NextResponse.json(
      { error: "Unable to save domain rule." },
      { status: 500 }
    );
  }
}
