import type { PolicyAction, Risk, Scope } from "@bridge/contracts";
import type { QuestionRoutingExplanation } from "@bridge/domain";

export interface PolicyEvaluationInput {
  readonly operation: "assumption" | "question";
  readonly category: string;
  readonly scope: Scope;
  readonly declaredRisk: Risk;
  readonly reversible: boolean;
  readonly blocking: boolean;
}

export interface PolicyEvaluation {
  readonly action: PolicyAction;
  readonly risk: Risk;
  readonly policyVersion: number;
  readonly policyRuleKey: string;
  readonly requiredOwnerRoles: readonly string[];
  readonly requiredReviewerRoles: readonly string[];
  readonly requiredReviewerQuorum: Readonly<Record<string, number>>;
}

export interface RoutingResolution {
  readonly ownerIds: readonly string[];
  readonly ownerRoles: readonly string[];
  readonly reviewerIds: readonly string[];
  readonly reviewerRoles: readonly string[];
  readonly explanation: QuestionRoutingExplanation;
}
