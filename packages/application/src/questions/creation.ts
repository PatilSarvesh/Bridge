import { createHash } from "node:crypto";
import type { CreateQuestionInput, QuestionSubmissionDisposition } from "@bridge/contracts";
import {
  type AgentRun,
  BridgeError,
  type Principal,
  type Project,
  type Question,
  type QuestionAssignmentHistoryEntry,
  type QuestionLink,
} from "@bridge/domain";
import type { BridgeIdempotencyOutcome } from "@bridge/observability";
import type { BridgeRepository } from "../ports/repository.js";
import { projectReplay } from "../shared/project-replay.js";
import { findReusableQuestion } from "./matching.js";
import type { PolicyEvaluation, PolicyEvaluationInput, RoutingResolution } from "./policy-types.js";
import type { QuestionWorkflowEffects } from "./workflow-effects.js";

export type QuestionSubmission = Question & {
  readonly submissionDisposition: QuestionSubmissionDisposition;
};

interface CreationDependencies extends QuestionWorkflowEffects {
  requireProject(principal: Principal, projectId: string, repository: BridgeRepository): Promise<Project>;
  evaluateProjectPolicy(
    repository: BridgeRepository,
    projectId: string,
    input: PolicyEvaluationInput,
  ): Promise<PolicyEvaluation>;
  resolveQuestionRouting(
    repository: BridgeRepository,
    project: Project,
    input: CreateQuestionInput,
    policy: PolicyEvaluation,
  ): Promise<RoutingResolution>;
  requireLinkableRun(
    principal: Principal,
    projectId: string,
    runId: string,
    repository: BridgeRepository,
  ): Promise<AgentRun>;
  recordIdempotency(operation: "question_submit", outcome: BridgeIdempotencyOutcome): void;
}

export async function createQuestionInTransaction(
  deps: CreationDependencies,
  repository: BridgeRepository,
  principal: Principal,
  projectId: string,
  input: CreateQuestionInput,
): Promise<QuestionSubmission> {
  const project = await deps.requireProject(principal, projectId, repository);
  deps.assertSecretSafe("question", input);
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const { idempotencyKey, existing } = await projectReplay(
    principal,
    projectId,
    "question",
    input.idempotencyKey,
    (key) => repository.findIdempotentQuestion(key),
  );
  if (existing) {
    const existingHash = await repository.getIdempotentRequestHash(idempotencyKey);
    if (existingHash !== requestHash) {
      deps.recordIdempotency("question_submit", "conflict");
      throw new BridgeError("CONFLICT", "The idempotency key was reused with a different request.", 409);
    }
    deps.recordIdempotency("question_submit", "replayed");
    return { ...existing, submissionDisposition: "idempotent_replay" };
  }

  const policy = await deps.evaluateProjectPolicy(repository, projectId, {
    operation: "question",
    category: input.category,
    scope: input.scope,
    declaredRisk: input.risk,
    reversible: input.reversible,
    blocking: input.blocking,
  });
  if (policy.action === "protected_approval" && input.fallback) {
    throw new BridgeError("POLICY_BLOCKED", "Protected questions cannot define an automatic fallback.", 403);
  }

  const timestamp = deps.now().toISOString();
  const parsedDueAt = input.dueAt === undefined ? undefined : Date.parse(input.dueAt);
  if (parsedDueAt !== undefined && !Number.isFinite(parsedDueAt)) {
    throw new BridgeError("VALIDATION_FAILED", "Question dueAt must be a valid timestamp.", 400);
  }
  const dueAt = parsedDueAt === undefined ? undefined : new Date(parsedDueAt).toISOString();
  const routing = await deps.resolveQuestionRouting(repository, project, input, policy);
  const sourceRun = input.runId
    ? await deps.requireLinkableRun(principal, projectId, input.runId, repository)
    : undefined;

  const effectiveBlocking = input.blocking || ["block", "protected_approval"].includes(policy.action);
  const reusable = await findReusableQuestion(repository, projectId, input, policy, routing, dueAt, effectiveBlocking);
  if (reusable) {
    await repository.saveIdempotentQuestion(idempotencyKey, reusable.id, requestHash);
    if (sourceRun) {
      await linkQuestionToRun(deps, repository, principal, sourceRun, reusable, timestamp);
    }
    await deps.audit(
      repository,
      principal,
      projectId,
      "question.reused",
      "question",
      reusable.id,
      timestamp,
      policy.policyVersion,
      undefined,
      { policyRuleKey: policy.policyRuleKey },
    );
    const submissionDisposition = reusable.status === "accepted" ? "reused_accepted" : "reused_pending";
    deps.recordIdempotency("question_submit", submissionDisposition);
    return { ...reusable, submissionDisposition };
  }

  const questionId = `qst_${deps.id()}`;
  const initialAssignment: QuestionAssignmentHistoryEntry = {
    id: `qas_${deps.id()}`,
    kind: "initial",
    changedById: principal.id,
    changedByType: principal.type,
    ownerIds: routing.ownerIds,
    ownerRoles: routing.ownerRoles,
    reviewerIds: routing.reviewerIds,
    reviewerRoles: routing.reviewerRoles,
    route: routing.explanation,
    createdAt: timestamp,
    questionVersion: 1,
  };
  const question: Question = {
    id: questionId,
    organizationId: principal.organizationId,
    projectId,
    ...(input.runId ? { runId: input.runId } : {}),
    title: input.title,
    type: input.type,
    category: input.category,
    context: input.context,
    whyItMatters: input.whyItMatters,
    risk: policy.risk,
    policyAction: policy.action,
    policyVersion: policy.policyVersion,
    policyRuleKey: policy.policyRuleKey,
    reversible: input.reversible,
    blocking: effectiveBlocking,
    ...(dueAt ? { dueAt } : {}),
    ownerIds: routing.ownerIds,
    ownerRoles: routing.ownerRoles,
    requiredOwnerRoles: policy.requiredOwnerRoles,
    reviewerIds: routing.reviewerIds,
    reviewerRoles: routing.reviewerRoles,
    requiredReviewerRoles: policy.requiredReviewerRoles,
    ...(Object.keys(policy.requiredReviewerQuorum).length > 0
      ? { requiredReviewerQuorum: policy.requiredReviewerQuorum }
      : {}),
    routing: routing.explanation,
    assignmentHistory: [initialAssignment],
    options: input.options.map((option) => ({ ...option })),
    ...((input.relatedLinks ?? []).length > 0
      ? { relatedLinks: (input.relatedLinks ?? []).map((link): QuestionLink => ({ ...link })) }
      : {}),
    ...(input.recommendationKey ? { recommendationKey: input.recommendationKey } : {}),
    ...(input.fallback !== undefined ? { fallback: input.fallback } : {}),
    scope: { ...input.scope },
    createdById: principal.id,
    createdByType: principal.type,
    createdAt: timestamp,
    status: "open",
    responses: [],
    reviews: [],
    comments: [],
    version: 1,
  };

  await repository.saveQuestion(question);
  await repository.saveIdempotentQuestion(idempotencyKey, question.id, requestHash);
  if (sourceRun) {
    await linkQuestionToRun(deps, repository, principal, sourceRun, question, timestamp);
  }
  await deps.audit(
    repository,
    principal,
    projectId,
    "question.created",
    "question",
    question.id,
    timestamp,
    question.policyVersion,
    undefined,
    {
      policyRuleKey: question.policyRuleKey,
      assignmentId: initialAssignment.id,
      ownerRouteSource: question.routing.ownerSource,
      reviewerRouteSource: question.routing.reviewerSource,
    },
  );
  await deps.notify(repository, principal, projectId, [...question.ownerIds, ...question.reviewerIds], {
    type: "question_assigned",
    title: "Question needs your review",
    body: `${principal.displayName} routed “${question.title}” to you.`,
    targetType: "question",
    targetId: question.id,
    recipientRoles: [...question.ownerRoles, ...question.reviewerRoles],
    questionContext: {
      id: question.id,
      status: question.status,
      risk: question.risk,
      ownerIds: question.ownerIds,
    },
  });
  deps.recordIdempotency("question_submit", "created");
  return { ...question, submissionDisposition: "created" };
}

async function linkQuestionToRun(
  deps: Pick<QuestionWorkflowEffects, "audit">,
  repository: BridgeRepository,
  principal: Principal,
  run: AgentRun,
  question: Question,
  timestamp: string,
): Promise<void> {
  if (run.questionIds.includes(question.id)) return;
  const waiting = question.blocking && ["open", "in_discussion"].includes(question.status) && run.status === "running";
  await repository.saveRun({
    ...run,
    status: waiting ? "waiting_for_human" : run.status,
    questionIds: [...run.questionIds, question.id],
    updatedAt: timestamp,
    version: run.version + 1,
  });
  if (waiting) {
    await deps.audit(
      repository,
      principal,
      run.projectId,
      "run.waiting_for_human",
      "run",
      run.id,
      timestamp,
      question.policyVersion,
      undefined,
      { policyRuleKey: question.policyRuleKey },
    );
  }
}
