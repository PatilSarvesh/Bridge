import type { CreateQuestionInput, Scope } from "@bridge/contracts";
import type { Project, ProjectOwnershipConfiguration, ProjectOwnershipRule, QuestionRouteSource } from "@bridge/domain";
import type { ProjectRepository } from "../ports/repository.js";
import { normalizedOwnershipSelector, normalizedPolicyCategory, normalizedRoles } from "./policy.js";
import type { PolicyEvaluation, RoutingResolution } from "./policy-types.js";

export function ownershipTargetCount(target: ProjectOwnershipRule["owners"]): number {
  return target.principalIds.length + target.roles.length + target.teamKeys.length;
}

export function ownershipRuleMatches(rule: ProjectOwnershipRule, category: string, scope: Scope): boolean {
  return (
    (!rule.category || normalizedPolicyCategory(rule.category) === normalizedPolicyCategory(category)) &&
    (!rule.repository ||
      normalizedOwnershipSelector(rule.repository) === normalizedOwnershipSelector(scope.repository)) &&
    (!rule.component || normalizedOwnershipSelector(rule.component) === normalizedOwnershipSelector(scope.component))
  );
}

export function ownershipRouteSource(rule: ProjectOwnershipRule): QuestionRouteSource {
  if (rule.repository || rule.component) return "scoped_ownership";
  if (rule.category) return "category_role";
  return "project_default";
}

function expandOwnershipTargets(
  targets: ProjectOwnershipRule["owners"],
  configuration: ProjectOwnershipConfiguration,
): { readonly principalIds: readonly string[]; readonly roles: readonly string[] } {
  const teamMembers = new Map(configuration.teams.map((team) => [team.key, team.memberIds]));
  return {
    principalIds: [
      ...new Set([...targets.principalIds, ...targets.teamKeys.flatMap((teamKey) => teamMembers.get(teamKey) ?? [])]),
    ],
    roles: normalizedRoles(targets.roles),
  };
}

export async function resolveQuestionRouting(
  repository: Pick<ProjectRepository, "getProjectOwnershipConfiguration">,
  project: Project,
  input: CreateQuestionInput,
  policy: PolicyEvaluation,
): Promise<RoutingResolution> {
  const ownership = (await repository.getProjectOwnershipConfiguration(project.id)) ?? {
    organizationId: project.organizationId,
    projectId: project.id,
    roles: [],
    teams: [],
    rules: [],
    version: 0,
  };
  const rules = [...ownership.rules]
    .filter((rule) => ownershipRuleMatches(rule, input.category, input.scope))
    .sort((left, right) => left.priority - right.priority || left.key.localeCompare(right.key));
  const findRule = (lane: "owners" | "reviewers", source: "scoped_ownership" | "category_role" | "project_default") =>
    rules.find((rule) => ownershipRouteSource(rule) === source && ownershipTargetCount(rule[lane]) > 0);

  let ownerIds: readonly string[] = [...new Set(input.intendedOwnerIds)];
  let ownerRoles: readonly string[] = normalizedRoles(input.intendedOwnerRoles);
  let ownerSource: QuestionRouteSource = "admin_fallback";
  let ownerRuleKey: string | undefined;
  if (ownerIds.length > 0 || ownerRoles.length > 0) {
    ownerSource = "explicit_owner";
  } else {
    const ownerRule =
      findRule("owners", "scoped_ownership") ??
      findRule("owners", "category_role") ??
      findRule("owners", "project_default");
    if (ownerRule) {
      const expanded = expandOwnershipTargets(ownerRule.owners, ownership);
      ownerIds = expanded.principalIds;
      ownerRoles = expanded.roles;
      ownerSource = ownershipRouteSource(ownerRule);
      ownerRuleKey = ownerRule.key;
    } else if (policy.requiredOwnerRoles.length > 0) {
      ownerSource = "category_role";
    } else if (project.decisionOwnerIds.length > 0) {
      ownerIds = [...project.decisionOwnerIds];
      ownerSource = "project_default";
    }
  }
  ownerRoles = normalizedRoles([...ownerRoles, ...policy.requiredOwnerRoles]);

  const reviewerRule =
    findRule("reviewers", "scoped_ownership") ??
    findRule("reviewers", "category_role") ??
    findRule("reviewers", "project_default");
  const expandedReviewers = reviewerRule
    ? expandOwnershipTargets(reviewerRule.reviewers, ownership)
    : { principalIds: [], roles: [] };
  const reviewerIds = expandedReviewers.principalIds;
  const reviewerRoles = normalizedRoles([...expandedReviewers.roles, ...policy.requiredReviewerRoles]);
  const reviewerSource: QuestionRouteSource = reviewerRule
    ? ownershipRouteSource(reviewerRule)
    : policy.requiredReviewerRoles.length > 0
      ? "policy"
      : "none";
  return {
    ownerIds,
    ownerRoles,
    reviewerIds,
    reviewerRoles,
    explanation: {
      ownerSource,
      reviewerSource,
      ...(ownerRuleKey ? { ownerRuleKey } : {}),
      ...(reviewerRule ? { reviewerRuleKey: reviewerRule.key } : {}),
      ownershipVersion: ownership.version,
      policyVersion: policy.policyVersion,
    },
  };
}
