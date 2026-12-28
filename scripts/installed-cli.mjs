import { execFile } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execute = promisify(execFile);

export async function installLocalCli(temporaryRoot, cwd) {
  const cliPackage = JSON.parse(await readFile(new URL("../apps/cli/package.json", import.meta.url), "utf8"));
  const tarball = fileURLToPath(new URL(`../dist/bridge-cli-${cliPackage.version}.tgz`, import.meta.url));
  try {
    await access(tarball);
  } catch {
    throw new Error("Missing CLI tarball. Run pnpm cli:pack before testing the installed CLI.");
  }

  const prefix = join(temporaryRoot, "cli-prefix");
  await execute(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["install", "--global", "--prefix", prefix, tarball, "--ignore-scripts", "--offline", "--no-audit", "--no-fund"],
    {
      cwd,
      timeout: 30_000,
      env: { ...process.env, CI: "true", NPM_CONFIG_CACHE: join(temporaryRoot, "npm-cache") },
    },
  );

  const executable = process.platform === "win32" ? join(prefix, "bridge.cmd") : join(prefix, "bin", "bridge");
  await access(executable);
  return { executable, packageName: cliPackage.name, version: cliPackage.version };
}
