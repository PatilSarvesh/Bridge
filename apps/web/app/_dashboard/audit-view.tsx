import type { Dashboard } from "./use-dashboard";

export function AuditView({
  isOrganizationAdmin,
  isProjectAdmin,
  updateAuditFilter,
  loadAudit,
  exportAudit,
  exportProjectData,
  selectedProject,
  auditPage,
  auditScope,
  auditFilters,
  auditLoading,
  auditExporting,
  projectDataExporting,
  setAuditPage,
  setAuditScope,
}: Dashboard["audit"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Audit events</h1>
          <p>
            Permission-restricted operational metadata. Record bodies, prompts, answers, credentials, and private
            reasoning are excluded.
          </p>
        </div>
        <div className="audit-actions">
          <details className="action-menu">
            <summary>Export</summary>
            <div>
              {auditScope === "project" && isProjectAdmin ? (
                <button
                  type="button"
                  disabled={projectDataExporting}
                  title="Downloads bounded decision and specification content plus project audit records."
                  onClick={() => void exportProjectData()}
                >
                  Export project data
                </button>
              ) : null}
              <button type="button" disabled={auditExporting} onClick={() => void exportAudit("json")}>
                Audit as JSON
              </button>
              <button type="button" disabled={auditExporting} onClick={() => void exportAudit("csv")}>
                Audit as CSV
              </button>
            </div>
          </details>
          <button className="secondary" type="button" disabled={auditLoading} onClick={() => void loadAudit(0)}>
            Refresh
          </button>
        </div>
      </div>
      <details className="filter-disclosure">
        <summary>
          Filter audit events <span>Optional</span>
        </summary>
        <div className="audit-filter-panel" aria-label="Audit filters">
          <label>
            Scope
            <select
              value={auditScope}
              onChange={(event) => {
                setAuditScope(event.target.value as "project" | "organization");
                setAuditPage(undefined);
              }}
            >
              {isProjectAdmin ? <option value="project">Selected project</option> : null}
              {isOrganizationAdmin ? <option value="organization">Organization administration</option> : null}
            </select>
          </label>
          <label>
            Action
            <input
              value={auditFilters.action ?? ""}
              onChange={(event) => updateAuditFilter("action", event.target.value)}
              placeholder="question.created"
            />
          </label>
          <label>
            Actor ID
            <input
              value={auditFilters.actorId ?? ""}
              onChange={(event) => updateAuditFilter("actorId", event.target.value)}
            />
          </label>
          <label>
            Source
            <select
              value={auditFilters.source ?? ""}
              onChange={(event) => updateAuditFilter("source", event.target.value)}
            >
              <option value="">Any source</option>
              <option value="web">Web</option>
              <option value="api">REST API</option>
              <option value="cli">CLI</option>
              <option value="mcp">MCP</option>
              <option value="application">Application</option>
              <option value="worker">Worker</option>
              <option value="integration">Integration</option>
            </select>
          </label>
          <label>
            Subject type
            <input
              value={auditFilters.subjectType ?? ""}
              onChange={(event) => updateAuditFilter("subjectType", event.target.value)}
              placeholder="artifact_version"
            />
          </label>
          <label>
            Subject ID
            <input
              value={auditFilters.subjectId ?? ""}
              onChange={(event) => updateAuditFilter("subjectId", event.target.value)}
            />
          </label>
          <label>
            Correlation ID
            <input
              value={auditFilters.correlationId ?? ""}
              onChange={(event) => updateAuditFilter("correlationId", event.target.value)}
            />
          </label>
          <label>
            Created from
            <input
              type="date"
              value={auditFilters.createdFrom ?? ""}
              onChange={(event) => updateAuditFilter("createdFrom", event.target.value)}
            />
          </label>
          <label>
            Created to
            <input
              type="date"
              value={auditFilters.createdTo ?? ""}
              onChange={(event) => updateAuditFilter("createdTo", event.target.value)}
            />
          </label>
        </div>
      </details>
      {auditLoading ? <div className="empty">Loading audit metadata…</div> : null}
      {!auditLoading && auditPage?.items.length === 0 ? (
        <div className="empty">No audit events match these filters.</div>
      ) : null}
      {!auditLoading && auditPage && auditPage.items.length > 0 ? (
        <section className="analytics-panel audit-panel">
          <div className="analytics-panel-heading">
            <div>
              <h2>Immutable event stream</h2>
              <p>
                {auditPage.totalMatching} matching events · showing {auditPage.offset + 1}–
                {auditPage.offset + auditPage.items.length}
              </p>
            </div>
            <small>{auditScope === "project" ? selectedProject?.name : "Organization administration"}</small>
          </div>
          <div className="analytics-table-wrap">
            <table className="analytics-table audit-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Subject</th>
                  <th>Reason</th>
                  <th>Correlation</th>
                </tr>
              </thead>
              <tbody>
                {auditPage.items.map((event) => (
                  <tr key={event.id}>
                    <td>{new Date(event.createdAt).toLocaleString()}</td>
                    <td>
                      <strong>{event.action}</strong>
                      {event.policyVersion !== undefined ||
                      event.policyRuleKey ||
                      event.beforeVersion !== undefined ||
                      event.afterVersion !== undefined ? (
                        <small>
                          {event.policyVersion === undefined ? "" : `policy v${event.policyVersion}`}
                          {event.policyRuleKey ? ` · rule ${event.policyRuleKey}` : ""}
                          {event.beforeVersion === undefined && event.afterVersion === undefined
                            ? ""
                            : ` · v${event.beforeVersion ?? 0} → v${event.afterVersion ?? "?"}`}
                        </small>
                      ) : null}
                      {event.assignmentId ? (
                        <>
                          <code title={`Assignment ${event.assignmentId}`}>{event.assignmentId}</code>
                          <small>
                            assignment
                            {event.ownerRouteSource
                              ? ` · owner via ${event.ownerRouteSource.replaceAll("_", " ")}`
                              : ""}
                            {event.reviewerRouteSource
                              ? ` · reviewer via ${event.reviewerRouteSource.replaceAll("_", " ")}`
                              : ""}
                          </small>
                        </>
                      ) : null}
                    </td>
                    <td>
                      <code>{event.actorId}</code>
                      <small>
                        {event.actorType}
                        {event.source ? ` · ${event.source}` : " · legacy source unavailable"}
                      </small>
                    </td>
                    <td>
                      <strong>{event.subjectType}</strong>
                      <code>{event.subjectId}</code>
                    </td>
                    <td>{event.reason ?? "—"}</td>
                    <td>
                      <code>{event.correlationId}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="audit-pagination">
            <button
              className="secondary"
              type="button"
              disabled={auditLoading || auditPage.offset === 0}
              onClick={() => void loadAudit(Math.max(0, auditPage.offset - auditPage.limit))}
            >
              Previous
            </button>
            <span>
              Offset {auditPage.offset} of {auditPage.totalMatching}
            </span>
            <button
              className="secondary"
              type="button"
              disabled={auditLoading || auditPage.nextOffset === undefined}
              onClick={() => void loadAudit(auditPage.nextOffset ?? auditPage.offset)}
            >
              Next
            </button>
          </div>
        </section>
      ) : null}
    </>
  );
}
