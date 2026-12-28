import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export function assertRestoredPilotEvidence(source, restore) {
  assert.equal(source?.passed, true, "Source database must pass the read-only verifier.");
  assert.equal(restore?.passed, true, "Restored database must pass the read-only verifier.");
  for (const table of [
    "bridge_questions",
    "bridge_decisions",
    "bridge_artifacts",
    "bridge_artifact_versions",
    "bridge_agent_runs",
  ]) {
    assert.ok(
      Number.isSafeInteger(source.rowCounts?.[table]) && source.rowCounts[table] > 0,
      `Missing ${table} evidence.`,
    );
  }
  assert.ok(source.migrationHistory?.appliedCount > 0, "The source must have a migration history.");
  assert.equal(source.artifactContent?.checkedCount, source.rowCounts.bridge_artifact_versions);
  for (const key of ["rowCounts", "migrationHistory", "artifactContent", "relationalIntegrity"]) {
    assert.deepEqual(restore[key], source[key], `Restore verification mismatch: ${key}.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [source, restore] = await Promise.all(
      process.argv.slice(2).map(async (file) => JSON.parse(await readFile(file, "utf8"))),
    );
    assertRestoredPilotEvidence(source, restore);
    console.log(
      "Synthetic PostgreSQL dump and restore passed: matching row counts, migration history and artifact integrity.",
    );
  } catch {
    // Never print reports or the underlying database error here.
    console.error("Synthetic PostgreSQL restore verification failed.");
    process.exitCode = 1;
  }
}
