import { getDb, schema } from "@/db";

export interface AuditEntry {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Writes an audit event without failing the primary user flow on logging errors.
 */
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  try {
    const db = getDb();
    await db.insert(schema.auditLogs).values({
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata ?? null,
    });
  } catch (err) {
    console.error("Failed to write audit log:", entry.action, err);
  }
}
