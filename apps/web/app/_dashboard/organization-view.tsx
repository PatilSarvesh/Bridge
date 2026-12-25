import type { OrganizationMember } from "./models";
import type { Dashboard } from "./use-dashboard";

export function OrganizationView({
  selectedOrganizationMember,
  loadOrganizationMembers,
  createOrganizationMember,
  updateOrganizationMember,
  authentication,
  organizationMembers,
  organizationProjects,
  memberStatus,
  memberRoles,
  memberAllProjects,
  memberProjectRoles,
  newMemberSubject,
  newMemberName,
  newMemberRoles,
  newMemberAllProjects,
  newMemberProjectId,
  newMemberProjectRoles,
  organizationMembersLoading,
  memberSubmitting,
  setSelectedMemberId,
  setMemberStatus,
  setMemberRoles,
  setMemberAllProjects,
  setMemberProjectRoles,
  setNewMemberSubject,
  setNewMemberName,
  setNewMemberRoles,
  setNewMemberAllProjects,
  setNewMemberProjectId,
  setNewMemberProjectRoles,
}: Dashboard["organization"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Organization members</h1>
          <p>
            Provision OIDC identities, suspend access, and assign organization or project roles with optimistic version
            checks.
          </p>
        </div>
        <button className="secondary" type="button" onClick={() => void loadOrganizationMembers()}>
          Refresh
        </button>
      </div>
      {organizationMembersLoading ? <div className="empty">Loading organization members…</div> : null}
      {!organizationMembersLoading ? (
        <div className="organization-stack">
          <details className="panel-disclosure">
            <summary>
              <span>
                <strong>Add an OIDC member</strong>
                <small>Provision a human identity and bounded project access.</small>
              </span>
              <em>Organization administrator</em>
            </summary>
            <form
              className="panel-disclosure-form member-create-form"
              onSubmit={(event) => {
                event.preventDefault();
                void createOrganizationMember();
              }}
            >
              <p className="panel-form-intro">The subject must match the configured identity provider exactly.</p>
              <div className="member-form-grid">
                <label>
                  Display name
                  <input
                    value={newMemberName}
                    onChange={(event) => setNewMemberName(event.target.value)}
                    required
                    minLength={2}
                  />
                </label>
                <label>
                  OIDC subject
                  <input
                    value={newMemberSubject}
                    onChange={(event) => setNewMemberSubject(event.target.value)}
                    required
                    placeholder="auth0|user-id"
                  />
                </label>
                <label>
                  Organization roles
                  <input
                    value={newMemberRoles}
                    onChange={(event) => setNewMemberRoles(event.target.value)}
                    placeholder="organization-member, business-analyst"
                  />
                </label>
                <label>
                  Initial project
                  <select value={newMemberProjectId} onChange={(event) => setNewMemberProjectId(event.target.value)}>
                    <option value="">No initial project</option>
                    {organizationProjects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Initial project roles
                  <input
                    value={newMemberProjectRoles}
                    onChange={(event) => setNewMemberProjectRoles(event.target.value)}
                    disabled={!newMemberProjectId}
                  />
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={newMemberAllProjects}
                    onChange={(event) => setNewMemberAllProjects(event.target.checked)}
                  />
                  Access every organization project
                </label>
              </div>
              <div className="member-form-actions">
                <small>
                  Role names are normalized and duplicates are removed. Creating members never grants approval to an
                  agent identity.
                </small>
                <button
                  className="primary"
                  type="submit"
                  disabled={memberSubmitting || !newMemberName.trim() || !newMemberSubject.trim()}
                >
                  Add member
                </button>
              </div>
            </form>
          </details>

          <section className="organization-panel">
            <div className="organization-panel-heading">
              <div>
                <h2>Directory and access</h2>
                <p>Disabled memberships fail authentication on the next request.</p>
              </div>
              <small>{organizationMembers.length} members</small>
            </div>
            {organizationMembers.length === 0 ? (
              <div className="empty">No organization members are configured.</div>
            ) : (
              <div className="member-directory-layout">
                <div className="member-list" aria-label="Organization members">
                  {organizationMembers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      className={selectedOrganizationMember?.id === member.id ? "member-row selected" : "member-row"}
                      onClick={() => setSelectedMemberId(member.id)}
                    >
                      <span>
                        <strong>{member.displayName}</strong>
                        <small>{member.roles.join(" · ") || "No organization roles"}</small>
                      </span>
                      <span className={`status status-${member.status}`}>{member.status}</span>
                    </button>
                  ))}
                </div>
                {selectedOrganizationMember ? (
                  <form
                    className="member-editor"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void updateOrganizationMember();
                    }}
                  >
                    <div className="member-editor-heading">
                      <div>
                        <h3>{selectedOrganizationMember.displayName}</h3>
                        <small>OIDC subject · {selectedOrganizationMember.oidcSubject}</small>
                      </div>
                      <small>Version {selectedOrganizationMember.version}</small>
                    </div>
                    <label>
                      Status
                      <select
                        value={memberStatus}
                        onChange={(event) => setMemberStatus(event.target.value as OrganizationMember["status"])}
                      >
                        <option value="active">Active</option>
                        <option value="disabled">Disabled</option>
                      </select>
                    </label>
                    <label>
                      Organization roles
                      <input
                        value={memberRoles}
                        onChange={(event) => setMemberRoles(event.target.value)}
                        placeholder="organization-member"
                      />
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={memberAllProjects}
                        onChange={(event) => setMemberAllProjects(event.target.checked)}
                      />
                      Access every organization project
                    </label>
                    <fieldset className="project-membership-editor">
                      <legend>Project memberships and roles</legend>
                      {organizationProjects.length === 0 ? (
                        <small>No projects are registered.</small>
                      ) : (
                        organizationProjects.map((project) => {
                          const enabled = memberProjectRoles[project.id] !== undefined;
                          return (
                            <div key={project.id} className="project-membership-row">
                              <label className="checkbox-label">
                                <input
                                  type="checkbox"
                                  checked={enabled}
                                  onChange={(event) =>
                                    setMemberProjectRoles((current) => ({
                                      ...current,
                                      [project.id]: event.target.checked
                                        ? (current[project.id] ?? "contributor")
                                        : undefined,
                                    }))
                                  }
                                />
                                {project.name}
                              </label>
                              <input
                                aria-label={`${project.name} roles`}
                                value={memberProjectRoles[project.id] ?? ""}
                                disabled={!enabled}
                                placeholder="contributor, qa-lead"
                                onChange={(event) =>
                                  setMemberProjectRoles((current) => ({
                                    ...current,
                                    [project.id]: event.target.value,
                                  }))
                                }
                              />
                            </div>
                          );
                        })
                      )}
                    </fieldset>
                    <div className="member-form-actions">
                      <small>The final active organization administrator cannot be disabled or demoted.</small>
                      <button className="primary" type="submit" disabled={memberSubmitting}>
                        Save access
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
