import { formatDuration, formatPercent } from "./format";
import type { Dashboard } from "./use-dashboard";

export function AnalyticsView({
  updateAnalyticsFilter,
  loadAnalytics,
  analytics,
  analyticsFilters,
  analyticsLoading,
  setAnalyticsFilters,
}: Dashboard["analytics"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Privacy-conscious pilot analytics</h1>
          <p>
            Lifecycle counts and outcomes derived from governed records without exposing prompts, answers,
            specifications, or hidden reasoning.
          </p>
        </div>
        <button className="secondary" type="button" onClick={() => void loadAnalytics()}>
          Refresh
        </button>
      </div>
      <details className="filter-disclosure">
        <summary>
          Filter analytics cohort <span>Optional</span>
        </summary>
        <div className="filter-bar" aria-label="Analytics cohort filters">
          <label htmlFor="analytics-client">Agent client</label>
          <select
            id="analytics-client"
            value={analyticsFilters.client ?? ""}
            onChange={(event) => updateAnalyticsFilter("client", event.target.value)}
          >
            <option value="">All clients</option>
            {(["codex", "claude_code", "cursor", "copilot", "custom", "unknown"] as const).map((client) => (
              <option key={client} value={client}>
                {client.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          <label htmlFor="analytics-from">Runs from</label>
          <input
            id="analytics-from"
            type="date"
            value={analyticsFilters.startedFrom ?? ""}
            onChange={(event) => updateAnalyticsFilter("startedFrom", event.target.value)}
          />
          <label htmlFor="analytics-to">Runs to</label>
          <input
            id="analytics-to"
            type="date"
            value={analyticsFilters.startedTo ?? ""}
            onChange={(event) => updateAnalyticsFilter("startedTo", event.target.value)}
          />
          <button className="secondary" type="button" onClick={() => setAnalyticsFilters({})}>
            Clear filters
          </button>
        </div>
      </details>
      {analyticsLoading ? <div className="empty">Calculating project analytics…</div> : null}
      {!analyticsLoading && analytics ? (
        <div className="analytics-stack">
          <div className="analytics-grid" aria-label="Pilot outcome summary">
            <article className="analytics-card">
              <small>Runs in cohort</small>
              <strong>{analytics.cohort.runCount}</strong>
              <span>{analytics.cohort.client?.replaceAll("_", " ") ?? "all agent clients"}</span>
            </article>
            <article className="analytics-card">
              <small>Runs retrieving context</small>
              <strong>{formatPercent(analytics.outcomes.runsWithContextRate)}</strong>
              <span>{analytics.activity.contextRetrievals} retrievals</span>
            </article>
            <article className="analytics-card">
              <small>Question reuse rate</small>
              <strong>{formatPercent(analytics.outcomes.questionReuseRate)}</strong>
              <span>{analytics.activity.questionsReused} existing questions reused</span>
            </article>
            <article className="analytics-card">
              <small>Accepted decisions reused</small>
              <strong>{analytics.outcomes.acceptedDecisionReuseCount}</strong>
              <span>{analytics.activity.decisionReuseOccurrences} retrieval occurrences</span>
            </article>
            <article className="analytics-card">
              <small>Median decision time</small>
              <strong>{formatDuration(analytics.outcomes.medianQuestionResolutionMs)}</strong>
              <span>{formatPercent(analytics.outcomes.decisionAcceptanceRate)} of created questions accepted</span>
            </article>
            <article className="analytics-card">
              <small>Specification approval</small>
              <strong>{formatPercent(analytics.outcomes.specificationApprovalRate)}</strong>
              <span>median {formatDuration(analytics.outcomes.medianSpecificationApprovalMs)}</span>
            </article>
          </div>

          <section className="analytics-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Governed activity</h2>
                <p>Counts follow runs selected by the cohort filters.</p>
              </div>
              <small>Generated {new Date(analytics.generatedAt).toLocaleString()}</small>
            </div>
            <div className="analytics-activity-grid">
              {[
                ["Context retrievals", analytics.activity.contextRetrievals],
                ["Question submissions", analytics.activity.questionSubmissions],
                ["Questions created", analytics.activity.questionsCreated],
                ["Questions reused", analytics.activity.questionsReused],
                ["Routed on creation", analytics.activity.questionsRoutedOnCreation],
                ["Responses proposed", analytics.activity.responsesProposed],
                ["Decisions accepted", analytics.activity.decisionsAccepted],
                ["Assumptions resolved", analytics.activity.assumptionsResolved],
                ["Specification versions approved", analytics.activity.specificationVersionsApproved],
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="analytics-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Guardrails</h2>
                <p>Signals that should stay bounded during the pilot.</p>
              </div>
            </div>
            <div className="analytics-activity-grid">
              <div>
                <span>Questions per run</span>
                <strong>{analytics.guardrails.questionsPerRun.toFixed(2)}</strong>
              </div>
              <div>
                <span>Blocking questions</span>
                <strong>{analytics.guardrails.blockingQuestions}</strong>
              </div>
              <div>
                <span>Unrouted blocking questions</span>
                <strong>{analytics.guardrails.unroutedBlockingQuestions}</strong>
              </div>
              <div>
                <span>Context items per retrieval</span>
                <strong>{analytics.guardrails.contextItemsPerRetrieval.toFixed(2)}</strong>
              </div>
              <div>
                <span>First-assignment routing</span>
                <strong>{formatPercent(analytics.outcomes.firstAssignmentRoutingRate)}</strong>
              </div>
              <div>
                <span>Assumption resolution</span>
                <strong>{formatPercent(analytics.outcomes.assumptionResolutionRate)}</strong>
              </div>
            </div>
          </section>

          <section className="analytics-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>Agent client breakdown</h2>
                <p>Controlled client names only; task and user content are excluded.</p>
              </div>
            </div>
            {analytics.byClient.length === 0 ? (
              <div className="empty">No runs match this cohort.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Runs</th>
                      <th>Context</th>
                      <th>Questions</th>
                      <th>Reused questions</th>
                      <th>Accepted decisions</th>
                      <th>Decision reuse</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.byClient.map((row) => (
                      <tr key={row.client}>
                        <th>{row.client.replaceAll("_", " ")}</th>
                        <td>{row.runCount}</td>
                        <td>{row.contextRetrievals}</td>
                        <td>{row.questionSubmissions}</td>
                        <td>{row.questionsReused}</td>
                        <td>{row.decisionsAccepted}</td>
                        <td>{row.decisionReuseOccurrences}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="analytics-panel privacy-panel">
            <div className="analytics-panel-heading">
              <div>
                <h2>What analytics collects</h2>
                <p>This view calculates metadata in place and does not create a second content store.</p>
              </div>
            </div>
            <div className="privacy-columns">
              <div>
                <h3>Derived from</h3>
                <ul>
                  {analytics.privacy.derivedFrom.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Explicitly excluded</h3>
                <ul>
                  {analytics.privacy.excluded.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
