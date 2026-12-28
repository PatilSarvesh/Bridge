import assert from "node:assert/strict";
import test from "node:test";
import { pilotBrowserRoute } from "./browser-pilot-routing.mjs";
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

test("the browser pilot forwards its built API origin only to the test-owned API", () => {
  const dashboard = "http://127.0.0.1:43210";
  const api = "http://127.0.0.1:43211";
  assert.deepEqual(pilotBrowserRoute(`${dashboard}/_next/static/app.js`, dashboard, api), { kind: "dashboard" });
  assert.deepEqual(pilotBrowserRoute("http://127.0.0.1:4000/v1/projects?sort=recent", dashboard, api), {
    kind: "api",
    target: `${api}/v1/projects?sort=recent`,
  });
  assert.deepEqual(pilotBrowserRoute("http://127.0.0.1:4000//external.test/path", dashboard, api), {
    kind: "api",
    target: `${api}//external.test/path`,
  });
  for (const unexpected of [
    "http://localhost:4000/v1/projects",
    "https://external.test/v1/projects",
    `${api}/v1/projects`,
  ]) {
    assert.deepEqual(pilotBrowserRoute(unexpected, dashboard, api), { kind: "blocked" });
  }
});
