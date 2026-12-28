import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireApiRole } from "@/lib/auth/guards";
import {
  buildPaginationMeta,
  escapeLikePattern,
  parsePagination,
} from "@/lib/pagination";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const db = getDb();
    const sp = req.nextUrl.searchParams;
    const qRaw = (sp.get("q") || "").trim().slice(0, 120);
    const format = (sp.get("format") || "").toLowerCase();

    const conditions: SQL[] = [];
    if (qRaw) {
      const pattern = `%${escapeLikePattern(qRaw)}%`;
      const cond = or(
        ilike(schema.auditLogs.action, pattern),
        ilike(schema.auditLogs.targetType, pattern),
        ilike(schema.auditLogs.targetId, pattern),
        ilike(schema.users.fullName, pattern),
        ilike(schema.users.email, pattern)
      );
      if (cond) conditions.push(cond);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const selectFields = {
      id: schema.auditLogs.id,
      action: schema.auditLogs.action,
      actorId: schema.auditLogs.actorId,
      actorName: schema.users.fullName,
      actorEmail: schema.users.email,
      actorRole: schema.users.role,
      targetType: schema.auditLogs.targetType,
      targetId: schema.auditLogs.targetId,
      metadata: schema.auditLogs.metadata,
      createdAt: schema.auditLogs.createdAt,
    };

    if (format === "csv") {
      const qCsv = db
        .select(selectFields)
        .from(schema.auditLogs)
        .leftJoin(schema.users, eq(schema.auditLogs.actorId, schema.users.id));
      const rows = await (whereClause ? qCsv.where(whereClause) : qCsv)
        .orderBy(desc(schema.auditLogs.createdAt))
        .limit(2000);

      const csv = toCsv(
        [
          "created_at",
          "action",
          "actor_name",
          "actor_email",
          "actor_role",
          "actor_id",
          "target_type",
          "target_id",
          "metadata",
        ],
        rows.map((r) => [
          r.createdAt.toISOString(),
          r.action,
          r.actorName ?? "",
          r.actorEmail ?? "",
          r.actorRole ?? "",
          r.actorId ?? "",
          r.targetType,
          r.targetId ?? "",
          r.metadata ? JSON.stringify(r.metadata) : "",
        ])
      );

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="audit-logs.csv"',
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    }

    const { page, pageSize, offset } = parsePagination(sp, 25, 100);
    const countQuery = db
      .select({ value: count() })
      .from(schema.auditLogs)
      .leftJoin(schema.users, eq(schema.auditLogs.actorId, schema.users.id));
    const dataQuery = db
      .select(selectFields)
      .from(schema.auditLogs)
      .leftJoin(schema.users, eq(schema.auditLogs.actorId, schema.users.id));

    const [totalRows, auditLogs] = await Promise.all([
      whereClause ? countQuery.where(whereClause) : countQuery,
      (whereClause ? dataQuery.where(whereClause) : dataQuery)
        .orderBy(desc(schema.auditLogs.createdAt))
        .limit(pageSize)
        .offset(offset),
    ]);

    const total = Number(totalRows[0]?.value ?? 0);
    return NextResponse.json({
      auditLogs,
      pagination: buildPaginationMeta(total, page, pageSize),
    });
  } catch (err) {
    console.error("GET /api/admin/audit-logs error:", err);
    return NextResponse.json(
      { error: "Unable to load audit logs." },
      { status: 500 }
    );
  }
}
