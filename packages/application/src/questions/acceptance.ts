import type { AcceptAnswerInput } from "@bridge/contracts";
import {
  assertCanAccept,
  BridgeError,
  canAcceptQuestion,
  type Decision,
  type Principal,
  type Question,
  type QuestionApprovalOverride,
  type QuestionResponse,
  reviewDateFor,
} from "@bridge/domain";

import type { BridgeRepository } from "../ports/repository.js";
import type { QuestionWorkflowEffects } from "./workflow-effects.js";

export interface AcceptanceDependencies extends QuestionWorkflowEffects {
  requireQuestion(principal: Principal, questionId: string, repository: BridgeRepository): Promise<Question>;
  assertProjectOperator(principal: Principal, action: string, projectId?: string): void;
  queueAutomaticRunContinuations(
    repository: BridgeRepository,
    principal: Principal,
    projectId: string,
    resolvedQuestionId: string,
    triggeringDecisionId: string,
    createdAt: string,
  ): Promise<void>;
}

export async function acceptAnswerInTransaction(
  deps: AcceptanceDependencies,
  repository: BridgeRepository,
  principal: Principal,
  questionId: string,
  input: AcceptAnswerInput,
  override?: { readonly expectedVersion: number; readonly reason: string },
): Promise<Decision> {
  const question = await deps.requireQuestion(principal, questionId, repository);
  if (override) {
    deps.assertProjectOperator(principal, "Overriding protected approval", question.projectId);
    if (question.version !== override.expectedVersion) {
      throw new BridgeError("CONFLICT", "The question changed after it was read.", 409, {
        expectedVersion: override.expectedVersion,
        currentVersion: question.version,
      });
    }
    if (question.risk !== "protected") {
      throw new BridgeError(
        "POLICY_BLOCKED",
        "Administrative approval override is limited to protected questions.",
        403,
      );
    }
    if (canAcceptQuestion(principal, question)) {
      throw new BridgeError(
        "CONFLICT",
        "Protected approval requirements are already satisfied for this administrator; use ordinary acceptance.",
        409,
      );
    }
    deps.assertSecretSafe("question", { ...input, reason: override.reason });
  } else {
    assertCanAccept(principal, question);
    deps.assertSecretSafe("decision", input);
  }
  if (!["open", "in_discussion"].includes(question.status)) {
    throw new BridgeError("CONFLICT", "This question has already been resolved.", 409);
  }

  const selectedOption = input.optionKey
    ? question.options.find((option) => option.key === input.optionKey)
    : undefined;
  if (input.optionKey && !selectedOption) {
    throw new BridgeError("VALIDATION_FAILED", "optionKey does not belong to this question.", 422);
  }

  const timestampDate = deps.now();
  const timestamp = timestampDate.toISOString();
  const response: QuestionResponse = {
    id: `rsp_${deps.id()}`,
    questionId,
    authorId: principal.id,
    authorType: principal.type,
    answer: input.answer ?? selectedOption?.label ?? "",
    rationale: input.rationale,
    ...(input.optionKey ? { optionKey: input.optionKey } : {}),
    createdAt: timestamp,
  };
  const decision: Decision = {
    id: `dec_${deps.id()}`,
    organizationId: question.organizationId,
    projectId: question.projectId,
    questionId,
    answer: response.answer,
    rationale: response.rationale,
    category: question.category,
    scope: { ...question.scope },
    ownerId: principal.id,
    sourceResponseId: response.id,
    status: "active",
    createdAt: timestamp,
    reviewAt: reviewDateFor(question.risk, timestampDate),
    version: 1,
  };

  await repository.saveDecision(decision);
  await repository.saveQuestion({
    ...question,
    status: "accepted",
    responses: [...question.responses, response],
    acceptedResponseId: response.id,
    decisionId: decision.id,
    ...(override
      ? {
          approvalOverride: {
            changedById: principal.id,
            changedByType: principal.type,
            reason: override.reason,
            createdAt: timestamp,
            questionVersion: question.version + 1,
          } satisfies QuestionApprovalOverride,
        }
      : {}),
    version: question.version + 1,
  });
  if (override) {
    await deps.audit(
      repository,
      principal,
      question.projectId,
      "question.approval_overridden",
      "question",
      question.id,
      timestamp,
      question.policyVersion,
      override.reason,
      { policyRuleKey: question.policyRuleKey },
    );
  }
  await deps.audit(
    repository,
    principal,
    question.projectId,
    "decision.accepted",
    "decision",
    decision.id,
    timestamp,
    question.policyVersion,
    undefined,
    { policyRuleKey: question.policyRuleKey },
  );
  await deps.notify(
    repository,
    principal,
    question.projectId,
    [
      question.createdById,
      ...question.responses.map((response) => response.authorId),
      ...question.comments.map((comment) => comment.authorId),
    ],
    {
      type: "question_accepted",
      title: override ? "Question accepted with administrative override" : "Question accepted",
      body: override
        ? `${principal.displayName} accepted the decision for “${question.title}” with an audited administrative override.`
        : `${principal.displayName} accepted the decision for “${question.title}”.`,
      targetType: "decision",
      targetId: decision.id,
      recipientRoles: question.ownerRoles,
      questionContext: {
        id: question.id,
        status: "accepted",
        risk: question.risk,
        ownerIds: question.ownerIds,
      },
    },
  );
  await deps.queueAutomaticRunContinuations(
    repository,
    principal,
    question.projectId,
    question.id,
    decision.id,
    timestamp,
  );
  return decision;
}
