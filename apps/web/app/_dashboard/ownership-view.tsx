import type { Dashboard } from "./use-dashboard";

export function OwnershipView({
  loadOwnership,
  saveOwnership,
  addOwnershipRole,
  addOwnershipTeam,
  addOwnershipRule,
  principals,
  ownershipConfiguration,
  ownershipDraft,
  ownershipLoading,
  submitting,
  setOwnershipDraft,
}: Dashboard["ownership"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Project ownership</h1>
          <p>
            Define project roles, human teams, and explainable owner/reviewer rules. Changes are saved as one versioned
            configuration.
          </p>
        </div>
        <div className="member-form-actions">
          <button className="secondary" type="button" disabled={ownershipLoading} onClick={() => void loadOwnership()}>
            Refresh
          </button>
          <button
            className="primary"
            type="button"
            disabled={
              submitting ||
              !ownershipConfiguration ||
              !ownershipDraft ||
              JSON.stringify(ownershipConfiguration) === JSON.stringify(ownershipDraft)
            }
            onClick={() => void saveOwnership()}
          >
            Save configuration
          </button>
        </div>
      </div>
      {ownershipLoading ? <div className="empty">Loading project ownership…</div> : null}
      {!ownershipLoading && ownershipDraft ? (
        <div className="organization-stack">
          <section className="organization-panel">
            <div className="organization-panel-heading">
              <div>
                <h2>Role definitions</h2>
                <p>Role names are normalized when saved. Member assignment remains in Organization access.</p>
              </div>
              <small>{ownershipDraft.roles.length} roles</small>
            </div>
            <details className="inline-create-disclosure">
              <summary>Add role definition</summary>
              <form className="member-form-grid" onSubmit={addOwnershipRole}>
                <label>
                  Role name
                  <input name="roleName" placeholder="QA Lead" required minLength={2} />
                </label>
                <label>
                  Description
                  <input
                    name="roleDescription"
                    placeholder="Owns quality and release-readiness decisions"
                    required
                    minLength={2}
                  />
                </label>
                <div className="member-form-actions">
                  <span />
                  <button className="secondary" type="submit">
                    Add role
                  </button>
                </div>
              </form>
            </details>
            {ownershipDraft.roles.length === 0 ? (
              <div className="empty">No custom project roles are defined.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Role</th>
                      <th>Description</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {ownershipDraft.roles.map((role) => (
                      <tr key={role.name}>
                        <td>
                          <strong>{role.name}</strong>
                        </td>
                        <td>{role.description}</td>
                        <td>
                          <button
                            className="secondary"
                            type="button"
                            onClick={() =>
                              setOwnershipDraft({
                                ...ownershipDraft,
                                roles: ownershipDraft.roles.filter((candidate) => candidate !== role),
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

          <section className="organization-panel">
            <div className="organization-panel-heading">
              <div>
                <h2>Human teams</h2>
                <p>
                  Teams contain active human members with access to this project; agents cannot satisfy human ownership.
                </p>
              </div>
              <small>{ownershipDraft.teams.length} teams</small>
            </div>
            <details className="inline-create-disclosure">
              <summary>Add human team</summary>
              <form className="member-form-grid" onSubmit={addOwnershipTeam}>
                <label>
                  Team key
                  <input name="teamKey" placeholder="quality" required pattern="[a-z0-9][a-z0-9-]*" />
                </label>
                <label>
                  Team name
                  <input name="teamName" placeholder="Quality" required />
                </label>
                <label>
                  Member IDs
                  <input name="teamMembers" placeholder="usr_qa_lead, usr_architect" required />
                </label>
                <div className="member-form-actions">
                  <small>Available humans: {principals.map((principal) => principal.id).join(", ") || "none"}</small>
                  <button className="secondary" type="submit">
                    Add team
                  </button>
                </div>
              </form>
            </details>
            {ownershipDraft.teams.length === 0 ? (
              <div className="empty">No project teams are configured.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Team</th>
                      <th>Members</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {ownershipDraft.teams.map((team) => (
                      <tr key={team.key}>
                        <td>
                          <strong>{team.name}</strong>
                          <small>{team.key}</small>
                        </td>
                        <td>{team.memberIds.join(", ")}</td>
                        <td>
                          <button
                            className="secondary"
                            type="button"
                            onClick={() =>
                              setOwnershipDraft({
                                ...ownershipDraft,
                                teams: ownershipDraft.teams.filter((candidate) => candidate !== team),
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

          <section className="organization-panel">
            <div className="organization-panel-heading">
              <div>
                <h2>Ownership rules</h2>
                <p>
                  An empty match applies project-wide. Equal-priority overlapping owner or reviewer rules are rejected.
                </p>
              </div>
              <small>{ownershipDraft.rules.length} rules</small>
            </div>
            <details className="inline-create-disclosure">
              <summary>Add ownership rule</summary>
              <form className="member-form-grid" onSubmit={addOwnershipRule}>
                <label>
                  Rule key
                  <input name="ruleKey" placeholder="transfer-quality" required pattern="[a-z0-9][a-z0-9-]*" />
                </label>
                <label>
                  Rule name
                  <input name="ruleName" placeholder="Transfer quality ownership" required />
                </label>
                <label>
                  Priority
                  <input name="rulePriority" type="number" min={1} max={1000} defaultValue={100} required />
                </label>
                <label>
                  Category
                  <input name="ruleCategory" placeholder="quality" />
                </label>
                <label>
                  Repository
                  <input name="ruleRepository" placeholder="payments-api" />
                </label>
                <label>
                  Component
                  <input name="ruleComponent" placeholder="transfers" />
                </label>
                <label>
                  Owner member IDs
                  <input name="ownerPrincipalIds" placeholder="usr_architect" />
                </label>
                <label>
                  Owner roles
                  <input name="ownerRoles" placeholder="qa-lead" />
                </label>
                <label>
                  Owner team keys
                  <input name="ownerTeamKeys" placeholder="quality" />
                </label>
                <label>
                  Reviewer member IDs
                  <input name="reviewerPrincipalIds" placeholder="usr_security_reviewer" />
                </label>
                <label>
                  Reviewer roles
                  <input name="reviewerRoles" placeholder="architecture-reviewer" />
                </label>
                <label>
                  Reviewer team keys
                  <input name="reviewerTeamKeys" placeholder="architecture" />
                </label>
                <div className="member-form-actions">
                  <small>Use comma-separated values. Configure at least one owner or reviewer target.</small>
                  <button className="secondary" type="submit">
                    Add rule
                  </button>
                </div>
              </form>
            </details>
            {ownershipDraft.rules.length === 0 ? (
              <div className="empty">No ownership rules are configured; project defaults remain unchanged.</div>
            ) : (
              <div className="analytics-table-wrap">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Rule</th>
                      <th>Match</th>
                      <th>Owners</th>
                      <th>Reviewers</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {ownershipDraft.rules.map((rule) => (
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
                            rule.repository && `repository ${rule.repository}`,
                            rule.component && `component ${rule.component}`,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Project-wide"}
                        </td>
                        <td>
                          {[
                            ...rule.owners.principalIds,
                            ...rule.owners.roles,
                            ...rule.owners.teamKeys.map((key) => `team:${key}`),
                          ].join(", ") || "None"}
                        </td>
                        <td>
                          {[
                            ...rule.reviewers.principalIds,
                            ...rule.reviewers.roles,
                            ...rule.reviewers.teamKeys.map((key) => `team:${key}`),
                          ].join(", ") || "None"}
                        </td>
                        <td>
                          <button
                            className="secondary"
                            type="button"
                            onClick={() =>
                              setOwnershipDraft({
                                ...ownershipDraft,
                                rules: ownershipDraft.rules.filter((candidate) => candidate !== rule),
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
              Version {ownershipConfiguration?.version ?? 0}
              {ownershipConfiguration?.updatedAt
                ? ` · last saved ${new Date(ownershipConfiguration.updatedAt).toLocaleString()}`
                : " · not saved yet"}
            </small>
            <button
              className="primary"
              type="button"
              disabled={
                submitting ||
                !ownershipConfiguration ||
                JSON.stringify(ownershipConfiguration) === JSON.stringify(ownershipDraft)
              }
              onClick={() => void saveOwnership()}
            >
              Save configuration
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
