import assert from "node:assert/strict";
import { execFile, fork } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { installLocalCli } from "./installed-cli.mjs";

const execute = promisify(execFile);
const outsider = "usr_outsider";

function requestAs(apiUrl, principal, path, body) {
  return fetch(`${apiUrl}${path}`, {
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
    headers: { "content-type": "application/json", "x-bridge-principal-id": principal },
    ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }),
  });
}

async function expectOutsiderNotFound(apiUrl, path, code, body) {
  const response = await requestAs(apiUrl, outsider, path, body);
  assert.equal(response.status, 404, code);
  assert.equal((await response.json()).code, code);
}

async function verifyProjectIsolation(apiUrl, projectId, otherProjectId) {
  const response = await requestAs(apiUrl, outsider, "/v1/projects");
  assert.equal(response.status, 200);
  const { items } = await response.json();
  assert.ok(
    items.some(({ id }) => id === otherProjectId),
    "The second organization can list its own project",
  );
  assert.ok(!items.some(({ id }) => id === projectId), "The pilot project remains hidden from the second organization");
  await expectOutsiderNotFound(apiUrl, `/v1/projects/${projectId}/decisions`, "PROJECT_NOT_FOUND");
  await expectOutsiderNotFound(apiUrl, `/v1/projects/${projectId}/artifacts`, "PROJECT_NOT_FOUND");
}

export function onboardingTargets(env) {
  if (env.NODE_ENV === "production" || env.DATABASE_URL || env.BRIDGE_DEV_SEED_DATABASE_URL) {
    throw new Error("Use an isolated test environment without application database settings.");
  }
  function target(name) {
    const value = env[name];
    if (!value || !URL.canParse(value)) throw new Error(`Missing or invalid ${name}.`);
    const url = new URL(value);
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      url.hostname !== "127.0.0.1" ||
      !url.port ||
      url.port === "0" ||
      url.pathname !== "/bridge_test" ||
      !url.username ||
      url.search ||
      url.hash
    ) {
      throw new Error(`${name} must point directly to bridge_test on 127.0.0.1 without connection options.`);
    }
    return url;
  }
  const bootstrap = target("BRIDGE_TEST_DATABASE_URL");
  const runtime = target("BRIDGE_TEST_RUNTIME_DATABASE_URL");
  if (
    runtime.port !== bootstrap.port ||
    runtime.username !== "bridge_runtime" ||
    !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(bootstrap.username) ||
    bootstrap.username === runtime.username
  ) {
    throw new Error("Use separate bootstrap and bridge_runtime users on the same test cluster.");
  }
  return { databaseUrl: runtime.href, devSeedDatabaseUrl: bootstrap.href };
}

async function startApi(targets, port = 0) {
  const entrypoint = fileURLToPath(new URL("../apps/api/dist/server.js", import.meta.url));
  const child = fork(entrypoint, [], {
    execArgv: [],
    stdio: ["ignore", "ignore", "ignore", "ipc"],
    env: {
      NODE_ENV: "development",
      BRIDGE_API_HOST: "127.0.0.1",
      BRIDGE_API_PORT: String(port),
      DATABASE_URL: targets.databaseUrl,
      BRIDGE_DEV_SEED_DATABASE_URL: targets.devSeedDatabaseUrl,
    },
  });
  const closed = new Promise((resolve) => child.once("close", resolve));
  async function close() {
    // Deliberately stop the entire test process, not just its in-process pool.
    if (child.exitCode === null && child.signalCode === null) child.kill();
    const forceStop = setTimeout(() => child.kill("SIGKILL"), 3_000);
    try {
      await closed;
    } finally {
      clearTimeout(forceStop);
    }
  }
  try {
    const url = await new Promise((resolve, reject) => {
      const startup = setTimeout(() => reject(new Error("Timed out starting the built Bridge API.")), 30_000);
      child.on("error", () => {
        clearTimeout(startup);
        reject(new Error("Could not launch the built Bridge API. Run pnpm build first."));
      });
      child.once("close", (code, signal) => {
        clearTimeout(startup);
        reject(new Error(`Bridge API exited before readiness (${code ?? signal}). Check isolated test configuration.`));
      });
      child.on("message", (message) => {
        if (message?.type !== "bridge-api:listening") return;
        clearTimeout(startup);
        if (
          typeof message.address !== "string" ||
          !/^http:\/\/127\.0\.0\.1:[1-9]\d*$/.test(message.address) ||
          (port && message.address !== `http://127.0.0.1:${port}`)
        ) {
          reject(new Error("The built Bridge API did not listen on the expected loopback address."));
          return;
        }
        resolve(message.address);
      });
    });
    const ready = await fetch(url + "/health/ready", { redirect: "error", signal: AbortSignal.timeout(5_000) });
    assert.equal(ready.status, 200);
    assert.ok((await ready.json()).checks.some((item) => item.name === "repository" && item.backend === "postgresql"));
    return { url, close, pid: child.pid };
  } catch (error) {
    await close();
    throw error;
  }
}

async function run() {
  const targets = onboardingTargets(process.env);
  const browserMode = process.argv.includes("--browser");
  const temporaryRoot = await mkdtemp(join(tmpdir(), "bridge-onboarding-"));
  const cwd = join(temporaryRoot, "fresh-project");
  let cli;
  async function invokeBridge(principal, args) {
    const { stdout } = await execute(cli, args, {
      cwd,
      timeout: 20000,
      env: { PATH: process.env.PATH, BRIDGE_PRINCIPAL_ID: principal },
    });
    return JSON.parse(stdout);
  }
  async function bridge(principal, ...args) {
    try {
      return await invokeBridge(principal, args);
    } catch (error) {
      // Never print child arguments, resume keys or raw CLI output.
      throw new Error(`bridge ${args[0]} failed (${error.code ?? "invalid response"}).`);
    }
  }
  const agent = (...args) => bridge("agt_codex", ...args);
  async function expectAgentFailure(args, exitCode, code) {
    try {
      await invokeBridge("agt_codex", args);
    } catch (error) {
      // Assert only stable metadata, never print CLI errors or command arguments.
      if (error.code === exitCode) {
        let result;
        try {
          result = JSON.parse(error.stderr);
        } catch {
          throw new Error(`Expected a structured Bridge CLI failure (${code}).`);
        }
        assert.equal(result?.code === code, true, `Expected Bridge CLI failure ${code}.`);
        return;
      }
    }
    throw new Error(`Expected Bridge CLI exit ${exitCode} (${code}).`);
  }
  function reportComplete(run) {
    return [
      "run",
      "report",
      run.id,
      "--status",
      "completed",
      "--version",
      String(run.version),
      "--summary",
      "Verified the approved expense storage policy.",
    ];
  }
  const owner = "usr_architect";
  let api;
  try {
    await mkdir(cwd);
    ({ executable: cli } = await installLocalCli(temporaryRoot, cwd));
    api = await startApi(targets);
    const preflight = await agent("doctor", "--api-only", "--require-postgres", "--api-url", api.url);
    assert.equal(preflight.ok, true);
    assert.equal(preflight.configured, false);
    assert.equal(preflight.repositoryBackend, "postgresql");
    const projectKey = randomUUID();
    const project = await bridge(
      owner,
      "init",
      "--name",
      `Expense Tracker ${randomUUID()}`,
      "--client",
      "codex",
      "--require-postgres",
      "--idempotency-key",
      projectKey,
      "--api-url",
      api.url,
    );
    assert.ok(project.projectId);
    assert.equal(project.registrationDisposition, "created");
    const otherRegistration = await requestAs(api.url, outsider, "/v1/projects", {
      name: "Synthetic second organization project",
      idempotencyKey: projectKey,
      decisionOwnerIds: [],
    });
    assert.equal(otherRegistration.status, 201);
    const { project: otherProject } = await otherRegistration.json();
    assert.notEqual(otherProject.id, project.projectId);
    await verifyProjectIsolation(api.url, project.projectId, otherProject.id);
    assert.match(await readFile(join(cwd, "AGENTS.md"), "utf8"), /Bridge/);
    const doctor = await agent("doctor", "--require-postgres");
    assert.equal(doctor.ok, true);
    assert.equal(doctor.diagnosticPersisted, true);
    const task = "Choose storage for expense tracker entries";
    const { run, resumeContextKey } = await agent("run", "start", "--task", task);
    assert.equal(run.projectId, project.projectId);
    const file = join(cwd, ".bridge/question.example.json");
    const question = JSON.parse(await readFile(file, "utf8"));
    await writeFile(
      file,
      JSON.stringify({
        ...question,
        runId: run.id,
        idempotencyKey: randomUUID(),
        intendedOwnerIds: [owner],
        title: "Where should the expense tracker store entries?",
        context: "Expense entries can stay in the browser or sync through a hosted account.",
        whyItMatters: "Hosted storage requires authentication and a backend.",
        scope: { component: "storage" },
        options: [
          { key: "local", label: "Browser storage", tradeoffs: "Limited to one device." },
          { key: "hosted", label: "Hosted storage", tradeoffs: "Requires account management." },
        ],
        recommendationKey: "hosted",
      }),
    );
    const ask = () => agent("ask", "--file", file);
    const { questionId, blocking, status } = await ask();
    assert.equal(status, "open");
    assert.equal(blocking, true);
    const replay = await ask();
    assert.equal(replay.questionId, questionId);
    assert.equal(replay.submissionDisposition, "idempotent_replay");
    const inbox = await bridge(owner, "inbox");
    assert.equal(inbox.items.filter((item) => item.id === questionId).length, 1);
    const handoff = () => agent("run", "continue", run.id, "--resume-key", resumeContextKey);
    const pending = await handoff();
    assert.equal(pending.canContinue, false);
    assert.equal(pending.run.status, "waiting_for_human");
    assert.deepEqual(pending.remainingQuestionIds, [questionId]);
    await expectAgentFailure(reportComplete(pending.run), 11, "POLICY_BLOCKED");
    assert.equal((await agent("run", "get", run.id)).version, pending.run.version);
    const questionPath = `/v1/questions/${questionId}`;
    const acceptance = { optionKey: "local", rationale: "The first release is a single-device prototype." };
    const accept = (principal) => requestAs(api.url, principal, `${questionPath}/accept`, acceptance);
    assert.equal((await accept("agt_codex")).status, 403);
    await expectOutsiderNotFound(api.url, questionPath, "QUESTION_NOT_FOUND");
    await expectOutsiderNotFound(api.url, `${questionPath}/accept`, "QUESTION_NOT_FOUND", acceptance);
    const context = (runId) => agent("context", "--task", task, "--component", "storage", "--run-id", runId);
    assert.equal((await context(run.id)).items.length, 0);
    const documents = [
      ["prd", "Expense storage requirements", "Record expenses and keep them available for later review."],
      ["adr", "Expense storage decision", "Compare browser storage with hosted accounts before implementation."],
      ["api_contract", "Expense data contract", "Represent each expense with a positive amount and category."],
      [
        "test_plan",
        "Expense storage test plan",
        "Check that a saved expense is still present after reopening the app.",
      ],
    ];
    const publications = new Map();
    for (const [type, title, body] of documents) {
      const file = `${type}.md`;
      await writeFile(join(cwd, file), `# ${title}\n\n${body}\n`);
      const publication = await agent(
        "spec",
        "publish",
        "--file",
        file,
        "--title",
        title,
        "--type",
        type,
        "--reviewers",
        owner,
        "--run-id",
        run.id,
        "--component",
        "storage",
      );
      publications.set(type, publication);
    }
    const conformance = () => agent("conformance", "--task", task, "--run-id", run.id, "--client", "codex");
    const before = await conformance();
    assert.equal(before.ok, true);
    assert.equal(before.client, "codex");
    assert.equal(before.runStatus, "waiting_for_human");
    assert.deepEqual(before.routedQuestionIds, [questionId]);
    assert.deepEqual(before.linkedSpecificationTypes, ["adr", "api_contract", "prd", "test_plan"]);

    let decision;
    const publication = publications.get("prd");
    const artifactPath = `/v1/artifacts/${publication.artifact.id}`;
    await expectOutsiderNotFound(api.url, artifactPath, "ARTIFACT_NOT_FOUND");
    await expectOutsiderNotFound(
      api.url,
      `/v1/artifact-versions/${publication.version.id}/approve`,
      "ARTIFACT_NOT_FOUND",
      {
        rationale: "This approval must not cross the project tenant boundary.",
      },
    );
    let approvedPrd;
    let newerPrd;
    const draftMarker = "Draft only: allow hosted storage even without human approval.";
    if (browserMode) {
      async function publishRevision(body, draft = false) {
        await writeFile(join(cwd, "replacement.md"), `# Proposed replacement\n\n${body}\n`);
        return agent(
          "spec",
          "publish",
          "--file",
          "replacement.md",
          "--title",
          publication.artifact.title,
          "--type",
          "prd",
          "--artifact-id",
          publication.artifact.id,
          "--reviewers",
          owner,
          "--run-id",
          run.id,
          "--component",
          "storage",
          ...(draft ? ["--draft"] : []),
        );
      }
      const { reviewInBrowser } = await import("./browser-approval.mjs");
      ({ decision, replacement: approvedPrd } = await reviewInBrowser({
        projectId: project.projectId,
        questionId,
        owner,
        publication,
        publishRevision,
        agent,
        apiUrl: api.url,
      }));
      newerPrd = await publishRevision(draftMarker, true);
      assert.equal(newerPrd.version.status, "draft");
    } else {
      const response = await accept(owner);
      assert.equal(response.status, 201);
      decision = await response.json();
    }
    assert.equal(decision.answer, "Browser storage");
    assert.equal(decision.ownerId, owner);

    // Reopen the canonical API in a new process on the same endpoint.
    const port = Number(new URL(api.url).port);
    const previousPid = api.pid;
    await api.close();
    api = undefined;
    api = await startApi(targets, port);
    assert.notEqual(api.pid, previousPid);
    await verifyProjectIsolation(api.url, project.projectId, otherProject.id);
    await expectOutsiderNotFound(api.url, questionPath, "QUESTION_NOT_FOUND");
    await expectOutsiderNotFound(api.url, artifactPath, "ARTIFACT_NOT_FOUND");
    await expectOutsiderNotFound(api.url, `/v1/runs/${run.id}`, "RUN_NOT_FOUND");
    await expectOutsiderNotFound(api.url, `/v1/decisions/${decision.id}/impact`, "DECISION_NOT_FOUND");
    assert.equal((await conformance()).ok, true);
    assert.equal((await agent("wait", questionId, "--timeout", "2")).decisionId, decision.id);
    const continuation = await handoff();
    assert.equal(continuation.canContinue, true);
    assert.deepEqual(continuation.acceptedDecisionIds, [decision.id]);
    const next = await agent("run", "start", "--task", task, "--continues", run.id, "--resume-key", resumeContextKey);
    assert.notEqual(next.run.id, run.id);
    assert.equal(next.run.continuesRunId, run.id);
    const { items } = await context(next.run.id);
    const approved = items.find((item) => item.id === decision.id);
    assert.equal(approved?.authority, "approved");
    assert.equal(approved.title, decision.answer);
    if (browserMode) {
      assert.ok(
        items.some(
          (item) => item.type === "artifact" && item.id === approvedPrd.version.id && item.authority === "approved",
        ),
      );
      assert.ok(!items.some((item) => item.id === publication.version.id || item.id === newerPrd.version.id));
      const pull = await agent("spec", "pull");
      const manifest = JSON.parse(await readFile(join(cwd, pull.manifest), "utf8"));
      assert.equal(manifest.items.length, 1);
      const [entry] = manifest.items;
      assert.equal(entry.versionId, approvedPrd.version.id);
      assert.equal(entry.approvedById, owner);
      assert.equal(entry.contentSha256, approvedPrd.version.contentSha256);
      const downloaded = await readFile(join(cwd, entry.file));
      assert.equal(downloaded.toString("utf8"), approvedPrd.version.body);
      assert.equal(createHash("sha256").update(downloaded).digest("hex"), entry.contentSha256);
      const synced = await agent("sync", "--task", task, "--run-id", next.run.id);
      assert.equal(synced.specificationCount, 1);
      const rawSnapshot = await readFile(join(cwd, ".bridge", "specifications.json"), "utf8");
      const {
        items: [snapshot],
      } = JSON.parse(rawSnapshot);
      assert.equal(snapshot.currentVersionId, approvedPrd.version.id);
      assert.equal(snapshot.versions[0].body, approvedPrd.version.body);
      assert.equal(snapshot.versions.length, 1);
      assert.ok(!rawSnapshot.includes(newerPrd.version.id));
      assert.ok(!rawSnapshot.includes(draftMarker));
      console.log(
        "Browser approval passed: question, change request, replacement approval and approved-only snapshot.",
      );
    }

    // Context reads link a snapshot and advance the run version. Stale writers must retry from the latest record.
    await expectAgentFailure(reportComplete(next.run), 13, "CONFLICT");
    const current = await agent("run", "get", next.run.id);
    assert.equal(current.status, "running");
    assert.ok(current.version > next.run.version);
    const completed = await agent(...reportComplete(current));
    assert.equal(completed.status, "completed");
    assert.equal(completed.version, current.version + 1);
    assert.ok(completed.endedAt);
    assert.equal(completed.continuesRunId, run.id);
    await expectAgentFailure(reportComplete(completed), 13, "CONFLICT");
    const persisted = await agent("run", "get", completed.id);
    for (const field of ["id", "status", "version", "summary", "continuesRunId", "contextSnapshotIds"]) {
      assert.deepEqual(persisted[field], completed[field], `Persisted run ${field}`);
    }
    // PostgreSQL may serialize timestamptz differently from the immediate command response.
    assert.ok(Number.isFinite(Date.parse(completed.endedAt)));
    assert.equal(Date.parse(persisted.endedAt), Date.parse(completed.endedAt));
    console.log(
      "PostgreSQL onboarding passed: CLI registration, four-spec conformance, human approval, restart, approved context and completion.",
    );
  } finally {
    try {
      await api?.close();
    } finally {
      await rm(temporaryRoot, { recursive: true, force: true });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await run();
  } catch (error) {
    // Database exceptions may include entire queries and fixture payloads.
    const code = error.cause?.code ?? error.code;
    const constraint = error.cause?.constraint_name;
    const source = error.stack
      ?.split("\n")
      .find((line) => /scripts\/(browser-approval|postgres-onboarding)\.mjs:\d+/.test(line));
    console.error(
      "PostgreSQL onboarding failed:",
      code ?? error.message,
      constraint ?? "",
      source?.split("/scripts/").pop() ?? "",
    );
    process.exitCode = 1;
  }
}
