import type {
  AdapterDiagnostic,
  AgentRun,
  Artifact,
  Assumption,
  AuditEvent,
  ContextSnapshot,
  Decision,
  DirectoryGroup,
  DirectoryGroupMember,
  GithubIssueWorkItem,
  GithubPullRequestContext,
  Notification,
  NotificationPreference,
  Organization,
  OrganizationAuditEvent,
  OrganizationMembership,
  OutboxDelivery,
  OutboxEvent,
  Principal,
  PrincipalIdentity,
  Project,
  ProjectMembership,
  ProjectOwnershipConfiguration,
  ProjectPolicyConfiguration,
  Question,
  RepositoryRecord,
  ServiceCredential,
  ServiceTokenResolution,
} from "@bridge/domain";

export interface RepositoryTransactionContext {
  readonly organizationId?: string;
  readonly maintenance?: boolean;
}

export interface QuestionMatchCandidateQuery {
  readonly title: string;
  readonly context: string;
}

export interface IdentityRepository {
  getOrganizationByExternalId(externalIdentityProviderId: string): Promise<Organization | undefined>;
  listOrganizations(): Promise<readonly Organization[]>;
  saveOrganization(organization: Organization): Promise<void>;
  getPrincipalIdentityByOidc(issuer: string, subject: string): Promise<PrincipalIdentity | undefined>;
  getPrincipalIdentity(principalId: string): Promise<PrincipalIdentity | undefined>;
  savePrincipalIdentity(identity: PrincipalIdentity): Promise<void>;
  getServiceCredential(serviceCredentialId: string): Promise<ServiceCredential | undefined>;
  getServiceCredentialByTokenHash(tokenHash: string): Promise<ServiceCredential | undefined>;
  listServiceCredentials(organizationId: string): Promise<readonly ServiceCredential[]>;
  saveServiceCredential(credential: ServiceCredential): Promise<void>;
  revokeServiceCredential(credential: ServiceCredential, expectedVersion?: number): Promise<boolean>;
  rotateServiceCredential(credential: ServiceCredential, expectedVersion?: number): Promise<boolean>;
  getOrganizationMembership(organizationId: string, principalId: string): Promise<OrganizationMembership | undefined>;
  listOrganizationMemberships(organizationId: string): Promise<readonly OrganizationMembership[]>;
  saveOrganizationMembership(membership: OrganizationMembership, expectedVersion?: number): Promise<boolean>;
  getDirectoryGroup(groupId: string): Promise<DirectoryGroup | undefined>;
  listDirectoryGroups(organizationId: string): Promise<readonly DirectoryGroup[]>;
  saveDirectoryGroup(group: DirectoryGroup, expectedVersion?: number): Promise<boolean>;
  listDirectoryGroupMembers(groupId: string): Promise<readonly DirectoryGroupMember[]>;
  listDirectoryGroupMembersForPrincipal(
    organizationId: string,
    principalId: string,
  ): Promise<readonly DirectoryGroupMember[]>;
  saveDirectoryGroupMember(member: DirectoryGroupMember, expectedVersion?: number): Promise<boolean>;
  listProjectMemberships(organizationId: string, principalId: string): Promise<readonly ProjectMembership[]>;
  saveProjectMembership(membership: ProjectMembership, expectedVersion?: number): Promise<boolean>;
  resolveOidcPrincipal(identity: {
    readonly issuer: string;
    readonly subject: string;
    readonly organizationExternalId: string;
  }): Promise<Principal | undefined>;
  resolveServiceToken(tokenHash: string): Promise<ServiceTokenResolution | undefined>;
  listOrganizationPrincipals(organizationId: string): Promise<readonly Principal[]>;
}

export interface ProjectRepository {
  getProject(projectId: string): Promise<Project | undefined>;
  listProjects(organizationId: string): Promise<readonly Project[]>;
  saveProject(project: Project): Promise<void>;
  getRepositoryRecord(repositoryId: string): Promise<RepositoryRecord | undefined>;
  listProjectRepositories(projectId: string): Promise<readonly RepositoryRecord[]>;
  saveRepositoryRecord(repository: RepositoryRecord): Promise<void>;
  getGithubPullRequest(pullRequestId: string): Promise<GithubPullRequestContext | undefined>;
  listGithubPullRequests(projectId: string): Promise<readonly GithubPullRequestContext[]>;
  saveGithubPullRequest(pullRequest: GithubPullRequestContext, expectedVersion?: number): Promise<boolean>;
  getGithubIssue(issueId: string): Promise<GithubIssueWorkItem | undefined>;
  listGithubIssues(projectId: string): Promise<readonly GithubIssueWorkItem[]>;
  saveGithubIssue(issue: GithubIssueWorkItem, expectedVersion?: number): Promise<boolean>;
  getProjectOwnershipConfiguration(projectId: string): Promise<ProjectOwnershipConfiguration | undefined>;
  saveProjectOwnershipConfiguration(
    configuration: ProjectOwnershipConfiguration,
    expectedVersion: number,
  ): Promise<boolean>;
  getProjectPolicyConfiguration(projectId: string): Promise<ProjectPolicyConfiguration | undefined>;
  saveProjectPolicyConfiguration(configuration: ProjectPolicyConfiguration, expectedVersion: number): Promise<boolean>;
}

export interface RunRepository {
  getRun(runId: string): Promise<AgentRun | undefined>;
  listRuns(projectId: string): Promise<readonly AgentRun[]>;
  saveRun(run: AgentRun): Promise<void>;
  listAdapterDiagnostics(projectId: string): Promise<readonly AdapterDiagnostic[]>;
  saveAdapterDiagnostic(diagnostic: AdapterDiagnostic): Promise<void>;
  findIdempotentRun(key: string): Promise<AgentRun | undefined>;
  getIdempotentRunRequestHash(key: string): Promise<string | undefined>;
  saveIdempotentRun(key: string, runId: string, requestHash: string): Promise<void>;
  getRunContinuationKey(runId: string): Promise<string | undefined>;
  getRunVendorSessionId(runId: string): Promise<string | undefined>;
  saveRunContinuationKey(runId: string, resumeContextKey: string, vendorSessionId?: string): Promise<void>;
}

export interface AssumptionRepository {
  getAssumption(assumptionId: string): Promise<Assumption | undefined>;
  listAssumptions(projectId: string): Promise<readonly Assumption[]>;
  saveAssumption(assumption: Assumption): Promise<void>;
  findIdempotentAssumption(key: string): Promise<Assumption | undefined>;
  getIdempotentAssumptionRequestHash(key: string): Promise<string | undefined>;
  saveIdempotentAssumption(key: string, assumptionId: string, requestHash: string): Promise<void>;
}

export interface QuestionRepository {
  getQuestion(questionId: string): Promise<Question | undefined>;
  listQuestions(projectId: string): Promise<readonly Question[]>;
  searchQuestionMatchCandidates(projectId: string, query: QuestionMatchCandidateQuery): Promise<readonly Question[]>;
  saveQuestion(question: Question): Promise<void>;
  findIdempotentQuestion(key: string): Promise<Question | undefined>;
  saveIdempotentQuestion(key: string, questionId: string, requestHash: string): Promise<void>;
  getIdempotentRequestHash(key: string): Promise<string | undefined>;
}

export interface DecisionRepository {
  getDecision(decisionId: string): Promise<Decision | undefined>;
  listDecisions(projectId: string): Promise<readonly Decision[]>;
  searchDecisions(projectId: string, search: string): Promise<readonly Decision[]>;
  saveDecision(decision: Decision): Promise<void>;
}

export interface ArtifactRepository {
  getArtifact(artifactId: string): Promise<Artifact | undefined>;
  getArtifactByVersionId(versionId: string): Promise<Artifact | undefined>;
  listArtifacts(projectId: string): Promise<readonly Artifact[]>;
  saveArtifact(artifact: Artifact): Promise<void>;
  getIdempotentArtifactVersionId(key: string): Promise<string | undefined>;
  getIdempotentArtifactRequestHash(key: string): Promise<string | undefined>;
  saveIdempotentArtifactVersion(key: string, versionId: string, requestHash: string): Promise<void>;
}

export interface ContextRepository {
  saveContextSnapshot(snapshot: ContextSnapshot): Promise<void>;
  listContextSnapshots(projectId: string): Promise<readonly ContextSnapshot[]>;
}

export interface AuditRepository {
  saveAuditEvent(event: AuditEvent): Promise<void>;
  listAuditEvents(projectId: string): Promise<readonly AuditEvent[]>;
  saveOrganizationAuditEvent(event: OrganizationAuditEvent): Promise<void>;
  listOrganizationAuditEvents(organizationId: string): Promise<readonly OrganizationAuditEvent[]>;
}

export interface NotificationRepository {
  getNotification(notificationId: string): Promise<Notification | undefined>;
  listNotifications(
    organizationId: string,
    recipientId: string,
    projectId?: string,
    unreadOnly?: boolean,
  ): Promise<readonly Notification[]>;
  saveNotification(notification: Notification): Promise<void>;
  getNotificationPreference(
    organizationId: string,
    principalId: string,
    channel: NotificationPreference["channel"],
  ): Promise<NotificationPreference | undefined>;
  listNotificationPreferences(organizationId: string, principalId: string): Promise<readonly NotificationPreference[]>;
  saveNotificationPreference(preference: NotificationPreference): Promise<void>;
}

export interface OutboxRepository {
  listOutboxEvents(projectId?: string): Promise<readonly OutboxEvent[]>;
  getOutboxEvent(eventId: string): Promise<OutboxEvent | undefined>;
  saveOutboxEvent(event: OutboxEvent): Promise<void>;
  listOutboxDeliveries(projectId: string): Promise<readonly OutboxDelivery[]>;
  listOutboxDeliveriesByProviderMessageId(
    projectId: string,
    channel: OutboxDelivery["channel"],
    providerMessageId: string,
  ): Promise<readonly OutboxDelivery[]>;
  getOutboxDelivery(eventId: string, channel: OutboxDelivery["channel"]): Promise<OutboxDelivery | undefined>;
  saveOutboxDelivery(delivery: OutboxDelivery): Promise<void>;
  claimOutboxEvents(now: string, limit: number): Promise<readonly OutboxEvent[]>;
  completeOutboxEvent(eventId: string, processedAt: string): Promise<void>;
  failOutboxEvent(eventId: string, lastError: string, availableAt: string, deadLetter: boolean): Promise<void>;
}

// A transaction supplies all capabilities on the same scoped repository.
export interface BridgeRepository
  extends IdentityRepository,
    ProjectRepository,
    RunRepository,
    AssumptionRepository,
    QuestionRepository,
    DecisionRepository,
    ArtifactRepository,
    ContextRepository,
    AuditRepository,
    NotificationRepository,
    OutboxRepository {
  checkHealth(): Promise<{ readonly backend: string }>;
  transaction<T>(
    work: (repository: BridgeRepository) => Promise<T>,
    context?: RepositoryTransactionContext,
  ): Promise<T>;
}
