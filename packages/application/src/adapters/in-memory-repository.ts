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
import { type BridgeMetrics, currentCorrelationId, runWithCorrelationContextIfAbsent } from "@bridge/observability";
import type {
  BridgeRepository,
  QuestionMatchCandidateQuery,
  RepositoryTransactionContext,
} from "../ports/repository.js";

interface IdempotencyRecord {
  readonly questionId: string;
  readonly requestHash: string;
}

interface ArtifactIdempotencyRecord {
  readonly versionId: string;
  readonly requestHash: string;
}

interface RunIdempotencyRecord {
  readonly runId: string;
  readonly requestHash: string;
}

interface AssumptionIdempotencyRecord {
  readonly assumptionId: string;
  readonly requestHash: string;
}

export class InMemoryBridgeRepository implements BridgeRepository {
  private readonly organizations = new Map<string, Organization>();
  private readonly principalIdentities = new Map<string, PrincipalIdentity>();
  private readonly serviceCredentials = new Map<string, ServiceCredential>();
  private readonly organizationMemberships = new Map<string, OrganizationMembership>();
  private readonly directoryGroups = new Map<string, DirectoryGroup>();
  private readonly directoryGroupMembers = new Map<string, DirectoryGroupMember>();
  private readonly projectMemberships = new Map<string, ProjectMembership>();
  private readonly projects = new Map<string, Project>();
  private readonly repositoryRecords = new Map<string, RepositoryRecord>();
  private readonly githubPullRequests = new Map<string, GithubPullRequestContext>();
  private readonly githubIssues = new Map<string, GithubIssueWorkItem>();
  private readonly projectOwnershipConfigurations = new Map<string, ProjectOwnershipConfiguration>();
  private readonly projectPolicyConfigurations = new Map<string, ProjectPolicyConfiguration>();
  private readonly runs = new Map<string, AgentRun>();
  private readonly adapterDiagnostics = new Map<string, AdapterDiagnostic>();
  private readonly assumptions = new Map<string, Assumption>();
  private readonly questions = new Map<string, Question>();
  private readonly decisions = new Map<string, Decision>();
  private readonly artifacts = new Map<string, Artifact>();
  private readonly contextSnapshots = new Map<string, ContextSnapshot>();
  private readonly auditEvents = new Map<string, AuditEvent>();
  private readonly organizationAuditEvents = new Map<string, OrganizationAuditEvent>();
  private readonly notifications = new Map<string, Notification>();
  private readonly notificationPreferences = new Map<string, NotificationPreference>();
  private readonly outboxEvents = new Map<string, OutboxEvent>();
  private readonly outboxDeliveries = new Map<string, OutboxDelivery>();
  private readonly idempotency = new Map<string, IdempotencyRecord>();
  private readonly artifactIdempotency = new Map<string, ArtifactIdempotencyRecord>();
  private readonly runIdempotency = new Map<string, RunIdempotencyRecord>();
  private readonly assumptionIdempotency = new Map<string, AssumptionIdempotencyRecord>();
  private readonly runContinuationKeys = new Map<string, string>();
  private readonly runVendorSessionIds = new Map<string, string>();
  private transactionTail: Promise<void> = Promise.resolve();

  constructor(
    private readonly metrics?: BridgeMetrics,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async checkHealth(): Promise<{ readonly backend: string }> {
    return { backend: "memory" };
  }

  async transaction<T>(
    work: (repository: BridgeRepository) => Promise<T>,
    _context?: RepositoryTransactionContext,
  ): Promise<T> {
    if (!currentCorrelationId()) {
      return runWithCorrelationContextIfAbsent("application", () => this.transaction(work));
    }
    const startedAt = performance.now();
    let outcome: "success" | "error" = "success";
    let release!: () => void;
    const previous = this.transactionTail;
    this.transactionTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

    const snapshot = {
      organizations: new Map(this.organizations),
      principalIdentities: new Map(this.principalIdentities),
      serviceCredentials: new Map(this.serviceCredentials),
      organizationMemberships: new Map(this.organizationMemberships),
      directoryGroups: new Map(this.directoryGroups),
      directoryGroupMembers: new Map(this.directoryGroupMembers),
      projectMemberships: new Map(this.projectMemberships),
      projects: new Map(this.projects),
      repositoryRecords: new Map(this.repositoryRecords),
      githubPullRequests: new Map(this.githubPullRequests),
      githubIssues: new Map(this.githubIssues),
      projectOwnershipConfigurations: new Map(this.projectOwnershipConfigurations),
      projectPolicyConfigurations: new Map(this.projectPolicyConfigurations),
      runs: new Map(this.runs),
      adapterDiagnostics: new Map(this.adapterDiagnostics),
      assumptions: new Map(this.assumptions),
      questions: new Map(this.questions),
      decisions: new Map(this.decisions),
      artifacts: new Map(this.artifacts),
      contextSnapshots: new Map(this.contextSnapshots),
      auditEvents: new Map(this.auditEvents),
      organizationAuditEvents: new Map(this.organizationAuditEvents),
      notifications: new Map(this.notifications),
      notificationPreferences: new Map(this.notificationPreferences),
      outboxEvents: new Map(this.outboxEvents),
      outboxDeliveries: new Map(this.outboxDeliveries),
      idempotency: new Map(this.idempotency),
      artifactIdempotency: new Map(this.artifactIdempotency),
      runIdempotency: new Map(this.runIdempotency),
      assumptionIdempotency: new Map(this.assumptionIdempotency),
      runContinuationKeys: new Map(this.runContinuationKeys),
      runVendorSessionIds: new Map(this.runVendorSessionIds),
    };

    try {
      return await work(this);
    } catch (error) {
      outcome = "error";
      this.restoreMap(this.organizations, snapshot.organizations);
      this.restoreMap(this.principalIdentities, snapshot.principalIdentities);
      this.restoreMap(this.serviceCredentials, snapshot.serviceCredentials);
      this.restoreMap(this.organizationMemberships, snapshot.organizationMemberships);
      this.restoreMap(this.directoryGroups, snapshot.directoryGroups);
      this.restoreMap(this.directoryGroupMembers, snapshot.directoryGroupMembers);
      this.restoreMap(this.projectMemberships, snapshot.projectMemberships);
      this.restoreMap(this.projects, snapshot.projects);
      this.restoreMap(this.repositoryRecords, snapshot.repositoryRecords);
      this.restoreMap(this.githubPullRequests, snapshot.githubPullRequests);
      this.restoreMap(this.githubIssues, snapshot.githubIssues);
      this.restoreMap(this.projectOwnershipConfigurations, snapshot.projectOwnershipConfigurations);
      this.restoreMap(this.projectPolicyConfigurations, snapshot.projectPolicyConfigurations);
      this.restoreMap(this.runs, snapshot.runs);
      this.restoreMap(this.adapterDiagnostics, snapshot.adapterDiagnostics);
      this.restoreMap(this.assumptions, snapshot.assumptions);
      this.restoreMap(this.questions, snapshot.questions);
      this.restoreMap(this.decisions, snapshot.decisions);
      this.restoreMap(this.artifacts, snapshot.artifacts);
      this.restoreMap(this.contextSnapshots, snapshot.contextSnapshots);
      this.restoreMap(this.auditEvents, snapshot.auditEvents);
      this.restoreMap(this.organizationAuditEvents, snapshot.organizationAuditEvents);
      this.restoreMap(this.notifications, snapshot.notifications);
      this.restoreMap(this.notificationPreferences, snapshot.notificationPreferences);
      this.restoreMap(this.outboxEvents, snapshot.outboxEvents);
      this.restoreMap(this.outboxDeliveries, snapshot.outboxDeliveries);
      this.restoreMap(this.idempotency, snapshot.idempotency);
      this.restoreMap(this.artifactIdempotency, snapshot.artifactIdempotency);
      this.restoreMap(this.runIdempotency, snapshot.runIdempotency);
      this.restoreMap(this.assumptionIdempotency, snapshot.assumptionIdempotency);
      this.restoreMap(this.runContinuationKeys, snapshot.runContinuationKeys);
      this.restoreMap(this.runVendorSessionIds, snapshot.runVendorSessionIds);
      throw error;
    } finally {
      release();
      this.metrics?.recordDatabaseTransaction({
        backend: "memory",
        outcome,
        durationMs: Math.max(0, performance.now() - startedAt),
      });
    }
  }

  private restoreMap<Key, Value>(target: Map<Key, Value>, source: Map<Key, Value>): void {
    target.clear();
    for (const [key, value] of source) target.set(key, value);
  }

  async getOrganizationByExternalId(externalIdentityProviderId: string): Promise<Organization | undefined> {
    return [...this.organizations.values()].find(
      (organization) => organization.externalIdentityProviderId === externalIdentityProviderId,
    );
  }

  async listOrganizations(): Promise<readonly Organization[]> {
    return [...this.organizations.values()].sort((left, right) => left.id.localeCompare(right.id));
  }

  async saveOrganization(organization: Organization): Promise<void> {
    this.organizations.set(organization.id, organization);
  }

  async getPrincipalIdentityByOidc(issuer: string, subject: string): Promise<PrincipalIdentity | undefined> {
    return [...this.principalIdentities.values()].find(
      (identity) => identity.oidcIssuer === issuer && identity.oidcSubject === subject,
    );
  }

  async getPrincipalIdentity(principalId: string): Promise<PrincipalIdentity | undefined> {
    return this.principalIdentities.get(principalId);
  }

  async savePrincipalIdentity(identity: PrincipalIdentity): Promise<void> {
    this.principalIdentities.set(identity.id, identity);
  }

  async getServiceCredential(serviceCredentialId: string): Promise<ServiceCredential | undefined> {
    return this.serviceCredentials.get(serviceCredentialId);
  }

  async getServiceCredentialByTokenHash(tokenHash: string): Promise<ServiceCredential | undefined> {
    return [...this.serviceCredentials.values()].find((credential) => credential.tokenHash === tokenHash);
  }

  async listServiceCredentials(organizationId: string): Promise<readonly ServiceCredential[]> {
    return [...this.serviceCredentials.values()]
      .filter((credential) => credential.organizationId === organizationId)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async saveServiceCredential(credential: ServiceCredential): Promise<void> {
    this.serviceCredentials.set(credential.id, credential);
  }

  async revokeServiceCredential(credential: ServiceCredential, expectedVersion?: number): Promise<boolean> {
    const current = this.serviceCredentials.get(credential.id);
    if (!current || (expectedVersion !== undefined && current.version !== expectedVersion)) return false;
    this.serviceCredentials.set(credential.id, credential);
    return true;
  }

  async rotateServiceCredential(credential: ServiceCredential, expectedVersion?: number): Promise<boolean> {
    const current = this.serviceCredentials.get(credential.id);
    if (!current || (expectedVersion !== undefined && current.version !== expectedVersion)) return false;
    this.serviceCredentials.set(credential.id, credential);
    return true;
  }

  async getOrganizationMembership(
    organizationId: string,
    principalId: string,
  ): Promise<OrganizationMembership | undefined> {
    return this.organizationMemberships.get(`${organizationId}:${principalId}`);
  }

  async listOrganizationMemberships(organizationId: string): Promise<readonly OrganizationMembership[]> {
    return [...this.organizationMemberships.values()]
      .filter((membership) => membership.organizationId === organizationId)
      .sort((left, right) => left.principalId.localeCompare(right.principalId));
  }

  async saveOrganizationMembership(membership: OrganizationMembership, expectedVersion?: number): Promise<boolean> {
    const key = `${membership.organizationId}:${membership.principalId}`;
    const current = this.organizationMemberships.get(key);
    if (expectedVersion !== undefined && current?.version !== expectedVersion) return false;
    this.organizationMemberships.set(key, membership);
    return true;
  }

  async getDirectoryGroup(groupId: string): Promise<DirectoryGroup | undefined> {
    return this.directoryGroups.get(groupId);
  }

  async listDirectoryGroups(organizationId: string): Promise<readonly DirectoryGroup[]> {
    return [...this.directoryGroups.values()]
      .filter((group) => group.organizationId === organizationId)
      .sort((left, right) => left.displayName.localeCompare(right.displayName) || left.id.localeCompare(right.id));
  }

  async saveDirectoryGroup(group: DirectoryGroup, expectedVersion?: number): Promise<boolean> {
    const current = this.directoryGroups.get(group.id);
    if (
      (expectedVersion === undefined && current !== undefined) ||
      (expectedVersion !== undefined && current?.version !== expectedVersion)
    )
      return false;
    this.directoryGroups.set(group.id, group);
    return true;
  }

  async listDirectoryGroupMembers(groupId: string): Promise<readonly DirectoryGroupMember[]> {
    return [...this.directoryGroupMembers.values()]
      .filter((member) => member.groupId === groupId)
      .sort((left, right) => left.externalSubject.localeCompare(right.externalSubject));
  }

  async listDirectoryGroupMembersForPrincipal(
    organizationId: string,
    principalId: string,
  ): Promise<readonly DirectoryGroupMember[]> {
    return [...this.directoryGroupMembers.values()]
      .filter((member) => member.organizationId === organizationId && member.principalId === principalId)
      .sort((left, right) => left.groupId.localeCompare(right.groupId));
  }

  async saveDirectoryGroupMember(member: DirectoryGroupMember, expectedVersion?: number): Promise<boolean> {
    const current = this.directoryGroupMembers.get(member.id);
    if (
      (expectedVersion === undefined && current !== undefined) ||
      (expectedVersion !== undefined && current?.version !== expectedVersion)
    )
      return false;
    this.directoryGroupMembers.set(member.id, member);
    return true;
  }

  async listProjectMemberships(organizationId: string, principalId: string): Promise<readonly ProjectMembership[]> {
    return [...this.projectMemberships.values()].filter(
      (membership) => membership.organizationId === organizationId && membership.principalId === principalId,
    );
  }

  async saveProjectMembership(membership: ProjectMembership, expectedVersion?: number): Promise<boolean> {
    const key = `${membership.organizationId}:${membership.projectId}:${membership.principalId}`;
    const current = this.projectMemberships.get(key);
    if (expectedVersion !== undefined && current?.version !== expectedVersion) return false;
    this.projectMemberships.set(key, membership);
    return true;
  }

  async resolveOidcPrincipal(identity: {
    readonly issuer: string;
    readonly subject: string;
    readonly organizationExternalId: string;
  }): Promise<Principal | undefined> {
    const principalIdentity = await this.getPrincipalIdentityByOidc(identity.issuer, identity.subject);
    const organization = await this.getOrganizationByExternalId(identity.organizationExternalId);
    if (!principalIdentity || !organization) return undefined;
    const organizationMembership = await this.getOrganizationMembership(organization.id, principalIdentity.id);
    if (!organizationMembership || organizationMembership.status !== "active") return undefined;
    const projectMemberships = (await this.listProjectMemberships(organization.id, principalIdentity.id)).filter(
      (membership) => membership.status === "active",
    );
    return {
      id: principalIdentity.id,
      type: principalIdentity.type,
      organizationId: organization.id,
      projectIds: projectMemberships.map((membership) => membership.projectId),
      allProjects: organizationMembership.allProjects,
      roles: organizationMembership.roles,
      projectRoles: Object.fromEntries(
        projectMemberships.map((membership) => [membership.projectId, membership.roles]),
      ),
      displayName: principalIdentity.displayName,
    };
  }

  async resolveServiceToken(tokenHash: string): Promise<ServiceTokenResolution | undefined> {
    const credential = await this.getServiceCredentialByTokenHash(tokenHash);
    const expiresAt = credential ? Date.parse(credential.expiresAt) : Number.NaN;
    if (!credential || credential.revokedAt || !Number.isFinite(expiresAt) || expiresAt <= this.now().getTime())
      return undefined;
    const principalIdentity = await this.getPrincipalIdentity(credential.principalId);
    const organizationMembership = principalIdentity
      ? await this.getOrganizationMembership(credential.organizationId, principalIdentity.id)
      : undefined;
    if (
      !principalIdentity ||
      principalIdentity.type === "human" ||
      !organizationMembership ||
      organizationMembership.status !== "active"
    )
      return undefined;
    const projectMemberships = (
      await this.listProjectMemberships(credential.organizationId, principalIdentity.id)
    ).filter((membership) => membership.status === "active");
    return {
      credential,
      principal: {
        id: principalIdentity.id,
        type: principalIdentity.type,
        organizationId: credential.organizationId,
        projectIds: projectMemberships.map((membership) => membership.projectId),
        allProjects: organizationMembership.allProjects,
        roles: organizationMembership.roles,
        projectRoles: Object.fromEntries(
          projectMemberships.map((membership) => [membership.projectId, membership.roles]),
        ),
        displayName: principalIdentity.displayName,
      },
    };
  }

  async listOrganizationPrincipals(organizationId: string): Promise<readonly Principal[]> {
    const principals: Principal[] = [];
    for (const membership of this.organizationMemberships.values()) {
      if (membership.organizationId !== organizationId || membership.status !== "active") continue;
      const identity = this.principalIdentities.get(membership.principalId);
      if (!identity) continue;
      const projectMemberships = (await this.listProjectMemberships(organizationId, identity.id)).filter(
        (projectMembership) => projectMembership.status === "active",
      );
      principals.push({
        id: identity.id,
        type: identity.type,
        organizationId,
        projectIds: projectMemberships.map((projectMembership) => projectMembership.projectId),
        allProjects: membership.allProjects,
        roles: membership.roles,
        projectRoles: Object.fromEntries(
          projectMemberships.map((projectMembership) => [projectMembership.projectId, projectMembership.roles]),
        ),
        displayName: identity.displayName,
      });
    }
    return principals.sort((left, right) => left.displayName.localeCompare(right.displayName));
  }

  async getProject(projectId: string): Promise<Project | undefined> {
    return this.projects.get(projectId);
  }

  async listProjects(organizationId: string): Promise<readonly Project[]> {
    return [...this.projects.values()]
      .filter((project) => project.organizationId === organizationId)
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async saveProject(project: Project): Promise<void> {
    this.projects.set(project.id, project);
  }

  async getRepositoryRecord(repositoryId: string): Promise<RepositoryRecord | undefined> {
    return this.repositoryRecords.get(repositoryId);
  }

  async listProjectRepositories(projectId: string): Promise<readonly RepositoryRecord[]> {
    return [...this.repositoryRecords.values()]
      .filter((repository) => repository.projectId === projectId)
      .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
  }

  async saveRepositoryRecord(repository: RepositoryRecord): Promise<void> {
    this.repositoryRecords.set(repository.id, repository);
  }

  async getGithubPullRequest(pullRequestId: string): Promise<GithubPullRequestContext | undefined> {
    return this.githubPullRequests.get(pullRequestId);
  }

  async listGithubPullRequests(projectId: string): Promise<readonly GithubPullRequestContext[]> {
    return [...this.githubPullRequests.values()]
      .filter((pullRequest) => pullRequest.projectId === projectId)
      .sort(
        (left, right) => right.sourceUpdatedAt.localeCompare(left.sourceUpdatedAt) || left.id.localeCompare(right.id),
      );
  }

  async saveGithubPullRequest(pullRequest: GithubPullRequestContext, expectedVersion?: number): Promise<boolean> {
    const current = this.githubPullRequests.get(pullRequest.id);
    if (
      (expectedVersion === undefined && current !== undefined) ||
      (expectedVersion !== undefined && current?.version !== expectedVersion)
    )
      return false;
    this.githubPullRequests.set(pullRequest.id, pullRequest);
    return true;
  }

  async getGithubIssue(issueId: string): Promise<GithubIssueWorkItem | undefined> {
    return this.githubIssues.get(issueId);
  }

  async listGithubIssues(projectId: string): Promise<readonly GithubIssueWorkItem[]> {
    return [...this.githubIssues.values()]
      .filter((issue) => issue.projectId === projectId)
      .sort(
        (left, right) => right.sourceUpdatedAt.localeCompare(left.sourceUpdatedAt) || left.id.localeCompare(right.id),
      );
  }

  async saveGithubIssue(issue: GithubIssueWorkItem, expectedVersion?: number): Promise<boolean> {
    const current = this.githubIssues.get(issue.id);
    if (
      (expectedVersion === undefined && current !== undefined) ||
      (expectedVersion !== undefined && current?.version !== expectedVersion)
    )
      return false;
    this.githubIssues.set(issue.id, issue);
    return true;
  }

  async getProjectOwnershipConfiguration(projectId: string): Promise<ProjectOwnershipConfiguration | undefined> {
    return this.projectOwnershipConfigurations.get(projectId);
  }

  async saveProjectOwnershipConfiguration(
    configuration: ProjectOwnershipConfiguration,
    expectedVersion: number,
  ): Promise<boolean> {
    const current = this.projectOwnershipConfigurations.get(configuration.projectId);
    if ((current?.version ?? 0) !== expectedVersion) return false;
    this.projectOwnershipConfigurations.set(configuration.projectId, configuration);
    return true;
  }

  async getProjectPolicyConfiguration(projectId: string): Promise<ProjectPolicyConfiguration | undefined> {
    return this.projectPolicyConfigurations.get(projectId);
  }

  async saveProjectPolicyConfiguration(
    configuration: ProjectPolicyConfiguration,
    expectedVersion: number,
  ): Promise<boolean> {
    const current = this.projectPolicyConfigurations.get(configuration.projectId);
    if ((current?.version ?? 0) !== expectedVersion) return false;
    this.projectPolicyConfigurations.set(configuration.projectId, configuration);
    return true;
  }

  async getRun(runId: string): Promise<AgentRun | undefined> {
    return this.runs.get(runId);
  }

  async listRuns(projectId: string): Promise<readonly AgentRun[]> {
    return [...this.runs.values()]
      .filter((run) => run.projectId === projectId)
      .sort((left, right) => right.startedAt.localeCompare(left.startedAt));
  }

  async saveRun(run: AgentRun): Promise<void> {
    this.runs.set(run.id, run);
  }

  async listAdapterDiagnostics(projectId: string): Promise<readonly AdapterDiagnostic[]> {
    return [...this.adapterDiagnostics.values()]
      .filter((diagnostic) => diagnostic.projectId === projectId)
      .sort((left, right) => left.client.localeCompare(right.client));
  }

  async saveAdapterDiagnostic(diagnostic: AdapterDiagnostic): Promise<void> {
    this.adapterDiagnostics.set(`${diagnostic.projectId}:${diagnostic.client}`, diagnostic);
  }

  async findIdempotentRun(key: string): Promise<AgentRun | undefined> {
    const record = this.runIdempotency.get(key);
    return record ? this.runs.get(record.runId) : undefined;
  }

  async getIdempotentRunRequestHash(key: string): Promise<string | undefined> {
    return this.runIdempotency.get(key)?.requestHash;
  }

  async saveIdempotentRun(key: string, runId: string, requestHash: string): Promise<void> {
    this.runIdempotency.set(key, { runId, requestHash });
  }

  async getRunContinuationKey(runId: string): Promise<string | undefined> {
    return this.runContinuationKeys.get(runId);
  }

  async getRunVendorSessionId(runId: string): Promise<string | undefined> {
    return this.runVendorSessionIds.get(runId);
  }

  async saveRunContinuationKey(runId: string, resumeContextKey: string, vendorSessionId?: string): Promise<void> {
    this.runContinuationKeys.set(runId, resumeContextKey);
    if (vendorSessionId) this.runVendorSessionIds.set(runId, vendorSessionId);
  }

  async getAssumption(assumptionId: string): Promise<Assumption | undefined> {
    return this.assumptions.get(assumptionId);
  }

  async listAssumptions(projectId: string): Promise<readonly Assumption[]> {
    return [...this.assumptions.values()]
      .filter((assumption) => assumption.projectId === projectId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async saveAssumption(assumption: Assumption): Promise<void> {
    this.assumptions.set(assumption.id, assumption);
  }

  async findIdempotentAssumption(key: string): Promise<Assumption | undefined> {
    const record = this.assumptionIdempotency.get(key);
    return record ? this.assumptions.get(record.assumptionId) : undefined;
  }

  async getIdempotentAssumptionRequestHash(key: string): Promise<string | undefined> {
    return this.assumptionIdempotency.get(key)?.requestHash;
  }

  async saveIdempotentAssumption(key: string, assumptionId: string, requestHash: string): Promise<void> {
    this.assumptionIdempotency.set(key, { assumptionId, requestHash });
  }

  async getQuestion(questionId: string): Promise<Question | undefined> {
    return this.questions.get(questionId);
  }

  async listQuestions(projectId: string): Promise<readonly Question[]> {
    return [...this.questions.values()]
      .filter((question) => question.projectId === projectId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async searchQuestionMatchCandidates(
    projectId: string,
    _query: QuestionMatchCandidateQuery,
  ): Promise<readonly Question[]> {
    return this.listQuestions(projectId);
  }

  async saveQuestion(question: Question): Promise<void> {
    this.questions.set(question.id, question);
  }

  async findIdempotentQuestion(key: string): Promise<Question | undefined> {
    const record = this.idempotency.get(key);
    return record ? this.questions.get(record.questionId) : undefined;
  }

  async saveIdempotentQuestion(key: string, questionId: string, requestHash: string): Promise<void> {
    this.idempotency.set(key, { questionId, requestHash });
  }

  async getIdempotentRequestHash(key: string): Promise<string | undefined> {
    return this.idempotency.get(key)?.requestHash;
  }

  async getDecision(decisionId: string): Promise<Decision | undefined> {
    return this.decisions.get(decisionId);
  }

  async listDecisions(projectId: string): Promise<readonly Decision[]> {
    return [...this.decisions.values()]
      .filter((decision) => decision.projectId === projectId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async searchDecisions(projectId: string, search: string): Promise<readonly Decision[]> {
    const tokenize = (value: string): readonly string[] => value.toLocaleLowerCase("en").match(/[\p{L}\p{N}]+/gu) ?? [];
    const searchTokens = [...new Set(tokenize(search))];
    if (searchTokens.length === 0) return [];

    return (await this.listDecisions(projectId))
      .map((decision) => {
        const answerTokens = new Set(tokenize(decision.answer));
        const rationaleTokens = new Set(tokenize(decision.rationale));
        const categoryTokens = new Set(tokenize(decision.category));
        const matches = searchTokens.every(
          (token) => answerTokens.has(token) || rationaleTokens.has(token) || categoryTokens.has(token),
        );
        const score = matches
          ? searchTokens.reduce(
              (total, token) =>
                total +
                (answerTokens.has(token) ? 4 : 0) +
                (rationaleTokens.has(token) ? 2 : 0) +
                (categoryTokens.has(token) ? 1 : 0),
              0,
            )
          : 0;
        return { decision, score };
      })
      .filter(({ score }) => score > 0)
      .sort(
        (left, right) => right.score - left.score || right.decision.createdAt.localeCompare(left.decision.createdAt),
      )
      .map(({ decision }) => decision);
  }

  async saveDecision(decision: Decision): Promise<void> {
    this.decisions.set(decision.id, decision);
  }

  async getArtifact(artifactId: string): Promise<Artifact | undefined> {
    return this.artifacts.get(artifactId);
  }

  async getArtifactByVersionId(versionId: string): Promise<Artifact | undefined> {
    return [...this.artifacts.values()].find((artifact) =>
      artifact.versions.some((version) => version.id === versionId),
    );
  }

  async listArtifacts(projectId: string): Promise<readonly Artifact[]> {
    return [...this.artifacts.values()]
      .filter((artifact) => artifact.projectId === projectId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async saveArtifact(artifact: Artifact): Promise<void> {
    this.artifacts.set(artifact.id, artifact);
  }

  async getIdempotentArtifactVersionId(key: string): Promise<string | undefined> {
    return this.artifactIdempotency.get(key)?.versionId;
  }

  async getIdempotentArtifactRequestHash(key: string): Promise<string | undefined> {
    return this.artifactIdempotency.get(key)?.requestHash;
  }

  async saveIdempotentArtifactVersion(key: string, versionId: string, requestHash: string): Promise<void> {
    this.artifactIdempotency.set(key, { versionId, requestHash });
  }

  async saveContextSnapshot(snapshot: ContextSnapshot): Promise<void> {
    this.contextSnapshots.set(snapshot.id, snapshot);
  }

  async listContextSnapshots(projectId: string): Promise<readonly ContextSnapshot[]> {
    return [...this.contextSnapshots.values()]
      .filter((snapshot) => snapshot.projectId === projectId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async saveAuditEvent(event: AuditEvent): Promise<void> {
    this.auditEvents.set(event.id, event);
  }

  async saveOrganizationAuditEvent(event: OrganizationAuditEvent): Promise<void> {
    this.organizationAuditEvents.set(event.id, event);
  }

  async listOrganizationAuditEvents(organizationId: string): Promise<readonly OrganizationAuditEvent[]> {
    return [...this.organizationAuditEvents.values()]
      .filter((event) => event.organizationId === organizationId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id));
  }

  async getNotification(notificationId: string): Promise<Notification | undefined> {
    return this.notifications.get(notificationId);
  }

  async listNotifications(
    organizationId: string,
    recipientId: string,
    projectId?: string,
    unreadOnly = false,
  ): Promise<readonly Notification[]> {
    return [...this.notifications.values()]
      .filter(
        (notification) =>
          notification.organizationId === organizationId &&
          notification.recipientId === recipientId &&
          (!projectId || notification.projectId === projectId) &&
          (!unreadOnly || !notification.readAt),
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async saveNotification(notification: Notification): Promise<void> {
    this.notifications.set(notification.id, notification);
  }

  async getNotificationPreference(
    organizationId: string,
    principalId: string,
    channel: NotificationPreference["channel"],
  ): Promise<NotificationPreference | undefined> {
    return this.notificationPreferences.get(`${organizationId}:${principalId}:${channel}`);
  }

  async listNotificationPreferences(
    organizationId: string,
    principalId: string,
  ): Promise<readonly NotificationPreference[]> {
    return [...this.notificationPreferences.values()]
      .filter((preference) => preference.organizationId === organizationId && preference.principalId === principalId)
      .sort((left, right) => left.channel.localeCompare(right.channel));
  }

  async saveNotificationPreference(preference: NotificationPreference): Promise<void> {
    this.notificationPreferences.set(
      `${preference.organizationId}:${preference.principalId}:${preference.channel}`,
      preference,
    );
  }

  async listOutboxEvents(projectId?: string): Promise<readonly OutboxEvent[]> {
    return [...this.outboxEvents.values()]
      .filter((event) => !projectId || event.projectId === projectId)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async getOutboxEvent(eventId: string): Promise<OutboxEvent | undefined> {
    return this.outboxEvents.get(eventId);
  }

  async saveOutboxEvent(event: OutboxEvent): Promise<void> {
    this.outboxEvents.set(event.id, event);
  }

  async listOutboxDeliveries(projectId: string): Promise<readonly OutboxDelivery[]> {
    return [...this.outboxDeliveries.values()]
      .filter((delivery) => delivery.projectId === projectId)
      .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt));
  }

  async listOutboxDeliveriesByProviderMessageId(
    projectId: string,
    channel: OutboxDelivery["channel"],
    providerMessageId: string,
  ): Promise<readonly OutboxDelivery[]> {
    return [...this.outboxDeliveries.values()]
      .filter(
        (delivery) =>
          delivery.projectId === projectId &&
          delivery.channel === channel &&
          delivery.providerMessageId === providerMessageId,
      )
      .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt));
  }

  async getOutboxDelivery(eventId: string, channel: OutboxDelivery["channel"]): Promise<OutboxDelivery | undefined> {
    return [...this.outboxDeliveries.values()].find(
      (delivery) => delivery.outboxEventId === eventId && delivery.channel === channel,
    );
  }

  async saveOutboxDelivery(delivery: OutboxDelivery): Promise<void> {
    this.outboxDeliveries.set(delivery.id, delivery);
  }

  async claimOutboxEvents(now: string, limit: number): Promise<readonly OutboxEvent[]> {
    const nowTime = Date.parse(now);
    const candidates = [...this.outboxEvents.values()]
      .filter(
        (event) =>
          (event.status === "pending" || event.status === "failed" || event.status === "processing") &&
          Date.parse(event.availableAt) <= nowTime &&
          (!event.leaseUntil || Date.parse(event.leaseUntil) <= nowTime),
      )
      .sort(
        (left, right) =>
          left.availableAt.localeCompare(right.availableAt) || left.createdAt.localeCompare(right.createdAt),
      )
      .slice(0, Math.max(0, limit));
    const leaseUntil = new Date(nowTime + 5 * 60 * 1_000).toISOString();
    const claimed = candidates.map((event) => {
      const { lastError: _lastError, processedAt: _processedAt, leaseUntil: _leaseUntil, ...base } = event;
      return {
        ...base,
        status: "processing" as const,
        attempts: event.attempts + 1,
        leaseUntil,
      };
    });
    for (const event of claimed) await this.saveOutboxEvent(event);
    return claimed;
  }

  async completeOutboxEvent(eventId: string, processedAt: string): Promise<void> {
    const event = this.outboxEvents.get(eventId);
    if (!event) return;
    const { lastError: _lastError, leaseUntil: _leaseUntil, ...base } = event;
    await this.saveOutboxEvent({ ...base, status: "processed", processedAt });
  }

  async failOutboxEvent(eventId: string, lastError: string, availableAt: string, deadLetter: boolean): Promise<void> {
    const event = this.outboxEvents.get(eventId);
    if (!event) return;
    const { leaseUntil: _leaseUntil, processedAt: _processedAt, ...base } = event;
    await this.saveOutboxEvent({
      ...base,
      status: deadLetter ? "dead_letter" : "failed",
      availableAt,
      lastError,
    });
  }

  async listAuditEvents(projectId: string): Promise<readonly AuditEvent[]> {
    return [...this.auditEvents.values()].filter((event) => event.projectId === projectId);
  }
}
