import type { ProjectSupportView } from "@bridge/application";
import {
  auditExportInputSchema,
  auditListQuerySchema,
  outboxOperationsQuerySchema,
  projectAnalyticsQuerySchema,
  projectDataExportInputSchema,
  replayOutboxEventInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerOperationsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.get<{
    Params: { projectId: string };
    Querystring: Record<string, string | undefined>;
  }>("/v1/admin/projects/:projectId/outbox", async (request) => {
    const principal = await resolvePrincipal(request);
    const query = outboxOperationsQuerySchema.parse(request.query);
    return service.inspectProjectOutbox(principal, request.params.projectId, query);
  });

  app.get<{
    Params: { projectId: string };
    Querystring: Record<string, string | undefined>;
  }>("/v1/admin/projects/:projectId/analytics", async (request) => {
    const principal = await resolvePrincipal(request);
    const query = projectAnalyticsQuerySchema.parse(request.query);
    return service.getProjectAnalytics(principal, request.params.projectId, query);
  });

  app.get<{ Params: { projectId: string } }>(
    "/v1/admin/projects/:projectId/support",
    async (request): Promise<ProjectSupportView> => {
      const principal = await resolvePrincipal(request);
      return service.getProjectSupport(principal, request.params.projectId);
    },
  );

  app.get<{
    Params: { projectId: string };
    Querystring: Record<string, string | undefined>;
  }>("/v1/admin/projects/:projectId/audit", async (request) => {
    const principal = await resolvePrincipal(request);
    const query = auditListQuerySchema.parse(request.query);
    return service.listProjectAudit(principal, request.params.projectId, query);
  });

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/admin/projects/:projectId/audit/export",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = auditExportInputSchema.parse(request.body ?? {});
      const result = await service.exportProjectAudit(principal, request.params.projectId, input);
      return reply
        .header("content-disposition", `attachment; filename="${result.filename}"`)
        .type(result.contentType)
        .send(result.body);
    },
  );

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/admin/projects/:projectId/export",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = projectDataExportInputSchema.parse(request.body ?? {});
      const result = await service.exportProjectData(principal, request.params.projectId, input);
      return reply
        .header("content-disposition", `attachment; filename="${result.filename}"`)
        .type(result.contentType)
        .send(result.body);
    },
  );

  app.post<{ Params: { eventId: string }; Body: unknown }>("/v1/admin/outbox/:eventId/replay", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = replayOutboxEventInputSchema.parse(request.body);
    return service.replayOutboxEvent(principal, request.params.eventId, input);
  });
}
