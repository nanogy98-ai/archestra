import config from "@/config";
import logger from "@/logging";
import AuditLogModel from "@/models/audit-log";

const DAY_MS = 24 * 60 * 60 * 1000;

export const AUDIT_LOG_CLEANUP_INTERVAL_MS = DAY_MS;

export async function cleanupExpiredAuditLogs(
  retentionDays = config.auditLog.retentionDays,
): Promise<number> {
  if (retentionDays === null) return 0;

  const olderThan = new Date(Date.now() - retentionDays * DAY_MS);
  const deleted = await AuditLogModel.deleteOlderThan(olderThan);
  if (deleted > 0) {
    logger.info({ deleted, olderThan }, "Deleted expired audit log entries");
  }
  return deleted;
}
