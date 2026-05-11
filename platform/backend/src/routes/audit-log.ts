import {
  createPaginatedResponseSchema,
  PaginationQuerySchema,
  RouteId,
} from "@shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import AuditLogModel from "@/models/audit-log";
import {
  AuditLogMethodSchema,
  constructResponseSchema,
  SelectAuditLogSchema,
} from "@/types";

const auditLogRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    "/api/audit-logs",
    {
      schema: {
        operationId: RouteId.GetAuditLogs,
        description: "Get audit log events for the active organization",
        tags: ["Audit Logs"],
        querystring: z
          .object({
            method: AuditLogMethodSchema.optional(),
            search: z.string().optional(),
            startDate: z.string().datetime().optional(),
            endDate: z.string().datetime().optional(),
          })
          .merge(PaginationQuerySchema),
        response: constructResponseSchema(
          createPaginatedResponseSchema(SelectAuditLogSchema),
        ),
      },
    },
    async (
      {
        organizationId,
        query: { limit, offset, method, search, startDate, endDate },
      },
      reply,
    ) => {
      const logs = await AuditLogModel.findAllByOrganizationId(
        organizationId,
        { limit, offset },
        {
          method,
          search,
          startDate: startDate ? new Date(startDate) : undefined,
          endDate: endDate ? new Date(endDate) : undefined,
        },
      );

      return reply.send(logs);
    },
  );
};

export default auditLogRoutes;
