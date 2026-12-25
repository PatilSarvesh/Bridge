import {
  contextQuerySchema,
  continuationQuerySchema,
  reportAgentRunInputSchema,
  startAgentRunInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerRunsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.get<{ Params: { projectId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/projects/:projectId/context",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = contextQuerySchema.parse({
        runId: request.query.runId,
        task: request.query.task,
        scope: {
          ...(request.query.repository ? { repository: request.query.repository } : {}),
          ...(request.query.component ? { component: request.query.component } : {}),
          ...(request.query.branch ? { branch: request.query.branch } : {}),
          ...(request.query.environment ? { environment: request.query.environment } : {}),
          ...(request.query.workItem ? { workItem: request.query.workItem } : {}),
        },
        categories: request.query.categories?.split(",").filter(Boolean) ?? [],
        maxItems: request.query.maxItems ? Number(request.query.maxItems) : 20,
      });
      return service.getContext(principal, request.params.projectId, query);
    },
  );

  app.post<{ Params: { projectId: string }; Body: unknown }>("/v1/projects/:projectId/runs", async (request, reply) => {
    const principal = await resolvePrincipal(request);
    const input = startAgentRunInputSchema.parse(request.body);
    const registration = await service.startRun(principal, request.params.projectId, input);
    return reply.status(201).send(registration);
  });

  app.get<{ Params: { projectId: string } }>("/v1/projects/:projectId/runs", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listRuns(principal, request.params.projectId) };
  });

  app.get<{ Params: { runId: string } }>("/v1/runs/:runId", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getRun(principal, request.params.runId);
  });

  app.patch<{ Params: { runId: string }; Body: unknown }>("/v1/runs/:runId", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = reportAgentRunInputSchema.parse(request.body);
    return service.reportRun(principal, request.params.runId, input);
  });

  app.post<{ Params: { runId: string }; Body: unknown }>("/v1/runs/:runId/continuation", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = continuationQuerySchema.parse(request.body);
    return service.getContinuation(principal, request.params.runId, input.resumeContextKey);
  });
}
