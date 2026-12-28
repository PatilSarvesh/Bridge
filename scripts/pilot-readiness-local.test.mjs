import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { validateLocalEvidenceEnvironment } from "./pilot-readiness-local.mjs";

const validEnvironment = {
  BRIDGE_TEST_DATABASE_URL: "postgresql://bridge:bridge@127.0.0.1:5433/bridge_test",
  BRIDGE_RESTORE_DATABASE_URL: "postgresql://bridge:bridge@127.0.0.1:5433/bridge_restore",
};

test("local evidence rejects missing database targets", () => {
  const result = validateLocalEvidenceEnvironment({});
  assert.equal(result.targets.test, null);
  assert.equal(result.targets.restore, null);
  assert.match(result.errors.join("\n"), /BRIDGE_TEST_DATABASE_URL is required/);
  assert.match(result.errors.join("\n"), /BRIDGE_RESTORE_DATABASE_URL is required/);
});

test("local evidence requires two explicit loopback database targets", () => {
  const result = validateLocalEvidenceEnvironment(validEnvironment);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.targets.test, {
    database: "bridge_test",
    host: "127.0.0.1",
    port: "5433",
  });
  assert.deepEqual(result.targets.restore, {
    database: "bridge_restore",
    host: "127.0.0.1",
    port: "5433",
  });
});

test("local evidence rejects remote database targets", () => {
  const result = validateLocalEvidenceEnvironment({
    ...validEnvironment,
    BRIDGE_TEST_DATABASE_URL: "postgresql://bridge:bridge@db.example/bridge_test",
  });
  assert.match(result.errors.join("\n"), /BRIDGE_TEST_DATABASE_URL must target 127\.0\.0\.1/);
});

test("local evidence rejects the same test and restore database", () => {
  const result = validateLocalEvidenceEnvironment({
    ...validEnvironment,
    BRIDGE_RESTORE_DATABASE_URL: validEnvironment.BRIDGE_TEST_DATABASE_URL,
  });
  assert.match(result.errors.join("\n"), /must target different databases/);
});

test("local evidence rejects a restore target that matches the configured application database", () => {
  const result = validateLocalEvidenceEnvironment({
    ...validEnvironment,
    DATABASE_URL: validEnvironment.BRIDGE_RESTORE_DATABASE_URL,
  });
  assert.match(result.errors.join("\n"), /must not use the configured application database name/);
});

test("local evidence refuses application and seed aliases, regardless of host, port or role", () => {
  for (const [name, target, url] of [
    ["DATABASE_URL", "BRIDGE_TEST_DATABASE_URL", "postgres://runtime@localhost:5433/bridge_test"],
    ["BRIDGE_DEV_SEED_DATABASE_URL", "BRIDGE_TEST_DATABASE_URL", "postgres://seed@127.0.0.1:15433/bridge_test"],
    ["DATABASE_URL", "BRIDGE_RESTORE_DATABASE_URL", "postgres://runtime@localhost:5433/bridge%5Frestore"],
  ]) {
    const result = validateLocalEvidenceEnvironment({ ...validEnvironment, [name]: url });
    assert.ok(result.errors.some((error) => error.startsWith(`${target} must not use`)));
  }
});

test("local evidence rejects ambiguous, default and aliased test targets", () => {
  for (const url of [
    "postgres://bridge@127.0.0.1:5433/bridge_test?host=remote.invalid",
    "postgres://bridge@127.0.0.1/bridge_test",
    "postgres://127.0.0.1:5433/bridge_test",
    "postgres://bridge@127.0.0.1:5433/bridge",
    "postgres://bridge@127.0.0.1:5433/postgres",
    "postgres://bridge@127.0.0.1:5433/bridge_restore",
  ]) {
    assert.notEqual(
      validateLocalEvidenceEnvironment({ ...validEnvironment, BRIDGE_TEST_DATABASE_URL: url }).errors.length,
      0,
    );
  }
});

test("a configured application URL with competing database selectors fails closed", () => {
  const result = validateLocalEvidenceEnvironment({
    ...validEnvironment,
    DATABASE_URL: "postgresql://runtime@localhost/bridge_test?dbname=different",
  });
  assert.match(result.errors.join("\n"), /DATABASE_URL must identify an explicit database name/);
});

test("invalid targets return before any command, without printing connection details", () => {
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("./pilot-readiness-local.mjs", import.meta.url)), "--json"],
    {
      env: {
        ...validEnvironment,
        NODE_ENV: "production",
        DATABASE_URL: "postgres://runtime:do-not-print@localhost/bridge_test",
      },
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 2);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.checks, []);
  assert.ok(report.errors.some((error) => error.includes("production environment")));
  assert.ok(report.errors.some((error) => error.startsWith("BRIDGE_TEST_DATABASE_URL must not use")));
  assert.doesNotMatch(result.stdout + result.stderr, /do-not-print|postgres(?:ql)?:\/\//);
});
