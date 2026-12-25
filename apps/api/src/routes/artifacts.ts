import {
  approveArtifactVersionInputSchema,
  artifactReviewInputSchema,
  artifactVersionDiffQuerySchema,
  publishArtifactInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerArtifactsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/artifacts",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = publishArtifactInputSchema.parse(request.body);
      const publication = await service.publishArtifact(principal, request.params.projectId, input);
      return reply.status(201).send(publication);
    },
  );

  app.get<{ Params: { projectId: string } }>("/v1/projects/:projectId/artifacts", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listArtifacts(principal, request.params.projectId) };
  });

  app.get<{ Params: { artifactId: string } }>("/v1/artifacts/:artifactId", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getArtifact(principal, request.params.artifactId);
  });

  app.get<{ Params: { artifactId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/artifacts/:artifactId/diff",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = artifactVersionDiffQuerySchema.parse(request.query);
      return service.diffArtifactVersions(principal, request.params.artifactId, query);
    },
  );

  app.post<{ Params: { versionId: string }; Body: unknown }>(
    "/v1/artifact-versions/:versionId/reviews",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = artifactReviewInputSchema.parse(request.body);
      const result = await service.reviewArtifactVersion(principal, request.params.versionId, input);
      return reply.status(201).send(result);
    },
  );

  app.post<{ Params: { versionId: string }; Body: unknown }>(
    "/v1/artifact-versions/:versionId/approve",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = approveArtifactVersionInputSchema.parse(request.body);
      const publication = await service.approveArtifactVersion(principal, request.params.versionId, input);
      return reply.status(201).send(publication);
    },
  );
}
