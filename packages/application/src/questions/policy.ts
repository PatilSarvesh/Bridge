import type { PolicyAction, Risk, Scope } from "@bridge/contracts";
import { normalizeRoleName, type ProjectPolicyRule } from "@bridge/domain";
import type { ProjectRepository } from "../ports/repository.js";
import type { PolicyEvaluation, PolicyEvaluationInput } from "./policy-types.js";

const policyRule = (
  key: string,
  category: string,
  requiredOwnerRoles: readonly string[],
  requiredReviewerRoles: readonly string[],
): ProjectPolicyRule => ({
  key,
  name: `Bridge protected default: ${category}`,
  priority: 1,
  category,
  scope: {},
  action: "protected_approval",
  minimumRisk: "protected",
  requiredOwnerRoles,
  requiredReviewerRoles,
});

export const DEFAULT_PROTECTED_POLICY_RULES: readonly ProjectPolicyRule[] = [
  policyRule("bridge-authentication", "authentication", ["component-owner"], ["security-reviewer"]),
  policyRule("bridge-authorization", "authorization", ["component-owner"], ["security-reviewer"]),
  policyRule("bridge-access-control", "access-control", ["component-owner"], ["security-reviewer"]),
  policyRule("bridge-secret-handling", "secrets", [], ["security-reviewer"]),
  policyRule("bridge-credential-handling", "credentials", [], ["security-reviewer"]),
  policyRule("bridge-key-handling", "keys", [], ["security-reviewer"]),
  policyRule("bridge-security", "security", [], ["security-reviewer"]),
  policyRule("bridge-pii", "pii", ["data-privacy-owner"], ["security-reviewer"]),
  policyRule("bridge-privacy", "privacy", ["data-privacy-owner"], ["security-reviewer"]),
  policyRule("bridge-regulated-data", "regulated-data", ["data-privacy-owner"], ["security-reviewer"]),
  policyRule("bridge-production-deletion", "production-deletion", ["component-owner"], ["operations-sre-reviewer"]),
  policyRule("bridge-destructive-migration", "destructive-migration", ["component-owner"], ["operations-sre-reviewer"]),
  policyRule(
    "bridge-irreversible-schema",
    "irreversible-schema-migration",
    ["component-owner"],
    ["database-architecture-reviewer"],
  ),
  policyRule("bridge-breaking-api", "breaking-api", ["product-owner"], ["architecture-owner"]),
  policyRule("bridge-security-exception", "security-exception", ["security-owner"], []),
  policyRule("bridge-legal", "legal", ["legal-compliance-owner"], []),
  policyRule("bridge-regulatory", "regulatory", ["legal-compliance-owner"], []),
  policyRule(
    "bridge-recurring-spend",
    "recurring-infrastructure-spend",
    ["project-owner"],
    ["finance-operations-approver"],
  ),
];

const RISK_RANK: Readonly<Record<Risk, number>> = { low: 0, medium: 1, high: 2, protected: 3 };
const ACTION_RANK: Readonly<Record<PolicyAction, number>> = {
  assume_and_log: 0,
  ask_async: 1,
  block: 2,
  protected_approval: 3,
};

export function normalizedOwnershipSelector(value: string | undefined): string | undefined {
  return value?.normalize("NFKC").trim().toLocaleLowerCase("en") || undefined;
}

export function normalizedPolicyCategory(value: string | undefined): string | undefined {
  return (
    value
      ?.normalize("NFKC")
      .trim()
      .toLocaleLowerCase("en")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || undefined
  );
}

export function normalizedRoles(roles: readonly string[]): readonly string[] {
  return [...new Set(roles.map(normalizeRoleName).filter(Boolean))].sort((left, right) => left.localeCompare(right));
}

function mergeReviewerQuorum(
  left: Readonly<Record<string, number>>,
  right: Readonly<Record<string, number>>,
): Readonly<Record<string, number>> {
  const merged: Record<string, number> = { ...left };
  for (const [role, count] of Object.entries(right)) {
    merged[normalizeRoleName(role)] = Math.max(merged[normalizeRoleName(role)] ?? 1, count);
  }
  return merged;
}

function policyRuleMatches(rule: ProjectPolicyRule, category: string, scope: Scope): boolean {
  const normalizedCategory = normalizedPolicyCategory(category);
  if (rule.category && rule.category !== normalizedCategory) return false;
  return (["repository", "component", "branch", "environment", "workItem"] as const).every((field) => {
    const expected = normalizedOwnershipSelector(rule.scope[field]);
    return !expected || expected === normalizedOwnershipSelector(scope[field]);
  });
}

function higherRisk(left: Risk, right: Risk): Risk {
  return RISK_RANK[left] >= RISK_RANK[right] ? left : right;
}

function strongerAction(left: PolicyAction, right: PolicyAction): PolicyAction {
  return ACTION_RANK[left] >= ACTION_RANK[right] ? left : right;
}

export async function evaluateProjectPolicy(
  repository: Pick<ProjectRepository, "getProjectPolicyConfiguration">,
  projectId: string,
  input: PolicyEvaluationInput,
): Promise<PolicyEvaluation> {
  const configuration = await repository.getProjectPolicyConfiguration(projectId);
  const configuredRule = configuration?.rules.find((rule) => policyRuleMatches(rule, input.category, input.scope));
  const defaultRule = DEFAULT_PROTECTED_POLICY_RULES.find((rule) =>
    policyRuleMatches(rule, input.category, input.scope),
  );
  const baseAction: PolicyAction =
    input.operation === "assumption"
      ? input.declaredRisk === "low" && input.reversible
        ? "assume_and_log"
        : "block"
      : input.declaredRisk === "protected"
        ? "protected_approval"
        : input.blocking || input.declaredRisk === "high"
          ? "block"
          : "ask_async";
  let action = baseAction;
  let risk = input.declaredRisk;
  let policyRuleKey =
    input.operation === "assumption"
      ? "bridge-assumption-default"
      : baseAction === "ask_async"
        ? "bridge-question-async"
        : baseAction === "block"
          ? "bridge-question-blocking"
          : "bridge-agent-protected";
  let requiredOwnerRoles: readonly string[] = [];
  let requiredReviewerRoles: readonly string[] = baseAction === "protected_approval" ? ["security-reviewer"] : [];
  let requiredReviewerQuorum: Readonly<Record<string, number>> = {};

  if (defaultRule) {
    action = strongerAction(action, defaultRule.action);
    risk = higherRisk(risk, defaultRule.minimumRisk);
    policyRuleKey = defaultRule.key;
    requiredOwnerRoles = defaultRule.requiredOwnerRoles;
    requiredReviewerRoles = defaultRule.requiredReviewerRoles;
    requiredReviewerQuorum = defaultRule.reviewerQuorum ?? {};
  }
  if (configuredRule) {
    const beforeAction = action;
    const beforeRisk = risk;
    action = strongerAction(action, configuredRule.action);
    risk = higherRisk(risk, configuredRule.minimumRisk);
    if (
      ACTION_RANK[configuredRule.action] >= ACTION_RANK[beforeAction] &&
      RISK_RANK[configuredRule.minimumRisk] >= RISK_RANK[beforeRisk]
    ) {
      policyRuleKey = configuredRule.key;
    }
    requiredOwnerRoles = normalizedRoles([...requiredOwnerRoles, ...configuredRule.requiredOwnerRoles]);
    requiredReviewerRoles = normalizedRoles([...requiredReviewerRoles, ...configuredRule.requiredReviewerRoles]);
    requiredReviewerQuorum = mergeReviewerQuorum(requiredReviewerQuorum, configuredRule.reviewerQuorum ?? {});
  }
  if (action === "protected_approval") risk = "protected";
  return {
    action,
    risk,
    policyVersion: configuration?.version ?? 0,
    policyRuleKey,
    requiredOwnerRoles,
    requiredReviewerRoles,
    requiredReviewerQuorum,
  };
}
