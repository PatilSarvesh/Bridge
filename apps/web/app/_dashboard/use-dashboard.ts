import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bridgeFetch, defaultPrincipalId } from "./api";
import { currentVersion, normalizedRole, roleList } from "./format";
import type {
  AgentRun,
  AnalyticsFilterKey,
  AnalyticsFilters,
  Artifact,
  Assumption,
  AuthenticationConfiguration,
  Decision,
  DecisionConflict,
  DecisionFilterKey,
  DecisionFilters,
  DecisionLifecycleImpact,
  Notification,
  NotificationDeliveryPreference,
  NotificationPreference,
  OrganizationMember,
  Principal,
  Project,
  ProjectAnalytics,
  ProjectSupport,
  Question,
  QuestionDecisionDigest,
  RepositoryRecord,
  View,
} from "./models";
import { administrationNavigation } from "./navigation";
import { useArtifactReview } from "./use-artifact-review";
import { useAudit } from "./use-audit";
import { useInboxFilters } from "./use-inbox-filters";
import { useOwnership } from "./use-ownership";
import { usePolicy } from "./use-policy";
import { useQuestionActions } from "./use-question-actions";

export function useDashboard() {
  const requestedDecisionIdRef = useRef<string | undefined>(undefined);
  const [view, setView] = useState<View>("inbox");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [principals, setPrincipals] = useState<readonly Principal[]>([]);
  const [authentication, setAuthentication] = useState<AuthenticationConfiguration>();
  const [authenticationReady, setAuthenticationReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [activePrincipalId, setActivePrincipalId] = useState(defaultPrincipalId);
  const [projects, setProjects] = useState<readonly Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>();
  const [questions, setQuestions] = useState<readonly Question[]>([]);
  const [inboxQuestions, setInboxQuestions] = useState<readonly Question[]>([]);
  const [questionDigests, setQuestionDigests] = useState<readonly QuestionDecisionDigest[]>([]);
  const { inboxFilters, setInboxFilters, inboxFiltersReady, updateInboxFilter } = useInboxFilters();
  const [decisionFilters, setDecisionFilters] = useState<DecisionFilters>({});
  const [decisionSearchDraft, setDecisionSearchDraft] = useState("");
  const [artifacts, setArtifacts] = useState<readonly Artifact[]>([]);
  const [notifications, setNotifications] = useState<readonly Notification[]>([]);
  const [notificationPreference, setNotificationPreference] = useState<NotificationDeliveryPreference>("immediate");
  const [decisions, setDecisions] = useState<readonly Decision[]>([]);
  const [decisionConflicts, setDecisionConflicts] = useState<readonly DecisionConflict[]>([]);
  const [assumptions, setAssumptions] = useState<readonly Assumption[]>([]);
  const [assumptionStatusFilter, setAssumptionStatusFilter] = useState<Assumption["status"] | "all">("all");
  const [runs, setRuns] = useState<readonly AgentRun[]>([]);
  const [repositories, setRepositories] = useState<readonly RepositoryRecord[]>([]);
  const [repositoryProvider, setRepositoryProvider] = useState("");
  const [repositoryOwner, setRepositoryOwner] = useState("");
  const [repositoryName, setRepositoryName] = useState("");
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [analytics, setAnalytics] = useState<ProjectAnalytics>();
  const [support, setSupport] = useState<ProjectSupport>();
  const [organizationMembers, setOrganizationMembers] = useState<readonly OrganizationMember[]>([]);
  const [organizationProjects, setOrganizationProjects] = useState<readonly Project[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>();
  const [memberStatus, setMemberStatus] = useState<OrganizationMember["status"]>("active");
  const [memberRoles, setMemberRoles] = useState("");
  const [memberAllProjects, setMemberAllProjects] = useState(false);
  const [memberProjectRoles, setMemberProjectRoles] = useState<Record<string, string | undefined>>({});
  const [newMemberSubject, setNewMemberSubject] = useState("");
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberRoles, setNewMemberRoles] = useState("organization-member");
  const [newMemberAllProjects, setNewMemberAllProjects] = useState(false);
  const [newMemberProjectId, setNewMemberProjectId] = useState("");
  const [newMemberProjectRoles, setNewMemberProjectRoles] = useState("contributor");
  const [analyticsFilters, setAnalyticsFilters] = useState<AnalyticsFilters>({});
  const [selectedId, setSelectedId] = useState<string>();
  const [selectedArtifactId, setSelectedArtifactId] = useState<string>();
  const [selectedDecisionId, setSelectedDecisionId] = useState<string>();
  const [selectedAssumptionId, setSelectedAssumptionId] = useState<string>();
  const [selectedRunId, setSelectedRunId] = useState<string>();
  const [decisionLifecycleStatus, setDecisionLifecycleStatus] = useState<"superseded" | "expired" | "revoked">(
    "revoked",
  );
  const [replacementDecisionId, setReplacementDecisionId] = useState("");
  const [decisionLifecycleRationale, setDecisionLifecycleRationale] = useState("");
  const [decisionLifecycleImpact, setDecisionLifecycleImpact] = useState<DecisionLifecycleImpact>();
  const [decisionImpactLoading, setDecisionImpactLoading] = useState(false);
  const [assumptionResolutionStatus, setAssumptionResolutionStatus] = useState<"confirmed" | "rejected" | "expired">(
    "confirmed",
  );
  const [assumptionResolutionRationale, setAssumptionResolutionRationale] = useState("");
  const [assumptionCreateDecision, setAssumptionCreateDecision] = useState(false);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [artifactsLoading, setArtifactsLoading] = useState(true);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationPreferenceLoading, setNotificationPreferenceLoading] = useState(false);
  const [notificationPreferenceSaving, setNotificationPreferenceSaving] = useState(false);
  const [referenceDataLoading, setReferenceDataLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [supportLoading, setSupportLoading] = useState(false);
  const [repositoriesLoading, setRepositoriesLoading] = useState(false);
  const [organizationMembersLoading, setOrganizationMembersLoading] = useState(false);
  const [memberSubmitting, setMemberSubmitting] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [principalsLoading, setPrincipalsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  const activePrincipal = useMemo(
    () => principals.find((principal) => principal.id === activePrincipalId),
    [activePrincipalId, principals],
  );
  const activeRoles = useMemo(
    () => [
      ...new Set([
        ...(activePrincipal?.roles ?? []),
        ...(selectedProjectId ? (activePrincipal?.projectRoles?.[selectedProjectId] ?? []) : []),
      ]),
    ],
    [activePrincipal, selectedProjectId],
  );
  const isOrganizationAdmin =
    activePrincipal?.roles.some((role) => normalizedRole(role) === "organization-admin") ?? false;
  const isProjectAdmin = isOrganizationAdmin || activeRoles.some((role) => normalizedRole(role) === "project-admin");
  const selectedOrganizationMember = useMemo(
    () => organizationMembers.find((member) => member.id === selectedMemberId) ?? organizationMembers[0],
    [organizationMembers, selectedMemberId],
  );

  const loadAuthentication = useCallback(async () => {
    setAuthenticationReady(false);
    try {
      const configuration = await bridgeFetch<AuthenticationConfiguration>("/v1/auth/config");
      setAuthentication(configuration);
      if (configuration.mode === "development") {
        setSignedIn(true);
        return;
      }
      try {
        const principal = await bridgeFetch<Principal>("/v1/auth/me");
        setPrincipals([principal]);
        setActivePrincipalId(principal.id);
        setSignedIn(true);
      } catch {
        setSignedIn(false);
      }
    } catch (requestError) {
      setSignedIn(false);
      setError(requestError instanceof Error ? requestError.message : "Unable to load authentication configuration.");
    } finally {
      setAuthenticationReady(true);
    }
  }, []);

  const updateAnalyticsFilter = useCallback((key: AnalyticsFilterKey, value: string) => {
    setAnalyticsFilters((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  }, []);

  const inboxFilterOptions = useMemo(
    () => ({
      categories: [...new Set(questions.map((question) => question.category))].sort((left, right) =>
        left.localeCompare(right),
      ),
      roles: [...new Set(questions.flatMap((question) => [...question.ownerRoles, ...question.reviewerRoles]))].sort(
        (left, right) => left.localeCompare(right),
      ),
    }),
    [questions],
  );
  const hasInboxFilters = Object.values(inboxFilters).some(Boolean);
  const hasDecisionFilters =
    Boolean(decisionFilters.includeHistory) ||
    Object.entries(decisionFilters).some(([key, value]) => key !== "includeHistory" && Boolean(value));

  const loadPrincipals = useCallback(async () => {
    setPrincipalsLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ items: readonly Principal[] }>(
        "/v1/principals",
        undefined,
        defaultPrincipalId,
      );
      setPrincipals(response.items);
      setActivePrincipalId((current) =>
        response.items.some((principal) => principal.id === current)
          ? current
          : (response.items[0]?.id ?? defaultPrincipalId),
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load local reviewers.");
    } finally {
      setPrincipalsLoading(false);
    }
  }, []);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ items: readonly Project[] }>("/v1/projects", undefined, activePrincipalId);
      setProjects(response.items);
      setSelectedProjectId((current) =>
        current && response.items.some((project) => project.id === current) ? current : response.items[0]?.id,
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load Bridge projects.");
    } finally {
      setProjectsLoading(false);
    }
  }, [activePrincipalId]);

  const loadRepositories = useCallback(async () => {
    if (!selectedProjectId) {
      setRepositories([]);
      setRepositoriesLoading(false);
      return;
    }
    setRepositoriesLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ items: readonly RepositoryRecord[] }>(
        `/v1/projects/${selectedProjectId}/repositories`,
        undefined,
        activePrincipalId,
      );
      setRepositories(response.items);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load project repositories.");
    } finally {
      setRepositoriesLoading(false);
    }
  }, [activePrincipalId, selectedProjectId]);

  const linkRepository = async () => {
    if (
      !selectedProjectId ||
      !repositoryProvider.trim() ||
      !repositoryOwner.trim() ||
      !repositoryName.trim() ||
      !repositoryUrl.trim()
    )
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch(
        `/v1/projects/${selectedProjectId}/repositories`,
        {
          method: "POST",
          body: JSON.stringify({
            idempotencyKey: `web-repository-${crypto.randomUUID().replaceAll("-", "")}`,
            provider: repositoryProvider,
            owner: repositoryOwner,
            name: repositoryName,
            canonicalUrl: repositoryUrl,
          }),
        },
        activePrincipalId,
      );
      setRepositoryProvider("");
      setRepositoryOwner("");
      setRepositoryName("");
      setRepositoryUrl("");
      await loadRepositories();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to link project repository.");
    } finally {
      setSubmitting(false);
    }
  };

  const ownershipState = useOwnership({ activePrincipalId, selectedProjectId, setSubmitting, setError });
  const { loadOwnership } = ownershipState;
  const policyState = usePolicy({ activePrincipalId, selectedProjectId, setSubmitting, setError });
  const { loadPolicy } = policyState;
  const loadQuestions = useCallback(async () => {
    if (!inboxFiltersReady) return;
    if (!selectedProjectId) {
      setQuestions([]);
      setInboxQuestions([]);
      setQuestionDigests([]);
      setQuestionsLoading(false);
      return;
    }
    setQuestionsLoading(true);
    setError(undefined);
    try {
      const inboxQuery = new URLSearchParams(
        Object.entries(inboxFilters).filter((entry): entry is [string, string] => Boolean(entry[1])),
      ).toString();
      const [questionsResponse, inboxResponse, digestResponse] = await Promise.all([
        bridgeFetch<{ items: readonly Question[] }>(
          `/v1/projects/${selectedProjectId}/questions`,
          undefined,
          activePrincipalId,
        ),
        bridgeFetch<{ items: readonly Question[] }>(
          `/v1/projects/${selectedProjectId}/inbox${inboxQuery ? `?${inboxQuery}` : ""}`,
          undefined,
          activePrincipalId,
        ),
        bridgeFetch<{ items: readonly QuestionDecisionDigest[] }>(
          `/v1/projects/${selectedProjectId}/question-digests`,
          undefined,
          activePrincipalId,
        ),
      ]);
      setQuestions(questionsResponse.items);
      setInboxQuestions(inboxResponse.items);
      setQuestionDigests(digestResponse.items);
      setSelectedId((current) =>
        current && questionsResponse.items.some((question) => question.id === current)
          ? current
          : questionsResponse.items[0]?.id,
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load Bridge questions.");
    } finally {
      setQuestionsLoading(false);
    }
  }, [activePrincipalId, inboxFilters, inboxFiltersReady, selectedProjectId]);

  const loadArtifacts = useCallback(async () => {
    if (!selectedProjectId) {
      setArtifacts([]);
      setArtifactsLoading(false);
      return;
    }
    setArtifactsLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ items: readonly Artifact[] }>(
        `/v1/projects/${selectedProjectId}/artifacts`,
        undefined,
        activePrincipalId,
      );
      setArtifacts(response.items);
      setSelectedArtifactId((current) =>
        current && response.items.some((artifact) => artifact.id === current) ? current : response.items[0]?.id,
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load specifications.");
    } finally {
      setArtifactsLoading(false);
    }
  }, [activePrincipalId, selectedProjectId]);

  const loadNotifications = useCallback(async () => {
    if (!selectedProjectId) {
      setNotifications([]);
      setNotificationsLoading(false);
      return;
    }
    setNotificationsLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ items: readonly Notification[] }>(
        `/v1/notifications?projectId=${encodeURIComponent(selectedProjectId)}`,
        undefined,
        activePrincipalId,
      );
      setNotifications(response.items);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load notifications.");
    } finally {
      setNotificationsLoading(false);
    }
  }, [activePrincipalId, selectedProjectId]);

  const loadNotificationPreference = useCallback(async () => {
    setNotificationPreferenceLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ items: readonly NotificationPreference[] }>(
        "/v1/notifications/preferences",
        undefined,
        activePrincipalId,
      );
      setNotificationPreference(response.items.find((item) => item.channel === "email")?.preference ?? "immediate");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load notification preferences.");
    } finally {
      setNotificationPreferenceLoading(false);
    }
  }, [activePrincipalId]);

  const saveNotificationPreference = useCallback(
    async (preference: NotificationDeliveryPreference) => {
      setNotificationPreferenceSaving(true);
      setError(undefined);
      try {
        const saved = await bridgeFetch<NotificationPreference>(
          "/v1/notifications/preferences",
          {
            method: "POST",
            body: JSON.stringify({ channel: "email", preference }),
          },
          activePrincipalId,
        );
        setNotificationPreference(saved.preference);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to save notification preferences.");
      } finally {
        setNotificationPreferenceSaving(false);
      }
    },
    [activePrincipalId],
  );

  const loadReferenceData = useCallback(async () => {
    if (!selectedProjectId) {
      setDecisions([]);
      setDecisionConflicts([]);
      setAssumptions([]);
      setRuns([]);
      setReferenceDataLoading(false);
      return;
    }
    setReferenceDataLoading(true);
    setError(undefined);
    try {
      const decisionParameters = new URLSearchParams();
      if (decisionFilters.includeHistory) decisionParameters.set("includeHistory", "true");
      if (decisionFilters.search) decisionParameters.set("search", decisionFilters.search);
      if (decisionFilters.status) decisionParameters.set("status", decisionFilters.status);
      if (decisionFilters.category) decisionParameters.set("category", decisionFilters.category);
      if (decisionFilters.ownerId) decisionParameters.set("ownerId", decisionFilters.ownerId);
      if (decisionFilters.component) decisionParameters.set("component", decisionFilters.component);
      if (decisionFilters.createdFrom)
        decisionParameters.set("createdFrom", `${decisionFilters.createdFrom}T00:00:00.000Z`);
      if (decisionFilters.createdTo) decisionParameters.set("createdTo", `${decisionFilters.createdTo}T23:59:59.999Z`);
      const decisionQuery = decisionParameters.toString();
      const [decisionResponse, conflictResponse, assumptionResponse, runResponse] = await Promise.all([
        bridgeFetch<{ items: readonly Decision[] }>(
          `/v1/projects/${selectedProjectId}/decisions${decisionQuery ? `?${decisionQuery}` : ""}`,
          undefined,
          activePrincipalId,
        ),
        bridgeFetch<{ items: readonly DecisionConflict[] }>(
          `/v1/projects/${selectedProjectId}/decision-conflicts`,
          undefined,
          activePrincipalId,
        ),
        bridgeFetch<{ items: readonly Assumption[] }>(
          `/v1/projects/${selectedProjectId}/assumptions`,
          undefined,
          activePrincipalId,
        ),
        bridgeFetch<{ items: readonly AgentRun[] }>(
          `/v1/projects/${selectedProjectId}/runs`,
          undefined,
          activePrincipalId,
        ),
      ]);
      setDecisions(decisionResponse.items);
      setDecisionConflicts(conflictResponse.items);
      setAssumptions(assumptionResponse.items);
      setRuns(runResponse.items);
      setSelectedDecisionId((current) => {
        const requested = requestedDecisionIdRef.current;
        if (requested) {
          if (decisionResponse.items.some((decision) => decision.id === requested)) {
            requestedDecisionIdRef.current = undefined;
            return requested;
          }
          if (!decisionFilters.includeHistory) return requested;
          requestedDecisionIdRef.current = undefined;
        }
        return current && decisionResponse.items.some((decision) => decision.id === current)
          ? current
          : decisionResponse.items[0]?.id;
      });
      setSelectedAssumptionId((current) =>
        current && assumptionResponse.items.some((assumption) => assumption.id === current)
          ? current
          : assumptionResponse.items[0]?.id,
      );
      setSelectedRunId((current) =>
        current && runResponse.items.some((run) => run.id === current) ? current : runResponse.items[0]?.id,
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load project records.");
    } finally {
      setReferenceDataLoading(false);
    }
  }, [activePrincipalId, decisionFilters, selectedProjectId]);

  const loadAnalytics = useCallback(async () => {
    if (!selectedProjectId) {
      setAnalytics(undefined);
      setAnalyticsLoading(false);
      return;
    }
    setAnalyticsLoading(true);
    setError(undefined);
    try {
      const parameters = new URLSearchParams();
      if (analyticsFilters.client) parameters.set("client", analyticsFilters.client);
      if (analyticsFilters.startedFrom) {
        parameters.set("startedFrom", `${analyticsFilters.startedFrom}T00:00:00.000Z`);
      }
      if (analyticsFilters.startedTo) {
        parameters.set("startedTo", `${analyticsFilters.startedTo}T23:59:59.999Z`);
      }
      const query = parameters.toString();
      setAnalytics(
        await bridgeFetch<ProjectAnalytics>(
          `/v1/admin/projects/${selectedProjectId}/analytics${query ? `?${query}` : ""}`,
          undefined,
          activePrincipalId,
        ),
      );
    } catch (requestError) {
      setAnalytics(undefined);
      setError(requestError instanceof Error ? requestError.message : "Unable to load project analytics.");
    } finally {
      setAnalyticsLoading(false);
    }
  }, [activePrincipalId, analyticsFilters, selectedProjectId]);

  const loadSupport = useCallback(async () => {
    if (!selectedProjectId) {
      setSupport(undefined);
      setSupportLoading(false);
      return;
    }
    if (!isProjectAdmin && !isOrganizationAdmin) {
      setSupport(undefined);
      setSupportLoading(false);
      return;
    }
    setSupportLoading(true);
    setError(undefined);
    try {
      setSupport(
        await bridgeFetch<ProjectSupport>(
          `/v1/admin/projects/${selectedProjectId}/support`,
          undefined,
          activePrincipalId,
        ),
      );
    } catch (requestError) {
      setSupport(undefined);
      setError(requestError instanceof Error ? requestError.message : "Unable to load pilot support signals.");
    } finally {
      setSupportLoading(false);
    }
  }, [activePrincipalId, isOrganizationAdmin, isProjectAdmin, selectedProjectId]);

  const auditState = useAudit({ activePrincipalId, selectedProjectId, setError, isOrganizationAdmin, isProjectAdmin });
  const { loadAudit, auditScope, setAuditScope } = auditState;
  const loadOrganizationMembers = useCallback(async () => {
    if (!isOrganizationAdmin) {
      setOrganizationMembers([]);
      setOrganizationProjects([]);
      setOrganizationMembersLoading(false);
      return;
    }
    setOrganizationMembersLoading(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{
        items: readonly OrganizationMember[];
        projects: readonly Project[];
      }>("/v1/admin/organization/members", undefined, activePrincipalId);
      setOrganizationMembers(response.items);
      setOrganizationProjects(response.projects);
      setSelectedMemberId((current) =>
        current && response.items.some((member) => member.id === current) ? current : response.items[0]?.id,
      );
    } catch (requestError) {
      setOrganizationMembers([]);
      setOrganizationProjects([]);
      setError(requestError instanceof Error ? requestError.message : "Unable to load organization members.");
    } finally {
      setOrganizationMembersLoading(false);
    }
  }, [activePrincipalId, isOrganizationAdmin]);

  const createOrganizationMember = useCallback(async () => {
    setMemberSubmitting(true);
    setError(undefined);
    try {
      const registration = await bridgeFetch<{ member: OrganizationMember }>(
        "/v1/admin/organization/members",
        {
          method: "POST",
          body: JSON.stringify({
            oidcSubject: newMemberSubject,
            displayName: newMemberName,
            roles: roleList(newMemberRoles),
            allProjects: newMemberAllProjects,
            projectMemberships: newMemberProjectId
              ? [{ projectId: newMemberProjectId, roles: roleList(newMemberProjectRoles) }]
              : [],
          }),
        },
        activePrincipalId,
      );
      setNewMemberSubject("");
      setNewMemberName("");
      setNewMemberRoles("organization-member");
      setNewMemberAllProjects(false);
      setNewMemberProjectId("");
      setNewMemberProjectRoles("contributor");
      await loadOrganizationMembers();
      setSelectedMemberId(registration.member.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create organization member.");
    } finally {
      setMemberSubmitting(false);
    }
  }, [
    activePrincipalId,
    loadOrganizationMembers,
    newMemberAllProjects,
    newMemberName,
    newMemberProjectId,
    newMemberProjectRoles,
    newMemberRoles,
    newMemberSubject,
  ]);

  const updateOrganizationMember = useCallback(async () => {
    if (!selectedOrganizationMember) return;
    setMemberSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch<OrganizationMember>(
        `/v1/admin/organization/members/${selectedOrganizationMember.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            expectedVersion: selectedOrganizationMember.version,
            status: memberStatus,
            roles: roleList(memberRoles),
            allProjects: memberAllProjects,
            projectMemberships: Object.entries(memberProjectRoles)
              .filter((entry): entry is [string, string] => entry[1] !== undefined)
              .map(([projectId, roles]) => ({ projectId, roles: roleList(roles) })),
          }),
        },
        activePrincipalId,
      );
      await loadOrganizationMembers();
      setSelectedMemberId(selectedOrganizationMember.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update organization member.");
    } finally {
      setMemberSubmitting(false);
    }
  }, [
    activePrincipalId,
    loadOrganizationMembers,
    memberAllProjects,
    memberProjectRoles,
    memberRoles,
    memberStatus,
    selectedOrganizationMember,
  ]);

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search);
    const requestedView = parameters.get("view");
    if (
      [
        "inbox",
        "questions",
        "specifications",
        "notifications",
        "decisions",
        "assumptions",
        "runs",
        "guide",
        "repositories",
        "ownership",
        "policy",
        "organization",
        "analytics",
        "audit",
        "support",
      ].includes(requestedView ?? "")
    ) {
      setView(requestedView as View);
    }
    const projectId = parameters.get("projectId");
    const questionId = parameters.get("questionId");
    const artifactId = parameters.get("artifactId");
    const decisionId = parameters.get("decisionId");
    const assumptionId = parameters.get("assumptionId");
    const runId = parameters.get("runId");
    if (projectId) setSelectedProjectId(projectId);
    if (questionId) setSelectedId(questionId);
    if (artifactId) setSelectedArtifactId(artifactId);
    if (decisionId) {
      requestedDecisionIdRef.current = decisionId;
      setSelectedDecisionId(decisionId);
      setDecisionFilters((current) => ({ ...current, includeHistory: true }));
    }
    if (assumptionId) setSelectedAssumptionId(assumptionId);
    if (runId) setSelectedRunId(runId);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
    return () => window.cancelAnimationFrame(frame);
  }, [view]);

  useEffect(() => {
    void loadAuthentication();
  }, [loadAuthentication]);

  useEffect(() => {
    if (authenticationReady && signedIn) void loadPrincipals();
  }, [authenticationReady, loadPrincipals, signedIn]);

  useEffect(() => {
    if (authenticationReady && signedIn) void loadProjects();
  }, [authenticationReady, loadProjects, signedIn]);

  useEffect(() => {
    if (!authenticationReady || !signedIn) return;
    void loadQuestions();
    void loadArtifacts();
    void loadNotifications();
    void loadReferenceData();
  }, [authenticationReady, loadArtifacts, loadNotifications, loadQuestions, loadReferenceData, signedIn]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "notifications") void loadNotificationPreference();
  }, [authenticationReady, loadNotificationPreference, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "analytics") void loadAnalytics();
  }, [authenticationReady, loadAnalytics, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "support") void loadSupport();
  }, [authenticationReady, loadSupport, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "repositories") void loadRepositories();
  }, [authenticationReady, loadRepositories, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "ownership") void loadOwnership();
  }, [authenticationReady, loadOwnership, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "policy") void loadPolicy();
  }, [authenticationReady, loadPolicy, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "audit") void loadAudit(0);
  }, [authenticationReady, loadAudit, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "organization") void loadOrganizationMembers();
  }, [authenticationReady, loadOrganizationMembers, signedIn, view]);

  useEffect(() => {
    if (authenticationReady && signedIn && view === "organization" && !isOrganizationAdmin) {
      setError(undefined);
      setView("inbox");
    }
  }, [authenticationReady, isOrganizationAdmin, signedIn, view]);

  useEffect(() => {
    if (
      authenticationReady &&
      signedIn &&
      view === "audit" &&
      !principalsLoading &&
      !isOrganizationAdmin &&
      !isProjectAdmin
    ) {
      setError(undefined);
      setView("inbox");
    }
  }, [authenticationReady, isOrganizationAdmin, isProjectAdmin, principalsLoading, signedIn, view]);

  useEffect(() => {
    if (
      authenticationReady &&
      signedIn &&
      view === "support" &&
      !principalsLoading &&
      !isOrganizationAdmin &&
      !isProjectAdmin
    ) {
      setError(undefined);
      setView("inbox");
    }
  }, [authenticationReady, isOrganizationAdmin, isProjectAdmin, principalsLoading, signedIn, view]);

  useEffect(() => {
    if (
      authenticationReady &&
      signedIn &&
      view === "repositories" &&
      !principalsLoading &&
      !isOrganizationAdmin &&
      !isProjectAdmin
    ) {
      setError(undefined);
      setView("inbox");
    }
  }, [authenticationReady, isOrganizationAdmin, isProjectAdmin, principalsLoading, signedIn, view]);

  useEffect(() => {
    if (
      authenticationReady &&
      signedIn &&
      view === "ownership" &&
      !principalsLoading &&
      !isOrganizationAdmin &&
      !isProjectAdmin
    ) {
      setError(undefined);
      setView("inbox");
    }
  }, [authenticationReady, isOrganizationAdmin, isProjectAdmin, principalsLoading, signedIn, view]);

  useEffect(() => {
    if (
      authenticationReady &&
      signedIn &&
      view === "policy" &&
      !principalsLoading &&
      !isOrganizationAdmin &&
      !isProjectAdmin
    ) {
      setError(undefined);
      setView("inbox");
    }
  }, [authenticationReady, isOrganizationAdmin, isProjectAdmin, principalsLoading, signedIn, view]);

  useEffect(() => {
    if (!isOrganizationAdmin && auditScope === "organization") setAuditScope("project");
    if (!isProjectAdmin && isOrganizationAdmin && auditScope === "project") setAuditScope("organization");
  }, [auditScope, isOrganizationAdmin, isProjectAdmin]);

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      const updated = await bridgeFetch<Notification>(
        `/v1/notifications/${notificationId}/read`,
        {
          method: "POST",
        },
        activePrincipalId,
      );
      setNotifications((current) =>
        current.map((notification) => (notification.id === updated.id ? updated : notification)),
      );
      return updated;
    },
    [activePrincipalId],
  );

  const markAllNotificationsRead = useCallback(async () => {
    await bridgeFetch<{ markedCount: number }>(
      "/v1/notifications/read-all",
      {
        method: "POST",
        body: JSON.stringify({ projectId: selectedProjectId }),
      },
      activePrincipalId,
    );
    await loadNotifications();
  }, [activePrincipalId, loadNotifications, selectedProjectId]);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId),
    [projects, selectedProjectId],
  );

  const visibleQuestions = view === "inbox" ? inboxQuestions : questions;
  const selectedQuestion = useMemo(
    () => visibleQuestions.find((question) => question.id === selectedId) ?? visibleQuestions[0],
    [selectedId, visibleQuestions],
  );
  const selectedArtifact = useMemo(
    () => artifacts.find((artifact) => artifact.id === selectedArtifactId),
    [artifacts, selectedArtifactId],
  );
  const selectedArtifactVersion = currentVersion(selectedArtifact);
  const selectedArtifactReviewerIds =
    selectedArtifactVersion?.reviewerAssignment?.reviewerIds ?? selectedArtifact?.reviewerIds ?? [];
  const canReviewSelectedArtifact = Boolean(
    selectedArtifact &&
      activePrincipal &&
      (selectedArtifactReviewerIds.includes(activePrincipalId) || activeRoles.includes("project-admin")),
  );
  const selectedArtifactHasChangesRequested = Boolean(
    selectedArtifactVersion?.reviews.some((review) => review.status === "changes_requested"),
  );
  const activePrincipalApprovedSelectedArtifact = Boolean(
    selectedArtifactVersion?.approvalStatus.reviewerIds.includes(activePrincipalId),
  );
  const selectedDecision = useMemo(
    () => decisions.find((decision) => decision.id === selectedDecisionId) ?? decisions[0],
    [decisions, selectedDecisionId],
  );
  const selectedDecisionConflicts = useMemo(
    () =>
      selectedDecision
        ? decisionConflicts.filter(
            (conflict) => conflict.left.id === selectedDecision.id || conflict.right.id === selectedDecision.id,
          )
        : [],
    [decisionConflicts, selectedDecision],
  );
  const visibleAssumptions = useMemo(
    () =>
      assumptionStatusFilter === "all"
        ? assumptions
        : assumptions.filter((assumption) => assumption.status === assumptionStatusFilter),
    [assumptionStatusFilter, assumptions],
  );
  const selectedAssumption = useMemo(
    () => visibleAssumptions.find((assumption) => assumption.id === selectedAssumptionId) ?? visibleAssumptions[0],
    [selectedAssumptionId, visibleAssumptions],
  );
  const canResolveSelectedAssumption = Boolean(
    selectedAssumption && (selectedProject?.decisionOwnerIds.includes(activePrincipalId) || isProjectAdmin),
  );
  const selectedRun = useMemo(() => runs.find((run) => run.id === selectedRunId) ?? runs[0], [runs, selectedRunId]);

  const questionsState = useQuestionActions({
    activePrincipalId,
    setSubmitting,
    setError,
    activeRoles,
    selectedQuestion,
    loadNotifications,
    loadQuestions,
    loadReferenceData,
  });
  useEffect(() => {
    setDecisionLifecycleStatus("revoked");
    setReplacementDecisionId("");
    setDecisionLifecycleRationale("");
    setDecisionLifecycleImpact(undefined);
  }, [selectedDecision?.id]);

  const specificationsState = useArtifactReview({
    canReviewSelectedArtifact,
    activePrincipalId,
    setSubmitting,
    setError,
    loadNotifications,
    selectedArtifactVersion,
    selectedArtifact,
    loadArtifacts,
  });
  useEffect(() => {
    if (!selectedOrganizationMember) return;
    setMemberStatus(selectedOrganizationMember.status);
    setMemberRoles(selectedOrganizationMember.roles.join(", "));
    setMemberAllProjects(selectedOrganizationMember.allProjects);
    setMemberProjectRoles(
      Object.fromEntries(
        selectedOrganizationMember.projectMemberships
          .filter((membership) => membership.status === "active")
          .map((membership) => [membership.projectId, membership.roles.join(", ")]),
      ),
    );
  }, [selectedOrganizationMember]);

  const changeDecisionLifecycle = async () => {
    if (
      !selectedDecision ||
      selectedDecision.status !== "active" ||
      decisionLifecycleRationale.trim().length < 10 ||
      (decisionLifecycleStatus === "superseded" && !replacementDecisionId)
    )
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      const response = await bridgeFetch<{ decision: Decision; impact: DecisionLifecycleImpact }>(
        `/v1/decisions/${selectedDecision.id}/${decisionLifecycleStatus === "superseded" ? "supersede" : decisionLifecycleStatus === "expired" ? "expire" : "revoke"}`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: selectedDecision.version,
            rationale: decisionLifecycleRationale,
            ...(decisionLifecycleStatus === "superseded" ? { replacementDecisionId } : {}),
          }),
        },
        activePrincipalId,
      );
      setDecisionLifecycleImpact(response.impact);
      await Promise.all([loadReferenceData(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to change the decision lifecycle.");
    } finally {
      setSubmitting(false);
    }
  };

  const loadDecisionImpact = async () => {
    if (!selectedDecision) return;
    setDecisionImpactLoading(true);
    setError(undefined);
    try {
      setDecisionLifecycleImpact(
        await bridgeFetch<DecisionLifecycleImpact>(
          `/v1/decisions/${selectedDecision.id}/impact`,
          undefined,
          activePrincipalId,
        ),
      );
    } catch (requestError) {
      setDecisionLifecycleImpact(undefined);
      setError(requestError instanceof Error ? requestError.message : "Unable to analyze decision impact.");
    } finally {
      setDecisionImpactLoading(false);
    }
  };

  const resolveAssumption = async () => {
    if (
      !selectedAssumption ||
      selectedAssumption.status !== "active" ||
      assumptionResolutionRationale.trim().length < 10 ||
      (assumptionResolutionStatus !== "confirmed" && assumptionCreateDecision)
    )
      return;
    setSubmitting(true);
    setError(undefined);
    try {
      await bridgeFetch<Assumption>(
        `/v1/assumptions/${selectedAssumption.id}/resolve`,
        {
          method: "POST",
          body: JSON.stringify({
            expectedVersion: selectedAssumption.version,
            status: assumptionResolutionStatus,
            rationale: assumptionResolutionRationale,
            ...(assumptionResolutionStatus === "confirmed" && assumptionCreateDecision ? { createDecision: true } : {}),
          }),
        },
        activePrincipalId,
      );
      setAssumptionResolutionRationale("");
      setAssumptionCreateDecision(false);
      await Promise.all([loadReferenceData(), loadNotifications()]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to resolve the assumption.");
    } finally {
      setSubmitting(false);
    }
  };

  const updateDecisionFilter = (key: DecisionFilterKey, value: string) => {
    setDecisionFilters((current) => ({
      ...current,
      ...(value ? { [key]: value } : { [key]: undefined }),
    }));
  };

  const pendingQuestions = inboxQuestions.length;
  const pendingSpecifications = artifacts.filter((artifact) =>
    ["draft", "in_review"].includes(currentVersion(artifact)?.status ?? ""),
  ).length;
  const pendingNotifications = notifications.filter((notification) => !notification.readAt).length;
  const navigationCounts: Partial<Record<View, number>> = {
    inbox: pendingQuestions,
    specifications: pendingSpecifications,
  };
  const visibleAdministrationNavigation = administrationNavigation.filter((item) => {
    if (item.access === "organization-admin") return isOrganizationAdmin;
    if (item.access === "project-admin") return isOrganizationAdmin || isProjectAdmin;
    return true;
  });
  const isAdministrationView = visibleAdministrationNavigation.some((item) => item.view === view);
  const navigateTo = (destination: View) => {
    setView(destination);
    if (
      !administrationNavigation.some((item) => item.view === destination) ||
      window.matchMedia("(max-width: 640px)").matches
    ) {
      setSettingsOpen(false);
    }
  };

  const openNotification = async (notification: Notification) => {
    setError(undefined);
    try {
      await markNotificationRead(notification.id);
      if (notification.targetType === "decision") {
        setView("decisions");
        requestedDecisionIdRef.current = notification.targetId;
        setDecisionSearchDraft("");
        setDecisionFilters({ includeHistory: true });
        setSelectedDecisionId(notification.targetId);
      } else if (notification.targetType === "assumption") {
        setView("assumptions");
        setAssumptionStatusFilter("all");
        setSelectedAssumptionId(notification.targetId);
      } else if (notification.targetType === "artifact" || notification.targetType === "artifact_version") {
        setView("specifications");
        const artifact =
          notification.targetType === "artifact"
            ? artifacts.find((candidate) => candidate.id === notification.targetId)
            : artifacts.find((candidate) => candidate.versions.some((version) => version.id === notification.targetId));
        if (artifact) setSelectedArtifactId(artifact.id);
      } else {
        setView("questions");
        const question =
          notification.targetType === "question"
            ? questions.find((candidate) => candidate.id === notification.targetId)
            : questions.find(
                (candidate) =>
                  candidate.responses.some((response) => response.id === notification.targetId) ||
                  candidate.comments.some((comment) => comment.id === notification.targetId) ||
                  candidate.reviews.some((review) => review.id === notification.targetId) ||
                  candidate.decisionId === notification.targetId,
              );
        if (question) setSelectedId(question.id);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to open notification.");
    }
  };
  return {
    support: {
      loadSupport,
      principals,
      support,
      supportLoading,
      setView,
      setDecisionFilters,
      setAssumptionStatusFilter,
      setSelectedId,
      setSelectedDecisionId,
      setSelectedAssumptionId,
      setSelectedRunId,
    },
    repositories: {
      loadRepositories,
      linkRepository,
      selectedProjectId,
      repositories,
      repositoryProvider,
      repositoryOwner,
      repositoryName,
      repositoryUrl,
      repositoriesLoading,
      submitting,
      setRepositoryProvider,
      setRepositoryOwner,
      setRepositoryName,
      setRepositoryUrl,
    },
    ownership: { ...ownershipState, principals, submitting },
    policy: { ...policyState, submitting },
    organization: {
      selectedOrganizationMember,
      loadOrganizationMembers,
      createOrganizationMember,
      updateOrganizationMember,
      authentication,
      organizationMembers,
      organizationProjects,
      memberStatus,
      memberRoles,
      memberAllProjects,
      memberProjectRoles,
      newMemberSubject,
      newMemberName,
      newMemberRoles,
      newMemberAllProjects,
      newMemberProjectId,
      newMemberProjectRoles,
      organizationMembersLoading,
      memberSubmitting,
      setSelectedMemberId,
      setMemberStatus,
      setMemberRoles,
      setMemberAllProjects,
      setMemberProjectRoles,
      setNewMemberSubject,
      setNewMemberName,
      setNewMemberRoles,
      setNewMemberAllProjects,
      setNewMemberProjectId,
      setNewMemberProjectRoles,
    },
    notifications: {
      saveNotificationPreference,
      markAllNotificationsRead,
      pendingNotifications,
      openNotification,
      notifications,
      notificationPreference,
      notificationsLoading,
      notificationPreferenceLoading,
      notificationPreferenceSaving,
    },
    audit: { ...auditState, isOrganizationAdmin, isProjectAdmin, selectedProject },
    analytics: {
      updateAnalyticsFilter,
      loadAnalytics,
      analytics,
      analyticsFilters,
      analyticsLoading,
      setAnalyticsFilters,
    },
    decisions: {
      hasDecisionFilters,
      loadReferenceData,
      selectedDecision,
      selectedDecisionConflicts,
      changeDecisionLifecycle,
      loadDecisionImpact,
      updateDecisionFilter,
      principals,
      questions,
      decisionFilters,
      decisionSearchDraft,
      decisions,
      decisionConflicts,
      decisionLifecycleStatus,
      replacementDecisionId,
      decisionLifecycleRationale,
      decisionLifecycleImpact,
      decisionImpactLoading,
      referenceDataLoading,
      submitting,
      setView,
      setDecisionFilters,
      setDecisionSearchDraft,
      setSelectedId,
      setSelectedDecisionId,
      setDecisionLifecycleStatus,
      setReplacementDecisionId,
      setDecisionLifecycleRationale,
    },
    assumptions: {
      loadReferenceData,
      visibleAssumptions,
      selectedAssumption,
      canResolveSelectedAssumption,
      resolveAssumption,
      principals,
      assumptions,
      assumptionStatusFilter,
      assumptionResolutionStatus,
      assumptionResolutionRationale,
      assumptionCreateDecision,
      referenceDataLoading,
      submitting,
      setView,
      setDecisionFilters,
      setAssumptionStatusFilter,
      setSelectedDecisionId,
      setSelectedAssumptionId,
      setSelectedRunId,
      setAssumptionResolutionStatus,
      setAssumptionResolutionRationale,
      setAssumptionCreateDecision,
    },
    runs: {
      loadReferenceData,
      selectedRun,
      principals,
      runs,
      referenceDataLoading,
      setView,
      setSelectedId,
      setSelectedRunId,
    },
    questions: {
      ...questionsState,
      activeRoles,
      inboxFilterOptions,
      hasInboxFilters,
      loadProjects,
      loadQuestions,
      loadArtifacts,
      loadNotifications,
      visibleQuestions,
      selectedQuestion,
      navigateTo,
      view,
      principals,
      questionDigests,
      runs,
      selectedId,
      questionsLoading,
      submitting,
      setView,
      setSelectedId,
      setSelectedRunId,
      inboxFilters,
      setInboxFilters,
      updateInboxFilter,
    },
    specifications: {
      ...specificationsState,
      loadArtifacts,
      loadNotifications,
      selectedArtifact,
      selectedArtifactVersion,
      selectedArtifactReviewerIds,
      canReviewSelectedArtifact,
      selectedArtifactHasChangesRequested,
      activePrincipalApprovedSelectedArtifact,
      principals,
      artifacts,
      selectedArtifactId,
      artifactsLoading,
      submitting,
      setSelectedArtifactId,
    },
    shell: {
      activePrincipal,
      activeRoles,
      selectedProject,
      pendingNotifications,
      navigationCounts,
      visibleAdministrationNavigation,
      isAdministrationView,
      navigateTo,
      view,
      settingsOpen,
      principals,
      authentication,
      authenticationReady,
      signedIn,
      activePrincipalId,
      projects,
      selectedProjectId,
      auditScope,
      projectsLoading,
      principalsLoading,
      error,
      setSettingsOpen,
      setActivePrincipalId,
      setSelectedProjectId,
    },
  };
}

export type Dashboard = ReturnType<typeof useDashboard>;
