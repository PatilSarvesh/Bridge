import type { BridgeIconName } from "../bridge-icon";

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly decisionOwnerIds: readonly string[];
}

export interface RepositoryRecord {
  readonly id: string;
  readonly provider: string;
  readonly owner: string;
  readonly name: string;
  readonly canonicalUrl: string;
  readonly createdAt: string;
}

export interface ProjectRoleDefinition {
  readonly name: string;
  readonly description: string;
}

export interface ProjectTeam {
  readonly key: string;
  readonly name: string;
  readonly memberIds: readonly string[];
}

export interface OwnershipRuleTarget {
  readonly principalIds: readonly string[];
  readonly roles: readonly string[];
  readonly teamKeys: readonly string[];
}

export interface ProjectOwnershipRule {
  readonly key: string;
  readonly name: string;
  readonly priority: number;
  readonly category?: string;
  readonly repository?: string;
  readonly component?: string;
  readonly owners: OwnershipRuleTarget;
  readonly reviewers: OwnershipRuleTarget;
}

export interface ProjectOwnershipConfiguration {
  readonly organizationId: string;
  readonly projectId: string;
  readonly roles: readonly ProjectRoleDefinition[];
  readonly teams: readonly ProjectTeam[];
  readonly rules: readonly ProjectOwnershipRule[];
  readonly version: number;
  readonly updatedById?: string;
  readonly updatedAt?: string;
}

export type PolicyAction = "assume_and_log" | "ask_async" | "block" | "protected_approval";
export type Risk = "low" | "medium" | "high" | "protected";

export interface ProjectPolicyRule {
  readonly key: string;
  readonly name: string;
  readonly priority: number;
  readonly category?: string;
  readonly scope: Readonly<Record<string, string>>;
  readonly action: PolicyAction;
  readonly minimumRisk: Risk;
  readonly requiredOwnerRoles: readonly string[];
  readonly requiredReviewerRoles: readonly string[];
  readonly reviewerQuorum?: Readonly<Record<string, number>>;
}

export interface ProjectPolicyConfiguration {
  readonly organizationId: string;
  readonly projectId: string;
  readonly rules: readonly ProjectPolicyRule[];
  readonly defaultRules: readonly ProjectPolicyRule[];
  readonly version: number;
  readonly updatedById?: string;
  readonly updatedAt?: string;
}

export interface Principal {
  readonly id: string;
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly projectRoles?: Readonly<Record<string, readonly string[]>>;
}

export interface AuthenticationConfiguration {
  readonly mode: "development" | "oidc";
  readonly loginUrl?: string;
  readonly logoutUrl?: string;
}

export interface OrganizationProjectMembership {
  readonly projectId: string;
  readonly status: "active" | "disabled";
  readonly roles: readonly string[];
  readonly version: number;
}

export interface OrganizationMember {
  readonly id: string;
  readonly displayName: string;
  readonly oidcSubject: string;
  readonly status: "active" | "disabled";
  readonly roles: readonly string[];
  readonly allProjects: boolean;
  readonly projectMemberships: readonly OrganizationProjectMembership[];
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

export interface Option {
  readonly key: string;
  readonly label: string;
  readonly tradeoffs: string;
}

export interface QuestionLink {
  readonly type: "repository" | "work_item" | "branch" | "artifact" | "run" | "external";
  readonly label: string;
  readonly url: string;
}

export interface QuestionResponseRevision {
  readonly id: string;
  readonly answer: string;
  readonly rationale: string;
  readonly optionKey?: string;
  readonly mentionedPrincipalIds: readonly string[];
  readonly editedById: string;
  readonly editedAt: string;
}

export interface QuestionResponse {
  readonly id: string;
  readonly authorId: string;
  readonly answer: string;
  readonly rationale: string;
  readonly optionKey?: string;
  readonly mentionedPrincipalIds?: readonly string[];
  readonly revisionHistory?: readonly QuestionResponseRevision[];
  readonly createdAt: string;
}

export interface QuestionReview {
  readonly id: string;
  readonly reviewerId: string;
  readonly reviewerRole: string;
  readonly status: "approved" | "rejected";
  readonly rationale: string;
  readonly createdAt: string;
}

export interface QuestionComment {
  readonly id: string;
  readonly parentCommentId?: string;
  readonly authorId: string;
  readonly body: string;
  readonly mentionedPrincipalIds?: readonly string[];
  readonly revisionHistory?: readonly QuestionCommentRevision[];
  readonly createdAt: string;
}

export interface QuestionCommentRevision {
  readonly id: string;
  readonly body: string;
  readonly mentionedPrincipalIds: readonly string[];
  readonly editedById: string;
  readonly editedAt: string;
}

export interface QuestionApprovalOverride {
  readonly changedById: string;
  readonly reason: string;
  readonly createdAt: string;
  readonly questionVersion: number;
}

export interface QuestionApprovalRequirement {
  readonly role: string;
  readonly requiredCount: number;
  readonly approvedCount: number;
  readonly rejectedCount: number;
  readonly remainingCount: number;
  readonly status: "satisfied" | "pending" | "rejected";
  readonly reviewerIds: readonly string[];
}

export interface QuestionApprovalStatus {
  readonly requirements: readonly QuestionApprovalRequirement[];
  readonly satisfied: boolean;
  readonly overridden: boolean;
}

export interface QuestionRoutingExplanation {
  readonly ownerSource: string;
  readonly reviewerSource: string;
  readonly ownerRuleKey?: string;
  readonly reviewerRuleKey?: string;
  readonly ownershipVersion: number;
  readonly policyVersion: number;
}

export interface QuestionAssignmentHistoryEntry {
  readonly id: string;
  readonly kind: "initial" | "reassigned";
  readonly changedById: string;
  readonly ownerIds: readonly string[];
  readonly ownerRoles: readonly string[];
  readonly reviewerIds: readonly string[];
  readonly reviewerRoles: readonly string[];
  readonly route: QuestionRoutingExplanation;
  readonly reason?: string;
  readonly createdAt: string;
  readonly questionVersion: number;
}

export interface Question {
  readonly id: string;
  readonly runId?: string;
  readonly title: string;
  readonly category: string;
  readonly context: string;
  readonly whyItMatters: string;
  readonly risk: "low" | "medium" | "high" | "protected";
  readonly policyAction: PolicyAction;
  readonly policyVersion: number;
  readonly policyRuleKey: string;
  readonly blocking: boolean;
  readonly dueAt?: string;
  readonly blockingEscalatedAt?: string;
  readonly options: readonly Option[];
  readonly relatedLinks?: readonly QuestionLink[];
  readonly recommendationKey?: string;
  readonly ownerIds: readonly string[];
  readonly ownerRoles: readonly string[];
  readonly requiredOwnerRoles: readonly string[];
  readonly reviewerIds: readonly string[];
  readonly reviewerRoles: readonly string[];
  readonly requiredReviewerRoles: readonly string[];
  readonly requiredReviewerQuorum?: Readonly<Record<string, number>>;
  readonly routing: QuestionRoutingExplanation;
  readonly assignmentHistory: readonly QuestionAssignmentHistoryEntry[];
  readonly status: string;
  readonly decisionId?: string;
  readonly responses: readonly QuestionResponse[];
  readonly reviews: readonly QuestionReview[];
  readonly comments: readonly QuestionComment[];
  readonly approvalOverride?: QuestionApprovalOverride;
  readonly acceptedResponseId?: string;
  readonly scope: Readonly<Record<string, string>>;
  readonly version: number;
  readonly inboxReasons: readonly string[];
  readonly canAccept: boolean;
  readonly reviewRoles: readonly string[];
  readonly canReassign: boolean;
  readonly canOverrideApproval: boolean;
  readonly canRequestClarification: boolean;
  readonly canReopen: boolean;
  readonly editableResponseIds: readonly string[];
  readonly editableCommentIds: readonly string[];
  readonly approvalStatus: QuestionApprovalStatus;
  readonly dueStatus: "overdue" | "due_soon" | "scheduled" | "none";
}

export interface QuestionAudienceView {
  readonly questionId: string;
  readonly questionVersion: number;
  readonly role: string;
  readonly mode: "explain" | "rewrite";
  readonly source: {
    readonly title: string;
    readonly context: string;
    readonly whyItMatters: string;
  };
  readonly presentation: {
    readonly title: string;
    readonly context: string;
    readonly whyItMatters: string;
    readonly focusAreas: readonly string[];
    readonly reviewPrompt: string;
  };
  readonly guardrails: {
    readonly derivedOnly: true;
    readonly sourceFieldsUnchanged: true;
    readonly humanApprovalRequired: true;
  };
}

export interface QuestionDecisionDigest {
  readonly id: string;
  readonly category: string;
  readonly scope: Readonly<Record<string, string>>;
  readonly questionCount: number;
  readonly remainingQuestionCount: number;
  readonly earliestDueAt?: string;
  readonly groupingReasons: readonly string[];
  readonly questions: readonly {
    readonly id: string;
    readonly title: string;
    readonly status: string;
    readonly dueAt?: string;
    readonly dueStatus: Question["dueStatus"];
    readonly canAccept: boolean;
  }[];
  readonly humanApprovalRequired: true;
  readonly batchAcceptanceAvailable: false;
}

export type InboxFilterKey = "status" | "risk" | "category" | "role" | "due";
export type InboxFilters = Partial<Record<InboxFilterKey, string>>;
export type DecisionFilterKey =
  | "search"
  | "status"
  | "category"
  | "ownerId"
  | "component"
  | "createdFrom"
  | "createdTo";
export type DecisionFilters = Partial<Record<DecisionFilterKey, string>> & { readonly includeHistory?: boolean };

export interface ArtifactVersion {
  readonly id: string;
  readonly version: number;
  readonly summary: string;
  readonly body: string;
  readonly status: "draft" | "in_review" | "approved" | "superseded";
  readonly createdById: string;
  readonly createdAt: string;
  readonly reviews: readonly ArtifactReview[];
  readonly requiredApprovals: number;
  readonly approvalStatus: ArtifactApprovalStatus;
  readonly reviewerAssignment?: ArtifactReviewerAssignment;
  readonly approvedById?: string;
  readonly approvalRationale?: string;
  readonly approvedAt?: string;
}

export interface ArtifactReviewerAssignment {
  readonly id: string;
  readonly reviewerIds: readonly string[];
  readonly routeSource:
    | "explicit_reviewer"
    | "retained_reviewers"
    | "scoped_ownership"
    | "project_default"
    | "decision_owner_fallback";
  readonly ownershipVersion: number;
  readonly ownershipRuleKey?: string;
  readonly sourceAssignmentId?: string;
  readonly requestedReviewerIds: readonly string[];
  readonly requestedReviewerRoles: readonly string[];
  readonly requestedReviewerTeamKeys: readonly string[];
  readonly createdAt: string;
}

export interface ArtifactReview {
  readonly id: string;
  readonly reviewerId: string;
  readonly status: "commented" | "changes_requested" | "approved";
  readonly body: string;
  readonly createdAt: string;
}

export interface ArtifactApprovalStatus {
  readonly requiredCount: number;
  readonly approvedCount: number;
  readonly remainingCount: number;
  readonly status: "pending" | "blocked" | "satisfied";
  readonly satisfied: boolean;
  readonly reviewerIds: readonly string[];
}

export interface Artifact {
  readonly id: string;
  readonly title: string;
  readonly type: "prd" | "adr" | "api_contract" | "test_plan";
  readonly scope: Readonly<Record<string, string>>;
  readonly reviewerIds: readonly string[];
  readonly currentVersionId: string;
  readonly approvedVersionId?: string;
  readonly versions: readonly ArtifactVersion[];
}

export interface ArtifactDiffLine {
  readonly kind: "unchanged" | "added" | "removed";
  readonly text: string;
  readonly oldLineNumber?: number;
  readonly newLineNumber?: number;
}

export interface ArtifactVersionDiff {
  readonly artifactId: string;
  readonly from: Pick<ArtifactVersion, "id" | "version" | "summary" | "status" | "createdById" | "createdAt">;
  readonly to: Pick<ArtifactVersion, "id" | "version" | "summary" | "status" | "createdById" | "createdAt">;
  readonly lines: readonly ArtifactDiffLine[];
  readonly counts: { readonly unchanged: number; readonly added: number; readonly removed: number };
  readonly exact: boolean;
  readonly truncated: boolean;
  readonly totalLines: number;
}

export interface Notification {
  readonly id: string;
  readonly projectId: string;
  readonly recipientId: string;
  readonly type:
    | "question_assigned"
    | "question_blocking_escalation"
    | "question_response"
    | "question_comment"
    | "question_review"
    | "question_accepted"
    | "decision_lifecycle"
    | "assumption_expired"
    | "artifact_review_requested"
    | "artifact_review_feedback"
    | "artifact_approved";
  readonly title: string;
  readonly body: string;
  readonly targetType:
    | "question"
    | "response"
    | "comment"
    | "review"
    | "decision"
    | "assumption"
    | "artifact"
    | "artifact_version";
  readonly targetId: string;
  readonly createdAt: string;
  readonly readAt?: string;
}

export type NotificationDeliveryPreference = "immediate" | "digest" | "muted";

export interface NotificationPreference {
  readonly channel: "email";
  readonly preference: NotificationDeliveryPreference;
  readonly updatedAt: string;
}

export interface Decision {
  readonly id: string;
  readonly questionId?: string;
  readonly answer: string;
  readonly rationale: string;
  readonly category: string;
  readonly scope: Readonly<Record<string, string>>;
  readonly ownerId: string;
  readonly status: "active" | "superseded" | "expired" | "revoked";
  readonly createdAt: string;
  readonly reviewAt: string;
  readonly lifecycleRationale?: string;
  readonly lifecycleChangedById?: string;
  readonly lifecycleChangedAt?: string;
  readonly replacementDecisionId?: string;
  readonly version: number;
}

export interface DecisionLifecycleImpact {
  readonly artifactIds: readonly string[];
  readonly artifactVersionIds: readonly string[];
  readonly assumptionIds: readonly string[];
  readonly questionIds: readonly string[];
  readonly contextSnapshotIds: readonly string[];
  readonly runIds: readonly string[];
  readonly workItems: readonly string[];
  readonly branches: readonly string[];
  readonly repositories: readonly string[];
  readonly links: readonly {
    readonly sourceId: string;
    readonly type: string;
    readonly url: string;
    readonly depth: number;
  }[];
  readonly nodes: readonly {
    readonly id: string;
    readonly type:
      | "decision"
      | "question"
      | "artifact"
      | "artifact_version"
      | "assumption"
      | "context_snapshot"
      | "run";
    readonly label: string;
    readonly depth: number;
    readonly path: readonly string[];
    readonly status?: string;
  }[];
  readonly edges: readonly { readonly fromId: string; readonly toId: string; readonly relation: string }[];
  readonly maxDepthReached: number;
  readonly truncated: boolean;
}

export interface DecisionConflict {
  readonly id: string;
  readonly category: string;
  readonly confidence: "high" | "medium";
  readonly scopeRelation: "exact" | "ancestor_descendant" | "partial";
  readonly overlappingFields: readonly string[];
  readonly signals: readonly string[];
  readonly left: Pick<Decision, "id" | "answer" | "rationale" | "scope" | "ownerId" | "createdAt" | "version">;
  readonly right: Pick<Decision, "id" | "answer" | "rationale" | "scope" | "ownerId" | "createdAt" | "version">;
  readonly advisory: true;
  readonly humanResolutionRequired: true;
}

export interface Assumption {
  readonly id: string;
  readonly runId?: string;
  readonly statement: string;
  readonly rationale: string;
  readonly category: string;
  readonly risk: "low" | "medium" | "high" | "protected";
  readonly confidence: "low" | "medium" | "high";
  readonly reversible: boolean;
  readonly reversalCost: string;
  readonly scope: Readonly<Record<string, string>>;
  readonly sourceLinks: readonly string[];
  readonly status: "active" | "confirmed" | "rejected" | "expired" | "superseded";
  readonly createdById: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly resolvedById?: string;
  readonly resolutionRationale?: string;
  readonly confirmedDecisionId?: string;
  readonly version: number;
}

export interface AgentRun {
  readonly id: string;
  readonly agentId: string;
  readonly client: string;
  readonly capability: string;
  readonly continuationMode: "manual" | "automatic";
  readonly taskSummary: string;
  readonly scope: Readonly<Record<string, string>>;
  readonly status: "running" | "waiting_for_human" | "completed" | "failed" | "cancelled";
  readonly contextSnapshotIds: readonly string[];
  readonly questionIds: readonly string[];
  readonly artifactVersionIds: readonly string[];
  readonly assumptionIds: readonly string[];
  readonly resultLinks: readonly string[];
  readonly startedAt: string;
  readonly updatedAt: string;
  readonly endedAt?: string;
  readonly summary?: string;
  readonly continuesRunId?: string;
  readonly version: number;
}

export type AgentClient = "codex" | "claude_code" | "cursor" | "copilot" | "custom" | "unknown";
export type AnalyticsFilterKey = "client" | "startedFrom" | "startedTo";
export type AnalyticsFilters = Partial<Record<AnalyticsFilterKey, string>>;

export interface ProjectAnalytics {
  readonly projectId: string;
  readonly generatedAt: string;
  readonly cohort: {
    readonly runCount: number;
    readonly client?: AgentClient;
    readonly startedFrom?: string;
    readonly startedTo?: string;
  };
  readonly activity: {
    readonly contextRetrievals: number;
    readonly questionSubmissions: number;
    readonly questionsCreated: number;
    readonly questionsReused: number;
    readonly questionsRoutedOnCreation: number;
    readonly responsesProposed: number;
    readonly decisionsAccepted: number;
    readonly decisionReuseOccurrences: number;
    readonly assumptionsRecorded: number;
    readonly assumptionsResolved: number;
    readonly specificationVersionsPublished: number;
    readonly specificationVersionsApproved: number;
  };
  readonly outcomes: {
    readonly runsWithContextRate: number;
    readonly questionReuseRate: number;
    readonly firstAssignmentRoutingRate: number;
    readonly decisionAcceptanceRate: number;
    readonly acceptedDecisionReuseCount: number;
    readonly assumptionResolutionRate: number;
    readonly assumptionStatusCounts: Readonly<Record<Assumption["status"], number>>;
    readonly specificationApprovalRate: number;
    readonly medianQuestionResolutionMs?: number;
    readonly medianSpecificationApprovalMs?: number;
  };
  readonly guardrails: {
    readonly questionsPerRun: number;
    readonly blockingQuestions: number;
    readonly unroutedBlockingQuestions: number;
    readonly contextItemsReturned: number;
    readonly contextItemsPerRetrieval: number;
  };
  readonly byClient: readonly {
    readonly client: AgentClient;
    readonly runCount: number;
    readonly contextRetrievals: number;
    readonly questionSubmissions: number;
    readonly questionsReused: number;
    readonly decisionsAccepted: number;
    readonly decisionReuseOccurrences: number;
    readonly assumptionsRecorded: number;
  }[];
  readonly privacy: {
    readonly derivedFrom: readonly string[];
    readonly excluded: readonly string[];
  };
}

export interface ProjectSupport {
  readonly projectId: string;
  readonly generatedAt: string;
  readonly routing: {
    readonly unroutedQuestions: readonly {
      readonly id: string;
      readonly title: string;
      readonly category: string;
      readonly risk: Question["risk"];
      readonly blocking: boolean;
      readonly status: string;
      readonly ownerIds: readonly string[];
      readonly ownerRoles: readonly string[];
      readonly createdAt: string;
    }[];
  };
  readonly decisions: {
    readonly overdueProtected: readonly {
      readonly id: string;
      readonly questionId: string;
      readonly category: string;
      readonly ownerId: string;
      readonly status: string;
      readonly reviewAt: string;
    }[];
  };
  readonly assumptions: {
    readonly expiring: readonly {
      readonly id: string;
      readonly category: string;
      readonly risk: string;
      readonly confidence: string;
      readonly expiresAt: string;
      readonly overdue: boolean;
      readonly createdById: string;
      readonly runId?: string;
    }[];
  };
  readonly runs: {
    readonly blocked: readonly {
      readonly id: string;
      readonly client: string;
      readonly capability: string;
      readonly status: string;
      readonly remainingBlockingQuestionCount: number;
      readonly startedAt: string;
      readonly updatedAt: string;
    }[];
  };
  readonly delivery: {
    readonly pendingCount: number;
    readonly failedCount: number;
    readonly providerFeedbackCount: number;
    readonly providerFeedback: readonly {
      readonly deliveryId: string;
      readonly channel: string;
      readonly provider: string;
      readonly type: string;
      readonly receivedAt: string;
    }[];
    readonly deadLetterEvents: readonly {
      readonly id: string;
      readonly type: string;
      readonly attempts: number;
      readonly createdAt: string;
      readonly availableAt: string;
      readonly hasError: boolean;
    }[];
  };
  readonly adapters: {
    readonly items: readonly {
      readonly client: string;
      readonly runCount: number;
      readonly capabilities: readonly string[];
      readonly lastObservedAt?: string;
      readonly lastSuccessfulMcpRunAt?: string;
    }[];
    readonly mcpDiagnostics: "observed_from_runs" | "observed_from_doctor" | "not_reported";
    readonly note: string;
  };
  readonly diagnostics: readonly {
    readonly client: string;
    readonly status: "pass" | "fail";
    readonly capabilities: readonly string[];
    readonly mcpStatus: "ready" | "failed" | "not_configured";
    readonly checks: readonly {
      readonly name: string;
      readonly status: "pass" | "fail";
    }[];
    readonly checkCount: number;
    readonly passedCheckCount: number;
    readonly failingCheckNames: readonly string[];
    readonly observedAt: string;
    readonly history: readonly {
      readonly status: "pass" | "fail";
      readonly mcpStatus: "ready" | "failed" | "not_configured";
      readonly checkCount: number;
      readonly passedCheckCount: number;
      readonly failingCheckNames: readonly string[];
      readonly observedAt: string;
    }[];
    readonly trend: {
      readonly direction: "improving" | "degrading" | "stable" | "insufficient_data";
      readonly observationCount: number;
      readonly healthyObservationCount: number;
      readonly lastChangedAt?: string;
    };
  }[];
}

export interface AuditRecord {
  readonly id: string;
  readonly scope: "organization" | "project";
  readonly correlationId: string;
  readonly organizationId: string;
  readonly projectId?: string;
  readonly actorId: string;
  readonly actorType: string;
  readonly action: string;
  readonly subjectType: string;
  readonly subjectId: string;
  readonly source?: "web" | "api" | "cli" | "mcp" | "application" | "worker" | "integration";
  readonly reason?: string;
  readonly policyVersion?: number;
  readonly policyRuleKey?: string;
  readonly assignmentId?: string;
  readonly ownerRouteSource?: string;
  readonly reviewerRouteSource?: string;
  readonly beforeVersion?: number;
  readonly afterVersion?: number;
  readonly createdAt: string;
}

export interface AuditPage {
  readonly items: readonly AuditRecord[];
  readonly offset: number;
  readonly limit: number;
  readonly totalMatching: number;
  readonly nextOffset?: number;
}

export type AuditFilterKey =
  | "action"
  | "actorId"
  | "source"
  | "subjectType"
  | "subjectId"
  | "correlationId"
  | "createdFrom"
  | "createdTo";
export type AuditFilters = Partial<Record<AuditFilterKey, string>>;

export type View =
  | "inbox"
  | "questions"
  | "specifications"
  | "notifications"
  | "decisions"
  | "assumptions"
  | "runs"
  | "guide"
  | "repositories"
  | "ownership"
  | "policy"
  | "organization"
  | "analytics"
  | "audit"
  | "support";

export interface NavigationItem {
  readonly view: View;
  readonly label: string;
  readonly icon: BridgeIconName;
  readonly access?: "project-admin" | "organization-admin";
}
