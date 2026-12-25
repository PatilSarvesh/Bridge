import { BridgeIcon } from "../bridge-icon";
import { displayIdentityName } from "./format";
import type { Dashboard } from "./use-dashboard";

export function RunsView({
  loadReferenceData,
  selectedRun,
  principals,
  runs,
  referenceDataLoading,
  setView,
  setSelectedId,
  setSelectedRunId,
}: Dashboard["runs"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Agent runs and durable handoffs</h1>
          <p>Runs link questions, assumptions, context snapshots, specifications, and completion outcomes.</p>
        </div>
        <button className="secondary" type="button" onClick={() => void loadReferenceData()}>
          Refresh
        </button>
      </div>
      {referenceDataLoading ? <div className="empty">Loading agent runs…</div> : null}
      {!referenceDataLoading && runs.length === 0 ? (
        <div className="empty">No agent runs have been registered for this project.</div>
      ) : null}
      {!referenceDataLoading && runs.length > 0 ? (
        <div className="decision-layout">
          <div className="question-list" aria-label="Agent runs">
            {runs.map((run) => (
              <button
                type="button"
                key={run.id}
                className={run.id === selectedRun?.id ? "question-row record-row selected" : "question-row record-row"}
                onClick={() => setSelectedRunId(run.id)}
              >
                <span className="document-mark" aria-hidden="true">
                  <BridgeIcon name="runs" size={16} />
                </span>
                <span className="record-row-copy">
                  <strong>{run.taskSummary}</strong>
                  <small>
                    {run.client.replaceAll("_", " ")} · {run.capability.replaceAll("_", " ")} · {run.continuationMode}{" "}
                    continuation · version {run.version}
                  </small>
                </span>
                <span className={`status status-${run.status}`}>{run.status.replaceAll("_", " ")}</span>
              </button>
            ))}
          </div>
          {selectedRun ? (
            <article className="question-detail record-detail">
              <header className="record-detail-header">
                <div className="record-title-block">
                  <span className="record-eyebrow">Agent run · version {selectedRun.version}</span>
                  <h2>{selectedRun.taskSummary}</h2>
                  <div className="record-chip-row" aria-label="Run attributes">
                    <span className="record-chip">{selectedRun.client.replaceAll("_", " ")}</span>
                    <span className="record-chip">{selectedRun.capability.replaceAll("_", " ")}</span>
                    <span className="record-chip">{selectedRun.continuationMode} continuation</span>
                  </div>
                </div>
                <span className={`status status-${selectedRun.status}`}>{selectedRun.status.replaceAll("_", " ")}</span>
              </header>
              <div className="record-detail-body">
                <section className={`record-state record-state-${selectedRun.status}`}>
                  <span className="record-state-icon">
                    <BridgeIcon name={selectedRun.status === "waiting_for_human" ? "questions" : "runs"} size={20} />
                  </span>
                  <div>
                    <strong>
                      {selectedRun.status === "waiting_for_human"
                        ? "Waiting for a human decision"
                        : selectedRun.status === "running"
                          ? "Work is in progress"
                          : selectedRun.status === "completed"
                            ? "Run completed"
                            : selectedRun.status === "failed"
                              ? "Run needs investigation"
                              : "Run was cancelled"}
                    </strong>
                    <p>
                      {selectedRun.status === "waiting_for_human"
                        ? "Bridge has paused continuation at the human-approval boundary. The agent cannot approve or answer on the reviewer’s behalf."
                        : selectedRun.status === "running"
                          ? "The agent can continue within the approved context and policy boundaries."
                          : (selectedRun.summary ?? "The durable run record preserves this outcome for later handoff.")}
                    </p>
                  </div>
                </section>
                <section className="record-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Traceability</span>
                      <h3>Run provenance</h3>
                    </div>
                  </div>
                  <dl className="record-meta-grid">
                    <div>
                      <dt>Agent</dt>
                      <dd title={selectedRun.agentId}>{displayIdentityName(selectedRun.agentId, principals)}</dd>
                    </div>
                    <div>
                      <dt>Started</dt>
                      <dd>{new Date(selectedRun.startedAt).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Last update</dt>
                      <dd>{new Date(selectedRun.updatedAt).toLocaleString()}</dd>
                    </div>
                    <div>
                      <dt>Scope</dt>
                      <dd>
                        {Object.entries(selectedRun.scope)
                          .map(([key, value]) => `${key}: ${value}`)
                          .join(" · ") || "Project-wide"}
                      </dd>
                    </div>
                    {selectedRun.endedAt ? (
                      <div>
                        <dt>Ended</dt>
                        <dd>{new Date(selectedRun.endedAt).toLocaleString()}</dd>
                      </div>
                    ) : null}
                    {selectedRun.continuesRunId ? (
                      <div>
                        <dt>Continues run</dt>
                        <dd title={selectedRun.continuesRunId}>Linked predecessor</dd>
                      </div>
                    ) : null}
                  </dl>
                </section>
                <section className="record-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Durable handoff</span>
                      <h3>Linked records</h3>
                    </div>
                    <small>Select a question to review it</small>
                  </div>
                  <div className="record-stat-grid">
                    <div className="record-stat">
                      <strong>{selectedRun.contextSnapshotIds.length}</strong>
                      <span>Context snapshots</span>
                    </div>
                    {selectedRun.questionIds[0] ? (
                      <button
                        className="record-stat record-stat-button"
                        type="button"
                        onClick={() => {
                          setSelectedId(selectedRun.questionIds[0]);
                          setView("questions");
                        }}
                      >
                        <strong>{selectedRun.questionIds.length}</strong>
                        <span>Questions</span>
                        <small>Open first question →</small>
                      </button>
                    ) : (
                      <div className="record-stat">
                        <strong>0</strong>
                        <span>Questions</span>
                      </div>
                    )}
                    <div className="record-stat">
                      <strong>{selectedRun.assumptionIds.length}</strong>
                      <span>Assumptions</span>
                    </div>
                    <div className="record-stat">
                      <strong>{selectedRun.artifactVersionIds.length}</strong>
                      <span>Specification versions</span>
                    </div>
                  </div>
                </section>
                {selectedRun.summary ? (
                  <section className="record-section">
                    <div className="record-section-heading">
                      <div>
                        <span>Recorded handoff</span>
                        <h3>Outcome summary</h3>
                      </div>
                    </div>
                    <p className="record-lead">{selectedRun.summary}</p>
                  </section>
                ) : null}
                {selectedRun.resultLinks.length > 0 ? (
                  <section className="record-section">
                    <div className="record-section-heading">
                      <div>
                        <span>External evidence</span>
                        <h3>Result links</h3>
                      </div>
                    </div>
                    <div className="record-link-list">
                      {selectedRun.resultLinks.map((link) => (
                        <a key={link} href={link} target="_blank" rel="noreferrer">
                          {link}
                        </a>
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
