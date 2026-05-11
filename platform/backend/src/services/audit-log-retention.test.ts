import AuditLogModel from "@/models/audit-log";
import { describe, expect, test, vi } from "@/test";
import { cleanupExpiredAuditLogs } from "./audit-log-retention";

describe("cleanupExpiredAuditLogs", () => {
  test("skips cleanup when retention is disabled", async () => {
    const spy = vi.spyOn(AuditLogModel, "deleteOlderThan");

    const deleted = await cleanupExpiredAuditLogs(null);

    expect(deleted).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });
});
