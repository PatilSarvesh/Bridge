import {
  auditExportInputSchema,
  auditListQuerySchema,
  createDirectoryGroupInputSchema,
  createOrganizationMemberInputSchema,
  createServiceIdentityInputSchema,
  revokeServiceIdentityInputSchema,
  rotateServiceIdentityInputSchema,
  syncDirectoryGroupInputSchema,
  updateOrganizationMemberInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerOrganizationRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.get("/v1/principals", async (request) => {
    const principal = await resolvePrincipal(request);
    return {
      items: (await service.listOrganizationPrincipals(principal)).map((candidate) => ({
        id: candidate.id,
        displayName: candidate.displayName,
        roles: candidate.roles,
        projectRoles: candidate.projectRoles ?? {},
      })),
    };
  });

  app.get("/v1/admin/organization/members", async (request) => {
    const principal = await resolvePrincipal(request);
    const [items, projects] = await Promise.all([
      service.listOrganizationMembers(principal),
      service.listOrganizationProjectsForAdministration(principal),
    ]);
    return { items, projects };
  });

  app.get<{ Querystring: Record<string, string | undefined> }>("/v1/admin/organization/audit", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.listOrganizationAudit(principal, auditListQuerySchema.parse(request.query));
  });

  app.post<{ Body: unknown }>("/v1/admin/organization/audit/export", async (request, reply) => {
    const principal = await resolvePrincipal(request);
    const result = await service.exportOrganizationAudit(principal, auditExportInputSchema.parse(request.body ?? {}));
    return reply
      .header("content-disposition", `attachment; filename="${result.filename}"`)
      .type(result.contentType)
      .send(result.body);
  });

  app.post<{ Body: unknown }>("/v1/admin/organization/members", async (request, reply) => {
    const principal = await resolvePrincipal(request);
    const input = createOrganizationMemberInputSchema.parse(request.body);
    const registration = await service.createOrganizationMember(principal, input);
    return reply.status(registration.disposition === "created" ? 201 : 200).send(registration);
  });

  app.patch<{ Params: { memberId: string }; Body: unknown }>(
    "/v1/admin/organization/members/:memberId",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = updateOrganizationMemberInputSchema.parse(request.body);
      return service.updateOrganizationMember(principal, request.params.memberId, input);
    },
  );

  app.get("/v1/admin/organization/directory-groups", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listDirectoryGroups(principal) };
  });

  app.post<{ Body: unknown }>("/v1/admin/organization/directory-groups", async (request, reply) => {
    const principal = await resolvePrincipal(request);
    const input = createDirectoryGroupInputSchema.parse(request.body);
    const registration = await service.createDirectoryGroup(principal, input);
    return reply.status(registration.disposition === "created" ? 201 : 200).send(registration);
  });

  app.post<{ Params: { groupId: string }; Body: unknown }>(
    "/v1/admin/organization/directory-groups/:groupId/sync",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = syncDirectoryGroupInputSchema.parse(request.body);
      return service.syncDirectoryGroup(principal, request.params.groupId, input);
    },
  );

  app.get("/v1/admin/organization/service-identities", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listServiceIdentities(principal) };
  });

  app.post<{ Body: unknown }>("/v1/admin/organization/service-identities", async (request, reply) => {
    const principal = await resolvePrincipal(request);
    const input = createServiceIdentityInputSchema.parse(request.body);
    const registration = await service.createServiceIdentity(principal, input);
    return reply.status(201).send(registration);
  });

  app.post<{
    Params: { serviceCredentialId: string };
    Body: unknown;
  }>("/v1/admin/organization/service-identities/:serviceCredentialId/revoke", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = revokeServiceIdentityInputSchema.parse(request.body);
    return service.revokeServiceIdentity(principal, request.params.serviceCredentialId, input);
  });

  app.post<{
    Params: { serviceCredentialId: string };
    Body: unknown;
  }>("/v1/admin/organization/service-identities/:serviceCredentialId/rotate", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = rotateServiceIdentityInputSchema.parse(request.body);
    return service.rotateServiceIdentity(principal, request.params.serviceCredentialId, input);
  });
}
