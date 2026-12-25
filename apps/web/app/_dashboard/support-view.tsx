import { displayIdentityName } from "./format";
import type { Dashboard } from "./use-dashboard";

export function SupportView({
  loadSupport,
  principals,
  support,
  supportLoading,
  setView,
  setDecisionFilters,
  setAssumptionStatusFilter,
  setSelectedId,
  setSelectedDecisionId,
  setSelectedAssumptionId,
  setSelectedRunId,
}: Dashboard["support"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Pilot support signals</h1>
          <p>
            Operator-only project health derived from routing, decision review, durable delivery, and recorded agent
            runs.
          </p>
        </div>
        <button className="secondary" type="button" disabled={supportLoading} onClick={() => void loadSupport()}>
          Refresh
        </button>
      </div>
      {supportLoading ? <div className="empty">Loading project support signals…</div> : null}
      {!supportLoading && !support ? <div className="empty">Select a project to load support signals.</div> : null}
      {!supportLoading && support ? (
        <div className="support-stack">
          <div className="analytics-grid" aria-label="Support summary">
            <article className="analytics-card">
              <strong>{support.routing.unroutedQuestions.length}</strong>
              <span>unrouted active questions</span>
            </article>
            <article className="analytics-card">
              <strong>{support.decisions.overdueProtected.length}</strong>
              <span>overdue protected decisions</span>
            </article>
            <article className="analytics-card">
              <strong>{support.assumptions.expiring.length}</strong>
              <span>assumptions expiring within seven days</span>
            </article>
            <article className="analytics-card">
              <strong>{support.runs.blocked.length}</strong>
              <span>runs waiting for human input</span>
            </article>
            <article className="analytics-card">
              <strong>{support.delivery.deadLetterEvents.length}</strong>
              <span>dead-letter jobs · {support.delivery.failedCount} failed total</span>
            </article>
            <article className="analytics-card">
              <strong>{support.adapters.items.length}</strong>
              <span>observed agent clients</span>
            </article>
          </div>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Unresolved routing</h2>
                <p>Questions without a direct owner or role assignment remain visible for administrator action.</p>
              </div>
              <small>{support.routing.unroutedQuestions.length} items</small>
            </div>
            {support.routing.unroutedQuestions.length === 0 ? (
              <div className="empty">No active questions are currently unrouted.</div>
            ) : (
              <div className="support-list">
                {support.routing.unroutedQuestions.map((question) => (
                  <button
                    type="button"
                    key={question.id}
                    className="support-row"
                    onClick={() => {
                      setSelectedId(question.id);
                      setView("questions");
                    }}
                  >
                    <span className={`risk risk-${question.risk}`} aria-hidden="true" />
                    <span>
                      <strong>{question.title}</strong>
                      <small>
                        {question.category} · {question.status.replaceAll("_", " ")} ·{" "}
                        {question.blocking ? "blocking" : "non-blocking"}
                      </small>
                    </span>
                    <span className={`status status-${question.risk}`}>{question.risk}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Overdue protected decisions</h2>
                <p>Protected decisions past their review date need an explicit human lifecycle decision.</p>
              </div>
              <small>{support.decisions.overdueProtected.length} items</small>
            </div>
            {support.decisions.overdueProtected.length === 0 ? (
              <div className="empty">No protected decisions are overdue.</div>
            ) : (
              <div className="support-list">
                {support.decisions.overdueProtected.map((decision) => (
                  <button
                    type="button"
                    key={decision.id}
                    className="support-row"
                    onClick={() => {
                      setSelectedDecisionId(decision.id);
                      setDecisionFilters((current) => ({ ...current, includeHistory: true }));
                      setView("decisions");
                    }}
                  >
                    <span className="risk risk-protected" aria-hidden="true" />
                    <span>
                      <strong>{decision.category} decision</strong>
                      <small>
                        Owner {displayIdentityName(decision.ownerId, principals)} · review due{" "}
                        {new Date(decision.reviewAt).toLocaleDateString()}
                      </small>
                    </span>
                    <span className="status status-rejected">overdue</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Assumptions nearing expiry</h2>
                <p>
                  Active assumptions due within seven days are listed without exposing their governed statement; overdue
                  items may indicate a delayed maintenance cycle.
                </p>
              </div>
              <small>{support.assumptions.expiring.length} items</small>
            </div>
            {support.assumptions.expiring.length === 0 ? (
              <div className="empty">No active assumptions are due within seven days.</div>
            ) : (
              <div className="support-list">
                {support.assumptions.expiring.map((assumption) => (
                  <button
                    type="button"
                    key={assumption.id}
                    className="support-row"
                    onClick={() => {
                      setSelectedAssumptionId(assumption.id);
                      setAssumptionStatusFilter("all");
                      setView("assumptions");
                    }}
                  >
                    <span className={assumption.overdue ? "risk risk-protected" : "risk"} aria-hidden="true" />
                    <span>
                      <strong>{assumption.category} assumption</strong>
                      <small>
                        {assumption.overdue
                          ? "overdue"
                          : `expires ${new Date(assumption.expiresAt).toLocaleDateString()}`}{" "}
                        · {assumption.confidence} confidence · created by{" "}
                        {displayIdentityName(assumption.createdById, principals)}
                      </small>
                    </span>
                    <span className={assumption.overdue ? "status status-rejected" : "status"}>
                      {assumption.overdue ? "overdue" : "expiring"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Runs waiting for human input</h2>
                <p>
                  These runs remain blocked until their linked questions are resolved; open a run to inspect its
                  governed handoff.
                </p>
              </div>
              <small>{support.runs.blocked.length} items</small>
            </div>
            {support.runs.blocked.length === 0 ? (
              <div className="empty">No runs are currently waiting for human input.</div>
            ) : (
              <div className="support-list">
                {support.runs.blocked.map((run) => (
                  <button
                    type="button"
                    key={run.id}
                    className="support-row"
                    onClick={() => {
                      setSelectedRunId(run.id);
                      setView("runs");
                    }}
                  >
                    <span className="risk" aria-hidden="true" />
                    <span>
                      <strong>Agent run</strong>
                      <small title={run.id}>
                        {run.client.replaceAll("_", " ")} · {run.capability.replaceAll("_", " ")} ·{" "}
                        {run.remainingBlockingQuestionCount} blocking question
                        {run.remainingBlockingQuestionCount === 1 ? "" : "s"} · updated{" "}
                        {new Date(run.updatedAt).toLocaleDateString()}
                      </small>
                    </span>
                    <span className="status">waiting</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Delivery operations</h2>
                <p>
                  Dead letters contain only operational identifiers here; inspect and replay through the existing
                  project-admin outbox controls.
                </p>
              </div>
              <small>{support.delivery.pendingCount} pending or processing</small>
            </div>
            <div className="support-delivery-summary" role="status">
              <strong>
                {support.delivery.providerFeedbackCount === 0
                  ? "No provider feedback recorded"
                  : `${support.delivery.providerFeedbackCount} provider feedback signal${support.delivery.providerFeedbackCount === 1 ? "" : "s"}`}
              </strong>
              <span>
                {support.delivery.providerFeedbackCount === 0
                  ? "Delivery receipts have not reported a bounce, complaint, or provider failure."
                  : "Feedback is attached to the matching receipt and prevents another automatic send."}
              </span>
            </div>
            {support.delivery.providerFeedback.length > 0 && (
              <div className="analytics-table-wrap">
                <table className="analytics-table support-table">
                  <caption className="sr-only">Recent provider delivery feedback</caption>
                  <thead>
                    <tr>
                      <th>Channel</th>
                      <th>Signal</th>
                      <th>Received</th>
                      <th>Receipt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {support.delivery.providerFeedback.map((feedback) => (
                      <tr key={feedback.deliveryId}>
                        <td>
                          <strong>{feedback.channel}</strong>
                          <small>{feedback.provider.toUpperCase()}</small>
                        </td>
                        <td>{feedback.type.replaceAll("_", " ")}</td>
                        <td>
                          <time dateTime={feedback.receivedAt}>{new Date(feedback.receivedAt).toLocaleString()}</time>
                        </td>
                        <td>
                          <code>{feedback.deliveryId}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {support.delivery.deadLetterEvents.length === 0 ? (
              <div className="empty">No dead-letter jobs are currently recorded.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table support-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Type</th>
                      <th>Attempts</th>
                      <th>Created</th>
                      <th>Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {support.delivery.deadLetterEvents.map((event) => (
                      <tr key={event.id}>
                        <td>
                          <code>{event.id}</code>
                        </td>
                        <td>{event.type}</td>
                        <td>{event.attempts}</td>
                        <td>{new Date(event.createdAt).toLocaleString()}</td>
                        <td>{event.hasError ? "Recorded" : "None"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Agent adapter observations</h2>
                <p>{support.adapters.note}</p>
              </div>
              <small>
                {support.adapters.mcpDiagnostics === "observed_from_runs"
                  ? "MCP observed from runs"
                  : support.adapters.mcpDiagnostics === "observed_from_doctor"
                    ? "Doctor reported"
                    : "MCP not reported"}
              </small>
            </div>
            {support.adapters.items.length === 0 ? (
              <div className="empty">No agent runs have reported adapter capability yet.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table support-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Capabilities</th>
                      <th>Runs</th>
                      <th>Last observed</th>
                      <th>Last completed MCP run</th>
                    </tr>
                  </thead>
                  <tbody>
                    {support.adapters.items.map((adapter) => (
                      <tr key={adapter.client}>
                        <td>
                          <strong>{adapter.client.replaceAll("_", " ")}</strong>
                        </td>
                        <td>{adapter.capabilities.join(", ")}</td>
                        <td>{adapter.runCount}</td>
                        <td>
                          {adapter.lastObservedAt ? new Date(adapter.lastObservedAt).toLocaleString() : "Not available"}
                        </td>
                        <td>
                          {adapter.lastSuccessfulMcpRunAt
                            ? new Date(adapter.lastSuccessfulMcpRunAt).toLocaleString()
                            : "Not observed"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="support-note">
              Run metadata is derived from agent runs; repository-specific checks are recorded separately by{" "}
              <code>bridge doctor</code>.
            </p>
          </section>

          <section className="analytics-panel support-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Repository diagnostics</h2>
                <p>
                  Latest bounded <code>bridge doctor</code> results are stored per adapter, with a compact recent
                  history and local trend. Review the health summary and failed check names here; Bridge never stores
                  URLs, errors, or repository content.
                </p>
              </div>
              <small>
                {support.diagnostics.filter((diagnostic) => diagnostic.status === "pass").length} of{" "}
                {support.diagnostics.length} healthy
              </small>
            </div>
            {support.diagnostics.length === 0 ? (
              <div className="empty">No bridge doctor reports are recorded.</div>
            ) : (
              <div className="support-diagnostic-grid" aria-label="Repository diagnostics by adapter">
                {support.diagnostics.map((diagnostic) => (
                  <article
                    className={`support-diagnostic-card support-diagnostic-card-${diagnostic.status}`}
                    key={diagnostic.client}
                  >
                    <div className="support-diagnostic-heading">
                      <div className="support-diagnostic-title">
                        <span className="support-diagnostic-kicker">Adapter</span>
                        <h3>{diagnostic.client.replaceAll("_", " ")}</h3>
                      </div>
                      <span
                        className={diagnostic.status === "pass" ? "status status-approved" : "status status-rejected"}
                      >
                        {diagnostic.status === "pass" ? "healthy" : "needs attention"}
                      </span>
                    </div>
                    <dl className="support-diagnostic-meta">
                      <div>
                        <dt>MCP</dt>
                        <dd>{diagnostic.mcpStatus.replaceAll("_", " ")}</dd>
                      </div>
                      <div>
                        <dt>Checks</dt>
                        <dd>
                          {diagnostic.passedCheckCount} / {diagnostic.checkCount} passing
                        </dd>
                      </div>
                      <div>
                        <dt>Observed</dt>
                        <dd>
                          <time dateTime={diagnostic.observedAt}>
                            {new Date(diagnostic.observedAt).toLocaleString()}
                          </time>
                        </dd>
                      </div>
                      <div>
                        <dt>Trend</dt>
                        <dd className={`support-diagnostic-trend-${diagnostic.trend.direction}`}>
                          {diagnostic.trend.direction.replaceAll("_", " ")}
                        </dd>
                      </div>
                    </dl>
                    <div
                      className={`support-diagnostic-checks ${diagnostic.failingCheckNames.length > 0 ? "is-failing" : "is-passing"}`}
                    >
                      {diagnostic.failingCheckNames.length > 0 ? (
                        <>
                          <strong>Needs attention</strong>
                          <ul className="support-diagnostic-check-list">
                            {diagnostic.failingCheckNames.map((name) => (
                              <li key={name}>{name.replaceAll("-", " ")}</li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <>
                          <strong>All recorded checks passed</strong>
                          <span>
                            {diagnostic.checkCount} check{diagnostic.checkCount === 1 ? "" : "s"} verified
                          </span>
                        </>
                      )}
                    </div>
                    <p className="support-diagnostic-capabilities">
                      <span>Capabilities</span>
                      {diagnostic.capabilities.map((capability) => capability.replaceAll("_", " ")).join(", ") ||
                        "No capabilities reported"}
                    </p>
                    <details className="support-diagnostic-history">
                      <summary>
                        Recent history{" "}
                        <span>
                          {diagnostic.history.length} prior · {diagnostic.trend.observationCount} total ·{" "}
                          {diagnostic.trend.healthyObservationCount} healthy
                        </span>
                      </summary>
                      {diagnostic.history.length === 0 ? (
                        <p>No earlier observations are stored yet.</p>
                      ) : (
                        <ol>
                          {[...diagnostic.history].reverse().map((observation, index) => (
                            <li key={`${observation.observedAt}-${observation.status}-${index}`}>
                              <span
                                className={`support-diagnostic-history-status support-diagnostic-history-status-${observation.status}`}
                              >
                                {observation.status === "pass" ? "Healthy" : "Needs attention"}
                              </span>
                              <span>
                                {observation.passedCheckCount} / {observation.checkCount} checks passing
                              </span>
                              <time dateTime={observation.observedAt}>
                                {new Date(observation.observedAt).toLocaleString()}
                              </time>
                            </li>
                          ))}
                        </ol>
                      )}
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
