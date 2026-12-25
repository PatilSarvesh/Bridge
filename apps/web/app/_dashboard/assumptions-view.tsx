import { displayIdentityName } from "./format";
import type { Assumption } from "./models";
import type { Dashboard } from "./use-dashboard";

export function AssumptionsView({
  loadReferenceData,
  visibleAssumptions,
  selectedAssumption,
  canResolveSelectedAssumption,
  resolveAssumption,
  principals,
  assumptions,
  assumptionStatusFilter,
  assumptionResolutionStatus,
  assumptionResolutionRationale,
  assumptionCreateDecision,
  referenceDataLoading,
  submitting,
  setView,
  setDecisionFilters,
  setAssumptionStatusFilter,
  setSelectedDecisionId,
  setSelectedAssumptionId,
  setSelectedRunId,
  setAssumptionResolutionStatus,
  setAssumptionResolutionRationale,
  setAssumptionCreateDecision,
}: Dashboard["assumptions"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Visible project assumptions</h1>
          <p>Assumptions are temporary premises with explicit risk, expiry, and reversal cost.</p>
        </div>
        <label>
          Show
          <select
            value={assumptionStatusFilter}
            onChange={(event) => setAssumptionStatusFilter(event.target.value as Assumption["status"] | "all")}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
            <option value="superseded">Superseded</option>
          </select>
        </label>
        <button className="secondary" type="button" onClick={() => void loadReferenceData()}>
          Refresh
        </button>
      </div>
      {referenceDataLoading ? <div className="empty">Loading assumptions…</div> : null}
      {!referenceDataLoading && assumptions.length === 0 ? (
        <div className="empty">No assumptions have been recorded for this project.</div>
      ) : null}
      {!referenceDataLoading && assumptions.length > 0 && visibleAssumptions.length === 0 ? (
        <div className="empty">No assumptions match this status.</div>
      ) : null}
      {!referenceDataLoading && visibleAssumptions.length > 0 ? (
        <div className="decision-layout">
          <div className="question-list" aria-label="Project assumptions">
            {visibleAssumptions.map((assumption) => (
              <button
                type="button"
                key={assumption.id}
                className={assumption.id === selectedAssumption?.id ? "question-row selected" : "question-row"}
                onClick={() => setSelectedAssumptionId(assumption.id)}
              >
                <span className={`risk risk-${assumption.risk}`} aria-hidden="true" />
                <span>
                  <strong>{assumption.statement}</strong>
                  <small>
                    {assumption.category} · confidence {assumption.confidence}
                  </small>
                </span>
                <span className={`status status-${assumption.status}`}>{assumption.status}</span>
              </button>
            ))}
          </div>
          {selectedAssumption ? (
            <article className="question-detail record-detail">
              <header className="record-detail-header">
                <div className="record-title-block">
                  <span className="record-eyebrow">Project assumption · version {selectedAssumption.version}</span>
                  <h2>{selectedAssumption.statement}</h2>
                  <div className="record-chip-row" aria-label="Assumption attributes">
                    <span className="record-chip">{selectedAssumption.category.replaceAll("_", " ")}</span>
                    <span className="record-chip">{selectedAssumption.risk} risk</span>
                    <span className="record-chip">{selectedAssumption.confidence} confidence</span>
                    <span className="record-chip">
                      {selectedAssumption.reversible ? "Reversible" : "Not reversible"}
                    </span>
                  </div>
                </div>
                <span className={`status status-${selectedAssumption.status}`}>{selectedAssumption.status}</span>
              </header>
              <div className="record-detail-body">
                <section className="record-section record-summary-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Temporary premise</span>
                      <h3>Why the team is using this assumption</h3>
                    </div>
                  </div>
                  <p className="record-lead">{selectedAssumption.rationale}</p>
                </section>
                <section className="record-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Risk boundary</span>
                      <h3>Expiry and reversibility</h3>
                    </div>
                  </div>
                  <div className="assumption-cost">
                    <span>Reversal cost</span>
                    <strong>{selectedAssumption.reversalCost}</strong>
                  </div>
                  <dl className="record-meta-grid">
                    <div>
                      <dt>Risk</dt>
                      <dd>{selectedAssumption.risk}</dd>
                    </div>
                    <div>
                      <dt>Confidence</dt>
                      <dd>{selectedAssumption.confidence}</dd>
                    </div>
                    <div>
                      <dt>Expires</dt>
                      <dd>{new Date(selectedAssumption.expiresAt).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Created by</dt>
                      <dd title={selectedAssumption.createdById}>
                        {displayIdentityName(selectedAssumption.createdById, principals)}
                      </dd>
                    </div>
                    <div>
                      <dt>Scope</dt>
                      <dd>
                        {Object.entries(selectedAssumption.scope)
                          .map(([key, value]) => `${key}: ${value}`)
                          .join(" · ") || "Project-wide"}
                      </dd>
                    </div>
                  </dl>
                </section>
                {selectedAssumption.sourceLinks.length > 0 ? (
                  <section className="record-section">
                    <div className="record-section-heading">
                      <div>
                        <span>Evidence</span>
                        <h3>Directly linked work</h3>
                      </div>
                    </div>
                    <div className="record-link-list">
                      {selectedAssumption.sourceLinks.map((link) => (
                        <a key={link} href={link} target="_blank" rel="noreferrer">
                          {link}
                        </a>
                      ))}
                    </div>
                  </section>
                ) : null}
                {selectedAssumption.resolutionRationale ? (
                  <section className="record-section">
                    <div className="record-section-heading">
                      <div>
                        <span>Human outcome</span>
                        <h3>Resolution</h3>
                      </div>
                    </div>
                    <div className="record-evidence">
                      <p>{selectedAssumption.resolutionRationale}</p>
                      <dl className="record-meta-grid">
                        <div>
                          <dt>Resolved by</dt>
                          <dd title={selectedAssumption.resolvedById}>
                            {displayIdentityName(selectedAssumption.resolvedById ?? "Bridge worker", principals)}
                          </dd>
                        </div>
                        {selectedAssumption.confirmedDecisionId ? (
                          <div>
                            <dt>Authoritative decision</dt>
                            <dd>Linked and active</dd>
                          </div>
                        ) : null}
                      </dl>
                    </div>
                  </section>
                ) : null}
                {canResolveSelectedAssumption && selectedAssumption.status === "active" ? (
                  <details className="detail-disclosure assumption-resolution-disclosure">
                    <summary>
                      <span>Resolve this assumption</span>
                      <small>Human action</small>
                    </summary>
                    <div className="response-form assumption-resolution-form">
                      <p className="muted-copy">
                        Confirm, reject, or expire this temporary premise. Only confirmation can create an authoritative
                        decision.
                      </p>
                      <label htmlFor="assumption-resolution-status">Resolution</label>
                      <select
                        id="assumption-resolution-status"
                        value={assumptionResolutionStatus}
                        onChange={(event) => {
                          const status = event.target.value as typeof assumptionResolutionStatus;
                          setAssumptionResolutionStatus(status);
                          if (status !== "confirmed") setAssumptionCreateDecision(false);
                        }}
                      >
                        <option value="confirmed">Confirm</option>
                        <option value="rejected">Reject</option>
                        <option value="expired">Mark expired</option>
                      </select>
                      <label htmlFor="assumption-resolution-rationale">Rationale</label>
                      <textarea
                        id="assumption-resolution-rationale"
                        value={assumptionResolutionRationale}
                        placeholder="Explain the human resolution. Rejection requires actionable rationale."
                        onChange={(event) => setAssumptionResolutionRationale(event.target.value)}
                      />
                      {assumptionResolutionStatus === "confirmed" ? (
                        <label>
                          <input
                            type="checkbox"
                            checked={assumptionCreateDecision}
                            onChange={(event) => setAssumptionCreateDecision(event.target.checked)}
                          />{" "}
                          Create an authoritative decision
                        </label>
                      ) : null}
                      <button
                        className="primary"
                        type="button"
                        disabled={submitting || assumptionResolutionRationale.trim().length < 10}
                        onClick={() => void resolveAssumption()}
                      >
                        Apply resolution
                      </button>
                    </div>
                  </details>
                ) : null}
                {selectedAssumption.runId || selectedAssumption.confirmedDecisionId ? (
                  <footer className="record-footer">
                    <span>Trace this assumption to its originating run or accepted decision.</span>
                    <div className="record-footer-actions">
                      {selectedAssumption.runId ? (
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => {
                            setSelectedRunId(selectedAssumption.runId);
                            setView("runs");
                          }}
                        >
                          Open source run
                        </button>
                      ) : null}
                      {selectedAssumption.confirmedDecisionId ? (
                        <button
                          className="secondary"
                          type="button"
                          onClick={() => {
                            setSelectedDecisionId(selectedAssumption.confirmedDecisionId);
                            setDecisionFilters({ includeHistory: true });
                            setView("decisions");
                          }}
                        >
                          Open confirmed decision
                        </button>
                      ) : null}
                    </div>
                  </footer>
                ) : null}
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
