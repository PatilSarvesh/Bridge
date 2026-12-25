"use client";

import { ActiveView } from "./_dashboard/active-view";
import { displayInitials } from "./_dashboard/format";
import { primaryNavigation, viewTitle } from "./_dashboard/navigation";
import { useDashboard } from "./_dashboard/use-dashboard";
import { BridgeIcon } from "./bridge-icon";

export default function Home() {
  const dashboard = useDashboard();
  const {
    activePrincipal,
    activeRoles,
    selectedProject,
    pendingNotifications,
    navigationCounts,
    visibleAdministrationNavigation,
    isAdministrationView,
    navigateTo,
    view,
    settingsOpen,
    principals,
    authentication,
    authenticationReady,
    signedIn,
    activePrincipalId,
    projects,
    selectedProjectId,
    auditScope,
    projectsLoading,
    principalsLoading,
    error,
    setSettingsOpen,
    setActivePrincipalId,
    setSelectedProjectId,
  } = dashboard.shell;
  if (!authenticationReady) {
    return (
      <main className="auth-shell">
        <div className="auth-card">Loading Bridge…</div>
      </main>
    );
  }

  if (authentication?.mode === "oidc" && !signedIn) {
    return (
      <main className="auth-shell">
        <section className="auth-card" aria-labelledby="bridge-sign-in-title">
          <div className="auth-mark" aria-hidden="true">
            B
          </div>
          <small>Shared decisions and specifications</small>
          <h1 id="bridge-sign-in-title">Sign in to Bridge</h1>
          <p>
            Your identity provider verifies you. Bridge then applies active organization and project memberships on
            every request.
          </p>
          {error ? (
            <div className="error" role="alert">
              {error}
            </div>
          ) : null}
          <a className="auth-action" href={authentication.loginUrl}>
            Continue with SSO
          </a>
          <small>Access is denied when your Bridge organization membership is missing or disabled.</small>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <BridgeIcon name="bridge" size={19} />
          </span>
          <span className="brand-wordmark">
            <strong>Bridge</strong>
            <small>Decision control plane</small>
          </span>
        </div>
        <div className="project">
          <label htmlFor="bridge-project">
            <BridgeIcon name="repositories" size={15} />
            <small>Current project</small>
          </label>
          <select
            id="bridge-project"
            value={selectedProjectId ?? ""}
            disabled={projectsLoading || projects.length === 0}
            onChange={(event) => setSelectedProjectId(event.target.value)}
          >
            {projects.length === 0 ? <option value="">No projects</option> : null}
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
        <nav aria-label="Bridge navigation">
          <span className="nav-label">Workspace</span>
          <div className="nav-group nav-primary">
            {primaryNavigation.map((item) => (
              <button
                key={item.view}
                type="button"
                aria-label={
                  navigationCounts[item.view] !== undefined
                    ? `${item.label}, ${navigationCounts[item.view]} pending`
                    : item.label
                }
                aria-current={view === item.view ? "page" : undefined}
                onClick={() => navigateTo(item.view)}
              >
                <BridgeIcon name={item.icon} />
                <span className="nav-copy">{item.label}</span>
                {navigationCounts[item.view] !== undefined ? (
                  <span className="nav-badge">{navigationCounts[item.view]}</span>
                ) : null}
              </button>
            ))}
          </div>

          <details
            className="nav-settings"
            open={settingsOpen}
            onToggle={(event) => setSettingsOpen(event.currentTarget.open)}
          >
            <summary aria-label="Admin and settings">
              <BridgeIcon name="settings" />
              <span className="nav-copy">Admin & settings</span>
              <BridgeIcon name="chevron" size={15} className="nav-chevron" />
            </summary>
            <div className="nav-group nav-group-admin">
              {visibleAdministrationNavigation.map((item) => (
                <button
                  key={item.view}
                  type="button"
                  aria-label={item.label}
                  aria-current={view === item.view ? "page" : undefined}
                  onClick={() => navigateTo(item.view)}
                >
                  <BridgeIcon name={item.icon} />
                  <span className="nav-copy">{item.label}</span>
                </button>
              ))}
            </div>
          </details>
        </nav>
        <div className="identity">
          <div className="identity-summary">
            <span className="avatar">{displayInitials(activePrincipal?.displayName)}</span>
            <span>
              <strong>{activePrincipal?.displayName ?? "Bridge member"}</strong>
              <small>{authentication?.mode === "oidc" ? "Authenticated member" : "Development identity"}</small>
            </span>
          </div>
          {authentication?.mode === "development" ? (
            <div className="reviewer">
              <label htmlFor="bridge-reviewer">
                <small>Preview authority as</small>
              </label>
              <select
                id="bridge-reviewer"
                value={activePrincipalId}
                disabled={principalsLoading || principals.length === 0}
                onChange={(event) => setActivePrincipalId(event.target.value)}
              >
                {principals.length === 0 ? <option value="">No reviewers</option> : null}
                {principals.map((principal) => (
                  <option key={principal.id} value={principal.id}>
                    {principal.displayName}
                  </option>
                ))}
              </select>
              <small title={activeRoles.join(" · ")}>
                {activeRoles.length} active role{activeRoles.length === 1 ? "" : "s"}
              </small>
            </div>
          ) : null}
          {authentication?.mode === "oidc" && authentication.logoutUrl ? (
            <a href={authentication.logoutUrl}>Sign out</a>
          ) : null}
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <small>{isAdministrationView ? "Administration" : "Workspace"}</small>
            <strong>{viewTitle[view]}</strong>
          </div>
          <div className="topbar-actions">
            <span className="topbar-project">
              <BridgeIcon name="bridge" size={15} />
              {view === "guide"
                ? "Connect a project with CLI or REST"
                : view === "organization"
                  ? "Member access and roles"
                  : view === "support"
                    ? "Pilot health and operator signals"
                    : view === "audit" && auditScope === "organization"
                      ? "Organization metadata events"
                      : (selectedProject?.name ?? "Select a project")}
            </span>
            <button
              className="topbar-icon-button"
              type="button"
              aria-label={`Notifications${pendingNotifications > 0 ? `, ${pendingNotifications} unread` : ""}`}
              aria-current={view === "notifications" ? "page" : undefined}
              onClick={() => navigateTo("notifications")}
            >
              <BridgeIcon name="bell" size={19} />
              {pendingNotifications > 0 ? <span>{pendingNotifications}</span> : null}
            </button>
            <span className="topbar-avatar" title={activePrincipal?.displayName}>
              {displayInitials(activePrincipal?.displayName)}
            </span>
          </div>
        </header>
        <div className="content">
          {error ? (
            <div className="error" role="alert">
              {error}
            </div>
          ) : null}

          <ActiveView dashboard={dashboard} />
        </div>
      </section>
    </main>
  );
}
