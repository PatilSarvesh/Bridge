import { type FormEvent, useEffect, useState } from "react";
import { bridgeFetch } from "./api";
import { normalizedRole, roleList } from "./format";
import type { Question, QuestionAudienceView, QuestionComment, QuestionResponse } from "./models";

interface Dependencies {
  readonly activePrincipalId: string;
  readonly setSubmitting: (value: boolean) => void;
  readonly setError: (value: string | undefined) => void;
  readonly activeRoles: readonly string[];
  readonly selectedQuestion: Question | undefined;
  readonly loadNotifications: () => Promise<void>;
  readonly loadQuestions: () => Promise<void>;
  readonly loadReferenceData: () => Promise<void>;
}

export function useQuestionActions({
  activePrincipalId,
  setSubmitting,
  setError,
  activeRoles,
  selectedQuestion,
  loadNotifications,
  loadQuestions,
  loadReferenceData,
}: Dependencies) {
  const [selectedOption, setSelectedOption] = useState<string>();
  const [questionAudienceRole, setQuestionAudienceRole] = useState("");
  const [questionAudienceView, setQuestionAudienceView] = useState<QuestionAudienceView>();
  const [questionAudienceLoading, setQuestionAudienceLoading] = useState(false);
  const [responseOption, setResponseOption] = useState<string>();
  const [responseAnswer, setResponseAnswer] = useState("");
  const [responseRationale, setResponseRationale] = useState("");
  const [responseMentionIds, setResponseMentionIds] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [commentMentionIds, setCommentMentionIds] = useState("");
  const [replyToCommentId, setReplyToCommentId] = useState<string>();
  const [editingResponseId, setEditingResponseId] = useState<string>();
  const [editResponseOption, setEditResponseOption] = useState<string>();
  const [editResponseAnswer, setEditResponseAnswer] = useState("");
  const [editResponseRationale, setEditResponseRationale] = useState("");
  const [editResponseMentionIds, setEditResponseMentionIds] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string>();
  const [editCommentBody, setEditCommentBody] = useState("");
  const [editCommentMentionIds, setEditCommentMentionIds] = useState("");
  const [clarificationReason, setClarificationReason] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");
  const [reviewRationale, setReviewRationale] = useState("");
  const [overrideRationale, setOverrideRationale] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [rationale, setRationale] = useState(
    "Retry only transient failures with bounded exponential backoff and idempotency keys.",
  );
  useEffect(() => {
    if (selectedQuestion) {
      setSelectedOption(selectedQuestion.recommendationKey ?? selectedQuestion.options[0]?.key);
      setResponseOption(undefined);
      setResponseAnswer("");
      setResponseRationale("");
      setResponseMentionIds("");
      setCommentBody("");
      setCommentMentionIds("");
      setReplyToCommentId(undefined);
      setEditingResponseId(undefined);
      setEditResponseOption(undefined);
      setEditResponseAnswer("");
      setEditResponseRationale("");
      setEditResponseMentionIds("");
      setEditingCommentId(undefined);
      setEditCommentBody("");
      setEditCommentMentionIds("");
      setClarificationReason("");
      setReopenReason("");
      setReviewStatus("approved");
      setReviewRationale("");
      setOverrideRationale("");
      setOverrideReason("");
      setQuestionAudienceRole(
        activeRoles.find((role) => !["organization-member", "organization-admin"].includes(normalizedRole(role))) ??
          activeRoles[0] ??
          "project contributor",
      );
      setQuestionAudienceView(undefined);
    }
  }, [activeRoles, selectedQuestion]);

  const loadQuestionAudienceView = async (mode: "explain" | "rewrite") => {
    if (!selectedQuestion || questionAudienceRole.trim().length < 2) return;
    setQuestionAudienceLoading(true);
    setError(undefined);
    try {
      const parameters = new URLSearchParams({ role: questionAudienceRole.trim(), mode });
      setQuestionAudienceView(
        await bridgeFetch<QuestionAudienceView>(
          `/v1/questions/${selectedQuestion.id}/audience-view?${parameters.toString()}`,
          undefined,
          activePrincipalId,
        ),
      );
    } catch (requestError) {
      setQuestionAudienceView(undefined);
      setError(
        requestError instanceof Error ? requestError.message : "Unable to explain this question for the selected role.",
      );
    } finally {
      setQuestionAudienceLoading(false);
    }
  };

  const proposeAnswer = async () => {
    if (!selectedQuestion || responseAnswer.trim().length < 2 || responseRationale.trim().length < 2) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/responses`,
        {
          method: "POST",
          body: JSON.stringify({
            answer: responseAnswer,
            rationale: responseRationale,
            ...(responseOption ? { optionKey: responseOption } : {}),
            mentionedPrincipalIds: roleList(responseMentionIds),
          }),
        },
        activePrincipalId,
      );
      setResponseAnswer("");
      setResponseRationale("");
      setResponseOption(undefined);
      setResponseMentionIds("");
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to add your response.");
    } finally {
      setSubmitting(false);
    }
  };

  const beginResponseEdit = (response: QuestionResponse) => {
    setEditingResponseId(response.id);
    setEditResponseOption(response.optionKey);
    setEditResponseAnswer(response.answer);
    setEditResponseRationale(response.rationale);
    setEditResponseMentionIds((response.mentionedPrincipalIds ?? []).join(", "));
  };

  const saveResponseEdit = async () => {
    if (
      !selectedQuestion ||
      !editingResponseId ||
      editResponseAnswer.trim().length < 2 ||
      editResponseRationale.trim().length < 2
    )
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/responses/${editingResponseId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedVersion: selectedQuestion.version,
            answer: editResponseAnswer,
            rationale: editResponseRationale,
            ...(editResponseOption ? { optionKey: editResponseOption } : {}),
            mentionedPrincipalIds: roleList(editResponseMentionIds),
          }),
        },
        activePrincipalId,
      );
      setEditingResponseId(undefined);
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to edit the proposed answer.");
    } finally {
      setSubmitting(false);
    }
  };

  const reviewQuestion = async () => {
    if (!selectedQuestion || selectedQuestion.risk !== "protected" || reviewRationale.trim().length < 10) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/reviews`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: selectedQuestion.version,
            status: reviewStatus,
            rationale: reviewRationale,
          }),
        },
        activePrincipalId,
      );
      setReviewRationale("");
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to record security review.");
    } finally {
      setSubmitting(false);
    }
  };

  const overrideQuestionApproval = async () => {
    if (
      !selectedQuestion ||
      !selectedQuestion.canOverrideApproval ||
      overrideRationale.trim().length < 10 ||
      overrideReason.trim().length < 10
    )
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/override`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: selectedQuestion.version,
            ...(selectedOption ? { optionKey: selectedOption } : {}),
            rationale: overrideRationale,
            reason: overrideReason,
          }),
        },
        activePrincipalId,
      );
      setOverrideRationale("");
      setOverrideReason("");
      await Promise.all([loadQuestions(), loadNotifications(), loadReferenceData()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to record the administrative override.");
    } finally {
      setSubmitting(false);
    }
  };

  const reassignQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedQuestion) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const reason = String(form.get("assignmentReason") ?? "").trim();
    if (reason.length < 10) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/assignments`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: selectedQuestion.version,
            ownerIds: roleList(String(form.get("assignmentOwnerIds") ?? "")),
            ownerRoles: roleList(String(form.get("assignmentOwnerRoles") ?? "")),
            reviewerIds: roleList(String(form.get("assignmentReviewerIds") ?? "")),
            reviewerRoles: roleList(String(form.get("assignmentReviewerRoles") ?? "")),
            reason,
          }),
        },
        activePrincipalId,
      );
      formElement.reset();
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to reassign the question.");
    } finally {
      setSubmitting(false);
    }
  };

  const addQuestionComment = async () => {
    if (!selectedQuestion || commentBody.trim().length < 2) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/comments`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: selectedQuestion.version,
            body: commentBody,
            ...(replyToCommentId ? { parentCommentId: replyToCommentId } : {}),
            mentionedPrincipalIds: roleList(commentMentionIds),
          }),
        },
        activePrincipalId,
      );
      setCommentBody("");
      setCommentMentionIds("");
      setReplyToCommentId(undefined);
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to add clarification comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const beginCommentEdit = (comment: QuestionComment) => {
    setEditingCommentId(comment.id);
    setEditCommentBody(comment.body);
    setEditCommentMentionIds((comment.mentionedPrincipalIds ?? []).join(", "));
  };

  const saveCommentEdit = async () => {
    if (!selectedQuestion || !editingCommentId || editCommentBody.trim().length < 2) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/comments/${editingCommentId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedVersion: selectedQuestion.version,
            body: editCommentBody,
            mentionedPrincipalIds: roleList(editCommentMentionIds),
          }),
        },
        activePrincipalId,
      );
      setEditingCommentId(undefined);
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to edit the clarification comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const requestQuestionClarification = async () => {
    if (!selectedQuestion || !selectedQuestion.canRequestClarification || clarificationReason.trim().length < 10)
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/clarification`,
        {
          method: "POST",
          body: JSON.stringify({ expectedVersion: selectedQuestion.version, reason: clarificationReason }),
        },
        activePrincipalId,
      );
      setClarificationReason("");
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to request clarification.");
    } finally {
      setSubmitting(false);
    }
  };

  const reopenQuestion = async () => {
    if (!selectedQuestion || !selectedQuestion.canReopen || reopenReason.trim().length < 10) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/reopen`,
        {
          method: "POST",
          body: JSON.stringify({ expectedVersion: selectedQuestion.version, reason: reopenReason }),
        },
        activePrincipalId,
      );
      setReopenReason("");
      await Promise.all([loadQuestions(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to reopen the question discussion.");
    } finally {
      setSubmitting(false);
    }
  };

  const acceptDecision = async () => {
    if (!selectedQuestion || !selectedOption || rationale.trim().length < 10) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/questions/${selectedQuestion.id}/accept`,
        {
          method: "POST",
          body: JSON.stringify({ optionKey: selectedOption, rationale }),
        },
        activePrincipalId,
      );
      await Promise.all([loadQuestions(), loadNotifications(), loadReferenceData()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to accept decision.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    loadQuestionAudienceView,
    proposeAnswer,
    beginResponseEdit,
    saveResponseEdit,
    reviewQuestion,
    overrideQuestionApproval,
    reassignQuestion,
    addQuestionComment,
    beginCommentEdit,
    saveCommentEdit,
    requestQuestionClarification,
    reopenQuestion,
    acceptDecision,
    selectedOption,
    questionAudienceRole,
    questionAudienceView,
    questionAudienceLoading,
    responseOption,
    responseAnswer,
    responseRationale,
    responseMentionIds,
    commentBody,
    commentMentionIds,
    replyToCommentId,
    editingResponseId,
    editResponseOption,
    editResponseAnswer,
    editResponseRationale,
    editResponseMentionIds,
    editingCommentId,
    editCommentBody,
    editCommentMentionIds,
    clarificationReason,
    reopenReason,
    reviewStatus,
    reviewRationale,
    overrideRationale,
    overrideReason,
    rationale,
    setSelectedOption,
    setQuestionAudienceRole,
    setQuestionAudienceView,
    setResponseOption,
    setResponseAnswer,
    setResponseRationale,
    setResponseMentionIds,
    setCommentBody,
    setCommentMentionIds,
    setReplyToCommentId,
    setEditingResponseId,
    setEditResponseOption,
    setEditResponseAnswer,
    setEditResponseRationale,
    setEditResponseMentionIds,
    setEditingCommentId,
    setEditCommentBody,
    setEditCommentMentionIds,
    setClarificationReason,
    setReopenReason,
    setReviewStatus,
    setReviewRationale,
    setOverrideRationale,
    setOverrideReason,
    setRationale,
  };
}
