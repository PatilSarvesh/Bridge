import assert from "node:assert/strict";
import test from "node:test";
import { onboardingTargets } from "./postgres-onboarding.mjs";

const valid = {
  BRIDGE_TEST_DATABASE_URL: "postgresql://bridge@127.0.0.1:5433/bridge_test",
  BRIDGE_TEST_RUNTIME_DATABASE_URL: "postgresql://bridge_runtime@127.0.0.1:5433/bridge_test",
};

test("onboarding requires an isolated local test cluster with distinct roles", () => {
  assert.deepEqual(onboardingTargets(valid), {
    databaseUrl: valid.BRIDGE_TEST_RUNTIME_DATABASE_URL,
    devSeedDatabaseUrl: valid.BRIDGE_TEST_DATABASE_URL,
  });
  for (const override of [
    { NODE_ENV: "production" },
    { DATABASE_URL: valid.BRIDGE_TEST_DATABASE_URL },
    { BRIDGE_DEV_SEED_DATABASE_URL: valid.BRIDGE_TEST_DATABASE_URL },
    { BRIDGE_TEST_DATABASE_URL: "" },
    { BRIDGE_TEST_RUNTIME_DATABASE_URL: undefined },
    { BRIDGE_TEST_DATABASE_URL: valid.BRIDGE_TEST_RUNTIME_DATABASE_URL },
    { BRIDGE_TEST_RUNTIME_DATABASE_URL: valid.BRIDGE_TEST_DATABASE_URL },
    { BRIDGE_TEST_DATABASE_URL: "postgres://admin@remote.invalid:5433/bridge_test" },
    { BRIDGE_TEST_DATABASE_URL: "postgres://admin@127.0.0.1:5433/bridge" },
    { BRIDGE_TEST_DATABASE_URL: "postgres://admin@127.0.0.1:5432/bridge_test" },
    { BRIDGE_TEST_DATABASE_URL: "postgres://admin@127.0.0.1/bridge_test" },
    { BRIDGE_TEST_RUNTIME_DATABASE_URL: "postgres://bridge_runtime@127.0.0.1:0/bridge_test" },
    { BRIDGE_TEST_DATABASE_URL: valid.BRIDGE_TEST_DATABASE_URL + "?host=remote.invalid" },
  ]) {
    assert.throws(() => onboardingTargets({ ...valid, ...override }));
  }
});
