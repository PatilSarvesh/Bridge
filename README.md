# Bridge

Bridge is a shared decision and specification control plane for teams working with AI agents.

Current work focuses on local PostgreSQL. AWS services and deployment are out of scope. Leave worker email delivery disabled. The optional SES adapter remains available in source. See [pilot decisions](docs/pilot-decisions.md#pilot-018--hosting).

## Workspace

```text
apps/api       REST API
apps/mcp       MCP server
apps/web       Human review application
apps/worker    Background worker
apps/cli       Repository and operator CLI
packages/*     Shared contracts, domain, and application services
```

## Development

The repository requires Node.js 24+ and pnpm 11+.

```bash
pnpm install
pnpm check
pnpm dev
```

For the repository-side controlled pilot readiness review, run `pnpm pilot:readiness` for a bounded report or `pnpm pilot:readiness -- --strict` as a deployment gate after the private staging, security, recovery, provider, and ownership evidence has been attached. The command is read-only and does not connect to PostgreSQL; strict mode returns exit code `10` while external evidence is missing. See [`docs/runbooks/pilot-readiness.md`](docs/runbooks/pilot-readiness.md).

For repeatable local evidence, provide two explicit `127.0.0.1` PostgreSQL targets and run the guarded sequence below. It runs the live PostgreSQL integration/RLS tests, the read-only restore verifier, and the packaged fresh-project CLI smoke test. It rejects default databases and any overlap with the configured application or seed database names before launching checks. Its report omits connection strings and does not mark deployment evidence complete:

```bash
export BRIDGE_TEST_DATABASE_URL='postgresql://bridge:bridge@127.0.0.1:5433/bridge_test'
export BRIDGE_RESTORE_DATABASE_URL='postgresql://bridge:bridge@127.0.0.1:5433/bridge_restore'
pnpm pilot:readiness:local
```

The restore target must be a separately restored isolated database for real recovery evidence. A freshly migrated local database only verifies the repository verifier and schema; it is not a backup/restore exercise.

Run `pnpm retrieval:evaluate` to reproduce the BRG-130 context-quality benchmark. The checked-in synthetic dataset compares the current weighted lexical proxy with a sparse TF-IDF vector candidate using Recall@5, MRR, and nDCG@5. Both reach `1.0000` Recall@5, so the candidate's zero gain is below the predeclared `0.10` material-gain threshold and Bridge does not add vector infrastructure yet. The command is read-only, offline, and part of `pnpm check`; see [`docs/retrieval-evaluation.md`](docs/retrieval-evaluation.md).

`pnpm dev` starts the API and web application with the dependency-free in-memory demo. `pnpm dev:all` also starts MCP and the worker and therefore requires the durable PostgreSQL configuration described below plus the worker's explicit maintenance connection.

### Quality and contract gates

`pnpm check` runs the complete local quality path, including changed-file Biome formatting and
linting, repository hygiene, package/dependency boundaries, REST/MCP surface checks, generated
request-schema compatibility, reviewed response-contract categories, secret scanning, type checks,
tests, builds, and CLI distribution smoke checks. `pnpm dependency:check` adds the production
dependency audit used by CI. When changing a shared Zod schema or a REST/MCP route contract, update
the reviewed snapshots explicitly with `pnpm contracts:baseline:update`; ordinary checks never
rewrite them.

The API applies a privacy-safe transport limiter before authentication and separate process-local
organization and principal quotas after a trusted principal is resolved. Authenticated quotas are
scoped by REST route and read/write class, survive token rotation or source-address changes, and can
be tuned through the bounded `BRIDGE_API_*_LIMIT` values in `.env.example`. They are abuse
safeguards rather than billing limits; a multi-instance deployment still needs a distributed
gateway quota.

### Local Docker services

Bridge includes a loopback-only Docker Compose stack for durable local development. It starts
PostgreSQL on port `5433` so it does not compete with a PostgreSQL installation already using
port `5432`, plus an S3-compatible MinIO endpoint on ports `9000` and `9001` for local storage
experiments. The current artifact implementation still stores specification bodies in PostgreSQL;
MinIO is a local compatibility service, not a claim that object storage is wired into production.
All three published ports bind explicitly to `127.0.0.1`, even when you override their port numbers.
If the stack is already running from an older checkout, run `pnpm services:up` again to apply the
binding change; this does not reset the named data volumes.

```bash
pnpm services:up
pnpm services:status
```

The first start creates `bridge` and `bridge_test` databases and fixed local-only runtime,
migrator, and maintenance roles. Run migrations explicitly, then reconcile the local grants before
starting the API with its non-superuser runtime role:

```bash
export DATABASE_URL=postgresql://bridge_runtime:bridge_runtime@127.0.0.1:5433/bridge
export BRIDGE_DEV_SEED_DATABASE_URL=postgresql://bridge:bridge@127.0.0.1:5433/bridge
DATABASE_URL="$BRIDGE_DEV_SEED_DATABASE_URL" pnpm db:migrate
psql "$BRIDGE_DEV_SEED_DATABASE_URL" \
  -v bridge_migrator_role=bridge_migrator \
  -v bridge_runtime_role=bridge_runtime \
  -v bridge_maintenance_role=bridge_maintenance \
  -f scripts/provision-postgres-roles.sql
pnpm dev
```

`pnpm services:down` stops the containers and preserves their volumes. To intentionally delete only
this Compose project's local database and object-storage data, run
`pnpm services:reset -- --confirm`. The reset guard is required because it is irreversible for
these local volumes. The PostgreSQL database, bootstrap user, and local role names are fixed to
match the init script; override only the documented ports or local-only object-storage credentials
with the matching `BRIDGE_*` values in `.env.example` when needed.

The dependency-free local vertical slice still uses fixed development principals. The production-shaped web/API path supports configurable OIDC authentication plus durable organization/project memberships, mapped least-privilege resource scopes for non-human REST/MCP access, bounded provider-group membership synchronization, the CLI can use public-client Authorization Code + PKCE with operating-system credential storage, and standalone MCP can validate bearer tokens against a dedicated OIDC audience. Successful human web sign-in and logout append tenant-scoped metadata-only organization audit events; failed or untrusted authentication attempts are never attributed to a tenant. Full MCP authorization-server provisioning, external token scope issuance, provider-backed invitations, SCIM protocol hosting, and live identity-provider validation remain follow-up work. See [`docs/authentication.md`](docs/authentication.md).

Human organization administrators can use the web **Organization** area to provision an exact OIDC subject, disable or reactivate access, assign organization roles, and configure per-project membership roles. Changes use optimistic membership versions, preserve at least one active organization administrator, and create organization-level audit records.

Human project administrators can use the web **Ownership** area or the canonical REST boundary at `GET /v1/admin/projects/:projectId/ownership` and `POST /v1/admin/projects/:projectId/ownership` to manage custom role definitions, reusable human teams, and ordered owner/reviewer rules. The complete configuration is versioned and audited as one project-scoped aggregate; equal-priority overlapping rules are rejected, and agents cannot be team members or satisfy human ownership targets. Question creation resolves explicit owners, scoped rules, category rules, project defaults, then an administrator-visible fallback while keeping owner and reviewer lanes separate. Administrators can inspect that explanation and assignment history in the web Questions view or reassign an unresolved question through canonical `POST /v1/questions/:questionId/assignments`; reassignment is version-checked, audited, and event-backed, and never grants approval authority to an agent.

The adjacent web **Policy** area and `GET`/`POST /v1/admin/projects/:projectId/policy` endpoints manage a limited declarative policy matcher. Rules match an exact category plus optional repository/component/branch/environment/work-item scope, set a minimum risk and interruption action, and add required owner/reviewer roles. Protected rules may configure a per-role reviewer quorum; Bridge always takes the stronger result between agent input, configured policy, and the immutable pilot protected-category floors. Ambiguous equal-priority rules, invalid quorum roles, and attempts to weaken a protected default are rejected. Governed question and audit records retain the active policy version and matched rule key.

Questions may carry an optional ISO due timestamp. The personalized inbox derives overdue, due-soon, scheduled, and unscheduled states at read time; protected work stays first, followed by overdue, blocking, and due-soon work. REST, web, and optional MCP inbox reads accept the same `due` filter, while the web persists its project-local status/risk/category/role/due filters in the URL. Shared Questions reads also return server-derived acceptance, review-role, and reassignment authority so UI controls do not depend on the currently selected filters.

For contributors and coding agents, start with [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`docs/working-context.md`](docs/working-context.md). Root [`AGENTS.md`](AGENTS.md) is also referenced by [`CLAUDE.md`](CLAUDE.md) so Claude-based contributors receive the same architecture and scope constraints. Every push and pull request runs repository format, package-boundary, REST/MCP surface, secret, typecheck, test, production-build, distribution, and isolated PostgreSQL checks through GitHub Actions. CI also runs `pnpm dependency:check` against production dependencies. The reviewed transport baseline lives in [`config/transport-contract-baseline.json`](config/transport-contract-baseline.json); intentional route or tool changes must update it in the same change.

## Durable PostgreSQL development

By default the API uses a seeded in-memory repository. To preserve agent-run metadata, assumptions, questions, accepted decisions, specifications, context snapshots, continuation locators, audit events, in-app notifications, and their transactional delivery intents across API restarts, provide a PostgreSQL database. Durable local development without OIDC uses a separate explicit bootstrap connection for the fixed demo fixtures; the API itself stays on the non-superuser runtime role:

Both local URLs must use `127.0.0.1`, the same explicit port and database name, and different PostgreSQL roles. Use a simple database name and no URL query options. The startup check rejects mismatches before opening either connection. Do not tunnel a shared or production database to a local port.

```bash
export DATABASE_URL=postgresql://bridge_runtime:bridge_runtime@127.0.0.1:5433/bridge
export BRIDGE_DEV_SEED_DATABASE_URL=postgresql://bridge:bridge@127.0.0.1:5433/bridge
DATABASE_URL="$BRIDGE_DEV_SEED_DATABASE_URL" pnpm db:migrate
pnpm dev:api
```

Migrations are explicit; API startup does not modify the schema. With both variables set, the fixed demo project and a comprehensive synthetic showcase are seeded through the bootstrap connection, then the API serves all requests through `DATABASE_URL`. The showcase covers questions, accepted and historical decisions, specification types and review states, assumptions, run outcomes, notifications, repositories, ownership, policy, analytics, audit, support diagnostics, and delivery operations. Stable fixture IDs make startup idempotent, and existing fixture records are not replaced after a local reviewer changes them. `BRIDGE_DEV_SEED_DATABASE_URL` is development-only and must not be configured as an application or MCP runtime connection. The standalone MCP server requires durable mode so MCP writes and the web/API read the same canonical state. Without `DATABASE_URL`, the API/web and CLI path remains dependency-free and resets when the API restarts.

The PostgreSQL adapter uses the same application repository contract as the in-memory implementation. Run registration/status changes, assumption lifecycle/provenance, decision acceptance/lifecycle transitions, question creation, response proposals, specification publication/approval, context snapshots, idempotency records, bounded adapter diagnostics, notifications, outbox intents, and their audit events are committed atomically. Aggregate reads used for runs, assumptions, decisions, and approvals take row locks inside tenant-scoped transactions. PostgreSQL RLS fails closed when that transaction scope is absent. API/MCP connections must use a non-superuser `NOBYPASSRLS` role; cross-tenant queue and restore work requires a separate maintenance connection. See [`docs/database-security.md`](docs/database-security.md) for role provisioning, protected tables, bootstrap exceptions, and live verification. The worker uses that explicit maintenance connection for cross-tenant outbox claims; its notification handlers remain independently injectable.

Project administrators can link and list repository metadata through the REST boundary at `POST /v1/projects/:projectId/repositories` and `GET /v1/projects/:projectId/repositories`, the web **Repositories** view, or the MCP-independent CLI:

```bash
bridge repository link prj_payments \
  --provider github \
  --owner bridge-org \
  --name bridge \
  --url https://github.com/bridge-org/bridge
bridge repository list prj_payments
```

Records contain only provider, owner, repository name, canonical URL, project scope, and timestamps; Bridge does not fetch or retain repository source. Repository identity is unique within an organization/provider/owner/name scope, and tenant/project access checks apply to both commands and reads. Linking remains restricted to project or organization administrators; listing is available to authorized project members.

GitHub App or webhook adapters can synchronize read-only pull-request metadata through `POST /v1/projects/:projectId/integrations/github/pull-requests`. Authorized project members can list those records or read the bounded decision/specification guidance for one pull request through the matching canonical REST reads. Bridge stores no pull-request body, diff, comments, token, or repository source; synchronization cannot accept decisions or approve specifications, and ordinary agent principals cannot write provider state.

The same metadata-only boundary supports GitHub Issues at `POST /v1/projects/:projectId/integrations/github/issues`. Each synchronized issue gets a stable `github:owner/repository#number` work-item reference and may explicitly link active decisions and approved specification versions. Passing that reference or the canonical issue URL as `scope.workItem` to normal context retrieval prioritizes the recorded guidance; GitHub remains the issue source of truth and Bridge does not write provider state.

Fixed project administrators can inspect delivery state and point-in-time queue metrics through `GET /v1/admin/projects/:projectId/outbox`. Failed or dead-letter events can be safely requeued through `POST /v1/admin/outbox/:eventId/replay` with the last observed `expectedAttempts` value. Replay retains the event ID for handler idempotency, resets its retry budget, and creates an audit event; it cannot replay pending, processing, or processed work.

The worker exports a provider-neutral notification-email handler with minimal plain-text templates, injected recipient-directory/preferences and sender contracts, stable idempotency keys, and durable delivery receipts. The deployable worker can compose that seam with the official AWS SES v2 client and a bounded principal-to-address directory supplied through deployment secret storage. Bridge persists only an organization-scoped destination hash, preference outcome, attempt count, sanitized error, and provider message ID—never an email address or provider credential. Muted ordinary mail is suppressed, protected-review mail remains immediate, and digest mail is durably scheduled then grouped by recipient/project with a stable batch key, recoverable lease, bounded retry, and title-only content.

The worker also exports the first pilot team-channel adapter for Slack Incoming Webhooks. A Slack app is installed through Slack's supported Incoming Webhooks flow, and deployment secret storage supplies a JSON project-to-webhook mapping through `BRIDGE_SLACK_PROJECT_CHANNELS`; Bridge persists only the project-scoped destination hash, semantic dedupe key, and delivery receipt. Slack messages contain bounded question status, risk, owner labels, and a Bridge link, and explicitly direct protected acceptance back to Bridge. Example mapping shape (replace the value only in deployment configuration): `{"prj_payments":"https://hooks.slack.com/services/REPLACE_WITH_DEPLOYMENT_SECRET"}`. The worker daemon starts with `BRIDGE_WORKER_DATABASE_URL` (a separately provisioned maintenance-role connection) and accepts `BRIDGE_WORKER_CHANNEL=slack|email|all`. Email mode requires `BRIDGE_SES_REGION`, `BRIDGE_SES_FROM_ADDRESS`, and a secret-managed `BRIDGE_EMAIL_RECIPIENTS` JSON mapping; it uses the normal AWS credential chain rather than accepting credentials in Bridge configuration. The runtime composes both immediate and scheduled digest delivery, supports bounded poll/batch/retry settings, and handles graceful `SIGTERM`/`SIGINT` shutdown. `pnpm --filter @bridge/worker start` does not run migrations. See [`docs/runbooks/email-delivery.md`](docs/runbooks/email-delivery.md). Live SES identity/account validation, bounce/complaint handling, Slack installation, secret provisioning, and provider failure-window evidence remain deployment work.

Web and CLI calls send bounded correlation IDs; API and MCP validate or generate them, return them in `x-bridge-correlation-id`, and carry them through application transactions into durable audit/outbox records. Workers restore the same ID before invoking integrations, including provider-neutral email and Slack requests. The shared structured logger preserves operational identifiers and numbers while redacting authorization data, secrets, artifact bodies, prompts, answers, rationales, error messages, and unknown free-form text by default.

Before a durable content write, the shared application boundary blocks high-confidence credential formats in administration labels, run summaries, context tasks, assumptions, questions and answers, decision rationales, and specification content/reviews. Rejections return only a controlled detector type and field path, never the matched value; REST, CLI, and optional MCP therefore receive the same policy. Bridge rejects instead of silently editing immutable governance records. This is a bounded accidental-leak control, not a replacement for an enterprise DLP or secret manager.

The API, standalone MCP service, and worker expose dependency-free Prometheus text metrics at `GET /metrics`; the worker defaults to `127.0.0.1:4200` and validates bounded `BRIDGE_WORKER_METRICS_HOST`/`BRIDGE_WORKER_METRICS_PORT` overrides. Instrumentation covers request latency/errors/authorization denials, bounded MCP initialize and tool-call outcomes/durations, context performance, repository transactions, bounded top-level PostgreSQL transaction admission capacity/in-use/waiting pressure, outbox processing, and notification delivery without request arguments, tenant, project, principal, record, or content labels. Admission metrics describe Bridge process pressure and do not replace PostgreSQL/RDS server-connection telemetry. Importable pilot dashboard and alert definitions live in `config/observability`; initial non-contractual objectives are in [`docs/service-objectives.md`](docs/service-objectives.md). Restrict every deployed scrape endpoint to the monitoring network. See [`docs/observability.md`](docs/observability.md) for exact behavior and remaining deployment work.

Human project administrators can open the web **Analytics** view or call `GET /v1/admin/projects/:projectId/analytics` to inspect run/context/question/decision/assumption/specification outcomes. The cohort can be filtered by agent client and run-start range. Analytics is calculated from lifecycle metadata and never returns raw prompts, task summaries, question/decision text, specification content, hidden reasoning, principal names, or external links. Definitions and interpretation limits are documented in [`docs/product-analytics.md`](docs/product-analytics.md).

Human project administrators can browse their project's immutable metadata events in the web **Audit** view or through `GET /v1/admin/projects/:projectId/audit`; organization administrators can switch to the organization administration stream or call `GET /v1/admin/organization/audit`. Both views support exact action, actor, subject, correlation, and inclusive timestamp filters with bounded offset pagination. Audited `POST .../audit/export` commands return a bounded JSON or CSV download, including supplied administrative reasons without storing protected question bodies or private reasoning. Audit results contain identifiers, controlled action/type metadata, timestamps, and correlation IDs—not question/specification bodies, credentials, prompts, answers, or private reasoning.

New audit events also retain the trusted Bridge request boundary (`api`, `mcp`, `worker`,
`integration`, or the in-process application boundary). Policy-governed question events retain the
matched rule key, while initial assignment and reassignment events reference the immutable
assignment-history entry and controlled owner/reviewer route sources. The Audit view and JSON/CSV
exports expose this bounded provenance and can filter by source; legacy rows remain readable with
the new fields absent.

Human project administrators can separately download a bounded governed-data archive through the web **Audit** view or `POST /v1/admin/projects/:projectId/export`. This audited JSON export intentionally includes full decision and specification-version records, including specification bodies and review content, plus project audit metadata. Protect the downloaded file as project data. Independent offsets and limits make larger projects resumable; each export records `project.exported` and never changes a decision or specification approval.

## Operational health and recovery

Every deployable service now has an explicit health surface. API and standalone MCP expose
`GET /health/live` for process liveness and `GET /health/ready` for repository-backed readiness.
Web exposes the same paths on port `3000`; its readiness probe makes one bounded server-side call to
the canonical API readiness endpoint configured by `BRIDGE_WEB_API_URL` (falling back to
`NEXT_PUBLIC_BRIDGE_API_URL`). The worker operations listener on `127.0.0.1:4200` serves those
health paths beside `/metrics`; worker readiness checks only its maintenance PostgreSQL repository,
not Slack or SES. API and worker keep `GET /health` as a compatibility liveness alias. Readiness
returns `503` with a sanitized dependency result when a required dependency is unavailable;
load balancers and rollout gates should use readiness, not the compatibility endpoint.

```bash
curl --fail http://127.0.0.1:3000/health/live
curl --fail http://127.0.0.1:3000/health/ready
curl --fail http://127.0.0.1:4000/health/ready
# When the durable worker is running:
curl --fail http://127.0.0.1:4200/health/ready
```

`bridge doctor` remains the CLI health command: it checks API/repository readiness, project mapping,
generated instructions, and the optional MCP endpoint without creating a second business boundary.

Bridge includes a read-only verifier for an already restored, isolated PostgreSQL database:

```bash
export BRIDGE_RESTORE_DATABASE_URL='postgresql://.../bridge_restore_exercise'
pnpm restore:verify
```

The verifier connection must use the separately provisioned maintenance role so it can inspect all tenants. The full safe procedure and evidence requirements are in [`docs/runbooks/backup-restore.md`](docs/runbooks/backup-restore.md). Queue backlog, failed migration, future identity-outage, and notification-outage response is in [`docs/runbooks/incidents.md`](docs/runbooks/incidents.md). Production PITR and an actual isolated restore remain deployment-owner work; this repository does not claim those external controls are configured.

Run the live persistence integration test only against the isolated local test database or another
explicitly isolated target:

```bash
export BRIDGE_TEST_DATABASE_URL=postgresql://bridge:bridge@127.0.0.1:5433/bridge_test
pnpm --filter @bridge/database test
```

The test is skipped when `BRIDGE_TEST_DATABASE_URL` is absent. `pnpm services:reset -- --confirm`
removes only the local Compose volumes; never point it at a shared or production database.

For the human review flow, start the API and web app in separate terminals:

```bash
pnpm dev:api
pnpm dev:web
```

Then open `http://127.0.0.1:3000`. The API seeds one blocking architecture question and the web app acts as the configured decision owner. Local development identities are passed with `x-bridge-principal-id` and are only intended for the prototype.

## How agents use Bridge

Bridge is a shared service, not an SDK that must be embedded into every agent or application. A team runs the Bridge API and chooses the thinnest adapter its environment permits:

- Install the `bridge` CLI package when agents have terminal and API access. A tagged GitHub Release can provide a globally installable, checksummed tarball without requiring an npm organization.
- Check the generated `.bridge/agent-instructions.md` into each repository so supported agents follow the same workflow.
- Configure the optional MCP endpoint when the organization approves MCP.
- Let an operator or CI job run `bridge sync` and `bridge spec pull` when the agent itself cannot access the network.
- Use the web UI and manually relay structured records when no agent-side integration is approved.

The prototype packages an installable CLI tarball with `pnpm cli:pack`; `pnpm check` now installs and executes that artifact under a temporary global prefix. The tagged release workflow and operator steps are documented in [`docs/distribution.md`](docs/distribution.md). Public or organization-registry publication remains a later owner decision.

### User Guide in the web UI

The Bridge web workspace includes a **User guide** tab with the same fresh-project path in a readable, copyable format. It starts with the recommended CLI-over-REST setup, then keeps MCP and durable local PostgreSQL behind optional disclosures. Use it when onboarding a teammate or connecting a new repository; the guide also covers readiness checks, `bridge doctor`, ordinary agent prompts, human review, conformance, and loopback connectivity recovery. The guide is presentation-only and does not replace the canonical REST workflow or human approval controls.

Against an OIDC-configured Bridge API, authenticate once before using repository or operator commands:

```bash
bridge login --api-url https://api.bridge.example
bridge auth status --api-url https://api.bridge.example
bridge logout --api-url https://api.bridge.example
```

The CLI uses a separate public/native OIDC client, an exact `127.0.0.1` callback, S256 PKCE, state validation, and API-side token/membership verification. Access and refresh tokens are stored in macOS Keychain or Linux Secret Service rather than `.bridge`, environment variables, or repository files. An expired access token refreshes when the provider issued a refresh token; otherwise the CLI removes the expired session and requests a new login. Windows Credential Manager and workload-identity federation remain pending. Organization administrators can manage expiring service identities with `bridge service identity ...`, including versioned token rotation; one-time tokens must be copied into a CI secret manager. See [`docs/authentication.md`](docs/authentication.md).

After a repository is initialized, use the adapter-only command when changing clients or regenerating the managed instruction block without registering another project:

```bash
pnpm exec bridge install --client claude_code
pnpm exec bridge install --client cursor --dry-run
```

`bridge install` never calls project registration, preserves unrelated instruction content, and leaves the previous client file untouched when switching adapters.

## Fresh-project acceptance test

For a repeatable CLI-to-REST test with a disposable PostgreSQL database, follow the [onboarding check](docs/runbooks/pilot-readiness.md#postgresql-onboarding-check). It includes a blocked agent, a simulated human decision and approved context retrieval after an API restart.

Start the Bridge API and UI from this repository in separate terminals:

```bash
pnpm dev:api
pnpm dev:web
```

Installing the Bridge CLI in another repository does not start the Bridge services. Keep the API
terminal running, and verify the complete API plus repository dependency before opening the agent:

```bash
curl --fail http://127.0.0.1:4000/health/ready
```

For durable local acceptance, configure the PostgreSQL runtime and development seed URLs described
in [Durable PostgreSQL development](#durable-postgresql-development) before starting the API.

Build the local CLI package once:

```bash
pnpm cli:pack
```

The package is written to `dist/bridge-cli-0.1.0.tgz`. For a local test, create the new repository and install that tarball as a development tool:

```bash
mkdir hospital-management-system
cd hospital-management-system
git init
pnpm init
pnpm add --save-dev /absolute/path/to/Bridge/dist/bridge-cli-0.1.0.tgz
```

If you need this project to survive an API restart, use `bridge init --require-postgres` (shown below). To check the API without registering anything, run:

```bash
pnpm exec bridge doctor --api-only --require-postgres --api-url http://127.0.0.1:4000
```

The preflight reads only the public API readiness endpoint. It needs no login or project and exits
with code `3` (`POSTGRES_REQUIRED`) if the API is ready but does not report PostgreSQL. If it
reports `memory`, point the CLI at the durable API or restart the local API with the PostgreSQL
settings above before continuing. In-memory records do not migrate when you switch backends.
Initialization with `--require-postgres` runs the same check before writing anything. Omit the flag only for the in-memory demo. A dry run with the flag checks readiness but still writes nothing.

```bash
pnpm exec bridge init \
  --name "Hospital Management System" \
  --client codex \
  --require-postgres \
  --api-url http://127.0.0.1:4000

# Preview the same registration and adapter changes without mutating anything
pnpm exec bridge init --dry-run

# Verify the configured project, API repository dependency, and generated instructions
# from the same execution environment that will run the agent
pnpm exec bridge doctor
```

If the host `curl` succeeds but `bridge doctor` or another Bridge command reports that the loopback
API is unreachable, the agent process is network-sandboxed. Grant that process local-network access
and retry the exact command once. If local-network access is unavailable, stop governed work and
have an approved operator or CI process with API access run required Bridge commands, including
`bridge sync` and `bridge spec pull`; the restricted agent then reads the refreshed repository
snapshots. Do not treat a private prompt or local implementation as a replacement for Bridge records.

If MCP is approved and the shared PostgreSQL-backed MCP service is running, add `--mcp-url http://127.0.0.1:4100/mcp` to the initial `bridge init` command. Codex receives a project-scoped `.codex/config.toml` and Claude Code receives `.mcp.json`; neither file contains credentials. Do not run two initializations; use `bridge init --force --mcp-url ...` only when intentionally updating existing Bridge-owned configuration.

Initialization registers a distinct project, writes `.bridge/project.yaml` and the Bridge workflow files, and safely creates or updates Codex's root `AGENTS.md` using a Bridge-owned marked block. Existing unrelated `AGENTS.md` content is preserved. Claude Code, Cursor, and Copilot instruction paths are also supported with `--client claude_code`, `cursor`, or `copilot`.

Open Codex in the new repository and give it the ordinary prompt:

```text
Build a Hospital Management System.
```

The repository instructions require the agent to start a Bridge run, retrieve context, route meaningful shared-authority questions through Bridge, and publish a PRD, ADR, API contract, and test plan. Open `http://127.0.0.1:3000` and select **Hospital Management System** to inspect its questions and specifications.

When the agent reaches the human boundary, verify the observable result from the new repository:

```bash
pnpm exec bridge conformance --task "Build a Hospital Management System."
```

Run registration inherits the repository's configured client unless you pass `--client`. Conformance also defaults to that client, so a Codex run cannot satisfy a check in a Claude Code repository unless you explicitly select Codex. For a cross-client exercise, pass the expected client and the new run ID. Client labels are reported metadata, not proof that a particular vendor executed the work.

Conformance is for this acceptance exercise, not a completion rule for every task. Only ask a blocking question when a real decision requires human authority. If you initialized an existing repository with an older CLI, update the CLI and run `bridge install` to refresh the managed instructions without registering a new project.

Pass means Bridge found a matching task run, a linked context snapshot, a complete agent-created blocking question, and at least one agent-created version of **each** required specification type linked back to that run. A waiting run needs a qualifying open question, or a linked accepted decision if the human has already answered and no blockers remain. A completed run needs the accepted-decision evidence. Cancelled or expired questions alone do not count. This check does not approve any specification. It exits `10` with named failed checks when evidence is incomplete. Add `--run-id <id>` to target a particular session. If unrelated application dependency policies prevent pnpm from executing an already installed package, use `./node_modules/.bin/bridge` for the same commands without reinstalling dependencies.

This is an instruction-driven adapter, not a universal interception of every vendor's native prompt UI. Meaningful business, architecture, QA, data, privacy, security, and operational questions are in scope; private reasoning, raw transcripts, and trivial implementation chatter are not. MCP is optional: omit `--mcp-url` for the CLI/instruction-only path, or configure it to generate Codex/Claude project config and let `bridge doctor` verify an MCP `initialize` response. After the local checks, `bridge doctor` records only bounded check names/statuses, capabilities, MCP state, and a timestamp through the REST API so project operators can see the latest repository diagnostic in **Support**; Support also highlights unrouted questions, overdue protected decisions, assumptions nearing expiry, blocked runs, and delivery failures. The result never includes repository content, URLs, secrets, or raw error details.

On each question detail page, human contributors can add an answer with an optional selected option and rationale, post a version-checked clarification comment/reply, and correct their own unresolved response or comment with an explicit revision history. Human mentions are validated against active project members and create scoped notifications; question owners can request clarification, while owners/project administrators can reopen only cancelled or expired discussions. The detail view also shows typed related work links, run/scope provenance, current approval counts, and server-derived available actions. Bridge keeps those responses and threads visible to the configured decision owner, who alone can accept the authoritative answer and create the Decision; accepted decisions are not reopened through the discussion command. Development mode starts with the fixed `usr_architect` identity; OIDC mode uses the signed-in member and resolves roles from active server-side memberships.

On the **Decisions** page, active decisions are shown by default. Human project members can search answer, rationale, and category text, explicitly include history, and filter by lifecycle state, category, owner, creation date, or exact component scope. PostgreSQL uses a weighted full-text index while dependency-free local mode uses deterministic token ranking through the same authorized application query. The decision owner, a configured project decision owner, or a project administrator can supersede, expire, or revoke an active decision with a rationale. Supersession selects another active decision in the same category and exact scope. Bridge preserves the original answer, records lifecycle provenance, removes retired decisions from default agent context, and reports directly linked specifications, assumptions, runs, and work items that may need review. Direct links and lifecycle notifications automatically include history so retired records remain reachable.

On the **Specifications** page, configured reviewers and project administrators can add formal comments or request changes on the current immutable version. Each newly published version freezes the concrete human reviewer assignment and its routing provenance, so publishing a later audience cannot rewrite who was authorized for an earlier version; older rows remain readable with an explicit compatibility fallback. A change request blocks approval of that exact version; the author must publish a new version that addresses the feedback. The previous approved version, if any, remains the agent-facing authority until the replacement version is approved. Reviewers can also compare any two immutable versions: Bridge safely renders added and removed Markdown lines with provenance, uses a bounded fallback for unusually large documents, and never rewrites the stored bodies.

Agents can target a question to role names with `intendedOwnerRoles` in the structured question payload, for example `['QA Lead']`, `['Business Analyst']`, or `['Security Reviewer']`. Bridge normalizes those names and permits a matching human role to accept the decision. OIDC principals can receive project-scoped roles from durable memberships; administrator-managed role assignment is the next organization-management slice.

For local policy testing, development mode exposes a **Reviewing as** selector backed by `GET /v1/principals`. Switching to QA Lead or Business Analyst reloads the project-scoped views under that fixed human principal and makes role-based acceptance easy to exercise. OIDC mode hides this switcher and shows only the authenticated member.

The UI separates **My Inbox** from shared **Questions**. The inbox is personalized by direct owner, assigned role, project-admin fallback, and protected-review role, with State, Risk, Category, and Role filters; the shared Questions view remains available to every authorized project participant so contributors can read and propose responses.

The **Notifications** view is a project-scoped human feed for question assignments, proposed responses, clarification comments, protected reviews, accepted decisions, decision lifecycle changes, assumption expiry, and specification review-feedback/approval events. Clicking a notification marks it read and opens the related Bridge area; **Mark all read** updates the current project's unread state. Agents are intentionally denied this human-only feed.

The **Decisions**, **Assumptions**, and **Agent Runs** views expose durable authority and provenance outside the originating agent session. Decisions include governed human lifecycle actions and direct impact counts; assumption resolution and run lifecycle mutations remain explicit, authorization-checked operations in the prototype. Confirmation can link an existing decision or explicitly create an authoritative decision from an assumption; agents cannot perform either action.

Protected questions also have a separate policy-review step. Each configured reviewer role can require one or more distinct human approvals; the detail and inbox contracts expose satisfied, pending, or rejected requirements. A routed owner can finalize only after the configured quorum is satisfied. A project administrator may use canonical `POST /v1/questions/:questionId/override` only when the protected requirement is not satisfied; the override requires a rationale and reason, creates the decision as a human action, and records an auditable reason. MCP remains optional and exposes no human approval mutation path.

## CLI-only agent integration

Bridge does not require MCP. For an already registered project, initialize repository-owned configuration directly by ID:

```bash
pnpm --filter @bridge/cli dev -- init prj_payments \
  --api-url http://127.0.0.1:4000 \
  --repository payments-api
```

This creates `.bridge/project.yaml`, reusable agent instructions, an example structured question, and an example reversible assumption. An agent with terminal access can then use the complete run and decision handoff:

```bash
# Start a metadata-only run. Save the returned run ID and resumeContextKey
# in the agent/operator session, not in committed repository files.
pnpm --filter @bridge/cli dev -- run start \
  --task "implement transfer retries" \
  --client codex \
  --capability cli \
  --component transfers

# Retrieve approved context and link its snapshot to the run
pnpm --filter @bridge/cli dev -- context \
  --task "implement transfer retries" \
  --run-id <run-id> \
  --component transfers

# For low-risk reversible uncertainty, edit the generated example and record it.
# Non-human assumptions require runId and expire after seven days by default.
pnpm --filter @bridge/cli dev -- assumption add \
  --file .bridge/assumption.example.json

# Inspect current assumptions. Only a human decision owner/admin may resolve one.
pnpm --filter @bridge/cli dev -- assumption list
pnpm --filter @bridge/cli dev -- assumption get <assumption-id>
# A human decision owner/admin can confirm an assumption and explicitly create its decision.
pnpm --filter @bridge/cli dev -- assumption resolve <assumption-id> \
  --status confirmed --version <version> \
  --rationale "The premise is now an approved project rule." --create-decision

# Check unresolved questions and active accepted decisions before interrupting the team.
pnpm --filter @bridge/cli dev -- question matches \
  --file .bridge/question.example.json

# Submit a structured question whose JSON includes the returned runId
pnpm --filter @bridge/cli dev -- ask --file .bridge/question.example.json

# Poll for an accepted human answer
pnpm --filter @bridge/cli dev -- wait qst_example --timeout 60

# A human operator can inspect the routed inbox using a fixed local principal.
BRIDGE_PRINCIPAL_ID=usr_architect pnpm --filter @bridge/cli dev -- inbox --output human

# Inspect the durable handoff. It reports accepted decision IDs and blockers.
pnpm --filter @bridge/cli dev -- run continue <run-id> \
  --resume-key <resume-context-key>

# In a later agent session, start a linked continuation after blockers resolve.
pnpm --filter @bridge/cli dev -- run start \
  --task "continue transfer retry implementation" \
  --client codex \
  --capability cli \
  --continues <prior-run-id> \
  --resume-key <resume-context-key>

# From an operator/CI terminal with API access, materialize context for a restricted agent
pnpm --filter @bridge/cli dev -- sync \
  --task "implement transfer retries" \
  --run-id <run-id>

# Publish an immutable specification version for human review
pnpm --filter @bridge/cli dev -- spec publish \
  --file docs/transfer-retry-policy.md \
  --title "Transfer retry policy" \
  --type adr \
  --run-id <run-id> \
  --reviewer-roles architecture-reviewer \
  --reviewer-teams architecture \
  --required-approvals 2 \
  --component transfers

# Pull only human-approved specification versions into the repository
pnpm --filter @bridge/cli dev -- spec pull

# Bind an approved specification to implementation files, then run the CI-safe drift check
pnpm --filter @bridge/cli dev -- spec drift capture \
  --artifact-id <artifact-id> \
  --file src/transfer-retry.ts \
  --file test/transfer-retry.test.ts
pnpm --filter @bridge/cli dev -- spec drift check

# Read the current run version, then report a terminal outcome.
pnpm --filter @bridge/cli dev -- run get <run-id>
pnpm --filter @bridge/cli dev -- run report <run-id> \
  --status completed \
  --version <current-version> \
  --summary "Implemented the accepted retry policy"
```

`bridge wait` counts both requests and polling delays toward its timeout. `--timeout 0` performs one check with a five-second request limit. A reachable API with no answer returns `QUESTION_PENDING` (exit `10`); an API request that times out returns `WAIT_REQUEST_TIMEOUT` (exit `4`). Neither result authorizes work to resume.

`bridge question matches` returns deterministic exact or related candidates. Durable PostgreSQL mode uses project-scoped full-text and trigram expressions under forced tenant RLS to preselect title/context candidates, while the shared application scorer preserves category, type, scope, lifecycle, and explainable typo-tolerant similarity behavior in every repository mode. Creating a policy-equivalent exact match reuses the existing unresolved question or active accepted decision and links it to the new run; related matches are suggestions only and are never auto-merged. The response field `submissionDisposition` tells the caller whether Bridge created, replayed, or reused the question.

`bridge sync` writes current context and provenance to `.bridge/context.md`, `.bridge/context.json`, `.bridge/decisions.json`, `.bridge/assumptions.json`, `.bridge/questions.json`, `.bridge/specifications.json`, and `.bridge/sync-metadata.json`. The questions snapshot contains unresolved questions so offline agents can avoid repeating them. Active assumptions are clearly labeled as temporary and lower-authority than accepted decisions; confirmed assumptions remain distinct from formal decisions. Rejected, expired, and superseded assumptions are not exported as current agent context. `bridge spec pull` writes approved Markdown bodies plus a checksum manifest under `.bridge/specs/`. Draft and in-review specification bodies are never exported as approved repository context. `bridge spec drift capture` records an approved version identity plus selected repository-file SHA-256 values in `.bridge/spec-drift.json`; `bridge spec drift check` exits `10` when those files change or the server's approved version changes. Capture never approves a version, and the checked-in binding remains reviewable repository evidence rather than a cryptographic attestation. See [`docs/specification-drift.md`](docs/specification-drift.md). Successful command output defaults to stable JSON for agents and CI; human operators can add `--output human`. Errors remain JSON with stable exit codes in both modes so automation can react deterministically.

The `specifications.json` snapshot contains only the approved version of each artifact, with its approval provenance and `untrusted_data` label. A newer draft and review comments stay in the authorized review views. Refresh older snapshots with `bridge sync` before sharing them; a refresh replaces the local file but does not remove previous copies from Git history.

`bridge spec pull` writes the exact approved UTF-8 bytes, so the manifest checksum also verifies the downloaded file. It does not add a final newline. Re-run `bridge spec pull` to refresh older downloads that have a checksum mismatch caused by the previous newline behavior.

A blocking question atomically changes its linked run to `waiting_for_human`. Accepting the answer does not silently restart an agent session. `run continue` reports whether work can continue and which decisions were accepted; a later session explicitly creates a new linked run. The resume-context key is an opaque locator, not an authorization credential—project access is still required—and the current unauthenticated prototype must not be exposed as a production service.

Codex CLI sessions can explicitly opt into the first bounded automatic-continuation adapter. Register the run with `--client codex --capability orchestrated --continuation-mode automatic --vendor-session-id <codex-session-uuid>` and configure the worker with a project-to-absolute-workspace mapping such as `BRIDGE_CODEX_PROJECT_WORKSPACES='{"prj_payments":"/srv/bridge/payments"}'`. The vendor session UUID is stored with the tenant-protected continuation locator and is excluded from ordinary run reads. After all linked blockers are accepted by humans, Bridge queues `run.continuation_ready`; the worker invokes `codex exec resume` without approval-bypass flags and records attempts/results in the existing outbox. The prompt contains only the Bridge run ID and instructions to re-check canonical continuation using the locator retained in that Codex session—never the decision body or locator itself. The worker host must already have the matching Codex session/authentication state and repository checkout. Missing configuration, command failures, approvals, and timeouts retry then dead-letter; they are never represented as successful continuation. Other clients remain manual.

The remote HTTP MCP endpoint runs at `http://127.0.0.1:4100/mcp`. It intentionally refuses to start without `DATABASE_URL`; otherwise a separate MCP process would silently write to state that the API/web cannot see.

```bash
export DATABASE_URL=postgresql://bridge:bridge@127.0.0.1:5432/bridge
pnpm db:migrate
pnpm dev:api
# In another terminal, with the same DATABASE_URL:
pnpm dev:mcp
```

The MCP server exposes run registration/continuation, assumption recording/retrieval, context retrieval, decision search, question-match/reuse workflows, filtered reviewer-inbox reads, protected-review state reads, and specification publishing/retrieval tools. Its local agent identity is `agt_codex`; only human principals can resolve assumptions, accept decisions, approve specification versions, or read the in-app notification feed. Notifications remain available through the REST API and web UI even when MCP is not approved.

## Product documentation

- [Product requirements](./docs/bridge-prd.md)
- [Pilot decisions](./docs/pilot-decisions.md)
- [Technical architecture](./docs/technical-architecture.md)
- [MVP backlog](./docs/mvp-backlog.md)
- [Context retrieval evaluation](./docs/retrieval-evaluation.md)

## License

Bridge is licensed under the [Apache License 2.0](./LICENSE).
