import {
  acceptAnswerInputSchema,
  createQuestionInputSchema,
  editQuestionCommentInputSchema,
  editQuestionResponseInputSchema,
  findQuestionMatchesInputSchema,
  overrideQuestionApprovalInputSchema,
  proposeAnswerInputSchema,
  questionAudienceViewQuerySchema,
  questionClarificationInputSchema,
  questionCommentInputSchema,
  questionDecisionDigestQuerySchema,
  questionInboxQuerySchema,
  questionReviewInputSchema,
  reassignQuestionInputSchema,
} from "@bridge/contracts";
import type { FastifyInstance } from "fastify";
import type { RouteContext } from "./context.js";

export function registerQuestionsRoutes(app: FastifyInstance, { service, resolvePrincipal }: RouteContext): void {
  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/questions",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = createQuestionInputSchema.parse(request.body);
      const question = await service.createQuestion(principal, request.params.projectId, input);
      const created = question.submissionDisposition === "created";
      return reply.status(created ? 201 : 200).send(question);
    },
  );

  app.post<{ Params: { projectId: string }; Body: unknown }>(
    "/v1/projects/:projectId/questions/matches",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = findQuestionMatchesInputSchema.parse(request.body);
      return {
        items: await service.findQuestionMatches(principal, request.params.projectId, input),
      };
    },
  );

  app.get<{ Params: { projectId: string } }>("/v1/projects/:projectId/questions", async (request) => {
    const principal = await resolvePrincipal(request);
    return { items: await service.listQuestions(principal, request.params.projectId) };
  });

  app.get<{ Params: { projectId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/projects/:projectId/inbox",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const filters = questionInboxQuerySchema.parse({
        status: request.query.status,
        risk: request.query.risk,
        category: request.query.category,
        role: request.query.role,
        due: request.query.due,
      });
      return {
        items: await service.listQuestionInbox(principal, request.params.projectId, filters),
      };
    },
  );

  app.get<{ Params: { projectId: string }; Querystring: Record<string, string | undefined> }>(
    "/v1/projects/:projectId/question-digests",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const query = questionDecisionDigestQuerySchema.parse({
        category: request.query.category,
        maxDigests: request.query.maxDigests,
        maxQuestionsPerDigest: request.query.maxQuestionsPerDigest,
      });
      return {
        items: await service.listQuestionDecisionDigests(principal, request.params.projectId, query),
      };
    },
  );

  app.get<{ Params: { questionId: string } }>("/v1/questions/:questionId", async (request) => {
    const principal = await resolvePrincipal(request);
    return service.getQuestion(principal, request.params.questionId);
  });

  app.get<{
    Params: { questionId: string };
    Querystring: Record<string, string | undefined>;
  }>("/v1/questions/:questionId/audience-view", async (request) => {
    const principal = await resolvePrincipal(request);
    const query = questionAudienceViewQuerySchema.parse({
      role: request.query.role,
      mode: request.query.mode,
    });
    return service.getQuestionAudienceView(principal, request.params.questionId, query);
  });

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/responses",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = proposeAnswerInputSchema.parse(request.body);
      const response = await service.proposeAnswer(principal, request.params.questionId, input);
      return reply.status(201).send(response);
    },
  );

  app.patch<{ Params: { questionId: string; responseId: string }; Body: unknown }>(
    "/v1/questions/:questionId/responses/:responseId",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = editQuestionResponseInputSchema.parse(request.body);
      return service.editQuestionResponse(principal, request.params.questionId, request.params.responseId, input);
    },
  );

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/reviews",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = questionReviewInputSchema.parse(request.body);
      const review = await service.reviewQuestion(principal, request.params.questionId, input);
      return reply.status(201).send(review);
    },
  );

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/assignments",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = reassignQuestionInputSchema.parse(request.body);
      return service.reassignQuestion(principal, request.params.questionId, input);
    },
  );

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/comments",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = questionCommentInputSchema.parse(request.body);
      const comment = await service.addQuestionComment(principal, request.params.questionId, input);
      return reply.status(201).send(comment);
    },
  );

  app.patch<{ Params: { questionId: string; commentId: string }; Body: unknown }>(
    "/v1/questions/:questionId/comments/:commentId",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = editQuestionCommentInputSchema.parse(request.body);
      return service.editQuestionComment(principal, request.params.questionId, request.params.commentId, input);
    },
  );

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/clarification",
    async (request) => {
      const principal = await resolvePrincipal(request);
      const input = questionClarificationInputSchema.parse(request.body);
      return service.requestQuestionClarification(principal, request.params.questionId, input);
    },
  );

  app.post<{ Params: { questionId: string }; Body: unknown }>("/v1/questions/:questionId/reopen", async (request) => {
    const principal = await resolvePrincipal(request);
    const input = questionClarificationInputSchema.parse(request.body);
    return service.reopenQuestion(principal, request.params.questionId, input);
  });

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/accept",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = acceptAnswerInputSchema.parse(request.body);
      const decision = await service.acceptAnswer(principal, request.params.questionId, input);
      return reply.status(201).send(decision);
    },
  );

  app.post<{ Params: { questionId: string }; Body: unknown }>(
    "/v1/questions/:questionId/override",
    async (request, reply) => {
      const principal = await resolvePrincipal(request);
      const input = overrideQuestionApprovalInputSchema.parse(request.body);
      const decision = await service.overrideQuestionApproval(principal, request.params.questionId, input);
      return reply.status(201).send(decision);
    },
  );
}
