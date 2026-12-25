import type {
  AuditEvent,
  Notification,
  NotificationQuestionContext,
  Principal,
  QuestionRouteSource,
  ReviewerRouteSource,
} from "@bridge/domain";
import type { BridgeSecretContentType } from "@bridge/observability";
import type { AuditRepository, BridgeRepository } from "../ports/repository.js";

export interface AuditMetadata {
  readonly beforeVersion?: number;
  readonly afterVersion?: number;
  readonly policyRuleKey?: string;
  readonly assignmentId?: string;
  readonly ownerRouteSource?: QuestionRouteSource;
  readonly reviewerRouteSource?: ReviewerRouteSource;
}

export interface NotificationDraft {
  readonly type: Notification["type"];
  readonly title: string;
  readonly body: string;
  readonly targetType: Notification["targetType"];
  readonly targetId: string;
  readonly recipientRoles?: readonly string[];
  readonly questionContext?: NotificationQuestionContext;
}

export interface QuestionWorkflowEffects {
  now(): Date;
  id(): string;
  assertSecretSafe(contentType: BridgeSecretContentType, value: unknown): void;
  audit(
    repository: AuditRepository,
    principal: Principal,
    projectId: string,
    action: string,
    subjectType: AuditEvent["subjectType"],
    subjectId: string,
    createdAt: string,
    policyVersion?: number,
    reason?: string,
    metadata?: AuditMetadata,
  ): Promise<void>;
  notify(
    repository: BridgeRepository,
    principal: Principal,
    projectId: string,
    recipientIds: readonly string[],
    draft: NotificationDraft,
  ): Promise<void>;
}
