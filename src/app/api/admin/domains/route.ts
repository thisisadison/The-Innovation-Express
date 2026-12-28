import { NextRequest, NextResponse } from "next/server";
import { and, count, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { writeAuditLog } from "@/lib/audit";
import {
  buildPaginationMeta,
  escapeLikePattern,
  parsePagination,
} from "@/lib/pagination";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const db = getDb();
    const sp = req.nextUrl.searchParams;
    const qRaw = (sp.get("q") || "").trim().slice(0, 120);
    const tierParam = sp.get("tier") || "";
    const { page, pageSize, offset } = parsePagination(sp, 25, 100);

    const conditions: SQL[] = [];
    if (tierParam === "ALLOW" || tierParam === "BLOCK") {
      conditions.push(eq(schema.institutionDomains.tier, tierParam));
    }
    if (qRaw) {
      const pattern = `%${escapeLikePattern(qRaw)}%`;
      const cond = or(
        ilike(schema.institutionDomains.domain, pattern),
        ilike(schema.institutionDomains.institutionName, pattern)
      );
      if (cond) conditions.push(cond);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const countQuery = db
      .select({ value: count() })
      .from(schema.institutionDomains);
    const dataQuery = db.select().from(schema.institutionDomains);

    const [totalRows, domains] = await Promise.all([
      whereClause ? countQuery.where(whereClause) : countQuery,
      (whereClause ? dataQuery.where(whereClause) : dataQuery)
        .orderBy(
          schema.institutionDomains.tier,
          schema.institutionDomains.domain
        )
        .limit(pageSize)
        .offset(offset),
    ]);

    const total = Number(totalRows[0]?.value ?? 0);
    return NextResponse.json({
      domains,
      pagination: buildPaginationMeta(total, page, pageSize),
    });
  } catch (err) {
    console.error("GET /api/admin/domains error:", err);
    return NextResponse.json(
      { error: "Unable to load domain rules." },
      { status: 500 }
    );
  }
}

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
