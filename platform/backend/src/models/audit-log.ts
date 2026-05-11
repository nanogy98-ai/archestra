import type { PaginationQuery } from "@shared";
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  lt,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import db, { schema } from "@/database";
import {
  createPaginatedResult,
  type PaginatedResult,
} from "@/database/utils/pagination";
import type { AuditLog, AuditLogMethod, InsertAuditLog } from "@/types";

export type AuditLogFilters = {
  method?: AuditLogMethod;
  search?: string;
  startDate?: Date;
  endDate?: Date;
};

class AuditLogModel {
  static async create(data: InsertAuditLog): Promise<AuditLog> {
    const [auditLog] = await db
      .insert(schema.auditLogsTable)
      .values(data)
      .returning();

    return {
      ...auditLog,
      method: auditLog.method as AuditLogMethod,
    };
  }

  static async findAllByOrganizationId(
    organizationId: string,
    pagination: PaginationQuery,
    filters: AuditLogFilters = {},
  ): Promise<PaginatedResult<AuditLog>> {
    const where = buildWhereClause(organizationId, filters);

    const [rows, totalRows] = await Promise.all([
      db
        .select()
        .from(schema.auditLogsTable)
        .where(where)
        .orderBy(desc(schema.auditLogsTable.createdAt))
        .limit(pagination.limit)
        .offset(pagination.offset),
      db.select({ count: count() }).from(schema.auditLogsTable).where(where),
    ]);

    return createPaginatedResult(
      rows.map((row) => ({
        ...row,
        method: row.method as AuditLogMethod,
      })),
      totalRows[0]?.count ?? 0,
      pagination,
    );
  }

  static async deleteOlderThan(olderThan: Date): Promise<number> {
    const deleted = await db
      .delete(schema.auditLogsTable)
      .where(lt(schema.auditLogsTable.createdAt, olderThan))
      .returning({ id: schema.auditLogsTable.id });

    return deleted.length;
  }
}

function buildWhereClause(
  organizationId: string,
  filters: AuditLogFilters,
): SQL {
  const clauses: SQL[] = [
    eq(schema.auditLogsTable.organizationId, organizationId),
  ];

  if (filters.method) {
    clauses.push(eq(schema.auditLogsTable.method, filters.method));
  }

  if (filters.startDate) {
    clauses.push(gte(schema.auditLogsTable.createdAt, filters.startDate));
  }

  if (filters.endDate) {
    clauses.push(lte(schema.auditLogsTable.createdAt, filters.endDate));
  }

  if (filters.search?.trim()) {
    const pattern = `%${escapeLikePattern(filters.search.trim())}%`;
    const searchClause = or(
      ilike(schema.auditLogsTable.action, pattern),
      ilike(schema.auditLogsTable.path, pattern),
      ilike(schema.auditLogsTable.actorEmail, pattern),
      ilike(schema.auditLogsTable.actorName, pattern),
      ilike(schema.auditLogsTable.resourceType, pattern),
      ilike(schema.auditLogsTable.resourceId, pattern),
    );
    if (searchClause) clauses.push(searchClause);
  }

  return and(...clauses) as SQL;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

export default AuditLogModel;
