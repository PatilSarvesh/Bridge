import type {
  EditQuestionCommentInput,
  EditQuestionResponseInput,
  ProposeAnswerInput,
  QuestionCommentInput,
  QuestionReviewInput,
} from "@bridge/contracts";
import {
  assertHuman,
  BridgeError,
  normalizeRoleName,
  type Principal,
  principalHasRole,
  type Question,
  type QuestionComment,
  type QuestionCommentRevision,
  type QuestionResponse,
  type QuestionResponseRevision,
  type QuestionReview,
} from "@bridge/domain";

import type { BridgeRepository } from "../ports/repository.js";
import type { WorkflowEffects } from "../shared/workflow-effects.js";

export interface CollaborationDependencies extends WorkflowEffects {
  requireQuestion(principal: Principal, questionId: string, repository: BridgeRepository): Promise<Question>;
}

export async function reviewQuestionInTransaction(
  deps: CollaborationDependencies,
  repository: BridgeRepository,
  principal: Principal,
  questionId: string,
  input: QuestionReviewInput,
): Promise<QuestionReview> {
  assertHuman(principal, "Reviewing a question");
  const question = await deps.requireQuestion(principal, questionId, repository);
  if (question.risk !== "protected") {
    throw new BridgeError("POLICY_BLOCKED", "Separate policy review is required only for protected questions.", 422);
  }
  const requiredReviewerRoles =
    question.requiredReviewerRoles.length > 0
      ? question.requiredReviewerRoles
      : !question.policyRuleKey || question.policyRuleKey === "bridge-legacy-protected"
        ? ["security-reviewer"]
        : [];
  if (requiredReviewerRoles.length === 0) {
    throw new BridgeError(
      "POLICY_BLOCKED",
      "This protected policy requires owner authority but no separate reviewer role.",
      422,
    );
  }
  const principalReviewerRoles = requiredReviewerRoles.filter((role) =>
    principalHasRole(principal, role, question.projectId),
  );
  if (principalReviewerRoles.length === 0) {
    throw new BridgeError(
      "FORBIDDEN",
      "Only a human with a policy-required reviewer role can review this protected question.",
      403,
      { requiredReviewerRoles },
    );
  }
  const reviewerRole = principalReviewerRoles.find(
    (role) =>
      !question.reviews.some(
        (review) =>
          review.reviewerId === principal.id && normalizeRoleName(review.reviewerRole) === normalizeRoleName(role),
      ),
  );
  if (!reviewerRole) {
    throw new BridgeError(
      "CONFLICT",
      "This reviewer has already reviewed the question for every matching required role.",
      409,
      { requiredReviewerRoles },
    );
  }
  deps.assertSecretSafe("question", input);
  if (question.version !== input.expectedVersion) {
    throw new BridgeError("CONFLICT", "The question changed after it was read.", 409, {
      expectedVersion: input.expectedVersion,
      currentVersion: question.version,
    });
  }
  if (!["open", "in_discussion"].includes(question.status)) {
    throw new BridgeError("CONFLICT", "Only an unresolved question can receive a security review.", 409);
  }
  const timestamp = deps.now().toISOString();
  const review: QuestionReview = {
    id: `qrv_${deps.id()}`,
    questionId,
    reviewerId: principal.id,
    reviewerType: principal.type,
    reviewerRole: normalizeRoleName(reviewerRole),
    status: input.status,
    rationale: input.rationale,
    createdAt: timestamp,
  };
  await repository.saveQuestion({
    ...question,
    reviews: [...question.reviews, review],
    version: question.version + 1,
  });
  await deps.audit(
    repository,
    principal,
    question.projectId,
    "question.reviewed",
    "question",
    question.id,
    timestamp,
    question.policyVersion,
    undefined,
    { policyRuleKey: question.policyRuleKey },
  );
  await deps.notify(repository, principal, question.projectId, [...question.ownerIds, question.createdById], {
    type: "question_review",
    title: "Protected policy review recorded",
    body: `${principal.displayName} marked “${question.title}” ${review.status}.`,
    targetType: "review",
    targetId: review.id,
    recipientRoles: question.ownerRoles,
    questionContext: {
      id: question.id,
      status: question.status,
      risk: question.risk,
      ownerIds: question.ownerIds,
    },
  });
  return review;
}

export async function addQuestionCommentInTransaction(
  deps: CollaborationDependencies,
  repository: BridgeRepository,
  principal: Principal,
  questionId: string,
  input: QuestionCommentInput,
): Promise<QuestionComment> {
  assertHuman(principal, "Commenting on a question");
  const question = await deps.requireQuestion(principal, questionId, repository);
  deps.assertSecretSafe("question", input);
  if (!["open", "in_discussion"].includes(question.status)) {
    throw new BridgeError("CONFLICT", "Resolved questions do not accept new clarification comments.", 409);
  }
  if (question.version !== input.expectedVersion) {
    throw new BridgeError("CONFLICT", "The question changed after it was read.", 409, {
      expectedVersion: input.expectedVersion,
      currentVersion: question.version,
    });
  }
  if (input.parentCommentId && !question.comments.some((comment) => comment.id === input.parentCommentId)) {
    throw new BridgeError("VALIDATION_FAILED", "parentCommentId does not belong to this question.", 422);
  }
  const mentionedPrincipalIds = await validateQuestionMentions(repository, question, input.mentionedPrincipalIds);

  const timestamp = deps.now().toISOString();
  const comment: QuestionComment = {
    id: `qcm_${deps.id()}`,
    questionId,
    ...(input.parentCommentId ? { parentCommentId: input.parentCommentId } : {}),
    authorId: principal.id,
    authorType: principal.type,
    body: input.body,
    ...(mentionedPrincipalIds.length > 0 ? { mentionedPrincipalIds } : {}),
    createdAt: timestamp,
  };
  await repository.saveQuestion({
    ...question,
    status: "in_discussion",
    comments: [...question.comments, comment],
    version: question.version + 1,
  });
  await deps.audit(
    repository,
    principal,
    question.projectId,
    "question.comment_added",
    "question",
    question.id,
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
      ...question.ownerIds,
      ...mentionedPrincipalIds,
      ...question.responses.map((response) => response.authorId),
      ...question.comments.map((existing) => existing.authorId),
    ],
    {
      type: "question_comment",
      title: "New question clarification",
      body: `${principal.displayName} added a clarification to “${question.title}”.`,
      targetType: "comment",
      targetId: comment.id,
      recipientRoles: question.ownerRoles,
      questionContext: {
        id: question.id,
        status: "in_discussion",
        risk: question.risk,
        ownerIds: question.ownerIds,
      },
    },
  );
  return comment;
}

async function validateQuestionMentions(
  repository: BridgeRepository,
  question: Question,
  mentionedPrincipalIds: readonly string[] | undefined,
): Promise<readonly string[]> {
  const uniqueIds = [...new Set((mentionedPrincipalIds ?? []).map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const projectHumans = new Set(
    (await repository.listOrganizationPrincipals(question.organizationId))
      .filter(
        (candidate) =>
          candidate.type === "human" &&
          (candidate.allProjects === true ||
            candidate.projectIds.includes(question.projectId) ||
            principalHasRole(candidate, "organization-admin")),
      )
      .map((candidate) => candidate.id),
  );
  const invalidPrincipalId = uniqueIds.find((principalId) => !projectHumans.has(principalId));
  if (invalidPrincipalId) {
    throw new BridgeError(
      "VALIDATION_FAILED",
      "Mentions can target only active human members with access to this project.",
      422,
      { principalId: invalidPrincipalId },
    );
  }
  return uniqueIds;
}

export async function proposeAnswerInTransaction(
  deps: CollaborationDependencies,
  repository: BridgeRepository,
  principal: Principal,
  questionId: string,
  input: ProposeAnswerInput,
): Promise<QuestionResponse> {
  assertHuman(principal, "Proposing an answer");
  const question = await deps.requireQuestion(principal, questionId, repository);
  deps.assertSecretSafe("question", input);
  if (!["open", "in_discussion"].includes(question.status)) {
    throw new BridgeError("CONFLICT", "This question no longer accepts responses.", 409);
  }
  if (input.optionKey && !question.options.some((option) => option.key === input.optionKey)) {
    throw new BridgeError("VALIDATION_FAILED", "optionKey does not belong to this question.", 422);
  }
  const mentionedPrincipalIds = await validateQuestionMentions(repository, question, input.mentionedPrincipalIds);

  const timestamp = deps.now().toISOString();
  const response: QuestionResponse = {
    id: `rsp_${deps.id()}`,
    questionId,
    authorId: principal.id,
    authorType: principal.type,
    answer: input.answer,
    rationale: input.rationale,
    ...(input.optionKey ? { optionKey: input.optionKey } : {}),
    ...(mentionedPrincipalIds.length > 0 ? { mentionedPrincipalIds } : {}),
    createdAt: timestamp,
  };
  await repository.saveQuestion({
    ...question,
    status: "in_discussion",
    responses: [...question.responses, response],
    version: question.version + 1,
  });
  await deps.audit(
    repository,
    principal,
    question.projectId,
    "response.proposed",
    "response",
    response.id,
    timestamp,
    question.policyVersion,
    undefined,
    { policyRuleKey: question.policyRuleKey },
  );
  await deps.notify(repository, principal, question.projectId, [...question.ownerIds, ...mentionedPrincipalIds], {
    type: "question_response",
    title: "New proposed answer",
    body: `${principal.displayName} proposed an answer for “${question.title}”.`,
    targetType: "response",
    targetId: response.id,
    recipientRoles: question.ownerRoles,
    questionContext: {
      id: question.id,
      status: "in_discussion",
      risk: question.risk,
      ownerIds: question.ownerIds,
    },
  });
  return response;
}

export async function editQuestionResponseInTransaction(
  deps: CollaborationDependencies,
  repository: BridgeRepository,
  principal: Principal,
  questionId: string,
  responseId: string,
  input: EditQuestionResponseInput,
): Promise<QuestionResponse> {
  assertHuman(principal, "Editing a proposed answer");
  const question = await deps.requireQuestion(principal, questionId, repository);
  const response = question.responses.find((candidate) => candidate.id === responseId);
  if (!response) {
    throw new BridgeError("VALIDATION_FAILED", "responseId does not belong to this question.", 422);
  }
  if (!["open", "in_discussion"].includes(question.status)) {
    throw new BridgeError("CONFLICT", "Resolved questions do not accept response edits.", 409);
  }
  if (response.authorType !== "human" || response.authorId !== principal.id) {
    throw new BridgeError("FORBIDDEN", "Only the original human response author can edit this answer.", 403);
  }
  deps.assertSecretSafe("question", input);
  if (question.version !== input.expectedVersion) {
    throw new BridgeError("CONFLICT", "The question changed after it was read.", 409, {
      expectedVersion: input.expectedVersion,
      currentVersion: question.version,
    });
  }
  if (input.optionKey && !question.options.some((option) => option.key === input.optionKey)) {
    throw new BridgeError("VALIDATION_FAILED", "optionKey does not belong to this question.", 422);
  }
  const mentionedPrincipalIds = await validateQuestionMentions(
    repository,
    question,
    input.mentionedPrincipalIds ?? response.mentionedPrincipalIds,
  );
  const unchanged =
    response.answer === input.answer &&
    response.rationale === input.rationale &&
    response.optionKey === input.optionKey &&
    JSON.stringify(response.mentionedPrincipalIds ?? []) === JSON.stringify(mentionedPrincipalIds);
  if (unchanged) {
    throw new BridgeError("CONFLICT", "The response edit does not change the current answer.", 409);
  }
  const timestamp = deps.now().toISOString();
  const revision: QuestionResponseRevision = {
    id: `rsv_${deps.id()}`,
    answer: response.answer,
    rationale: response.rationale,
    ...(response.optionKey ? { optionKey: response.optionKey } : {}),
    mentionedPrincipalIds: response.mentionedPrincipalIds ?? [],
    editedById: principal.id,
    editedByType: principal.type,
    editedAt: timestamp,
  };
  const responseWithoutEditableMetadata = { ...response };
  delete responseWithoutEditableMetadata.optionKey;
  delete responseWithoutEditableMetadata.mentionedPrincipalIds;
  const updatedResponse: QuestionResponse = {
    ...responseWithoutEditableMetadata,
    answer: input.answer,
    rationale: input.rationale,
    ...(input.optionKey ? { optionKey: input.optionKey } : {}),
    ...(mentionedPrincipalIds.length > 0 ? { mentionedPrincipalIds } : {}),
    revisionHistory: [...(response.revisionHistory ?? []), revision],
  };
  await repository.saveQuestion({
    ...question,
    responses: question.responses.map((candidate) => (candidate.id === responseId ? updatedResponse : candidate)),
    version: question.version + 1,
  });
  await deps.audit(
    repository,
    principal,
    question.projectId,
    "response.edited",
    "response",
    response.id,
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
      ...question.ownerIds,
      ...mentionedPrincipalIds,
      ...question.responses.map((candidate) => candidate.authorId),
      ...question.comments.map((comment) => comment.authorId),
    ],
    {
      type: "question_response",
      title: "Proposed answer edited",
      body: `${principal.displayName} edited a proposed answer for “${question.title}”.`,
      targetType: "response",
      targetId: response.id,
      recipientRoles: question.ownerRoles,
      questionContext: {
        id: question.id,
        status: question.status,
        risk: question.risk,
        ownerIds: question.ownerIds,
      },
    },
  );
  return updatedResponse;
}

export async function editQuestionCommentInTransaction(
  deps: CollaborationDependencies,
  repository: BridgeRepository,
  principal: Principal,
  questionId: string,
  commentId: string,
  input: EditQuestionCommentInput,
): Promise<QuestionComment> {
  assertHuman(principal, "Editing a question comment");
  const question = await deps.requireQuestion(principal, questionId, repository);
  const comment = question.comments.find((candidate) => candidate.id === commentId);
  if (!comment) {
    throw new BridgeError("VALIDATION_FAILED", "commentId does not belong to this question.", 422);
  }
  if (!["open", "in_discussion"].includes(question.status)) {
    throw new BridgeError("CONFLICT", "Resolved questions do not accept comment edits.", 409);
  }
  if (comment.authorType !== "human" || comment.authorId !== principal.id) {
    throw new BridgeError("FORBIDDEN", "Only the original human comment author can edit this comment.", 403);
  }
  deps.assertSecretSafe("question", input);
  if (question.version !== input.expectedVersion) {
    throw new BridgeError("CONFLICT", "The question changed after it was read.", 409, {
      expectedVersion: input.expectedVersion,
      currentVersion: question.version,
    });
  }
  const mentionedPrincipalIds = await validateQuestionMentions(
    repository,
    question,
    input.mentionedPrincipalIds ?? comment.mentionedPrincipalIds,
  );
  const unchanged =
    comment.body === input.body &&
    JSON.stringify(comment.mentionedPrincipalIds ?? []) === JSON.stringify(mentionedPrincipalIds);
  if (unchanged) {
    throw new BridgeError("CONFLICT", "The comment edit does not change the current comment.", 409);
  }
  const timestamp = deps.now().toISOString();
  const revision: QuestionCommentRevision = {
    id: `csv_${deps.id()}`,
    body: comment.body,
    mentionedPrincipalIds: comment.mentionedPrincipalIds ?? [],
    editedById: principal.id,
    editedByType: principal.type,
    editedAt: timestamp,
  };
  const commentWithoutEditableMetadata = { ...comment };
  delete commentWithoutEditableMetadata.mentionedPrincipalIds;
  const updatedComment: QuestionComment = {
    ...commentWithoutEditableMetadata,
    body: input.body,
    ...(mentionedPrincipalIds.length > 0 ? { mentionedPrincipalIds } : {}),
    revisionHistory: [...(comment.revisionHistory ?? []), revision],
  };
  await repository.saveQuestion({
    ...question,
    comments: question.comments.map((candidate) => (candidate.id === commentId ? updatedComment : candidate)),
    version: question.version + 1,
  });
  await deps.audit(
    repository,
    principal,
    question.projectId,
    "question.comment_edited",
    "question",
    question.id,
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
      ...question.ownerIds,
      ...mentionedPrincipalIds,
      ...question.responses.map((response) => response.authorId),
      ...question.comments.map((candidate) => candidate.authorId),
    ],
    {
      type: "question_comment",
      title: "Question clarification edited",
      body: `${principal.displayName} edited a clarification on “${question.title}”.`,
      targetType: "comment",
      targetId: comment.id,
      recipientRoles: question.ownerRoles,
      questionContext: {
        id: question.id,
        status: question.status,
        risk: question.risk,
        ownerIds: question.ownerIds,
      },
    },
  );
  return updatedComment;
}
