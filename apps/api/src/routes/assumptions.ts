import { recordAssumptionInputSchema, resolveAssumptionInputSchema } from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerAssumptionsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/assumptions",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = recordAssumptionInputSchema.parse(request.body);
      const assumption = await service.recordAssumption(principal, request.params.projectId, input);
      return reply.status(201).send(assumption);
    },
  );

  app.get<{ Params: { projectId: string } }>("/v1/projects/:projectId/assumptions", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listAssumptions(principal, request.params.projectId) };
  });

  app.get<{ Params: { assumptionId: string } }>("/v1/assumptions/:assumptionId", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getAssumption(principal, request.params.assumptionId);
  });

  app.post<{ Params: { assumptionId: string }; Body: unknown }>(
    "/v1/assumptions/:assumptionId/resolve",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = resolveAssumptionInputSchema.parse(request.body);
      return service.resolveAssumption(principal, request.params.assumptionId, input);
    },
  );
}
