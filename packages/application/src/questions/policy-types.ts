import type { PolicyAction, Risk } from "@bridge/contracts";
import type { QuestionRoutingExplanation } from "@bridge/domain";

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
