import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const requiredTargets = ["BRIDGE_TEST_DATABASE_URL", "BRIDGE_RESTORE_DATABASE_URL"];
const reservedDatabases = new Set(["bridge", "postgres", "template0", "template1"]);

function parseLocalDatabaseTarget(name, value) {
  if (typeof value !== "string" || value.length === 0) {
    return { error: `${name} is required and must point to a local PostgreSQL database.` };
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    return { error: `${name} must be a valid PostgreSQL connection string.` };
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    return { error: `${name} must use the PostgreSQL protocol.` };
  }
  if (url.hostname !== "127.0.0.1") {
    return { error: `${name} must target 127.0.0.1 for local evidence.` };
  }
  if (
    !/^postgres(?:ql)?:\/\/[^@/?#\s]+@127\.0\.0\.1:\d+\/[a-zA-Z_][a-zA-Z_0-9-]*$/.test(value) ||
    !url.username ||
    !url.port ||
    url.port === "0"
  ) {
    return { error: `${name} must specify a role, explicit port and simple database name without URL options.` };
  }
  const database = url.pathname.slice(1);
  if (reservedDatabases.has(database.toLowerCase())) {
    return { error: `${name} must target a separate test or restore database, not a default database.` };
  }

  return {
    target: {
      database,
      host: url.hostname,
      port: url.port,
    },
    value,
  };
}

function configuredDatabaseName(value) {
  try {
    const url = new URL(value);
    if (!["postgres:", "postgresql:"].includes(url.protocol)) return undefined;
    const database = decodeURIComponent(url.pathname.slice(1));
    if (url.searchParams.getAll("dbname").some((name) => name !== database)) return undefined;
    return /^[a-zA-Z_][a-zA-Z_0-9-]*$/.test(database) ? database : undefined;
  } catch {
    return undefined;
  }
}

export function validateLocalEvidenceEnvironment(environment = process.env) {
  const errors = [];
  const parsed = new Map();

  if (environment.NODE_ENV === "production") {
    errors.push("Local evidence cannot run in a production environment.");
  }

  for (const name of requiredTargets) {
    const result = parseLocalDatabaseTarget(name, environment[name]);
    if (result.error) {
      errors.push(result.error);
    } else {
      parsed.set(name, result);
    }
  }

  const testTarget = parsed.get("BRIDGE_TEST_DATABASE_URL")?.target;
  const restoreTarget = parsed.get("BRIDGE_RESTORE_DATABASE_URL")?.target;
  if (testTarget && restoreTarget && testTarget.database === restoreTarget.database) {
    errors.push("BRIDGE_TEST_DATABASE_URL and BRIDGE_RESTORE_DATABASE_URL must target different databases.");
  }

  // Compare database names conservatively: different URL hosts or ports can lead to the
  // same database through a local alias or port forward. Never copy application URLs into reports.
  for (const name of ["DATABASE_URL", "BRIDGE_DEV_SEED_DATABASE_URL"]) {
    if (!environment[name]) continue;
    const database = configuredDatabaseName(environment[name]);
    if (!database) {
      errors.push(`${name} must identify an explicit database name, or be unset for local evidence.`);
      continue;
    }
    for (const [target, variable] of [
      [testTarget, requiredTargets[0]],
      [restoreTarget, requiredTargets[1]],
    ]) {
      if (target?.database === database) {
        errors.push(`${variable} must not use the configured application database name (${name}).`);
      }
    }
  }

  return {
    errors,
    targets: {
      test: testTarget ?? null,
      restore: restoreTarget ?? null,
    },
    values: {
      test: parsed.get("BRIDGE_TEST_DATABASE_URL")?.value ?? null,
      restore: parsed.get("BRIDGE_RESTORE_DATABASE_URL")?.value ?? null,
    },
  };
}

function commandName() {
  return process.platform === "win32" ? "pnpm.cmd" : "pnpm";
}

function runCheck(id, title, args, environment, quiet = false) {
  const result = spawnSync(commandName(), args, {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: environment,
    encoding: "utf8",
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
  });
  return {
    id,
    title,
    status: result.status === 0 ? "passed" : "failed",
    exitCode: result.status ?? 1,
  };
}

function finishReport(report, argv) {
  if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(report)}\n`);
  else process.stdout.write(`${formatReport(report)}\n`);
  return report.checks.every((check) => check.status === "passed") ? 0 : 1;
}

function formatReport(report) {
  const lines = ["Bridge local pilot-readiness evidence", ""];
  for (const check of report.checks) {
    lines.push(`${check.status.padEnd(7)} ${check.title}`);
  }
  if (report.errors.length > 0) {
    lines.push("", `Errors: ${report.errors.join("; ")}`);
  }
  return lines.join("\n");
}

export function runLocalEvidence(argv = process.argv.slice(2), environment = process.env) {
  const validation = validateLocalEvidenceEnvironment(environment);
  const quiet = argv.includes("--json");
  const report = {
    schemaVersion: 1,
    errors: validation.errors,
    checks: [],
    targets: validation.targets,
  };

  if (validation.errors.length > 0) {
    if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(report)}\n`);
    else process.stderr.write(`${formatReport(report)}\n`);
    return 2;
  }

  const smokeEnvironment = { ...environment };
  for (const name of [...requiredTargets, "DATABASE_URL", "BRIDGE_DEV_SEED_DATABASE_URL"]) {
    delete smokeEnvironment[name];
  }
  const testEnvironment = { ...smokeEnvironment, BRIDGE_TEST_DATABASE_URL: validation.values.test };
  report.checks.push(
    runCheck(
      "postgres-integration",
      "PostgreSQL integration and tenant-isolation tests",
      ["--filter", "@bridge/database", "test"],
      testEnvironment,
      quiet,
    ),
  );
  if (report.checks.at(-1).status !== "passed") return finishReport(report, argv);

  const restoreEnvironment = { ...smokeEnvironment, BRIDGE_RESTORE_DATABASE_URL: validation.values.restore };
  report.checks.push(
    runCheck(
      "restore-verifier",
      "Read-only restore verifier against a separate local target",
      ["restore:verify"],
      restoreEnvironment,
      quiet,
    ),
  );
  if (report.checks.at(-1).status !== "passed") return finishReport(report, argv);

  report.checks.push(
    runCheck(
      "fresh-project-cli",
      "Packaged CLI fresh-project dry-run smoke test",
      ["distribution:check"],
      smokeEnvironment,
      quiet,
    ),
  );
  return finishReport(report, argv);
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) process.exitCode = runLocalEvidence();
