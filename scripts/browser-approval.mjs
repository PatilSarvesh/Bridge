import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { pilotBrowserRoute } from "./browser-pilot-routing.mjs";

const web = fileURLToPath(new URL("../apps/web/", import.meta.url));
const next = createRequire(join(web, "package.json")).resolve("next/dist/bin/next");

async function startDashboard() {
  const child = spawn(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", "0"], {
    cwd: web,
    env: { PATH: process.env.PATH, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = once(child, "close");
  const close = async () => {
    child.kill();
    await closed;
  };
  try {
    const url = await new Promise((resolve, reject) => {
      let output = "";
      const timer = setTimeout(() => reject(new Error("Timed out starting the built dashboard")), 30000);
      child.stdout.on("data", (chunk) => {
        output += chunk;
        const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
        if (address && output.includes("Ready")) {
          clearTimeout(timer);
          resolve(address);
        }
      });
      child.once("close", () => {
        clearTimeout(timer);
        reject(new Error("Dashboard stopped. Run pnpm build before pilot:browser."));
      });
    });
    return { url, close };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function reviewInBrowser({ projectId, questionId, owner, publication, publishRevision, agent, apiUrl }) {
  const dashboard = await startDashboard();
  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage({ serviceWorkers: "block" });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.name));
    // The public API origin is embedded in the build. Never send requests there directly;
    // it may be another Bridge instance. Forward only to our ephemeral API, without redirects.
    await page.route("**/*", async (route) => {
      const request = pilotBrowserRoute(route.request().url(), dashboard.url, apiUrl);
      if (request.kind === "dashboard") return route.continue();
      if (request.kind === "blocked") return route.abort();
      const response = await route.fetch({ url: request.target, maxRedirects: 0, timeout: 5_000 });
      if (response.status() >= 300 && response.status() < 400) return route.abort();
      return route.fulfill({ response });
    });
    async function submit(label, path) {
      const [response] = await Promise.all([
        page.waitForResponse((res) => {
          const request = pilotBrowserRoute(res.url(), dashboard.url, apiUrl);
          return request.kind === "api" && request.target === apiUrl + path && res.request().method() === "POST";
        }),
        page.getByRole("button", { name: label, exact: true }).click(),
      ]);
      assert.equal(response.status(), 201, label);
      return response.json();
    }

    const query = new URLSearchParams({ projectId, questionId, view: "questions" });
    await page.goto(dashboard.url + "/?" + query);
    const local = page.getByRole("button", { name: /Browser storage/ });
    await local.waitFor();
    assert.equal(await page.getByLabel("Current project").inputValue(), projectId);
    assert.equal(await page.getByLabel("Preview authority as").inputValue(), owner);
    await local.click();
    assert.equal(await local.getAttribute("aria-pressed"), "true");
    async function enterRationale(label, action, reason) {
      const field = page.getByLabel(label);
      const button = page.getByRole("button", { name: action, exact: true });
      await field.waitFor();
      assert.equal(await field.inputValue(), "");
      assert.ok(await button.isDisabled());
      await field.fill("  short  ");
      assert.ok(await button.isDisabled());
      await field.fill(reason);
    }
    await enterRationale(
      "Required decision rationale",
      "Accept selected answer",
      "The first release is a single-device prototype.",
    );
    const decision = await submit("Accept selected answer", `/v1/questions/${questionId}/accept`);
    await page.getByText("Decision accepted.", { exact: true }).waitFor();

    const artifactId = publication.artifact.id;
    const getSpecification = () => agent("spec", "get", artifactId);
    const versionPath = ({ version }) => `/v1/artifact-versions/${version.id}`;
    const specUrl = dashboard.url + "/?" + new URLSearchParams({ projectId, artifactId, view: "specifications" });
    async function openSpecification() {
      await page.goto(specUrl);
      await page.getByRole("heading", { name: publication.artifact.title }).waitFor();
    }
    const openFeedback = () => page.locator("summary").filter({ hasText: "Review feedback" }).click();
    const rationale = "Confirmed the browser-only constraint for this version.";
    const approve = async (target) => {
      const label = `Record approval for version ${target.version.version}`;
      await enterRationale("Required approval rationale", label, rationale);
      await submit(label, versionPath(target) + "/approve");
      await page.getByText(`Specification approved by ${owner}.`, { exact: true }).waitFor();
    };
    async function tryApprove(target, principal, status) {
      const response = await fetch(apiUrl + versionPath(target) + "/approve", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
        headers: { "content-type": "application/json", "x-bridge-principal-id": principal },
        body: JSON.stringify({ rationale }),
      });
      assert.equal(response.status, status);
    }

    await openSpecification();
    await openFeedback();
    const comment = "The storage boundary matches the accepted decision.";
    await page.getByLabel("Feedback", { exact: true }).fill(comment);
    await submit("Post review comment", versionPath(publication) + "/reviews");
    assert.equal((await agent("spec", "pull")).count, 0);
    await approve(publication);
    const saved = await getSpecification();
    assert.equal(saved.approvedVersionId, publication.version.id);
    assert.ok(saved.versions[0].reviews.some((review) => review.body === comment && review.reviewerId === owner));

    const rejected = await publishRevision("Allow hosted accounts as a fallback for local storage.");
    await openSpecification();
    await openFeedback();
    await page.getByLabel("Review action").selectOption("changes_requested");
    await page.getByLabel("Feedback", { exact: true }).fill("Keep the accepted browser-only storage boundary.");
    await submit("Request changes", versionPath(rejected) + "/reviews");
    await page.getByText("Changes requested.", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Record approval for version 2", exact: true }).count(), 0);
    await tryApprove(rejected, owner, 409);
    assert.equal((await getSpecification()).approvedVersionId, publication.version.id);

    const replacement = await publishRevision(
      "Keep expenses on this device. Offline access must not require an account.",
    );
    await tryApprove(replacement, "agt_codex", 403);
    assert.equal((await getSpecification()).approvedVersionId, publication.version.id);
    await openSpecification();
    await approve(replacement);
    const replaced = await getSpecification();
    assert.equal(replaced.approvedVersionId, replacement.version.id);
    assert.equal(replaced.versions.find((version) => version.id === publication.version.id)?.status, "superseded");
    assert.ok(
      replaced.versions
        .find((version) => version.id === rejected.version.id)
        ?.reviews.some((review) => review.status === "changes_requested" && review.reviewerId === owner),
    );
    assert.deepEqual(errors, []);
    return { decision, replacement };
  } finally {
    try {
      await browser?.close();
    } finally {
      await dashboard.close();
    }
  }
}
