import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import { DOMAIN_STATUSES, USER_ROLES, type DomainStatus, type UserRole } from "@/db/schema";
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
    const roleParam = sp.get("role") || "";
    const statusParam = sp.get("domainStatus") || "";
    const { page, pageSize, offset } = parsePagination(sp, 20, 50);

    const conditions: SQL[] = [];
    if (roleParam && (USER_ROLES as readonly string[]).includes(roleParam)) {
      conditions.push(eq(schema.users.role, roleParam as UserRole));
    }
    if (
      statusParam &&
      (DOMAIN_STATUSES as readonly string[]).includes(statusParam)
    ) {
      conditions.push(
        eq(schema.users.domainStatus, statusParam as DomainStatus)
      );
    }
    if (qRaw) {
      const pattern = `%${escapeLikePattern(qRaw)}%`;
      const cond = or(
        ilike(schema.users.fullName, pattern),
        ilike(schema.users.email, pattern),
        ilike(schema.users.verifiedDomain, pattern),
        ilike(schema.users.institutionName, pattern)
      );
      if (cond) conditions.push(cond);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const countQuery = db.select({ value: count() }).from(schema.users);
    const dataQuery = db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        fullName: schema.users.fullName,
        role: schema.users.role,
        institutionName: schema.users.institutionName,
        verifiedDomain: schema.users.verifiedDomain,
        domainStatus: schema.users.domainStatus,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users);

    const [totalRows, users] = await Promise.all([
      whereClause ? countQuery.where(whereClause) : countQuery,
      (whereClause ? dataQuery.where(whereClause) : dataQuery)
        .orderBy(desc(schema.users.createdAt))
        .limit(pageSize)
        .offset(offset),
    ]);

    const total = Number(totalRows[0]?.value ?? 0);
    return NextResponse.json({
      users,
      pagination: buildPaginationMeta(total, page, pageSize),
    });
  } catch (err) {
    console.error("GET /api/admin/users error:", err);
    return NextResponse.json(
      { error: "Unable to load users." },
      { status: 500 }
    );
  }
}
