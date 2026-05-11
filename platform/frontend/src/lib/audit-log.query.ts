"use client";

import { archestraApiSdk, type archestraApiTypes } from "@shared";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_TABLE_LIMIT } from "@/consts";
import { handleApiError } from "@/lib/utils";

const { getAuditLogs } = archestraApiSdk;

export type AuditLogMethod = NonNullable<
  NonNullable<archestraApiTypes.GetAuditLogsData["query"]>["method"]
>;

export function useAuditLogs({
  method,
  search,
  limit = DEFAULT_TABLE_LIMIT,
  offset = 0,
}: {
  method?: AuditLogMethod;
  search?: string;
  limit?: number;
  offset?: number;
} = {}) {
  return useQuery({
    queryKey: ["audit-logs", method, search, limit, offset],
    queryFn: async () => {
      const response = await getAuditLogs({
        query: {
          ...(method ? { method } : {}),
          ...(search ? { search } : {}),
          limit,
          offset,
        },
      });

      const emptyResponse = {
        data: [],
        pagination: {
          currentPage: 1,
          limit,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrev: false,
        },
      };

      if (response.error) {
        handleApiError(response.error);
        return emptyResponse;
      }

      return response.data ?? emptyResponse;
    },
  });
}
