import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const auditLogsTable = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: text("organization_id").notNull(),
    actorUserId: text("actor_user_id"),
    actorEmail: text("actor_email"),
    actorName: text("actor_name"),
    action: text("action").notNull(),
    method: text("method").notNull(),
    path: text("path").notNull(),
    routeId: text("route_id"),
    statusCode: integer("status_code").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    resourceType: text("resource_type"),
    resourceId: text("resource_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => ({
    organizationCreatedAtIdx: index("audit_logs_org_created_at_idx").on(
      table.organizationId,
      table.createdAt,
    ),
    actorUserIdx: index("audit_logs_actor_user_id_idx").on(table.actorUserId),
    resourceIdx: index("audit_logs_resource_idx").on(
      table.organizationId,
      table.resourceType,
      table.resourceId,
    ),
  }),
);

export default auditLogsTable;
