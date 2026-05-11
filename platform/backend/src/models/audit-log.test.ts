import AuditLogModel from "@/models/audit-log";
import { describe, expect, test } from "@/test";

describe("AuditLogModel", () => {
  test("stores and paginates audit log events for one organization", async ({
    makeOrganization,
    makeUser,
  }) => {
    const organization = await makeOrganization();
    const otherOrganization = await makeOrganization();
    const actor = await makeUser({ email: "auditor@example.com" });

    await AuditLogModel.create({
      organizationId: organization.id,
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorName: actor.name,
      action: "POST /api/agents",
      method: "POST",
      path: "/api/agents",
      routeId: "createAgent",
      statusCode: 201,
      ipAddress: "203.0.113.10",
      userAgent: "vitest",
      resourceType: "agents",
      resourceId: null,
      metadata: { bodyRedacted: true },
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const newer = await AuditLogModel.create({
      organizationId: organization.id,
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorName: actor.name,
      action: "DELETE /api/agents/agent-1",
      method: "DELETE",
      path: "/api/agents/agent-1",
      routeId: "deleteAgent",
      statusCode: 204,
      ipAddress: "203.0.113.11",
      userAgent: "vitest",
      resourceType: "agents",
      resourceId: "agent-1",
      metadata: { routePath: "/api/agents/:id" },
      createdAt: new Date("2026-01-02T00:00:00.000Z"),
    });
    await AuditLogModel.create({
      organizationId: otherOrganization.id,
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorName: actor.name,
      action: "POST /api/teams",
      method: "POST",
      path: "/api/teams",
      routeId: "createTeam",
      statusCode: 201,
      ipAddress: null,
      userAgent: null,
      resourceType: "teams",
      resourceId: null,
      metadata: {},
      createdAt: new Date("2026-01-03T00:00:00.000Z"),
    });

    const page = await AuditLogModel.findAllByOrganizationId(organization.id, {
      limit: 1,
      offset: 0,
    });

    expect(page.pagination.total).toBe(2);
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({
      id: newer.id,
      organizationId: organization.id,
      actorUserId: actor.id,
      actorEmail: "auditor@example.com",
      action: "DELETE /api/agents/agent-1",
      method: "DELETE",
      resourceType: "agents",
      resourceId: "agent-1",
    });
  });

  test("deletes audit log events older than a cutoff", async ({
    makeOrganization,
    makeUser,
  }) => {
    const organization = await makeOrganization();
    const actor = await makeUser();

    await AuditLogModel.create({
      organizationId: organization.id,
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorName: actor.name,
      action: "POST /api/agents",
      method: "POST",
      path: "/api/agents",
      routeId: "createAgent",
      statusCode: 201,
      ipAddress: null,
      userAgent: null,
      resourceType: "agents",
      resourceId: null,
      metadata: {},
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    await AuditLogModel.create({
      organizationId: organization.id,
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorName: actor.name,
      action: "DELETE /api/agents/agent-1",
      method: "DELETE",
      path: "/api/agents/agent-1",
      routeId: "deleteAgent",
      statusCode: 204,
      ipAddress: null,
      userAgent: null,
      resourceType: "agents",
      resourceId: "agent-1",
      metadata: {},
      createdAt: new Date("2026-01-03T00:00:00.000Z"),
    });

    const deleted = await AuditLogModel.deleteOlderThan(
      new Date("2026-01-02T00:00:00.000Z"),
    );
    const page = await AuditLogModel.findAllByOrganizationId(organization.id, {
      limit: 20,
      offset: 0,
    });

    expect(deleted).toBe(1);
    expect(page.data).toHaveLength(1);
    expect(page.data[0]?.path).toBe("/api/agents/agent-1");
  });
});
