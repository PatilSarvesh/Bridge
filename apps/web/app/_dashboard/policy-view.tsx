import type { Dashboard } from "./use-dashboard";

export function PolicyView({
  loadPolicy,
  savePolicy,
  addPolicyRule,
  policyConfiguration,
  policyDraft,
  policyLoading,
  submitting,
  setPolicyDraft,
}: Dashboard["policy"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Project policy</h1>
          <p>
            Configure limited category/scope rules for risk, interruption, ownership, and protected review. Bridge
            safety floors cannot be weakened.
          </p>
        </div>
        <div className="member-form-actions">
          <button className="secondary" type="button" disabled={policyLoading} onClick={() => void loadPolicy()}>
            Refresh
          </button>
          <button
            className="primary"
            type="button"
            disabled={
              submitting ||
              !policyConfiguration ||
              !policyDraft ||
              JSON.stringify(policyConfiguration) === JSON.stringify(policyDraft)
            }
            onClick={() => void savePolicy()}
          >
            Save policy
          </button>
        </div>
      </div>
      {policyLoading ? <div className="empty">Loading project policy…</div> : null}
      {!policyLoading && policyDraft ? (
        <div className="organization-stack">
          <section className="organization-panel">
            <div className="organization-panel-heading">
              <div>
                <h2>Pilot safety floors</h2>
                <p>
                  These protected categories always block and retain their required human authority. Custom rules may
                  only add stricter requirements.
                </p>
              </div>
              <small>{policyDraft.defaultRules.length} defaults</small>
            </div>
            <div className="policy-floor-summary" aria-label="Pilot safety floor summary">
              <div>
                <strong>{policyDraft.defaultRules.length}</strong>
                <span>enforced categories</span>
              </div>
              <div>
                <strong>{new Set(policyDraft.defaultRules.flatMap((rule) => rule.requiredOwnerRoles)).size}</strong>
                <span>accountable owner roles</span>
              </div>
              <div>
                <strong>{new Set(policyDraft.defaultRules.flatMap((rule) => rule.requiredReviewerRoles)).size}</strong>
                <span>required reviewer roles</span>
              </div>
            </div>
            <details className="inline-table-disclosure">
              <summary>
                View every enforced floor <span>{policyDraft.defaultRules.length}</span>
              </summary>
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Action</th>
                      <th>Owners</th>
                      <th>Reviewers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policyDraft.defaultRules.map((rule) => (
                      <tr key={rule.key}>
                        <td>
                          <strong>{rule.category}</strong>
                          <small>{rule.key}</small>
                        </td>
                        <td>
                          {rule.action.replaceAll("_", " ")} · {rule.minimumRisk}
                        </td>
                        <td>{rule.requiredOwnerRoles.join(", ") || "Policy owner"}</td>
                        <td>
                          {[
                            ...rule.requiredReviewerRoles,
                            ...Object.entries(rule.reviewerQuorum ?? {}).map(([role, count]) => `${role} ×${count}`),
                          ].join(", ") || "No separate reviewer"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <section className="organization-panel">
            <div className="organization-panel-heading">
              <div>
                <h2>Project rules</h2>
                <p>
                  Lower priority numbers win. Empty category/scope fields match broadly; equal-priority overlaps are
                  rejected.
                </p>
              </div>
              <small>{policyDraft.rules.length} custom rules</small>
            </div>
            <details className="inline-create-disclosure">
              <summary>Add project rule</summary>
              <form className="member-form-grid" onSubmit={addPolicyRule}>
                <label>
                  Rule key
                  <input name="policyKey" placeholder="transfer-quality" required pattern="[a-z0-9][a-z0-9-]*" />
                </label>
                <label>
                  Rule name
                  <input name="policyName" placeholder="Block transfer quality changes" required />
                </label>
                <label>
                  Priority
                  <input name="policyPriority" type="number" min={1} max={1000} defaultValue={100} required />
                </label>
                <label>
                  Category
                  <input name="policyCategory" placeholder="quality" />
                </label>
                <label>
                  Repository
                  <input name="policyRepository" placeholder="payments-api" />
                </label>
                <label>
                  Component
                  <input name="policyComponent" placeholder="transfers" />
                </label>
                <label>
                  Branch
                  <input name="policyBranch" placeholder="main" />
                </label>
                <label>
                  Environment
                  <input name="policyEnvironment" placeholder="production" />
                </label>
                <label>
                  Work item
                  <input name="policyWorkItem" placeholder="PAY-142" />
                </label>
                <label>
                  Interruption action
                  <select name="policyAction" defaultValue="block">
                    <option value="assume_and_log">Assume and log</option>
                    <option value="ask_async">Ask asynchronously</option>
                    <option value="block">Block</option>
                    <option value="protected_approval">Protected approval</option>
                  </select>
                </label>
                <label>
                  Minimum risk
                  <select name="policyRisk" defaultValue="high">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="protected">Protected</option>
                  </select>
                </label>
                <label>
                  Required owner roles
                  <input name="policyOwnerRoles" placeholder="qa-lead, component-owner" />
                </label>
                <label>
                  Required reviewer roles
                  <input name="policyReviewerRoles" placeholder="architecture-reviewer" />
                </label>
                <label>
                  Reviewer quorum
                  <input name="policyReviewerQuorum" placeholder="security-reviewer=2" />
                </label>
                <div className="member-form-actions">
                  <small>
                    Use comma-separated normalized role names. Quorum uses role=count pairs and is valid only for
                    required reviewer roles on protected approval rules.
                  </small>
                  <button className="secondary" type="submit">
                    Add rule
                  </button>
                </div>
              </form>
            </details>
            {policyDraft.rules.length === 0 ? (
              <div className="empty">No custom rules are configured; Bridge defaults remain active.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Rule</th>
                      <th>Match</th>
                      <th>Effect</th>
                      <th>Authority</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {policyDraft.rules.map((rule) => (
                      <tr key={rule.key}>
                        <td>
                          <strong>{rule.name}</strong>
                          <small>
                            Priority {rule.priority} · {rule.key}
                          </small>
                        </td>
                        <td>
                          {[
                            rule.category && `category ${rule.category}`,
                            ...Object.entries(rule.scope).map(([field, value]) => `${field} ${value}`),
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Project-wide"}
                        </td>
                        <td>
                          {rule.action.replaceAll("_", " ")} · minimum {rule.minimumRisk}
                        </td>
                        <td>
                          {[
                            ...rule.requiredOwnerRoles.map((role) => `owner:${role}`),
                            ...rule.requiredReviewerRoles.map((role) => `reviewer:${role}`),
                            ...Object.entries(rule.reviewerQuorum ?? {}).map(
                              ([role, count]) => `quorum:${role}=${count}`,
                            ),
                          ].join(", ") || "No added roles"}
                        </td>
                        <td>
                          <button
                            className="secondary"
                            type="button"
                            onClick={() =>
                              setPolicyDraft({
                                ...policyDraft,
                                rules: policyDraft.rules.filter((candidate) => candidate !== rule),
                              })
                            }
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <div className="member-form-actions">
            <small>
              Version {policyConfiguration?.version ?? 0}
              {policyConfiguration?.updatedAt
                ? ` · last saved ${new Date(policyConfiguration.updatedAt).toLocaleString()}`
                : " · no custom policy saved yet"}
            </small>
            <button
              className="primary"
              type="button"
              disabled={
                submitting ||
                !policyConfiguration ||
                JSON.stringify(policyConfiguration) === JSON.stringify(policyDraft)
              }
              onClick={() => void savePolicy()}
            >
              Save policy
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
