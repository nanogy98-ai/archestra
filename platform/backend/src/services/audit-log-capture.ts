import type { RouteId } from "@shared";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import AuditLogModel from "@/models/audit-log";
import type { AuditLogMethod, InsertAuditLog } from "@/types";

const AUDITED_METHODS = new Set<AuditLogMethod>([
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

const auditLogCapturePluginImpl: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onResponse", async (request, reply) => {
    if (!shouldCaptureAuditLog(request)) return;

    const entry = buildAuditLogEntry(request, reply);
    if (!entry) return;

    try {
      await AuditLogModel.create(entry);
    } catch (error) {
      request.log.warn({ error }, "Failed to write audit log entry");
    }
  });
};

export const auditLogCapturePlugin = fp(auditLogCapturePluginImpl);

function shouldCaptureAuditLog(request: FastifyRequest): boolean {
  if (!AUDITED_METHODS.has(request.method as AuditLogMethod)) return false;
  if (!request.url.startsWith("/api/")) return false;
  if (request.url.startsWith("/api/audit-logs")) return false;
  return Boolean(request.user?.id && request.organizationId);
}

function buildAuditLogEntry(
  request: FastifyRequest,
  reply: FastifyReply,
): InsertAuditLog | null {
  const method = request.method as AuditLogMethod;
  const path = stripQueryString(request.url);
  const routeId = request.routeOptions.schema?.operationId as
    | RouteId
    | string
    | undefined;
  const { resourceType, resourceId } = extractResource(path);

  return {
    organizationId: request.organizationId,
    actorUserId: request.user.id,
    actorEmail: request.user.email,
    actorName: request.user.name,
    action: `${method} ${path}`,
    method,
    path,
    routeId: routeId ?? null,
    statusCode: reply.statusCode,
    ipAddress: getRequestIp(request),
    userAgent: getHeaderValue(request.headers["user-agent"]),
    resourceType,
    resourceId,
    metadata: {
      routePath: request.routeOptions.url ?? null,
    },
  };
}

function stripQueryString(url: string): string {
  return url.split("?")[0] || "/";
}

function extractResource(path: string): {
  resourceType: string | null;
  resourceId: string | null;
} {
  const parts = path.split("/").filter(Boolean);
  const apiIndex = parts.indexOf("api");
  const resourceType = apiIndex >= 0 ? parts[apiIndex + 1] : parts[0];
  const resourceId = apiIndex >= 0 ? parts[apiIndex + 2] : parts[1];

  return {
    resourceType: resourceType ?? null,
    resourceId: resourceId ?? null,
  };
}

function getRequestIp(request: FastifyRequest): string | null {
  const forwardedFor = getHeaderValue(request.headers["x-forwarded-for"]);
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }
  return getHeaderValue(request.headers["x-real-ip"]) ?? request.ip ?? null;
}

function getHeaderValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}
