import type { Dashboard } from "./use-dashboard";

export function RepositoriesView({
  loadRepositories,
  linkRepository,
  selectedProjectId,
  repositories,
  repositoryProvider,
  repositoryOwner,
  repositoryName,
  repositoryUrl,
  repositoriesLoading,
  submitting,
  setRepositoryProvider,
  setRepositoryOwner,
  setRepositoryName,
  setRepositoryUrl,
}: Dashboard["repositories"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Project repositories</h1>
          <p>
            Manage repository metadata for this project. Bridge stores the canonical link and does not fetch repository
            source.
          </p>
        </div>
        <button
          className="secondary"
          type="button"
          disabled={repositoriesLoading}
          onClick={() => void loadRepositories()}
        >
          Refresh
        </button>
      </div>
      <details className="panel-disclosure">
        <summary>
          <span>
            <strong>Link a repository</strong>
            <small>Add canonical metadata without fetching source.</small>
          </span>
          <em>Administrator action</em>
        </summary>
        <form
          className="panel-disclosure-form"
          onSubmit={(event) => {
            event.preventDefault();
            void linkRepository();
          }}
        >
          <div className="member-form-grid">
            <label>
              Provider
              <input
                value={repositoryProvider}
                onChange={(event) => setRepositoryProvider(event.target.value)}
                placeholder="github"
                required
              />
            </label>
            <label>
              Owner
              <input
                value={repositoryOwner}
                onChange={(event) => setRepositoryOwner(event.target.value)}
                placeholder="bridge-org"
                required
              />
            </label>
            <label>
              Repository name
              <input
                value={repositoryName}
                onChange={(event) => setRepositoryName(event.target.value)}
                placeholder="bridge"
                required
              />
            </label>
            <label>
              Canonical URL
              <input
                type="url"
                value={repositoryUrl}
                onChange={(event) => setRepositoryUrl(event.target.value)}
                placeholder="https://github.com/bridge-org/bridge"
                required
              />
            </label>
          </div>
          <div className="member-form-actions">
            <small>Provider connectivity and source synchronization remain outside this metadata-only workflow.</small>
            <button className="primary" type="submit" disabled={submitting || !selectedProjectId}>
              Link repository
            </button>
          </div>
        </form>
      </details>
      <section className="organization-panel">
        <div className="organization-panel-heading">
          <div>
            <h2>Linked repositories</h2>
            <p>Repository identity is unique within the organization and provider scope.</p>
          </div>
          <small>{repositories.length} linked</small>
        </div>
        {repositoriesLoading ? <div className="empty">Loading project repositories…</div> : null}
        {!repositoriesLoading && repositories.length === 0 ? (
          <div className="empty">No repositories are linked to this project.</div>
        ) : null}
        {!repositoriesLoading && repositories.length > 0 ? (
          <div className="analytics-table-wrap">
            <table className="analytics-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Repository</th>
                  <th>Canonical URL</th>
                  <th>Linked</th>
                </tr>
              </thead>
              <tbody>
                {repositories.map((repository) => (
                  <tr key={repository.id}>
                    <td>
                      <strong>{repository.provider}</strong>
                    </td>
                    <td>
                      {repository.owner}/{repository.name}
                    </td>
                    <td>
                      <a href={repository.canonicalUrl} target="_blank" rel="noreferrer">
                        {repository.canonicalUrl}
                      </a>
                    </td>
                    <td>{new Date(repository.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}
