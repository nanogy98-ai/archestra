"use client";

import type { archestraApiTypes } from "@shared";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { SearchInput } from "@/components/search-input";
import { TableFilters } from "@/components/table-filters";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_TABLE_LIMIT } from "@/consts";
import { type AuditLogMethod, useAuditLogs } from "@/lib/audit-log.query";
import { useDataTableQueryParams } from "@/lib/hooks/use-data-table-query-params";
import { formatDate } from "@/lib/utils";

type AuditLogRow =
  archestraApiTypes.GetAuditLogsResponses["200"]["data"][number];

const methodOptions: Array<{ value: "all" | AuditLogMethod; label: string }> = [
  { value: "all", label: "All methods" },
  { value: "POST", label: "POST" },
  { value: "PUT", label: "PUT" },
  { value: "PATCH", label: "PATCH" },
  { value: "DELETE", label: "DELETE" },
];

export default function AuditLogSettingsPage() {
  const {
    searchParams,
    pageIndex,
    pageSize,
    offset,
    updateQueryParams,
    setPagination,
  } = useDataTableQueryParams({ defaultPageSize: DEFAULT_TABLE_LIMIT });

  const methodFilter = getMethodFilter(searchParams.get("method"));
  const search = searchParams.get("search") ?? undefined;
  const { data: auditLogsResponse, isFetching } = useAuditLogs({
    method: methodFilter === "all" ? undefined : methodFilter,
    search,
    limit: pageSize,
    offset,
  });

  const columns = useMemo<ColumnDef<AuditLogRow>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: "Time",
        size: 190,
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">
            {formatDate({ date: String(row.original.createdAt) })}
          </span>
        ),
      },
      {
        id: "actor",
        header: "Actor",
        size: 220,
        cell: ({ row }) => {
          const actor =
            row.original.actorName ??
            row.original.actorEmail ??
            row.original.actorUserId ??
            "Unknown";

          return (
            <div className="min-w-0">
              <div className="truncate font-medium">{actor}</div>
              {row.original.actorEmail && row.original.actorName ? (
                <div className="truncate text-xs text-muted-foreground">
                  {row.original.actorEmail}
                </div>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "request",
        header: "Request",
        size: 360,
        cell: ({ row }) => (
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline">{row.original.method}</Badge>
              <span className="truncate font-mono text-sm">
                {row.original.path}
              </span>
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {row.original.resourceType
                ? [
                    row.original.resourceType,
                    row.original.resourceId,
                    row.original.routeId,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : row.original.routeId}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "statusCode",
        header: "Status",
        size: 90,
        cell: ({ row }) => (
          <Badge variant={getStatusVariant(row.original.statusCode)}>
            {row.original.statusCode}
          </Badge>
        ),
      },
      {
        id: "source",
        header: "Source",
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="truncate font-mono text-sm">
              {row.original.ipAddress ?? "Unknown"}
            </div>
            {row.original.userAgent ? (
              <div className="truncate text-xs text-muted-foreground">
                {row.original.userAgent}
              </div>
            ) : null}
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div>
      <TableFilters>
        <SearchInput
          objectNamePlural="audit logs"
          searchFields={["actor", "path", "resource"]}
        />
        <Select
          value={methodFilter}
          onValueChange={(value) => {
            updateQueryParams({
              method: value === "all" ? null : value,
              page: "1",
            });
          }}
        >
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {methodOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableFilters>

      <DataTable
        columns={columns}
        data={auditLogsResponse?.data ?? []}
        pagination={{
          pageIndex,
          pageSize,
          total: auditLogsResponse?.pagination.total ?? 0,
        }}
        manualPagination
        onPaginationChange={setPagination}
        isLoading={isFetching}
        emptyMessage="No audit events"
        hideSelectedCount
        getRowId={(row) => row.id}
      />
    </div>
  );
}

function getMethodFilter(method: string | null): "all" | AuditLogMethod {
  if (
    method === "POST" ||
    method === "PUT" ||
    method === "PATCH" ||
    method === "DELETE"
  ) {
    return method;
  }
  return "all";
}

function getStatusVariant(
  statusCode: number,
): "default" | "secondary" | "destructive" | "outline" {
  if (statusCode >= 500) return "destructive";
  if (statusCode >= 400) return "secondary";
  if (statusCode >= 300) return "outline";
  return "default";
}
