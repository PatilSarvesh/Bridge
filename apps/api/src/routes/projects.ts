import {
  linkRepositoryInputSchema,
  registerProjectInputSchema,
  replaceProjectOwnershipInputSchema,
  replaceProjectPolicyInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerProjectsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.post<{ Body: unknown }>("/v1/projects", async (request, reply) => {
    const principal = await resolvePrincipal(request);
    const input = registerProjectInputSchema.parse(request.body);
    const registration = await service.registerProject(principal, input);
    return reply.status(registration.disposition === "created" ? 201 : 200).send(registration);
  });

  app.get("/v1/projects", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listProjects(principal) };
  });

  app.get<{ Params: { projectId: string } }>("/v1/projects/:projectId", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getProject(principal, request.params.projectId);
  });

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/repositories",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = linkRepositoryInputSchema.parse(request.body);
      const registration = await service.linkRepository(principal, request.params.projectId, input);
      return reply.status(registration.disposition === "created" ? 201 : 200).send(registration);
    },
  );

  app.get<{ Params: { projectId: string } }>("/v1/projects/:projectId/repositories", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listProjectRepositories(principal, request.params.projectId) };
  });

  app.get<{ Params: { projectId: string } }>("/v1/admin/projects/:projectId/ownership", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getProjectOwnershipConfiguration(principal, request.params.projectId);
  });

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/admin/projects/:projectId/ownership",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = replaceProjectOwnershipInputSchema.parse(request.body);
      return service.replaceProjectOwnershipConfiguration(principal, request.params.projectId, input);
    },
  );

  app.get<{ Params: { projectId: string } }>("/v1/admin/projects/:projectId/policy", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getProjectPolicyConfiguration(principal, request.params.projectId);
  });

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/admin/projects/:projectId/policy",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = replaceProjectPolicyInputSchema.parse(request.body);
      return service.replaceProjectPolicyConfiguration(principal, request.params.projectId, input);
    },
  );
}
