import { BridgeIcon } from "../bridge-icon";
import { displayIdentityName, sameScope } from "./format";
import type { Dashboard } from "./use-dashboard";

export function DecisionsView({
  hasDecisionFilters,
  loadReferenceData,
  selectedDecision,
  selectedDecisionConflicts,
  changeDecisionLifecycle,
  loadDecisionImpact,
  updateDecisionFilter,
  principals,
  questions,
  decisionFilters,
  decisionSearchDraft,
  decisions,
  decisionConflicts,
  decisionLifecycleStatus,
  replacementDecisionId,
  decisionLifecycleRationale,
  decisionLifecycleImpact,
  decisionImpactLoading,
  referenceDataLoading,
  submitting,
  setView,
  setDecisionFilters,
  setDecisionSearchDraft,
  setSelectedId,
  setSelectedDecisionId,
  setDecisionLifecycleStatus,
  setReplacementDecisionId,
  setDecisionLifecycleRationale,
}: Dashboard["decisions"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Accepted project decisions</h1>
          <p>Only human-accepted answers appear here as authoritative context.</p>
        </div>
        <button className="secondary" type="button" onClick={() => void loadReferenceData()}>
          Refresh
        </button>
      </div>
      <details className="filter-disclosure">
        <summary>
          Filter decisions <span>{hasDecisionFilters ? "Filters active" : "Optional"}</span>
        </summary>
        <div className="filter-bar" aria-label="Decision filters">
          <label htmlFor="decision-search">Search</label>
          <input
            id="decision-search"
            value={decisionSearchDraft}
            placeholder="Answer, rationale, category"
            onChange={(event) => setDecisionSearchDraft(event.target.value)}
            onKeyDown={(event) => {
              const search = decisionSearchDraft.trim();
              if (event.key === "Enter" && (search.length === 0 || search.length >= 2)) {
                updateDecisionFilter("search", search);
              }
            }}
          />
          <button
            className="secondary"
            type="button"
            disabled={decisionSearchDraft.trim().length === 1}
            onClick={() => updateDecisionFilter("search", decisionSearchDraft.trim())}
          >
            Search
          </button>
          <label htmlFor="decision-history">View</label>
          <select
            id="decision-history"
            value={decisionFilters.includeHistory ? "history" : "active"}
            onChange={(event) => {
              const includeHistory = event.target.value === "history";
              setDecisionFilters((current) => {
                const { status: _status, ...withoutStatus } = current;
                return includeHistory
                  ? { ...current, includeHistory: true }
                  : { ...withoutStatus, includeHistory: false };
              });
            }}
          >
            <option value="active">Active only</option>
            <option value="history">Include history</option>
          </select>
          <label htmlFor="decision-status">Status</label>
          <select
            id="decision-status"
            value={decisionFilters.status ?? ""}
            disabled={!decisionFilters.includeHistory}
            onChange={(event) => updateDecisionFilter("status", event.target.value)}
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="superseded">Superseded</option>
            <option value="expired">Expired</option>
            <option value="revoked">Revoked</option>
          </select>
          <label htmlFor="decision-category">Category</label>
          <select
            id="decision-category"
            value={decisionFilters.category ?? ""}
            onChange={(event) => updateDecisionFilter("category", event.target.value)}
          >
            <option value="">All categories</option>
            {[...new Set(questions.map((question) => question.category))].sort().map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <label htmlFor="decision-owner">Owner</label>
          <select
            id="decision-owner"
            value={decisionFilters.ownerId ?? ""}
            onChange={(event) => updateDecisionFilter("ownerId", event.target.value)}
          >
            <option value="">All owners</option>
            {principals.map((principal) => (
              <option key={principal.id} value={principal.id}>
                {principal.displayName}
              </option>
            ))}
          </select>
          <label htmlFor="decision-component">Component</label>
          <input
            id="decision-component"
            value={decisionFilters.component ?? ""}
            placeholder="Exact component"
            onChange={(event) => updateDecisionFilter("component", event.target.value)}
          />
          <label htmlFor="decision-from">From</label>
          <input
            id="decision-from"
            type="date"
            value={decisionFilters.createdFrom ?? ""}
            onChange={(event) => updateDecisionFilter("createdFrom", event.target.value)}
          />
          <label htmlFor="decision-to">To</label>
          <input
            id="decision-to"
            type="date"
            value={decisionFilters.createdTo ?? ""}
            onChange={(event) => updateDecisionFilter("createdTo", event.target.value)}
          />
          {hasDecisionFilters ? (
            <button
              className="secondary"
              type="button"
              onClick={() => {
                setDecisionSearchDraft("");
                setDecisionFilters({});
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </details>
      {referenceDataLoading ? <div className="empty">Loading decisions…</div> : null}
      {!referenceDataLoading && decisions.length === 0 ? (
        <div className="empty">
          {decisionFilters.search
            ? `No decisions match “${decisionFilters.search}”.`
            : "No decisions have been accepted for this project."}
        </div>
      ) : null}
      {!referenceDataLoading && decisions.length > 0 ? (
        <div className="decision-layout">
          <div className="question-list" aria-label="Accepted decisions">
            {decisions.map((decision) => (
              <button
                type="button"
                key={decision.id}
                className={
                  decision.id === selectedDecision?.id ? "question-row record-row selected" : "question-row record-row"
                }
                onClick={() => setSelectedDecisionId(decision.id)}
              >
                <span className="document-mark" aria-hidden="true">
                  <BridgeIcon name="decisions" size={16} />
                </span>
                <span className="record-row-copy">
                  <strong>{decision.answer}</strong>
                  <small>
                    {decision.category} · {decision.scope.component ?? "project"}
                    {decisionConflicts.some(
                      (conflict) => conflict.left.id === decision.id || conflict.right.id === decision.id,
                    )
                      ? " · potential conflict"
                      : ""}
                  </small>
                </span>
                <span className={`status status-${decision.status}`}>{decision.status}</span>
              </button>
            ))}
          </div>
          {selectedDecision ? (
            <article className="question-detail record-detail">
              <header className="record-detail-header">
                <div className="record-title-block">
                  <span className="record-eyebrow">
                    Project decision · {selectedDecision.category.replaceAll("_", " ")}
                  </span>
                  <h2>{selectedDecision.answer}</h2>
                  <div className="record-chip-row" aria-label="Decision scope">
                    {Object.entries(selectedDecision.scope).length > 0 ? (
                      Object.entries(selectedDecision.scope).map(([key, value]) => (
                        <span className="record-chip" key={key}>
                          {key}: {value}
                        </span>
                      ))
                    ) : (
                      <span className="record-chip">Project-wide scope</span>
                    )}
                  </div>
                </div>
                <span className={`status status-${selectedDecision.status}`}>{selectedDecision.status}</span>
              </header>
              <div className="record-detail-body">
                <section className="record-section record-summary-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Why this was accepted</span>
                      <h3>Decision rationale</h3>
                    </div>
                  </div>
                  <p className="record-lead">{selectedDecision.rationale}</p>
                </section>
                <section className="record-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Human authority</span>
                      <h3>Ownership and review</h3>
                    </div>
                  </div>
                  <dl className="record-meta-grid">
                    <div>
                      <dt>Accepted by</dt>
                      <dd title={selectedDecision.ownerId}>
                        {displayIdentityName(selectedDecision.ownerId, principals)}
                      </dd>
                    </div>
                    <div>
                      <dt>Accepted at</dt>
                      <dd>{new Date(selectedDecision.createdAt).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Review due</dt>
                      <dd>{new Date(selectedDecision.reviewAt).toLocaleDateString()}</dd>
                    </div>
                    <div>
                      <dt>Decision version</dt>
                      <dd>Version {selectedDecision.version}</dd>
                    </div>
                  </dl>
                </section>
                {selectedDecisionConflicts.length > 0 ? (
                  <section className="record-section">
                    <div className="record-section-heading">
                      <div>
                        <span>Advisory signal</span>
                        <h3>Potential active conflicts</h3>
                      </div>
                      <small>{selectedDecisionConflicts.length} found</small>
                    </div>
                    <p className="muted-copy">
                      A human owner must inspect the scope and rationale before changing either decision.
                    </p>
                    <div className="conflict-list">
                      {selectedDecisionConflicts.map((conflict) => {
                        const other = conflict.left.id === selectedDecision.id ? conflict.right : conflict.left;
                        return (
                          <article className="conflict-card" key={conflict.id}>
                            <div>
                              <strong>{conflict.confidence} confidence</strong>
                              <span>
                                {conflict.scopeRelation.replaceAll("_", " ")} scope · {conflict.signals.join(" · ")}
                              </span>
                            </div>
                            <p>{other.answer}</p>
                            <button
                              className="text-button"
                              type="button"
                              onClick={() => {
                                setDecisionFilters({ includeHistory: true });
                                setSelectedDecisionId(other.id);
                              }}
                            >
                              Open other active decision
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ) : null}
                {selectedDecision.lifecycleChangedAt ? (
                  <section className="record-section">
                    <div className="record-section-heading">
                      <div>
                        <span>Recorded evidence</span>
                        <h3>Lifecycle history</h3>
                      </div>
                    </div>
                    <div className="record-evidence">
                      <p>{selectedDecision.lifecycleRationale}</p>
                      <dl className="record-meta-grid">
                        <div>
                          <dt>Changed by</dt>
                          <dd title={selectedDecision.lifecycleChangedById}>
                            {displayIdentityName(selectedDecision.lifecycleChangedById ?? "Bridge worker", principals)}
                          </dd>
                        </div>
                        <div>
                          <dt>Changed at</dt>
                          <dd>{new Date(selectedDecision.lifecycleChangedAt).toLocaleString()}</dd>
                        </div>
                        {selectedDecision.replacementDecisionId ? (
                          <div>
                            <dt>Replacement</dt>
                            <dd title={selectedDecision.replacementDecisionId}>Linked decision</dd>
                          </div>
                        ) : null}
                      </dl>
                    </div>
                  </section>
                ) : null}
                <section className="record-section">
                  <div className="record-action-panel">
                    <div>
                      <span>Before making a change</span>
                      <h3>Understand downstream impact</h3>
                      <p>
                        Preview direct and transitive records that may need review. Analysis is read-only and does not
                        alter human authority.
                      </p>
                    </div>
                    <button
                      className="secondary"
                      type="button"
                      disabled={decisionImpactLoading}
                      onClick={() => void loadDecisionImpact()}
                    >
                      {decisionImpactLoading ? "Analyzing…" : "Analyze impact"}
                    </button>
                  </div>
                  {decisionLifecycleImpact ? (
                    <div className="impact-analysis" aria-live="polite">
                      <p className="impact">
                        {decisionLifecycleImpact.artifactIds.length} specification(s),{" "}
                        {decisionLifecycleImpact.assumptionIds.length} assumption(s),{" "}
                        {decisionLifecycleImpact.questionIds.length} question(s),{" "}
                        {decisionLifecycleImpact.runIds.length} agent run(s), and{" "}
                        {decisionLifecycleImpact.workItems.length} work item(s).
                      </p>
                      <div className="spec-meta">
                        <span>Dependency depth {decisionLifecycleImpact.maxDepthReached}</span>
                        <span>{decisionLifecycleImpact.nodes.length} records</span>
                        <span>{decisionLifecycleImpact.edges.length} links</span>
                        {decisionLifecycleImpact.truncated ? (
                          <span>Bound reached; narrow or rerun with API limits</span>
                        ) : (
                          <span>Complete within configured bounds</span>
                        )}
                      </div>
                      <div className="impact-paths">
                        {decisionLifecycleImpact.nodes
                          .filter((node) => node.depth > 0)
                          .slice(0, 8)
                          .map((node) => (
                            <div key={node.id}>
                              <strong>
                                Level {node.depth} · {node.type.replaceAll("_", " ")}
                              </strong>
                              <span>{node.label}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  ) : null}
                </section>
                {selectedDecision.status === "active" ? (
                  <details className="detail-disclosure lifecycle-disclosure">
                    <summary>
                      <span>Lifecycle controls</span>
                      <small>Revoke, expire, or supersede</small>
                    </summary>
                    <div className="response-form lifecycle-form">
                      <p>
                        These actions remove this decision from active authoritative context. A human rationale is
                        always required.
                      </p>
                      <label htmlFor="decision-lifecycle-status">Lifecycle action</label>
                      <select
                        id="decision-lifecycle-status"
                        value={decisionLifecycleStatus}
                        onChange={(event) =>
                          setDecisionLifecycleStatus(event.target.value as typeof decisionLifecycleStatus)
                        }
                      >
                        <option value="revoked">Revoke</option>
                        <option value="expired">Expire</option>
                        <option value="superseded">Supersede with replacement</option>
                      </select>
                      {decisionLifecycleStatus === "superseded" ? (
                        <>
                          <label htmlFor="replacement-decision">Active replacement</label>
                          <select
                            id="replacement-decision"
                            value={replacementDecisionId}
                            onChange={(event) => setReplacementDecisionId(event.target.value)}
                          >
                            <option value="">Select a replacement decision</option>
                            {decisions
                              .filter(
                                (candidate) =>
                                  candidate.id !== selectedDecision.id &&
                                  candidate.status === "active" &&
                                  candidate.category === selectedDecision.category &&
                                  sameScope(candidate.scope, selectedDecision.scope),
                              )
                              .map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                  {candidate.answer}
                                </option>
                              ))}
                          </select>
                        </>
                      ) : null}
                      <label htmlFor="decision-lifecycle-rationale">Rationale</label>
                      <textarea
                        id="decision-lifecycle-rationale"
                        value={decisionLifecycleRationale}
                        placeholder="Explain why this decision is no longer authoritative."
                        onChange={(event) => setDecisionLifecycleRationale(event.target.value)}
                      />
                      <button
                        className="secondary lifecycle-action"
                        type="button"
                        disabled={
                          submitting ||
                          decisionLifecycleRationale.trim().length < 10 ||
                          (decisionLifecycleStatus === "superseded" && !replacementDecisionId)
                        }
                        onClick={() => void changeDecisionLifecycle()}
                      >
                        Apply lifecycle change
                      </button>
                    </div>
                  </details>
                ) : null}
                <footer className="record-footer">
                  <span>
                    {selectedDecision.questionId
                      ? "Trace this decision back to the human-reviewed question."
                      : "Created from a human-confirmed assumption."}
                  </span>
                  {selectedDecision.questionId ? (
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => {
                        setSelectedId(selectedDecision.questionId);
                        setView("questions");
                      }}
                    >
                      Open source question
                    </button>
                  ) : null}
                </footer>
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
