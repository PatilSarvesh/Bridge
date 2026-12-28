import assert from "node:assert/strict";
import test from "node:test";
import { assertRestoredPilotEvidence } from "./verify-ci-restore-evidence.mjs";

const evidence = {
  passed: true,
  rowCounts: {
    bridge_questions: 2,
    bridge_decisions: 2,
    bridge_artifacts: 1,
    bridge_artifact_versions: 2,
    bridge_agent_runs: 2,
  },
  migrationHistory: { present: true, appliedCount: 10 },
  artifactContent: { checkedCount: 2, hashMismatchIds: [] },
  relationalIntegrity: { tenantScopeMismatchCount: 0, artifactPointerMismatchCount: 0 },
};

test("the restore exercise requires matching populated, verified reports", () => {
  assert.doesNotThrow(() => assertRestoredPilotEvidence(evidence, structuredClone(evidence)));
  const missingRows = { ...evidence, rowCounts: { ...evidence.rowCounts, bridge_decisions: 0 } };
  assert.throws(() => assertRestoredPilotEvidence(missingRows, missingRows), /Missing bridge_decisions evidence/);
  assert.throws(() => assertRestoredPilotEvidence(evidence, missingRows), /rowCounts/);
  assert.throws(() => assertRestoredPilotEvidence(evidence, { ...evidence, passed: false }), /must pass/);
  const missingArtifactCheck = { ...evidence, artifactContent: { checkedCount: 0, hashMismatchIds: [] } };
  assert.throws(() => assertRestoredPilotEvidence(missingArtifactCheck, missingArtifactCheck));
});
