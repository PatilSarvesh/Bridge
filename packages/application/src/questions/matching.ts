import type { CreateQuestionInput, FindQuestionMatchesInput, Scope } from "@bridge/contracts";
import { normalizeRoleName, type Question } from "@bridge/domain";
import type { DecisionRepository, QuestionRepository } from "../ports/repository.js";
import { normalizeQuestionText, scopesEqual } from "../shared/matching.js";
import type { PolicyEvaluation, RoutingResolution } from "./policy-types.js";

export interface QuestionMatch {
  readonly questionId: string;
  readonly title: string;
  readonly category: string;
  readonly status: Question["status"];
  readonly decisionId?: string;
  readonly scope: Scope;
  readonly score: number;
  readonly matchKind: "exact" | "related";
  readonly reasons: readonly string[];
  readonly createdAt: string;
}

export async function calculateQuestionMatches(
  repository: Pick<QuestionRepository, "searchQuestionMatchCandidates"> & Pick<DecisionRepository, "getDecision">,
  projectId: string,
  input: FindQuestionMatchesInput,
): Promise<readonly QuestionMatch[]> {
  const questions = await repository.searchQuestionMatchCandidates(projectId, input);
  const matches: QuestionMatch[] = [];
  for (const question of questions) {
    if (!["open", "in_discussion", "accepted"].includes(question.status)) continue;
    if (question.status === "accepted") {
      const decision = question.decisionId ? await repository.getDecision(question.decisionId) : undefined;
      if (!decision || decision.status !== "active") continue;
    }

    const titleSimilarity = Math.max(
      tokenSimilarity(input.title, question.title),
      trigramSimilarity(input.title, question.title),
    );
    const contextSimilarity = Math.max(
      tokenSimilarity(input.context, question.context),
      trigramSimilarity(input.context, question.context),
    );
    const sameCategory = normalizeQuestionText(input.category) === normalizeQuestionText(question.category);
    const sameType = input.type === question.type;
    const sameScope = scopesEqual(input.scope, question.scope);
    const exact =
      sameCategory &&
      sameType &&
      sameScope &&
      normalizeQuestionText(input.title) === normalizeQuestionText(question.title) &&
      normalizeQuestionText(input.context) === normalizeQuestionText(question.context);
    const score = exact
      ? 100
      : Math.round(
          (titleSimilarity * 0.4 +
            contextSimilarity * 0.25 +
            (sameCategory ? 0.15 : 0) +
            (sameType ? 0.1 : 0) +
            (sameScope ? 0.1 : 0)) *
            100,
        );
    if (!exact && score < 40) continue;

    const reasons = [
      ...(exact ? ["same normalized question and scope"] : []),
      ...(sameCategory ? ["same category"] : []),
      ...(sameType ? ["same question type"] : []),
      ...(sameScope ? ["same scope"] : []),
      ...(titleSimilarity >= 0.5 && !exact ? ["similar title"] : []),
      ...(contextSimilarity >= 0.4 && !exact ? ["similar context"] : []),
      ...(question.status === "accepted" ? ["already has an active accepted decision"] : []),
    ];
    matches.push({
      questionId: question.id,
      title: question.title,
      category: question.category,
      status: question.status,
      ...(question.decisionId ? { decisionId: question.decisionId } : {}),
      scope: { ...question.scope },
      score,
      matchKind: exact ? "exact" : "related",
      reasons,
      createdAt: question.createdAt,
    });
  }

  return matches
    .sort(
      (left, right) =>
        Number(right.matchKind === "exact") - Number(left.matchKind === "exact") ||
        Number(right.status === "accepted") - Number(left.status === "accepted") ||
        right.score - left.score ||
        right.createdAt.localeCompare(left.createdAt),
    )
    .slice(0, input.maxItems);
}

export async function findReusableQuestion(
  repository: Pick<QuestionRepository, "listQuestions"> & Pick<DecisionRepository, "getDecision">,
  projectId: string,
  input: CreateQuestionInput,
  policy: PolicyEvaluation,
  routing: RoutingResolution,
  dueAt: string | undefined,
  effectiveBlocking: boolean,
): Promise<Question | undefined> {
  const questions = await repository.listQuestions(projectId);
  const candidates = questions.filter(
    (question) =>
      ["open", "in_discussion", "accepted"].includes(question.status) &&
      question.type === input.type &&
      normalizeQuestionText(question.category) === normalizeQuestionText(input.category) &&
      normalizeQuestionText(question.title) === normalizeQuestionText(input.title) &&
      normalizeQuestionText(question.context) === normalizeQuestionText(input.context) &&
      scopesEqual(question.scope, input.scope) &&
      question.risk === policy.risk &&
      question.policyAction === policy.action &&
      question.reversible === input.reversible &&
      question.blocking === effectiveBlocking &&
      question.dueAt === dueAt &&
      JSON.stringify([...question.ownerIds].sort()) === JSON.stringify([...routing.ownerIds].sort()) &&
      JSON.stringify([...question.ownerRoles].map(normalizeRoleName).filter(Boolean).sort()) ===
        JSON.stringify([...routing.ownerRoles].sort()) &&
      JSON.stringify([...(question.reviewerIds ?? [])].sort()) === JSON.stringify([...routing.reviewerIds].sort()) &&
      JSON.stringify([...(question.reviewerRoles ?? [])].map(normalizeRoleName).filter(Boolean).sort()) ===
        JSON.stringify([...routing.reviewerRoles].sort()) &&
      JSON.stringify([...question.requiredOwnerRoles].map(normalizeRoleName).filter(Boolean).sort()) ===
        JSON.stringify([...policy.requiredOwnerRoles].sort()) &&
      JSON.stringify([...question.requiredReviewerRoles].map(normalizeRoleName).filter(Boolean).sort()) ===
        JSON.stringify([...policy.requiredReviewerRoles].sort()) &&
      JSON.stringify(
        Object.entries(question.requiredReviewerQuorum ?? {}).sort(([left], [right]) => left.localeCompare(right)),
      ) ===
        JSON.stringify(
          Object.entries(policy.requiredReviewerQuorum).sort(([left], [right]) => left.localeCompare(right)),
        ),
  );
  for (const question of candidates.sort(
    (left, right) =>
      Number(right.status === "accepted") - Number(left.status === "accepted") ||
      right.createdAt.localeCompare(left.createdAt),
  )) {
    if (question.status !== "accepted") return question;
    const decision = question.decisionId ? await repository.getDecision(question.decisionId) : undefined;
    if (decision?.status === "active") return question;
  }
  return undefined;
}

function tokenSimilarity(left: string, right: string): number {
  const leftTokens = new Set(normalizeQuestionText(left).split(" ").filter(Boolean));
  const rightTokens = new Set(normalizeQuestionText(right).split(" ").filter(Boolean));
  if (leftTokens.size === 0 || rightTokens.size === 0) return 0;
  const intersection = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  const union = new Set([...leftTokens, ...rightTokens]).size;
  return intersection / union;
}

function trigramSimilarity(left: string, right: string): number {
  const trigrams = (value: string): Set<string> => {
    const normalized = `  ${normalizeQuestionText(value)} `;
    const characters = Array.from(normalized);
    if (characters.length <= 3) return new Set([normalized]);
    return new Set(
      Array.from({ length: characters.length - 2 }, (_, index) => characters.slice(index, index + 3).join("")),
    );
  };
  const leftTrigrams = trigrams(left);
  const rightTrigrams = trigrams(right);
  if (leftTrigrams.size === 0 || rightTrigrams.size === 0) return 0;
  const overlap = [...leftTrigrams].filter((trigram) => rightTrigrams.has(trigram)).length;
  return (2 * overlap) / (leftTrigrams.size + rightTrigrams.size);
}
