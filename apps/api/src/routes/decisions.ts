import {
  changeDecisionLifecycleInputSchema,
  decisionConflictQuerySchema,
  decisionImpactQuerySchema,
  decisionListQuerySchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerDecisionsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.post<{ Params: { decisionId: string }; Body: unknown }>(
    "/v1/decisions/:decisionId/lifecycle",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = changeDecisionLifecycleInputSchema.parse(request.body);
      return service.changeDecisionLifecycle(principal, request.params.decisionId, input);
    },
  );

  app.get<{ Params: { decisionId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/decisions/:decisionId/impact",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = decisionImpactQuerySchema.parse({
        maxDepth: request.query.maxDepth,
        maxNodes: request.query.maxNodes,
      });
      return service.analyzeDecisionImpact(principal, request.params.decisionId, query);
    },
  );

  for (const status of ["superseded", "expired", "revoked"] as const) {
    const action = status === "superseded" ? "supersede" : status === "expired" ? "expire" : "revoke";
    app.post<{ Params: { decisionId: string }; Body: unknown }>(
      `/v1/decisions/:decisionId/${action}`,
      async (request) => {
        const principal = await resolvePrincipal(request);
        const body =
          typeof request.body === "object" && request.body !== null ? (request.body as Record<string, unknown>) : {};
        const input = changeDecisionLifecycleInputSchema.parse({ ...body, status });
        return service.changeDecisionLifecycle(principal, request.params.decisionId, input);
      },
    );
  }

  app.get<{ Params: { projectId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/projects/:projectId/decisions",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = decisionListQuerySchema.parse({
        includeHistory:
          request.query.includeHistory === undefined
            ? undefined
            : request.query.includeHistory === "true"
              ? true
              : request.query.includeHistory === "false"
                ? false
                : request.query.includeHistory,
        search: request.query.search,
        status: request.query.status,
        category: request.query.category,
        ownerId: request.query.ownerId,
        createdFrom: request.query.createdFrom,
        createdTo: request.query.createdTo,
        scope: {
          ...(request.query.repository ? { repository: request.query.repository } : {}),
          ...(request.query.component ? { component: request.query.component } : {}),
          ...(request.query.branch ? { branch: request.query.branch } : {}),
          ...(request.query.environment ? { environment: request.query.environment } : {}),
          ...(request.query.workItem ? { workItem: request.query.workItem } : {}),
        },
      });
      return { items: await service.listDecisions(principal, request.params.projectId, query) };
    },
  );

  app.get<{ Params: { projectId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/projects/:projectId/decision-conflicts",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = decisionConflictQuerySchema.parse({
        category: request.query.category,
        scope: {
          ...(request.query.repository ? { repository: request.query.repository } : {}),
          ...(request.query.component ? { component: request.query.component } : {}),
          ...(request.query.branch ? { branch: request.query.branch } : {}),
          ...(request.query.environment ? { environment: request.query.environment } : {}),
          ...(request.query.workItem ? { workItem: request.query.workItem } : {}),
        },
        maxItems: request.query.maxItems,
      });
      return {
        items: await service.listDecisionConflicts(principal, request.params.projectId, query),
      };
    },
  );
}
