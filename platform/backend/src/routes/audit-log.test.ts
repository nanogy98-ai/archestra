import AuditLogModel from "@/models/audit-log";
import type { FastifyInstanceWithZod } from "@/server";
import { createFastifyInstance } from "@/server";
import { afterEach, beforeEach, describe, expect, test } from "@/test";
import type { User } from "@/types";

describe("audit log routes", () => {
  let app: FastifyInstanceWithZod;
  let user: User;
  let organizationId: string;

  beforeEach(async ({ makeOrganization, makeUser }) => {
    user = await makeUser({ email: "admin@example.com" });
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

    const { default: auditLogRoutes } = await import("./audit-log");
    await app.register(auditLogRoutes);
  });

  afterEach(async () => {
    await app.close();
  });

  test("returns paginated audit logs for the active organization", async ({
    makeOrganization,
  }) => {
    const otherOrganization = await makeOrganization();
    const kept = await AuditLogModel.create({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorName: user.name,
      action: "POST /api/agents",
      method: "POST",
      path: "/api/agents",
      routeId: "createAgent",
      statusCode: 200,
      ipAddress: "198.51.100.4",
      userAgent: "vitest",
      resourceType: "agents",
      resourceId: null,
      metadata: {},
      createdAt: new Date("2026-01-02T00:00:00.000Z"),
    });
    await AuditLogModel.create({
      organizationId: otherOrganization.id,
      actorUserId: user.id,
      actorEmail: user.email,
      actorName: user.name,
      action: "POST /api/teams",
      method: "POST",
      path: "/api/teams",
      routeId: "createTeam",
      statusCode: 200,
      ipAddress: "198.51.100.5",
      userAgent: "vitest",
      resourceType: "teams",
      resourceId: null,
      metadata: {},
      createdAt: new Date("2026-01-03T00:00:00.000Z"),
    });

    const response = await app.inject({
      method: "GET",
      url: "/api/audit-logs?limit=20&offset=0",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      data: [
        {
          id: kept.id,
          organizationId,
          actorEmail: "admin@example.com",
          method: "POST",
          path: "/api/agents",
        },
      ],
      pagination: {
        currentPage: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    });
  });
});
