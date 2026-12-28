import { BridgeIcon } from "../bridge-icon";
import { MarkdownDocument } from "../markdown-document";
import { currentVersion, displayedArtifactStatus, displayIdentityName } from "./format";
import type { Dashboard } from "./use-dashboard";

export function SpecificationsView({
  loadArtifacts,
  loadNotifications,
  selectedArtifact,
  selectedArtifactVersion,
  selectedArtifactReviewerIds,
  canReviewSelectedArtifact,
  selectedArtifactHasChangesRequested,
  activePrincipalApprovedSelectedArtifact,
  approveSpecification,
  reviewSpecification,
  loadArtifactDiff,
  principals,
  artifacts,
  selectedArtifactId,
  approvalRationale,
  artifactReviewStatus,
  artifactReviewBody,
  artifactDiffFromVersionId,
  artifactDiffToVersionId,
  artifactDiff,
  artifactDiffLoading,
  artifactsLoading,
  submitting,
  setSelectedArtifactId,
  setApprovalRationale,
  setArtifactReviewStatus,
  setArtifactReviewBody,
  setArtifactDiffFromVersionId,
  setArtifactDiffToVersionId,
  setArtifactDiff,
}: Dashboard["specifications"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <span className="page-eyebrow">Governed documents</span>
          <h1>Specification reviews</h1>
          <p>Read agent-published drafts as clear documents, then review or approve one immutable version.</p>
        </div>
        <button
          className="secondary"
          type="button"
          onClick={() => void Promise.all([loadArtifacts(), loadNotifications()])}
        >
          Refresh
        </button>
      </div>

      {artifactsLoading ? <div className="empty">Loading specifications…</div> : null}
      {!artifactsLoading && artifacts.length === 0 ? (
        <div className="empty">No specifications have been published.</div>
      ) : null}

      {!artifactsLoading && artifacts.length > 0 ? (
        <div className="decision-layout specification-layout">
          <div className="question-list specification-list" aria-label="Specification reviews">
            {artifacts.map((artifact) => {
              const version = currentVersion(artifact);
              const displayedStatus = displayedArtifactStatus(version);
              return (
                <button
                  type="button"
                  key={artifact.id}
                  className={
                    artifact.id === selectedArtifactId
                      ? "question-row specification-row selected"
                      : "question-row specification-row"
                  }
                  onClick={() => setSelectedArtifactId(artifact.id)}
                >
                  <span className="document-mark" aria-hidden="true">
                    <BridgeIcon name="specifications" size={16} />
                  </span>
                  <span>
                    <strong>{artifact.title}</strong>
                    <small>
                      {artifact.type.replaceAll("_", " ")} · version {version?.version ?? "?"}
                    </small>
                  </span>
                  <span className={`status status-${displayedStatus}`}>{displayedStatus.replaceAll("_", " ")}</span>
                </button>
              );
            })}
          </div>

          {selectedArtifact && selectedArtifactVersion ? (
            <article className="question-detail specification-detail">
              <header className="specification-header">
                <div className="specification-title-block">
                  <span className="specification-type">
                    <BridgeIcon name="specifications" size={15} />
                    {selectedArtifact.type.replaceAll("_", " ")}
                  </span>
                  <h2>{selectedArtifact.title}</h2>
                  <small title={selectedArtifact.id}>
                    Immutable governed record · published{" "}
                    {new Date(selectedArtifactVersion.createdAt).toLocaleDateString()}
                  </small>
                </div>
                <div className="specification-state">
                  <span className={`status status-${displayedArtifactStatus(selectedArtifactVersion)}`}>
                    {displayedArtifactStatus(selectedArtifactVersion).replaceAll("_", " ")}
                  </span>
                  <span>Version {selectedArtifactVersion.version}</span>
                </div>
              </header>

              <section className="specification-overview" aria-labelledby="review-brief-title">
                <div className="spec-brief">
                  <div className="spec-brief-copy">
                    <span>Review brief</span>
                    <h3 id="review-brief-title">Agent summary</h3>
                    <p>{selectedArtifactVersion.summary}</p>
                  </div>
                  <div className="spec-approval-meter">
                    <span>Human approval</span>
                    <strong>
                      {selectedArtifactVersion.approvalStatus.approvedCount}
                      <small> / {selectedArtifactVersion.approvalStatus.requiredCount}</small>
                    </strong>
                    <div aria-hidden="true">
                      <span
                        style={{
                          width: `${Math.min(100, (selectedArtifactVersion.approvalStatus.approvedCount / Math.max(1, selectedArtifactVersion.approvalStatus.requiredCount)) * 100)}%`,
                        }}
                      />
                    </div>
                    <small>
                      {selectedArtifactVersion.approvalStatus.remainingCount === 0
                        ? "Quorum complete"
                        : `${selectedArtifactVersion.approvalStatus.remainingCount} remaining`}
                    </small>
                  </div>
                </div>
                <dl className="spec-meta-line">
                  <div>
                    <dt>Publisher</dt>
                    <dd title={selectedArtifactVersion.createdById}>
                      {displayIdentityName(selectedArtifactVersion.createdById, principals)}
                    </dd>
                  </div>
                  <div>
                    <dt>Human reviewers</dt>
                    <dd title={selectedArtifactReviewerIds.join(", ")}>
                      {selectedArtifactReviewerIds
                        .map((reviewerId) => displayIdentityName(reviewerId, principals))
                        .join(", ") || "Not assigned"}
                    </dd>
                  </div>
                  <div>
                    <dt>Scope</dt>
                    <dd>{selectedArtifact.scope.component ?? selectedArtifact.scope.repository ?? "Project"}</dd>
                  </div>
                  <div>
                    <dt>Version</dt>
                    <dd>{selectedArtifactVersion.version}</dd>
                  </div>
                </dl>
                <details className="spec-routing-disclosure">
                  <summary>
                    <span>Reviewer assignment</span>
                    <small>
                      {selectedArtifactVersion.reviewerAssignment?.routeSource.replaceAll("_", " ") ?? "Legacy record"}
                    </small>
                  </summary>
                  {selectedArtifactVersion.reviewerAssignment ? (
                    <dl>
                      <div>
                        <dt>Route</dt>
                        <dd className="routing-source">
                          {selectedArtifactVersion.reviewerAssignment.routeSource.replaceAll("_", " ")}
                        </dd>
                      </div>
                      <div>
                        <dt>Ownership version</dt>
                        <dd>{selectedArtifactVersion.reviewerAssignment.ownershipVersion}</dd>
                      </div>
                      <div>
                        <dt>Route detail</dt>
                        <dd
                          title={
                            selectedArtifactVersion.reviewerAssignment.sourceAssignmentId ??
                            selectedArtifactVersion.reviewerAssignment.ownershipRuleKey
                          }
                        >
                          {selectedArtifactVersion.reviewerAssignment.sourceAssignmentId ??
                            selectedArtifactVersion.reviewerAssignment.ownershipRuleKey ??
                            "Direct or fallback"}
                        </dd>
                      </div>
                      <div>
                        <dt>Assignment</dt>
                        <dd title={selectedArtifactVersion.reviewerAssignment.id}>
                          {selectedArtifactVersion.reviewerAssignment.id}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p>
                      This version predates immutable reviewer routing. Bridge is showing the artifact's current
                      reviewer list as a compatibility fallback.
                    </p>
                  )}
                </details>
              </section>

              <section className="specification-reader" aria-labelledby="specification-document-title">
                <div className="spec-reader-heading">
                  <span className="reader-mark">
                    <BridgeIcon name="specifications" size={18} />
                  </span>
                  <div>
                    <span>Readable document</span>
                    <h3 id="specification-document-title">Specification content</h3>
                  </div>
                  <span className="reader-mode">Rendered Markdown</span>
                </div>
                <div className="spec-paper">
                  <MarkdownDocument headingLevelOffset={1} omitLeadingHeading source={selectedArtifactVersion.body} />
                </div>
                <details className="spec-source-disclosure">
                  <summary>
                    View immutable Markdown source <span>Technical view</span>
                  </summary>
                  <pre className="spec-source">{selectedArtifactVersion.body}</pre>
                </details>
              </section>

              <div className="specification-controls">
                <details className="detail-disclosure">
                  <summary>
                    Review feedback <span className="section-count">{selectedArtifactVersion.reviews.length}</span>
                  </summary>
                  {selectedArtifactVersion.reviews.length === 0 ? (
                    <p className="muted-copy">No reviewer feedback has been recorded for this version.</p>
                  ) : (
                    <div className="response-list">
                      {selectedArtifactVersion.reviews.map((review) => (
                        <article className="response-card" key={review.id}>
                          <div className="response-heading">
                            <strong>{review.reviewerId}</strong>
                            <span className={`status status-${review.status}`}>
                              {review.status.replaceAll("_", " ")}
                            </span>
                          </div>
                          <small>{new Date(review.createdAt).toLocaleString()}</small>
                          <p>{review.body}</p>
                        </article>
                      ))}
                    </div>
                  )}
                  {canReviewSelectedArtifact && ["draft", "in_review"].includes(selectedArtifactVersion.status) ? (
                    <div className="response-form">
                      <label htmlFor="artifact-review-status">Review action</label>
                      <select
                        id="artifact-review-status"
                        value={artifactReviewStatus}
                        onChange={(event) => setArtifactReviewStatus(event.target.value as typeof artifactReviewStatus)}
                      >
                        <option value="commented">Add review comment</option>
                        <option value="changes_requested">Request changes</option>
                      </select>
                      <label htmlFor="artifact-review-body">Feedback</label>
                      <textarea
                        id="artifact-review-body"
                        value={artifactReviewBody}
                        onChange={(event) => setArtifactReviewBody(event.target.value)}
                        placeholder="Add evidence or describe an actionable specification change."
                      />
                      <button
                        className="secondary"
                        type="button"
                        disabled={
                          submitting ||
                          artifactReviewBody.trim().length < (artifactReviewStatus === "changes_requested" ? 10 : 2)
                        }
                        onClick={() => void reviewSpecification()}
                      >
                        {submitting
                          ? "Recording feedback…"
                          : artifactReviewStatus === "changes_requested"
                            ? "Request changes"
                            : "Post review comment"}
                      </button>
                    </div>
                  ) : null}
                </details>

                <details className="detail-disclosure">
                  <summary>Compare immutable versions</summary>
                  {selectedArtifact.versions.length < 2 ? (
                    <p className="muted-copy">Publish another version to compare specification changes.</p>
                  ) : (
                    <>
                      <div className="diff-controls">
                        <label htmlFor="artifact-diff-from">From</label>
                        <select
                          id="artifact-diff-from"
                          value={artifactDiffFromVersionId}
                          onChange={(event) => {
                            setArtifactDiffFromVersionId(event.target.value);
                            setArtifactDiff(undefined);
                          }}
                        >
                          {selectedArtifact.versions.map((version) => (
                            <option key={version.id} value={version.id}>
                              Version {version.version} · {displayedArtifactStatus(version).replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                        <label htmlFor="artifact-diff-to">To</label>
                        <select
                          id="artifact-diff-to"
                          value={artifactDiffToVersionId}
                          onChange={(event) => {
                            setArtifactDiffToVersionId(event.target.value);
                            setArtifactDiff(undefined);
                          }}
                        >
                          {selectedArtifact.versions.map((version) => (
                            <option key={version.id} value={version.id}>
                              Version {version.version} · {displayedArtifactStatus(version).replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                        <button
                          className="secondary"
                          type="button"
                          disabled={
                            artifactDiffLoading ||
                            !artifactDiffFromVersionId ||
                            !artifactDiffToVersionId ||
                            artifactDiffFromVersionId === artifactDiffToVersionId
                          }
                          onClick={() => void loadArtifactDiff()}
                        >
                          {artifactDiffLoading ? "Comparing…" : "Compare"}
                        </button>
                      </div>
                      {artifactDiff ? (
                        <div className="artifact-diff">
                          <div className="diff-summary">
                            <strong>
                              Version {artifactDiff.from.version} → {artifactDiff.to.version}
                            </strong>
                            <span className="diff-added">+{artifactDiff.counts.added}</span>
                            <span className="diff-removed">−{artifactDiff.counts.removed}</span>
                            <span>{artifactDiff.counts.unchanged} unchanged</span>
                          </div>
                          <div className="diff-version-meta">
                            <span>
                              <strong>From version {artifactDiff.from.version}</strong>
                              {artifactDiff.from.summary}
                              <small>
                                {artifactDiff.from.createdById} ·{" "}
                                {new Date(artifactDiff.from.createdAt).toLocaleString()}
                              </small>
                            </span>
                            <span>
                              <strong>To version {artifactDiff.to.version}</strong>
                              {artifactDiff.to.summary}
                              <small>
                                {artifactDiff.to.createdById} · {new Date(artifactDiff.to.createdAt).toLocaleString()}
                              </small>
                            </span>
                          </div>
                          {!artifactDiff.exact ? (
                            <div className="impact">
                              <strong>Large comparison.</strong> The changed middle is shown as bounded removals and
                              additions to protect server and browser performance.
                            </div>
                          ) : null}
                          {artifactDiff.truncated ? (
                            <div className="impact">
                              <strong>Display limited.</strong> Showing {artifactDiff.lines.length} of{" "}
                              {artifactDiff.totalLines} diff lines.
                            </div>
                          ) : null}
                          <div
                            className="diff-view"
                            role="table"
                            aria-label={`Specification diff from version ${artifactDiff.from.version} to ${artifactDiff.to.version}`}
                          >
                            {artifactDiff.lines.map((line, index) => (
                              <div
                                className={`diff-line diff-line-${line.kind}`}
                                role="row"
                                key={`${line.kind}-${index}`}
                              >
                                <span className="diff-line-number" role="cell">
                                  {line.oldLineNumber ?? ""}
                                </span>
                                <span className="diff-line-number" role="cell">
                                  {line.newLineNumber ?? ""}
                                </span>
                                <span className="diff-marker" aria-hidden="true">
                                  {line.kind === "added" ? "+" : line.kind === "removed" ? "−" : " "}
                                </span>
                                <code role="cell">{line.text || " "}</code>
                              </div>
                            ))}
                          </div>
                          <p className="muted-copy">
                            Changed Markdown appears as adjacent removed and added lines. Stored version bodies remain
                            immutable.
                          </p>
                        </div>
                      ) : null}
                    </>
                  )}
                </details>

                <details className="detail-disclosure">
                  <summary>Version history</summary>
                  <div className="version-list">
                    {[...selectedArtifact.versions].reverse().map((version) => (
                      <div key={version.id}>
                        <strong>Version {version.version}</strong>
                        <span className={`status status-${displayedArtifactStatus(version)}`}>
                          {displayedArtifactStatus(version).replaceAll("_", " ")}
                        </span>
                        <small>{version.id}</small>
                      </div>
                    ))}
                  </div>
                </details>

                {selectedArtifactVersion.status === "approved" ? (
                  <div className="accepted">
                    <strong>Specification approved by {selectedArtifactVersion.approvedById}.</strong>
                    {selectedArtifactVersion.approvalRationale}
                  </div>
                ) : selectedArtifactHasChangesRequested ? (
                  <div className="impact">
                    <strong>Changes requested.</strong> This immutable version cannot be approved. Publish a new version
                    that addresses the feedback.
                  </div>
                ) : canReviewSelectedArtifact && activePrincipalApprovedSelectedArtifact ? (
                  <div className="impact">
                    <strong>Your approval is recorded.</strong> {selectedArtifactVersion.approvalStatus.remainingCount}{" "}
                    more distinct human approval
                    {selectedArtifactVersion.approvalStatus.remainingCount === 1 ? " is" : "s are"} required.
                  </div>
                ) : canReviewSelectedArtifact ? (
                  <section className="approval-panel specification-approval-panel">
                    <div className="approval-heading">
                      <span>
                        <BridgeIcon name="decisions" size={20} />
                      </span>
                      <div>
                        <h3>Human specification approval</h3>
                        <p>
                          Your approval applies only to immutable version {selectedArtifactVersion.version}. Agent
                          publication does not grant approval authority.
                        </p>
                      </div>
                    </div>
                    <label htmlFor="approval-rationale">Required approval rationale</label>
                    <textarea
                      id="approval-rationale"
                      required
                      maxLength={5000}
                      placeholder="Explain your approval in at least 10 characters."
                      value={approvalRationale}
                      onChange={(event) => setApprovalRationale(event.target.value)}
                    />
                    <button
                      className="primary"
                      type="button"
                      disabled={submitting || approvalRationale.trim().length < 10}
                      onClick={() => void approveSpecification()}
                    >
                      {submitting
                        ? "Recording approval…"
                        : `Record approval for version ${selectedArtifactVersion.version}`}
                    </button>
                  </section>
                ) : (
                  <div className="owner-routing">
                    <strong>Shared review only.</strong> A configured specification reviewer or project administrator
                    must approve this version.
                  </div>
                )}
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
