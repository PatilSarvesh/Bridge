import {
  githubIssueContextQuerySchema,
  githubIssueListQuerySchema,
  githubPullRequestContextQuerySchema,
  githubPullRequestListQuerySchema,
  recordAdapterDiagnosticInputSchema,
  recordOutboxDeliveryFeedbackInputSchema,
  syncGithubIssueInputSchema,
  syncGithubPullRequestInputSchema,
} from "@bridge/contracts";
import { BridgeError } from "@bridge/domain";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerIntegrationsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/integrations/github/pull-requests",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = syncGithubPullRequestInputSchema.parse(request.body);
      const registration = await service.syncGithubPullRequest(principal, request.params.projectId, input);
      return reply.status(registration.disposition === "created" ? 201 : 200).send(registration);
    },
  );

  app.get<{ Params: { projectId: string }; Querystring: unknown }>(
    "/v1/projects/:projectId/integrations/github/pull-requests",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = githubPullRequestListQuerySchema.parse(request.query);
      return {
        items: await service.listGithubPullRequests(principal, request.params.projectId, query),
      };
    },
  );

  app.get<{
    Params: { projectId: string; pullRequestNumber: string };
    Querystring: unknown;
  }>("/v1/projects/:projectId/integrations/github/pull-requests/:pullRequestNumber/context", async (request) => {
    const principal = await resolvePrincipal(request);
    const pullRequestNumber = Number(request.params.pullRequestNumber);
    if (!Number.isInteger(pullRequestNumber) || pullRequestNumber < 1 || pullRequestNumber > 2_147_483_647) {
      throw new BridgeError("VALIDATION_FAILED", "Pull-request number must be a positive integer.", 400);
    }
    const query = githubPullRequestContextQuerySchema.parse(request.query);
    return service.getGithubPullRequestContext(principal, request.params.projectId, pullRequestNumber, query);
  });

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/integrations/github/issues",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = syncGithubIssueInputSchema.parse(request.body);
      const registration = await service.syncGithubIssue(principal, request.params.projectId, input);
      return reply.status(registration.disposition === "created" ? 201 : 200).send(registration);
    },
  );

  app.get<{ Params: { projectId: string }; Querystring: unknown }>(
    "/v1/projects/:projectId/integrations/github/issues",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = githubIssueListQuerySchema.parse(request.query);
      return {
        items: await service.listGithubIssues(principal, request.params.projectId, query),
      };
    },
  );

  app.get<{
    Params: { projectId: string; issueNumber: string };
    Querystring: unknown;
  }>("/v1/projects/:projectId/integrations/github/issues/:issueNumber/context", async (request) => {
    const principal = await resolvePrincipal(request);
    const issueNumber = Number(request.params.issueNumber);
    if (!Number.isInteger(issueNumber) || issueNumber < 1 || issueNumber > 2_147_483_647) {
      throw new BridgeError("VALIDATION_FAILED", "Issue number must be a positive integer.", 400);
    }
    const query = githubIssueContextQuerySchema.parse(request.query);
    return service.getGithubIssueContext(principal, request.params.projectId, issueNumber, query);
  });

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/adapter-diagnostics",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = recordAdapterDiagnosticInputSchema.parse(request.body);
      return service.recordAdapterDiagnostic(principal, request.params.projectId, input);
    },
  );

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/integrations/notifications/delivery-feedback",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = recordOutboxDeliveryFeedbackInputSchema.parse(request.body);
      return service.recordOutboxDeliveryFeedback(principal, request.params.projectId, input);
    },
  );
}
