# Controlled pilot readiness runbook

This runbook is the repository-side execution guide for BRG-112. It creates a repeatable evidence review without claiming that AWS, PostgreSQL, OIDC, Slack, SES, staging, backups, or incident tooling are configured. The pilot decision is **not ready** until the deployment owner attaches the external evidence listed here in the private operations record.

## Readiness report

The machine-readable checklist is [`config/pilot-readiness.json`](../../config/pilot-readiness.json). Generate a bounded report locally:

```bash
pnpm pilot:readiness
pnpm pilot:readiness -- --json
```

The default report is informational and exits successfully when the manifest is valid. Use the strict form in a deployment gate only after the private evidence record has been updated:

```bash
pnpm pilot:readiness -- --strict
```

Strict mode returns exit code `10` while any criterion still requires external evidence. The command reads one repository file, performs no network calls, never opens a database connection, never starts a worker, and never changes repository state. `repository_verified` means repeatable local/CI evidence; it is not equivalent to `complete` when a criterion also requires external evidence.

## PostgreSQL onboarding check

Use only a disposable test cluster. This check **writes** synthetic project, run, question, decision and audit records, which remain in the test database. It removes its temporary CLI workspace and closes the API. It never starts a worker. Do not forward a shared or production database to a loopback port.

For the repository's local Docker defaults, after `pnpm services:up`:

```bash
unset DATABASE_URL BRIDGE_DEV_SEED_DATABASE_URL
export BRIDGE_TEST_DATABASE_URL='postgresql://bridge:bridge@127.0.0.1:5433/bridge_test'
export BRIDGE_TEST_RUNTIME_DATABASE_URL='postgresql://bridge_runtime:bridge_runtime@127.0.0.1:5433/bridge_test'
DATABASE_URL="$BRIDGE_TEST_DATABASE_URL" pnpm db:migrate
psql -X "$BRIDGE_TEST_DATABASE_URL" -f scripts/provision-postgres-roles.sql
pnpm build
pnpm cli:pack
pnpm pilot:onboarding
```

Both URLs must use the same port on `127.0.0.1` and the database name `bridge_test`. Use a separate bootstrap login and the non-superuser `bridge_runtime` login. The check installs the local CLI tarball offline under a temporary prefix, starts a loopback API and uses the installed binary throughout. It runs the strict `bridge doctor --api-only --require-postgres` preflight before registering a fresh CLI project, checks the configured project, retries a blocking question and publishes a run-linked PRD, ADR, API contract and test plan. It verifies explicit-run `bridge conformance` before simulated human acceptance and again after reopening the API and database pool. It also verifies agent denial, continuation and approved context. This synthetic flow does not replace a live human exercise, an independent vendor-agent run or staging evidence.

Both onboarding modes also register a synthetic project in a second organization. They verify that
its administrator can see that project but not the pilot's decisions, questions, specifications or
runs, and that cross-organization approval attempts return masked not-found errors. This evidence
uses development identities and does not satisfy the live tenant/security review.

Both workflows try to report completion while the question is still open and verify Bridge rejects
it. After human acceptance and the API restart, the CLI links a continuation, retrieves approved
context, retries a stale-version conflict with a fresh read, and records the terminal outcome. A
second transition on that terminal run is denied.

### Dashboard approval check

Use the same disposable cluster, test URLs and build as above. Install Google Chrome. Build with `NEXT_PUBLIC_BRIDGE_API_URL` unset or set to `http://127.0.0.1:4000` (Next.js embeds this at build time), then run:

```bash
pnpm pilot:browser
```

The test assigns free loopback ports to both processes. Its isolated browser forwards requests for
the build's API origin to the test-owned API without following redirects, so an existing API on port
4000 is neither contacted nor stopped. Leave other origins out of the test build.

This starts the built API entrypoint and Next.js in separate loopback processes and drives headless Chrome in an isolated browser context. It does not use a signed-in browser profile. It repeats the real CLI handoff, choosing a non-recommended answer through the dashboard. It checks that blank and short explanations cannot be submitted, posts review feedback, verifies drafts cannot be pulled, and approves the exact specification version. It then requests changes on a proposed revision, checks that neither the UI nor canonical REST allows its approval, checks that an agent cannot approve a replacement, and approves the corrected version as a simulated human. Both onboarding modes stop the API process and start a new process on the same address before the CLI retrieves approved context. Browser mode additionally verifies that only the corrected, human-approved version reaches the pull manifest, Markdown and offline snapshot. The temporary workspace and test processes are cleaned up; synthetic records remain in the test database.

## Repeatable local evidence

Run the guarded local sequence when Docker PostgreSQL is available. It requires explicit loopback targets so a local readiness run cannot accidentally use a shared or production database:

```bash
export BRIDGE_TEST_DATABASE_URL='postgresql://bridge:bridge@127.0.0.1:5433/bridge_test'
export BRIDGE_RESTORE_DATABASE_URL='postgresql://bridge:bridge@127.0.0.1:5433/bridge_restore'
pnpm pilot:readiness:local
```

The command runs the PostgreSQL integration suite (including tenant-isolation and role checks), the read-only restore verifier, and the packaged fresh-project CLI smoke test. It requires explicit `127.0.0.1` ports, two distinct non-default database names, and no connection options. Neither target can share a database name with `DATABASE_URL` or `BRIDGE_DEV_SEED_DATABASE_URL`, even via a different hostname or port. The tool checks configuration only; never forward a remote database to a local port for this exercise. Its bounded report contains only host/port/database metadata and check status, not connection strings.

The local `bridge_restore` target must contain a separately restored copy to count as a recovery exercise. Running the verifier against a freshly migrated local database proves schema and verifier behavior only; it does not satisfy BRG-103's dated isolated restore evidence. Do not use `services:reset` or any destructive database command as part of a readiness review.

## Review order

Run the repository checks first, then attach deployment evidence in the same order as the manifest:

1. Run `CI=true pnpm check` and record the source revision and result. This covers typecheck, workspace tests, production builds, packaged CLI smoke, and the readiness-manifest regression. The PostgreSQL integration path is valid only when CI or an operator supplies an explicitly isolated `BRIDGE_TEST_DATABASE_URL`.
2. In an isolated staging environment, run the fresh-project journey from the README: initialize a repository, start an agent run, retrieve context, create a blocking question, accept the answer as a human, and verify a linked later run retrieves the accepted decision. Run `bridge conformance --task ... --run-id ...` and preserve only bounded result metadata in the private record.
3. Review the authorization and tenant-isolation evidence in [`authorization-matrix.md`](../authorization-matrix.md). If live PostgreSQL is available, run the integration suite against an isolated database and attach the migration/RLS/role evidence. Never use a shared or production database for this check.
4. Exercise recovery and delivery degradation separately. Restore a backup into new isolated infrastructure with writers, MCP, workers, and external providers disabled; run the read-only [`restore:verify`](./backup-restore.md#verify-the-restored-state) procedure; then sample liveness, readiness, approved decisions, specifications, audit history, and outbox state. For notification failure, use the injected worker/provider failure tests and a staging provider failure window. Do not manually mark deliveries processed or accept/approve records during recovery verification.
5. Give pilot users the onboarding path in the README and explicitly explain that MCP is optional, repository/CLI snapshots are the fallback, and Bridge does not automatically resume a vendor session. A human must review and accept decisions; a later agent session must explicitly start a linked continuation run.
6. Assign a service owner, product authority owner, incident owner, escalation channel, and feedback intake before the pilot starts. Record names and channels only in the private operations system; do not add personal data, credentials, customer data, or incident transcripts to this repository.

## Evidence record template

The private record should contain, for each criterion:

- criterion ID and final status (`complete` only after all required external evidence exists);
- source revision, environment name, review date, operator, and command/result summary;
- links to the private staging, security, backup/restore, provider-failure, and ownership records;
- exceptions, risk acceptance, rollback owner, and next review date.

Do not store database URLs, credentials, access tokens, provider webhook values, raw agent transcripts, specification bodies, customer data, or unredacted logs in the evidence record or repository. Store only bounded metadata and links to the approved private system.

## Pilot go/no-go boundary

The pilot may proceed only when all six BRG-112 criteria are marked `complete` in the private record and the product authority owner has reviewed the limitations. A repository-green check is necessary but insufficient. In particular:

- production OIDC configuration and membership behavior still need live validation;
- RLS, PostgreSQL role separation, and cross-tenant behavior still need live deployment evidence;
- PITR retention and an isolated restore exercise are deployment responsibilities;
- Slack installation, provider secrets, worker scheduling and failure exercises require deployment evidence. SES is deferred under PILOT-018.
- service objectives require a real metrics backend scraping every worker instance, alert routes, and pilot calibration.

## Rollback and incident response

If readiness evidence fails or a pilot incident occurs, keep REST canonical and preserve the CLI, repository-snapshot, and web fallback paths. Stop workers before restore or when downstream duplication is possible; stop writers only when continued mutations increase harm. Do not bypass human approval, enable fixed development principals in production, repair records with direct SQL, or replay outbox work without the audited REST command and last observed attempt version. Follow [`incidents.md`](./incidents.md) and [`backup-restore.md`](./backup-restore.md), and record the timeline and owners privately.

## Pilot onboarding

The minimum briefing should cover:

- what Bridge stores: structured questions, decisions, assumptions, specifications, provenance, and bounded lifecycle metadata—not raw sessions or private reasoning;
- what Bridge does not guarantee: universal interception of vendor-native clarification UI or automatic resumption of an exact vendor session;
- how humans retain authority: agents may recommend and draft, while only authorized humans accept decisions, approve specifications, or override protected review requirements;
- how to operate without MCP: use the REST-backed CLI and repository snapshots, with the web UI as the human approval surface;
- how to report an issue: use the assigned private incident/feedback channel and include only correlation IDs, bounded record IDs, source revision, and safe symptoms.

The onboarding owner should collect acknowledgement outside the repository before granting pilot access.

## Ownership and response

The deployment owner assigns the service owner, product authority owner, security reviewer, incident commander, and feedback coordinator. The service owner reviews health, queue, provider, and objective evidence; the product authority owner decides whether product limitations are acceptable; the security reviewer reviews tenant/approval evidence; and the incident commander controls recovery and rollback. The assigned people must use the existing incident runbook and keep their records in the approved private system.
