import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";
import { schema } from "@/database";

export const AuditLogMethodSchema = z.enum(["POST", "PUT", "PATCH", "DELETE"]);

export const AuditLogMetadataSchema = z.record(z.string(), z.unknown());

const auditLogExtendedFields = {
  method: AuditLogMethodSchema,
  statusCode: z.coerce.number().int().min(100).max(599),
  metadata: AuditLogMetadataSchema,
};

export const SelectAuditLogSchema = createSelectSchema(
  schema.auditLogsTable,
  auditLogExtendedFields,
);

export const InsertAuditLogSchema = createInsertSchema(
  schema.auditLogsTable,
  auditLogExtendedFields,
);

export type AuditLogMethod = z.infer<typeof AuditLogMethodSchema>;
export type AuditLog = z.infer<typeof SelectAuditLogSchema>;
export type InsertAuditLog = z.infer<typeof InsertAuditLogSchema>;
