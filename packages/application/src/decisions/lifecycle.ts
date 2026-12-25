import type { ChangeDecisionLifecycleInput, DecisionImpactQuery, Scope } from "@bridge/contracts";
import {
  assertHuman,
  BridgeError,
  type Decision,
  type Principal,
  type Project,
  principalHasRole,
  type QuestionLink,
} from "@bridge/domain";
import { createCorrelationId, currentCorrelationId } from "@bridge/observability";

import type { BridgeRepository } from "../ports/repository.js";
import type { WorkflowEffects } from "../shared/workflow-effects.js";
import { scopesEqual } from "../shared/matching.js";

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
  readonly links: readonly DecisionImpactLink[];
  readonly nodes: readonly DecisionImpactNode[];
  readonly edges: readonly DecisionImpactEdge[];
  readonly maxDepthReached: number;
  readonly truncated: boolean;
}

export type DecisionImpactNodeType =
  | "decision"
  | "question"
  | "artifact"
  | "artifact_version"
  | "assumption"
  | "context_snapshot"
  | "run";

export interface DecisionImpactNode {
  readonly id: string;
  readonly type: DecisionImpactNodeType;
  readonly label: string;
  readonly depth: number;
  readonly path: readonly string[];
  readonly scope?: Scope;
  readonly status?: string;
}

export interface DecisionImpactEdge {
  readonly fromId: string;
  readonly toId: string;
  readonly relation:
    | "source_question"
    | "cited_by_artifact"
    | "contains_citing_version"
    | "confirmed_assumption"
    | "consumed_in_context"
    | "context_used_by_run"
    | "created_in_run"
    | "continued_by_run"
    | "produced_question"
    | "produced_assumption"
    | "produced_artifact_version";
}

export interface DecisionImpactLink {
  readonly sourceId: string;
  readonly type: QuestionLink["type"] | "run_external" | "run_result";
  readonly url: string;
  readonly depth: number;
}

export interface DecisionLifecycleChange {
  readonly decision: Decision;
  readonly impact: DecisionLifecycleImpact;
}

export interface DecisionLifecycleDependencies extends WorkflowEffects {
  requireDecision(principal: Principal, decisionId: string, repository: BridgeRepository): Promise<Decision>;
  requireProject(principal: Principal, projectId: string, repository: BridgeRepository): Promise<Project>;
}

export async function changeDecisionLifecycleInTransaction(
  deps: DecisionLifecycleDependencies,
  repository: BridgeRepository,
  principal: Principal,
  decisionId: string,
  input: ChangeDecisionLifecycleInput,
): Promise<DecisionLifecycleChange> {
  const decision = await deps.requireDecision(principal, decisionId, repository);
  assertHuman(principal, "Changing a decision lifecycle");
  const project = await deps.requireProject(principal, decision.projectId, repository);
  const mayManage =
    decision.ownerId === principal.id ||
    project.decisionOwnerIds.includes(principal.id) ||
    principalHasRole(principal, "project-admin", decision.projectId);
  if (!mayManage) {
    throw new BridgeError(
      "FORBIDDEN",
      "Only the decision owner, a configured project decision owner, or a project administrator can retire this decision.",
      403,
    );
  }
  deps.assertSecretSafe("decision", input);
  if (decision.status !== "active") {
    throw new BridgeError("CONFLICT", "Only an active decision can change lifecycle state.", 409);
  }
  if (decision.version !== input.expectedVersion) {
    throw new BridgeError("CONFLICT", "The decision changed before this lifecycle action was applied.", 409, {
      currentVersion: decision.version,
    });
  }

  if (input.replacementDecisionId) {
    if (input.replacementDecisionId === decision.id) {
      throw new BridgeError("VALIDATION_FAILED", "A decision cannot replace itself.", 422);
    }
    const replacement = await deps.requireDecision(principal, input.replacementDecisionId, repository);
    if (
      replacement.projectId !== decision.projectId ||
      replacement.status !== "active" ||
      replacement.category !== decision.category ||
      !scopesEqual(replacement.scope, decision.scope)
    ) {
      throw new BridgeError(
        "VALIDATION_FAILED",
        "A replacement decision must be active and have the same project, category, and exact scope.",
        422,
      );
    }
  }

  const timestamp = deps.now().toISOString();
  const changed: Decision = {
    ...decision,
    status: input.status,
    lifecycleRationale: input.rationale,
    lifecycleChangedById: principal.id,
    lifecycleChangedAt: timestamp,
    ...(input.replacementDecisionId ? { replacementDecisionId: input.replacementDecisionId } : {}),
    version: decision.version + 1,
  };
  await repository.saveDecision(changed);

  const sourceQuestion = decision.questionId ? await repository.getQuestion(decision.questionId) : undefined;
  const impact = await calculateDecisionImpact(repository, decision, {
    maxDepth: 5,
    maxNodes: 200,
  });

  await deps.audit(
    repository,
    principal,
    decision.projectId,
    `decision.${input.status}`,
    "decision",
    decision.id,
    timestamp,
    sourceQuestion?.policyVersion,
    undefined,
    sourceQuestion ? { policyRuleKey: sourceQuestion.policyRuleKey } : {},
  );
  await repository.saveOutboxEvent({
    id: `evt_${deps.id()}`,
    correlationId: currentCorrelationId() ?? createCorrelationId(),
    organizationId: decision.organizationId,
    projectId: decision.projectId,
    type: "decision.lifecycle_changed",
    payload: {
      decisionId: decision.id,
      status: input.status,
      changedById: principal.id,
      ...(input.replacementDecisionId ? { replacementDecisionId: input.replacementDecisionId } : {}),
    },
    status: "pending",
    attempts: 0,
    availableAt: timestamp,
    createdAt: timestamp,
  });
  await deps.notify(
    repository,
    principal,
    decision.projectId,
    [
      ...project.decisionOwnerIds,
      ...(sourceQuestion
        ? [
            sourceQuestion.createdById,
            ...sourceQuestion.ownerIds,
            ...sourceQuestion.responses.map((response) => response.authorId),
            ...sourceQuestion.comments.map((comment) => comment.authorId),
          ]
        : []),
    ],
    {
      type: "decision_lifecycle",
      title: `Decision ${input.status}`,
      body: `The decision “${decision.answer}” was ${input.status}.`,
      targetType: "decision",
      targetId: decision.id,
      ...(sourceQuestion ? { recipientRoles: sourceQuestion.ownerRoles } : {}),
      ...(sourceQuestion
        ? {
            questionContext: {
              id: sourceQuestion.id,
              status: sourceQuestion.status,
              risk: sourceQuestion.risk,
              ownerIds: sourceQuestion.ownerIds,
            },
          }
        : {}),
    },
  );
  return { decision: changed, impact };
}

export async function calculateDecisionImpact(
  repository: Pick<
    BridgeRepository,
    "listArtifacts" | "listAssumptions" | "listContextSnapshots" | "listRuns" | "listQuestions"
  >,
  decision: Decision,
  query: DecisionImpactQuery,
): Promise<DecisionLifecycleImpact> {
  const [artifacts, assumptions, contextSnapshots, runs, questions] = await Promise.all([
    repository.listArtifacts(decision.projectId),
    repository.listAssumptions(decision.projectId),
    repository.listContextSnapshots(decision.projectId),
    repository.listRuns(decision.projectId),
    repository.listQuestions(decision.projectId),
  ]);
  const nodes = new Map<string, DecisionImpactNode>();
  const queue: DecisionImpactNode[] = [];
  const edges: DecisionImpactEdge[] = [];
  const edgeKeys = new Set<string>();
  const links = new Map<string, DecisionImpactLink>();
  let truncated = false;

  const root: DecisionImpactNode = {
    id: decision.id,
    type: "decision",
    label: decision.answer,
    depth: 0,
    path: [decision.id],
    scope: { ...decision.scope },
    status: decision.status,
  };
  nodes.set(root.id, root);
  queue.push(root);

  const connect = (
    from: DecisionImpactNode,
    target: Omit<DecisionImpactNode, "depth" | "path">,
    relation: DecisionImpactEdge["relation"],
  ): void => {
    const depth = from.depth + 1;
    const existing = nodes.get(target.id);
    if (!existing) {
      if (depth > query.maxDepth || nodes.size >= query.maxNodes) {
        truncated = true;
        return;
      }
      const node: DecisionImpactNode = {
        ...target,
        depth,
        path: [...from.path, target.id],
      };
      nodes.set(node.id, node);
      queue.push(node);
    }
    const edgeKey = `${from.id}\u0000${target.id}\u0000${relation}`;
    if (!edgeKeys.has(edgeKey) && nodes.has(target.id)) {
      edgeKeys.add(edgeKey);
      edges.push({ fromId: from.id, toId: target.id, relation });
    }
  };
  const recordLink = (source: DecisionImpactNode, type: DecisionImpactLink["type"], url: string): void => {
    const depth = source.depth + 1;
    if (depth > query.maxDepth) {
      truncated = true;
      return;
    }
    const key = `${source.id}\u0000${type}\u0000${url}`;
    if (!links.has(key)) links.set(key, { sourceId: source.id, type, url, depth });
  };
  const addSnapshotConsumers = (source: DecisionImpactNode, itemId: string): void => {
    for (const snapshot of contextSnapshots.filter((candidate) => candidate.itemIds.includes(itemId))) {
      connect(
        source,
        {
          id: snapshot.id,
          type: "context_snapshot",
          label: "Context snapshot",
        },
        "consumed_in_context",
      );
    }
  };
  const hasDownstream = (node: DecisionImpactNode): boolean => {
    if (node.type === "decision") {
      return (
        Boolean(decision.questionId) ||
        artifacts.some((artifact) =>
          artifact.versions.some((version) => version.citedDecisionIds.includes(decision.id)),
        ) ||
        assumptions.some((assumption) => assumption.confirmedDecisionId === decision.id) ||
        contextSnapshots.some((snapshot) => snapshot.itemIds.includes(decision.id))
      );
    }
    if (node.type === "question") {
      const question = questions.find((candidate) => candidate.id === node.id);
      return Boolean(question?.runId || question?.relatedLinks?.length);
    }
    if (node.type === "artifact") {
      return artifacts.some(
        (artifact) =>
          artifact.id === node.id &&
          artifact.versions.some((version) => version.citedDecisionIds.includes(decision.id)),
      );
    }
    if (node.type === "artifact_version") {
      return (
        artifacts.some((artifact) =>
          artifact.versions.some((version) => version.id === node.id && Boolean(version.runId)),
        ) || contextSnapshots.some((snapshot) => snapshot.itemIds.includes(node.id))
      );
    }
    if (node.type === "assumption") {
      const assumption = assumptions.find((candidate) => candidate.id === node.id);
      return Boolean(assumption?.runId) || contextSnapshots.some((snapshot) => snapshot.itemIds.includes(node.id));
    }
    if (node.type === "context_snapshot") {
      return contextSnapshots.some((snapshot) => snapshot.id === node.id && Boolean(snapshot.runId));
    }
    const run = runs.find((candidate) => candidate.id === node.id);
    return Boolean(
      run &&
        (runs.some((candidate) => candidate.continuesRunId === run.id) ||
          questions.some((question) => question.runId === run.id) ||
          assumptions.some((assumption) => assumption.runId === run.id) ||
          artifacts.some((artifact) => artifact.versions.some((version) => version.runId === run.id)) ||
          run.externalLinks.length > 0 ||
          run.resultLinks.length > 0),
    );
  };

  while (queue.length > 0) {
    const node = queue.shift()!;
    if (node.depth >= query.maxDepth) {
      if (hasDownstream(node)) truncated = true;
      continue;
    }
    if (node.type === "decision") {
      const sourceQuestion = decision.questionId
        ? questions.find((question) => question.id === decision.questionId)
        : undefined;
      if (sourceQuestion) {
        connect(
          node,
          {
            id: sourceQuestion.id,
            type: "question",
            label: sourceQuestion.title,
            scope: { ...sourceQuestion.scope },
            status: sourceQuestion.status,
          },
          "source_question",
        );
      }
      for (const artifact of artifacts.filter((candidate) =>
        candidate.versions.some((version) => version.citedDecisionIds.includes(decision.id)),
      )) {
        const currentStatus = artifact.versions.find((version) => version.id === artifact.currentVersionId)?.status;
        connect(
          node,
          {
            id: artifact.id,
            type: "artifact",
            label: artifact.title,
            scope: { ...artifact.scope },
            ...(currentStatus ? { status: currentStatus } : {}),
          },
          "cited_by_artifact",
        );
      }
      for (const assumption of assumptions.filter((candidate) => candidate.confirmedDecisionId === decision.id)) {
        connect(
          node,
          {
            id: assumption.id,
            type: "assumption",
            label: assumption.statement,
            scope: { ...assumption.scope },
            status: assumption.status,
          },
          "confirmed_assumption",
        );
      }
      addSnapshotConsumers(node, decision.id);
    } else if (node.type === "question") {
      const question = questions.find((candidate) => candidate.id === node.id);
      if (!question) continue;
      const sourceRun = question.runId ? runs.find((run) => run.id === question.runId) : undefined;
      if (sourceRun) {
        connect(
          node,
          {
            id: sourceRun.id,
            type: "run",
            label: sourceRun.taskSummary,
            scope: { ...sourceRun.scope },
            status: sourceRun.status,
          },
          "created_in_run",
        );
      }
      for (const link of question.relatedLinks ?? []) recordLink(node, link.type, link.url);
    } else if (node.type === "artifact") {
      const artifact = artifacts.find((candidate) => candidate.id === node.id);
      if (!artifact) continue;
      for (const version of artifact.versions.filter((candidate) => candidate.citedDecisionIds.includes(decision.id))) {
        connect(
          node,
          {
            id: version.id,
            type: "artifact_version",
            label: version.summary,
            scope: { ...artifact.scope },
            status: version.status,
          },
          "contains_citing_version",
        );
      }
    } else if (node.type === "artifact_version") {
      const artifact = artifacts.find((candidate) => candidate.versions.some((version) => version.id === node.id));
      const version = artifact?.versions.find((candidate) => candidate.id === node.id);
      const sourceRun = version?.runId ? runs.find((run) => run.id === version.runId) : undefined;
      if (sourceRun) {
        connect(
          node,
          {
            id: sourceRun.id,
            type: "run",
            label: sourceRun.taskSummary,
            scope: { ...sourceRun.scope },
            status: sourceRun.status,
          },
          "created_in_run",
        );
      }
      addSnapshotConsumers(node, node.id);
    } else if (node.type === "assumption") {
      const assumption = assumptions.find((candidate) => candidate.id === node.id);
      const sourceRun = assumption?.runId ? runs.find((run) => run.id === assumption.runId) : undefined;
      if (sourceRun) {
        connect(
          node,
          {
            id: sourceRun.id,
            type: "run",
            label: sourceRun.taskSummary,
            scope: { ...sourceRun.scope },
            status: sourceRun.status,
          },
          "created_in_run",
        );
      }
      addSnapshotConsumers(node, node.id);
    } else if (node.type === "context_snapshot") {
      const snapshot = contextSnapshots.find((candidate) => candidate.id === node.id);
      const consumerRun = snapshot?.runId ? runs.find((run) => run.id === snapshot.runId) : undefined;
      if (consumerRun) {
        connect(
          node,
          {
            id: consumerRun.id,
            type: "run",
            label: consumerRun.taskSummary,
            scope: { ...consumerRun.scope },
            status: consumerRun.status,
          },
          "context_used_by_run",
        );
      }
    } else if (node.type === "run") {
      const run = runs.find((candidate) => candidate.id === node.id);
      if (!run) continue;
      for (const continuation of runs.filter((candidate) => candidate.continuesRunId === run.id)) {
        connect(
          node,
          {
            id: continuation.id,
            type: "run",
            label: continuation.taskSummary,
            scope: { ...continuation.scope },
            status: continuation.status,
          },
          "continued_by_run",
        );
      }
      for (const question of questions.filter((candidate) => candidate.runId === run.id)) {
        connect(
          node,
          {
            id: question.id,
            type: "question",
            label: question.title,
            scope: { ...question.scope },
            status: question.status,
          },
          "produced_question",
        );
      }
      for (const assumption of assumptions.filter((candidate) => candidate.runId === run.id)) {
        connect(
          node,
          {
            id: assumption.id,
            type: "assumption",
            label: assumption.statement,
            scope: { ...assumption.scope },
            status: assumption.status,
          },
          "produced_assumption",
        );
      }
      for (const artifact of artifacts) {
        for (const version of artifact.versions.filter((candidate) => candidate.runId === run.id)) {
          connect(
            node,
            {
              id: version.id,
              type: "artifact_version",
              label: version.summary,
              scope: { ...artifact.scope },
              status: version.status,
            },
            "produced_artifact_version",
          );
        }
      }
      for (const url of run.externalLinks) recordLink(node, "run_external", url);
      for (const url of run.resultLinks) recordLink(node, "run_result", url);
    }
  }

  const impactNodes = [...nodes.values()];
  const valuesFor = (type: DecisionImpactNodeType): readonly string[] =>
    impactNodes.filter((node) => node.type === type).map((node) => node.id);
  const scopedValues = (key: keyof Scope): readonly string[] => [
    ...new Set(impactNodes.flatMap((node) => (node.scope?.[key] ? [node.scope[key]!] : []))),
  ];
  return {
    artifactIds: valuesFor("artifact"),
    artifactVersionIds: valuesFor("artifact_version"),
    assumptionIds: valuesFor("assumption"),
    questionIds: valuesFor("question"),
    contextSnapshotIds: valuesFor("context_snapshot"),
    runIds: valuesFor("run"),
    workItems: scopedValues("workItem"),
    branches: scopedValues("branch"),
    repositories: scopedValues("repository"),
    links: [...links.values()],
    nodes: impactNodes,
    edges,
    maxDepthReached: Math.max(...impactNodes.map((node) => node.depth)),
    truncated,
  };
}
