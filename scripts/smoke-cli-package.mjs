import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { installLocalCli } from "./installed-cli.mjs";

const temporaryRoot = await mkdtemp(join(tmpdir(), "bridge-cli-package-smoke-"));
const repository = join(temporaryRoot, "fresh-repository");

function run(command, args, cwd = repository) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      CI: "true",
      NPM_CONFIG_CACHE: join(temporaryRoot, "npm-cache"),
    },
  });
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(" ")} failed.\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
  );
  return result.stdout;
}

try {
  await mkdir(repository, { recursive: true });
  const { executable: bridge, packageName, version } = await installLocalCli(temporaryRoot, repository);
  const help = run(bridge, ["--help"]);
  assert.match(help, /Bridge CLI/);
  assert.match(help, /bridge conformance/);

  const preview = run(bridge, [
    "init",
    "--name",
    "Distribution Smoke Project",
    "--client",
    "codex",
    "--api-url",
    "http://127.0.0.1:4000",
    "--dry-run",
  ]);
  assert.match(preview, /"dryRun": true/);
  assert.match(preview, /"registrationDisposition": "would_register"/);
  await assert.rejects(access(join(repository, ".bridge")));

  process.stdout.write(
    `${JSON.stringify(
      {
        ok: true,
        package: packageName,
        version,
        executable: "bridge",
        checks: ["global-tarball-install", "symlinked-entrypoint", "dry-run-bootstrap"],
      },
      null,
      2,
    )}\n`,
  );
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
