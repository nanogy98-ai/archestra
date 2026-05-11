import { RouteId } from "@shared";
import AuditLogModel from "@/models/audit-log";
import type { FastifyInstanceWithZod } from "@/server";
import { createFastifyInstance } from "@/server";
import { afterEach, beforeEach, describe, expect, test } from "@/test";
import type { User } from "@/types";

describe("audit log capture", () => {
  let app: FastifyInstanceWithZod;
  let user: User;
  let organizationId: string;

  beforeEach(async ({ makeOrganization, makeUser }) => {
    user = await makeUser({ email: "operator@example.com" });
    const organization = await makeOrganization();
    organizationId = organization.id;

    app = createFastifyInstance();
    app.addHook("onRequest", async (request) => {
      (request as typeof request & { user: User }).user = user;
      (
        request as typeof request & {
          organizationId: string;
        }
      ).organizationId = organizationId;
    });

    const { auditLogCapturePlugin } = await import("./audit-log-capture");
    await app.register(auditLogCapturePlugin);
  });

  afterEach(async () => {
    await app.close();
  });

  test("records authenticated mutation requests with actor and request metadata", async () => {
    app.post(
      "/api/agents/:id",
      { schema: { operationId: RouteId.UpdateAgent } },
      async (_request, reply) => reply.status(200).send({ ok: true }),
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/agents/agent-1?debug=true",
      headers: {
        "user-agent": "vitest-agent",
        "x-forwarded-for": "203.0.113.20, 10.0.0.1",
      },
    });

    expect(response.statusCode).toBe(200);

    const page = await AuditLogModel.findAllByOrganizationId(organizationId, {
      limit: 20,
      offset: 0,
    });

    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({
      organizationId,
      actorUserId: user.id,
      actorEmail: "operator@example.com",
      action: "POST /api/agents/agent-1",
      method: "POST",
      path: "/api/agents/agent-1",
      routeId: RouteId.UpdateAgent,
      statusCode: 200,
      ipAddress: "203.0.113.20",
      userAgent: "vitest-agent",
      resourceType: "agents",
      resourceId: "agent-1",
    });
  });

  test("does not record read-only requests", async () => {
    app.get(
      "/api/agents",
      { schema: { operationId: RouteId.GetAgents } },
      async () => [],
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/agents",
    });

    expect(response.statusCode).toBe(200);

    const page = await AuditLogModel.findAllByOrganizationId(organizationId, {
      limit: 20,
      offset: 0,
    });
    expect(page.pagination.total).toBe(0);
  });
});
