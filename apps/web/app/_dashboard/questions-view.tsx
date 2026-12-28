import { BridgeIcon } from "../bridge-icon";
import { displayIdentityName } from "./format";
import type { Dashboard } from "./use-dashboard";

export function QuestionsView({
  activeRoles,
  inboxFilterOptions,
  hasInboxFilters,
  loadProjects,
  loadQuestions,
  loadArtifacts,
  loadNotifications,
  visibleQuestions,
  selectedQuestion,
  loadQuestionAudienceView,
  proposeAnswer,
  beginResponseEdit,
  saveResponseEdit,
  reviewQuestion,
  overrideQuestionApproval,
  reassignQuestion,
  addQuestionComment,
  beginCommentEdit,
  saveCommentEdit,
  requestQuestionClarification,
  reopenQuestion,
  acceptDecision,
  navigateTo,
  view,
  principals,
  questionDigests,
  runs,
  selectedId,
  selectedOption,
  questionAudienceRole,
  questionAudienceView,
  questionAudienceLoading,
  responseOption,
  responseAnswer,
  responseRationale,
  responseMentionIds,
  commentBody,
  commentMentionIds,
  replyToCommentId,
  editingResponseId,
  editResponseOption,
  editResponseAnswer,
  editResponseRationale,
  editResponseMentionIds,
  editingCommentId,
  editCommentBody,
  editCommentMentionIds,
  clarificationReason,
  reopenReason,
  reviewStatus,
  reviewRationale,
  overrideRationale,
  overrideReason,
  rationale,
  questionsLoading,
  submitting,
  setView,
  setSelectedId,
  setSelectedRunId,
  setSelectedOption,
  setQuestionAudienceRole,
  setQuestionAudienceView,
  setResponseOption,
  setResponseAnswer,
  setResponseRationale,
  setResponseMentionIds,
  setCommentBody,
  setCommentMentionIds,
  setReplyToCommentId,
  setEditingResponseId,
  setEditResponseOption,
  setEditResponseAnswer,
  setEditResponseRationale,
  setEditResponseMentionIds,
  setEditingCommentId,
  setEditCommentBody,
  setEditCommentMentionIds,
  setClarificationReason,
  setReopenReason,
  setReviewStatus,
  setReviewRationale,
  setOverrideRationale,
  setOverrideReason,
  setRationale,
  inboxFilters,
  setInboxFilters,
  updateInboxFilter,
}: Dashboard["questions"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>{view === "inbox" ? "Needs your attention" : "All project questions"}</h1>
          <p>
            {view === "inbox"
              ? "Review the decisions and specifications waiting for a human response."
              : "Shared questions remain visible to the whole project team; use My Inbox for questions routed to you."}
          </p>
        </div>
        <button
          className="secondary"
          type="button"
          onClick={() => void Promise.all([loadProjects(), loadQuestions(), loadArtifacts(), loadNotifications()])}
        >
          Refresh
        </button>
      </div>

      {view === "inbox" ? (
        <details className="filter-disclosure">
          <summary>
            Filter inbox <span>{hasInboxFilters ? "Filters active" : "Optional"}</span>
          </summary>
          <div className="filter-bar" aria-label="Inbox filters">
            <label htmlFor="inbox-status">State</label>
            <select
              id="inbox-status"
              value={inboxFilters.status ?? ""}
              onChange={(event) => updateInboxFilter("status", event.target.value)}
            >
              <option value="">All states</option>
              <option value="open">Open</option>
              <option value="in_discussion">In discussion</option>
            </select>
            <label htmlFor="inbox-risk">Risk</label>
            <select
              id="inbox-risk"
              value={inboxFilters.risk ?? ""}
              onChange={(event) => updateInboxFilter("risk", event.target.value)}
            >
              <option value="">All risk</option>
              <option value="protected">Protected</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <label htmlFor="inbox-category">Category</label>
            <select
              id="inbox-category"
              value={inboxFilters.category ?? ""}
              onChange={(event) => updateInboxFilter("category", event.target.value)}
            >
              <option value="">All categories</option>
              {inboxFilterOptions.categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <label htmlFor="inbox-role">Role</label>
            <select
              id="inbox-role"
              value={inboxFilters.role ?? ""}
              onChange={(event) => updateInboxFilter("role", event.target.value)}
            >
              <option value="">All roles</option>
              {inboxFilterOptions.roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <label htmlFor="inbox-due">Due</label>
            <select
              id="inbox-due"
              value={inboxFilters.due ?? ""}
              onChange={(event) => updateInboxFilter("due", event.target.value)}
            >
              <option value="">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="next_7_days">Next 7 days</option>
              <option value="scheduled">All scheduled</option>
              <option value="none">No due date</option>
            </select>
            {hasInboxFilters ? (
              <button className="secondary" type="button" onClick={() => setInboxFilters({})}>
                Clear filters
              </button>
            ) : null}
          </div>
        </details>
      ) : null}

      {view === "inbox" && questionDigests.length > 0 ? (
        <details className="digest-disclosure">
          <summary>
            Low-risk decision digests{" "}
            <span>
              {questionDigests.length} related {questionDigests.length === 1 ? "group" : "groups"}
            </span>
          </summary>
          <div className="digest-list">
            {questionDigests.map((digest) => (
              <article className="digest-card" key={digest.id}>
                <div className="digest-heading">
                  <div>
                    <strong>{digest.category}</strong>
                    <small>
                      {Object.entries(digest.scope)
                        .map(([field, value]) => `${field}: ${value}`)
                        .join(" · ") || "Project-wide"}
                    </small>
                  </div>
                  <span>{digest.questionCount} questions</span>
                </div>
                <p>
                  Grouped because these items are low risk, non-blocking, and share the same category and scope. Each
                  still needs an individual human decision.
                </p>
                <div className="digest-questions">
                  {digest.questions.map((question) => (
                    <button
                      className="text-button"
                      type="button"
                      key={question.id}
                      onClick={() => {
                        setInboxFilters({ risk: "low", category: digest.category });
                        setSelectedId(question.id);
                      }}
                    >
                      {question.title}
                      {question.dueAt ? ` · ${new Date(question.dueAt).toLocaleDateString()}` : ""}
                    </button>
                  ))}
                </div>
                {digest.remainingQuestionCount > 0 ? (
                  <small>+ {digest.remainingQuestionCount} more in this digest</small>
                ) : null}
              </article>
            ))}
          </div>
        </details>
      ) : null}

      {questionsLoading ? <div className="empty">Loading Bridge questions…</div> : null}
      {!questionsLoading && visibleQuestions.length === 0 ? (
        <div className="empty empty-state">
          <span className="empty-icon">
            <BridgeIcon name={view === "inbox" ? "sparkle" : "questions"} size={23} />
          </span>
          <h2>
            {view === "inbox"
              ? hasInboxFilters
                ? "Nothing matches these filters"
                : "Your queue is clear"
              : "No project questions yet"}
          </h2>
          <p>
            {view === "inbox"
              ? hasInboxFilters
                ? "Clear a filter or browse the shared project queue to widen the view."
                : "No question currently needs your authority. Shared work remains available in Questions."
              : "Questions raised by agents and teammates will appear here with owner, risk, and approval context."}
          </p>
          {view === "inbox" ? (
            <button className="secondary" type="button" onClick={() => navigateTo("questions")}>
              Browse all questions
            </button>
          ) : null}
        </div>
      ) : null}

      {!questionsLoading && visibleQuestions.length > 0 ? (
        <div className="decision-layout">
          <div className="question-list" aria-label="Question inbox">
            {visibleQuestions.map((question) => (
              <button
                type="button"
                key={question.id}
                className={question.id === selectedId ? "question-row selected" : "question-row"}
                onClick={() => setSelectedId(question.id)}
              >
                <span className={`risk risk-${question.risk}`} aria-hidden="true" />
                <span>
                  <strong>{question.title}</strong>
                  <small>
                    {question.category} · {question.scope.component ?? "project"}
                    {question.dueAt
                      ? ` · ${question.dueStatus.replaceAll("_", " ")} ${new Date(question.dueAt).toLocaleDateString()}`
                      : ""}
                    {question.blockingEscalatedAt ? " · escalated" : ""}
                  </small>
                </span>
                <span className={`status status-${question.status}`}>{question.status.replaceAll("_", " ")}</span>
              </button>
            ))}
          </div>

          {selectedQuestion ? (
            <article className="question-detail record-detail question-workspace-detail">
              <header className="record-detail-header">
                <div className="record-title-block">
                  <span className="record-eyebrow">
                    Governed question · {selectedQuestion.category.replaceAll("_", " ")}
                  </span>
                  <h2>{selectedQuestion.title}</h2>
                  <div className="record-chip-row" aria-label="Question attributes">
                    <span className="record-chip">{selectedQuestion.risk} risk</span>
                    <span className="record-chip">{selectedQuestion.scope.component ?? "Project-wide"}</span>
                    <span className="record-chip">{selectedQuestion.policyAction.replaceAll("_", " ")}</span>
                  </div>
                </div>
                <span className={`status status-${selectedQuestion.status}`}>{selectedQuestion.status}</span>
              </header>
              <div className="record-detail-body">
                <section className="record-section question-context-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Decision context</span>
                      <h3>What needs to be resolved</h3>
                    </div>
                  </div>
                  <p className="record-lead">{selectedQuestion.context}</p>
                  <div className="question-impact-panel">
                    <span>Why it matters</span>
                    <p>{selectedQuestion.whyItMatters}</p>
                  </div>
                  <dl className="record-meta-grid question-authority-grid">
                    <div>
                      <dt>Accountable owner</dt>
                      <dd>
                        {[
                          ...selectedQuestion.ownerIds.map((id) => displayIdentityName(id, principals)),
                          ...selectedQuestion.ownerRoles,
                        ].join(" · ") || "Project administrator"}
                      </dd>
                    </div>
                    <div>
                      <dt>Review lane</dt>
                      <dd>
                        {[
                          ...selectedQuestion.reviewerIds.map((id) => displayIdentityName(id, principals)),
                          ...selectedQuestion.reviewerRoles,
                        ].join(" · ") || "No separate reviewer"}
                      </dd>
                    </div>
                    <div>
                      <dt>Policy</dt>
                      <dd title={selectedQuestion.policyRuleKey}>
                        {selectedQuestion.policyAction.replaceAll("_", " ")} · version {selectedQuestion.policyVersion}
                      </dd>
                    </div>
                    <div>
                      <dt>Scope</dt>
                      <dd>
                        {Object.entries(selectedQuestion.scope)
                          .map(([field, value]) => `${field}: ${value}`)
                          .join(" · ") || "Project-wide"}
                      </dd>
                    </div>
                    {selectedQuestion.dueAt ? (
                      <div>
                        <dt>Due</dt>
                        <dd>
                          {new Date(selectedQuestion.dueAt).toLocaleString()} ·{" "}
                          {selectedQuestion.dueStatus.replaceAll("_", " ")}
                        </dd>
                      </div>
                    ) : null}
                    {selectedQuestion.blockingEscalatedAt ? (
                      <div>
                        <dt>Escalated</dt>
                        <dd>{new Date(selectedQuestion.blockingEscalatedAt).toLocaleString()}</dd>
                      </div>
                    ) : null}
                  </dl>
                  {selectedQuestion.approvalStatus.requirements.length > 0 ? (
                    <div className="question-approval-progress">
                      <span>Human approval progress</span>
                      <strong>
                        {selectedQuestion.approvalStatus.requirements
                          .map(
                            (requirement) =>
                              `${requirement.role} ${requirement.approvedCount}/${requirement.requiredCount} ${requirement.status}`,
                          )
                          .join(" · ")}
                      </strong>
                    </div>
                  ) : null}
                  {view === "inbox" && selectedQuestion.inboxReasons?.length ? (
                    <div className="inbox-reason">
                      <strong>Inbox routing:</strong>{" "}
                      {selectedQuestion.inboxReasons.map((reason) => reason.replaceAll("_", " ")).join(" · ")}
                      {selectedQuestion.canAccept === false
                        ? " · security review is also required before acceptance"
                        : ""}
                    </div>
                  ) : null}
                </section>

                <details className="detail-disclosure detail-toolbox">
                  <summary>
                    Context, provenance & routing{" "}
                    <span className="section-count">
                      {selectedQuestion.canRequestClarification || selectedQuestion.canReopen ? "4 tools" : "3 tools"}
                    </span>
                  </summary>
                  <div className="detail-tool-grid">
                    <details className="nested-tool">
                      <summary>Explain for my role</summary>
                      <div className="audience-controls">
                        <label htmlFor="question-audience-role">
                          Audience role
                          <select
                            id="question-audience-role"
                            value={questionAudienceRole}
                            onChange={(event) => {
                              setQuestionAudienceRole(event.target.value);
                              setQuestionAudienceView(undefined);
                            }}
                          >
                            {activeRoles.length === 0 ? (
                              <option value="project contributor">Project contributor</option>
                            ) : null}
                            {activeRoles.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="audience-actions">
                          <button
                            className="secondary"
                            type="button"
                            disabled={questionAudienceLoading}
                            onClick={() => void loadQuestionAudienceView("explain")}
                          >
                            {questionAudienceLoading ? "Loading…" : "Explain"}
                          </button>
                          <button
                            className="secondary"
                            type="button"
                            disabled={questionAudienceLoading}
                            onClick={() => void loadQuestionAudienceView("rewrite")}
                          >
                            Rewrite for role
                          </button>
                        </div>
                      </div>
                      {questionAudienceView ? (
                        <div className="audience-view" aria-live="polite">
                          <small>
                            Derived {questionAudienceView.mode} for {questionAudienceView.role}. The recorded question
                            and human approval authority are unchanged.
                          </small>
                          <h3>{questionAudienceView.presentation.title}</h3>
                          <p>{questionAudienceView.presentation.context}</p>
                          <div className="audience-focus">
                            <strong>Focus on:</strong> {questionAudienceView.presentation.focusAreas.join(" · ")}
                          </div>
                          <div className="impact">
                            <strong>Why it matters:</strong> {questionAudienceView.presentation.whyItMatters}
                          </div>
                          <p>
                            <strong>Review prompt:</strong> {questionAudienceView.presentation.reviewPrompt}
                          </p>
                        </div>
                      ) : null}
                    </details>

                    <details className="nested-tool">
                      <summary>
                        Provenance <span className="section-count">{selectedQuestion.runId ? "linked" : "direct"}</span>
                      </summary>
                      <div className="owner-routing">
                        <strong>Scope:</strong>{" "}
                        {Object.entries(selectedQuestion.scope)
                          .map(([field, value]) => `${field} ${value}`)
                          .join(" · ") || "Project-wide"}
                      </div>
                      {selectedQuestion.runId ? (
                        <div className="owner-routing">
                          <strong>Agent run:</strong> <code>{selectedQuestion.runId}</code>
                          {runs.some((run) => run.id === selectedQuestion.runId) ? (
                            <button
                              className="text-button"
                              type="button"
                              onClick={() => {
                                setSelectedRunId(selectedQuestion.runId);
                                setView("runs");
                              }}
                            >
                              Open run
                            </button>
                          ) : (
                            <span className="muted-copy">Run details are outside the current list.</span>
                          )}
                        </div>
                      ) : (
                        <div className="muted-copy">No agent run was linked to this question.</div>
                      )}
                      {selectedQuestion.relatedLinks && selectedQuestion.relatedLinks.length > 0 ? (
                        <div className="owner-routing">
                          <strong>Related work:</strong>
                          <div className="link-list">
                            {selectedQuestion.relatedLinks.map((link) => (
                              <a key={`${link.type}-${link.url}`} href={link.url} target="_blank" rel="noreferrer">
                                {link.label} <small>({link.type.replaceAll("_", " ")})</small>
                              </a>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="muted-copy">No related work links were supplied.</div>
                      )}
                    </details>

                    {selectedQuestion.canRequestClarification || selectedQuestion.canReopen ? (
                      <details className="nested-tool">
                        <summary>Discussion controls</summary>
                        {selectedQuestion.canRequestClarification ? (
                          <div className="response-form">
                            <h3>Request clarification</h3>
                            <p className="muted-copy">
                              This moves an open question into discussion and records why the owner needs more
                              information.
                            </p>
                            <label htmlFor="clarification-reason">Reason</label>
                            <textarea
                              id="clarification-reason"
                              value={clarificationReason}
                              onChange={(event) => setClarificationReason(event.target.value)}
                              placeholder="Explain what information is still needed."
                            />
                            <button
                              className="secondary"
                              type="button"
                              disabled={submitting || clarificationReason.trim().length < 10}
                              onClick={() => void requestQuestionClarification()}
                            >
                              {submitting ? "Requesting…" : "Request clarification"}
                            </button>
                          </div>
                        ) : null}
                        {selectedQuestion.canReopen ? (
                          <div className="response-form">
                            <h3>Reopen discussion</h3>
                            <p className="muted-copy">
                              Only cancelled or expired questions can be reopened. An accepted decision remains
                              authoritative until its own lifecycle changes.
                            </p>
                            <label htmlFor="reopen-reason">Reason</label>
                            <textarea
                              id="reopen-reason"
                              value={reopenReason}
                              onChange={(event) => setReopenReason(event.target.value)}
                              placeholder="Explain why this unresolved question needs discussion again."
                            />
                            <button
                              className="secondary"
                              type="button"
                              disabled={submitting || reopenReason.trim().length < 10}
                              onClick={() => void reopenQuestion()}
                            >
                              {submitting ? "Reopening…" : "Reopen discussion"}
                            </button>
                          </div>
                        ) : null}
                      </details>
                    ) : null}

                    <details className="nested-tool">
                      <summary>
                        Assignment routing{" "}
                        <span className="section-count">{selectedQuestion.assignmentHistory.length}</span>
                      </summary>
                      <div className="owner-routing">
                        <strong>Current route:</strong> owner via{" "}
                        {selectedQuestion.routing.ownerSource.replaceAll("_", " ")}
                        {selectedQuestion.routing.ownerRuleKey ? ` (${selectedQuestion.routing.ownerRuleKey})` : ""} ·
                        reviewer via {selectedQuestion.routing.reviewerSource.replaceAll("_", " ")}
                        {selectedQuestion.routing.reviewerRuleKey
                          ? ` (${selectedQuestion.routing.reviewerRuleKey})`
                          : ""}{" "}
                        · ownership v{selectedQuestion.routing.ownershipVersion} · policy v
                        {selectedQuestion.routing.policyVersion}
                      </div>
                      <div className="response-list">
                        {selectedQuestion.assignmentHistory.map((assignment) => (
                          <article className="response-card" key={assignment.id}>
                            <div className="response-heading">
                              <strong>{assignment.kind === "initial" ? "Initial route" : "Reassigned"}</strong>
                              <small>{new Date(assignment.createdAt).toLocaleString()}</small>
                            </div>
                            <small>
                              By {assignment.changedById} · question v{assignment.questionVersion}
                            </small>
                            <div className="response-rationale">
                              <strong>Owners:</strong>{" "}
                              {[...assignment.ownerIds, ...assignment.ownerRoles].join(", ") ||
                                "Administrator fallback"}
                            </div>
                            <div className="response-rationale">
                              <strong>Reviewers:</strong>{" "}
                              {[...assignment.reviewerIds, ...assignment.reviewerRoles].join(", ") || "None"}
                            </div>
                            {assignment.reason ? (
                              <div className="response-rationale">
                                <strong>Reason:</strong> {assignment.reason}
                              </div>
                            ) : null}
                          </article>
                        ))}
                      </div>
                      {selectedQuestion.canReassign ? (
                        <form className="member-form-grid" onSubmit={(event) => void reassignQuestion(event)}>
                          <label>
                            Owner member IDs
                            <input
                              name="assignmentOwnerIds"
                              defaultValue={selectedQuestion.ownerIds.join(", ")}
                              placeholder="usr_architect"
                            />
                          </label>
                          <label>
                            Owner roles
                            <input
                              name="assignmentOwnerRoles"
                              defaultValue={selectedQuestion.ownerRoles.join(", ")}
                              placeholder="qa-lead"
                            />
                          </label>
                          <label>
                            Reviewer member IDs
                            <input
                              name="assignmentReviewerIds"
                              defaultValue={selectedQuestion.reviewerIds.join(", ")}
                              placeholder="usr_qa_lead"
                            />
                          </label>
                          <label>
                            Reviewer roles
                            <input
                              name="assignmentReviewerRoles"
                              defaultValue={selectedQuestion.reviewerRoles.join(", ")}
                              placeholder="architecture-reviewer"
                            />
                          </label>
                          <label>
                            Reason
                            <textarea
                              name="assignmentReason"
                              minLength={10}
                              required
                              placeholder="Explain why accountable ownership or review changed."
                            />
                          </label>
                          <div className="member-form-actions">
                            <small>
                              Active humans: {principals.map((principal) => principal.id).join(", ") || "none"}.
                              Required policy roles are retained automatically.
                            </small>
                            <button className="secondary" type="submit" disabled={submitting}>
                              Reassign
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </details>
                  </div>
                </details>

                <section className="record-section question-options-section">
                  <div className="record-section-heading">
                    <div>
                      <span>Available paths</span>
                      <h3>Compare options</h3>
                    </div>
                    <small>The recommendation remains advisory</small>
                  </div>
                  <div className="options">
                    {selectedQuestion.options.map((option) => (
                      <button
                        type="button"
                        className={option.key === selectedOption ? "option selected" : "option"}
                        key={option.key}
                        aria-pressed={option.key === selectedOption}
                        onClick={() => setSelectedOption(option.key)}
                        disabled={selectedQuestion.status === "accepted"}
                      >
                        <strong>
                          {option.label}
                          {option.key === selectedQuestion.recommendationKey ? <em>Agent recommendation</em> : null}
                        </strong>
                        <span>{option.tradeoffs}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <details className="detail-disclosure">
                  <summary>
                    Team discussion <span className="section-count">{selectedQuestion.responses.length}</span>
                  </summary>
                  {selectedQuestion.responses.length === 0 ? (
                    <p className="muted-copy">
                      No responses yet. Share your perspective so the decision owner can compare the trade-offs.
                    </p>
                  ) : (
                    <div className="response-list">
                      {selectedQuestion.responses.map((response) => {
                        const responseOptionLabel = response.optionKey
                          ? selectedQuestion.options.find((option) => option.key === response.optionKey)?.label
                          : undefined;
                        const responseEditing = editingResponseId === response.id;
                        return (
                          <article className="response-card" key={response.id}>
                            <div className="response-heading">
                              <strong>{response.authorId}</strong>
                              <small>{new Date(response.createdAt).toLocaleString()}</small>
                            </div>
                            {responseEditing ? (
                              <div className="response-form">
                                <label>
                                  Optional option
                                  <select
                                    value={editResponseOption ?? ""}
                                    onChange={(event) => setEditResponseOption(event.target.value || undefined)}
                                  >
                                    <option value="">Free-form answer</option>
                                    {selectedQuestion.options.map((option) => (
                                      <option key={option.key} value={option.key}>
                                        {option.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label>
                                  Answer
                                  <textarea
                                    value={editResponseAnswer}
                                    onChange={(event) => setEditResponseAnswer(event.target.value)}
                                  />
                                </label>
                                <label>
                                  Why
                                  <textarea
                                    value={editResponseRationale}
                                    onChange={(event) => setEditResponseRationale(event.target.value)}
                                  />
                                </label>
                                <label>
                                  Mention human IDs (optional)
                                  <input
                                    value={editResponseMentionIds}
                                    onChange={(event) => setEditResponseMentionIds(event.target.value)}
                                    placeholder="usr_qa_lead, usr_architect"
                                  />
                                </label>
                                <div className="member-form-actions">
                                  <button
                                    className="secondary"
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => void saveResponseEdit()}
                                  >
                                    Save edit
                                  </button>
                                  <button
                                    className="text-button"
                                    type="button"
                                    onClick={() => setEditingResponseId(undefined)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                {responseOptionLabel ? (
                                  <span className="response-option">Selected: {responseOptionLabel}</span>
                                ) : null}
                                <p>{response.answer}</p>
                                <div className="response-rationale">
                                  <strong>Rationale:</strong> {response.rationale}
                                </div>
                                {response.mentionedPrincipalIds && response.mentionedPrincipalIds.length > 0 ? (
                                  <small>Mentioned: {response.mentionedPrincipalIds.join(", ")}</small>
                                ) : null}
                                {response.revisionHistory && response.revisionHistory.length > 0 ? (
                                  <details className="nested-disclosure">
                                    <summary>
                                      Edit history{" "}
                                      <span className="section-count">{response.revisionHistory.length}</span>
                                    </summary>
                                    {response.revisionHistory.map((revision) => (
                                      <div className="history-item" key={revision.id}>
                                        <small>
                                          {new Date(revision.editedAt).toLocaleString()} · edited by{" "}
                                          {revision.editedById}
                                        </small>
                                        <p>{revision.answer}</p>
                                        <div className="response-rationale">
                                          <strong>Previous rationale:</strong> {revision.rationale}
                                        </div>
                                      </div>
                                    ))}
                                  </details>
                                ) : null}
                                {selectedQuestion.editableResponseIds.includes(response.id) ? (
                                  <button
                                    className="text-button"
                                    type="button"
                                    onClick={() => beginResponseEdit(response)}
                                  >
                                    Edit response
                                  </button>
                                ) : null}
                              </>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                  {selectedQuestion.status !== "accepted" ? (
                    <div className="response-form">
                      <label htmlFor="response-option">Optional option</label>
                      <select
                        id="response-option"
                        value={responseOption ?? ""}
                        onChange={(event) => setResponseOption(event.target.value || undefined)}
                      >
                        <option value="">Free-form answer</option>
                        {selectedQuestion.options.map((option) => (
                          <option key={option.key} value={option.key}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <label htmlFor="response-answer">Your answer</label>
                      <textarea
                        id="response-answer"
                        value={responseAnswer}
                        onChange={(event) => setResponseAnswer(event.target.value)}
                        placeholder="Share the answer you recommend."
                      />
                      <label htmlFor="response-rationale">Why</label>
                      <textarea
                        id="response-rationale"
                        value={responseRationale}
                        onChange={(event) => setResponseRationale(event.target.value)}
                        placeholder="Explain the trade-off or evidence behind your answer."
                      />
                      <label htmlFor="response-mentions">Mention human IDs (optional)</label>
                      <input
                        id="response-mentions"
                        value={responseMentionIds}
                        onChange={(event) => setResponseMentionIds(event.target.value)}
                        placeholder="usr_qa_lead, usr_architect"
                      />
                      <button
                        className="secondary"
                        type="button"
                        disabled={submitting || responseAnswer.trim().length < 2 || responseRationale.trim().length < 2}
                        onClick={() => void proposeAnswer()}
                      >
                        {submitting ? "Adding response…" : "Add response"}
                      </button>
                    </div>
                  ) : null}
                </details>

                <details className="detail-disclosure">
                  <summary>
                    Clarifications <span className="section-count">{selectedQuestion.comments.length}</span>
                  </summary>
                  {selectedQuestion.comments.length === 0 ? (
                    <p className="muted-copy">
                      No clarification thread yet. Ask a focused follow-up so the team can resolve missing context
                      without reopening the agent session.
                    </p>
                  ) : (
                    <div className="comment-list">
                      {selectedQuestion.comments.map((comment) => {
                        const parent = comment.parentCommentId
                          ? selectedQuestion.comments.find((candidate) => candidate.id === comment.parentCommentId)
                          : undefined;
                        const commentEditing = editingCommentId === comment.id;
                        return (
                          <article
                            className={comment.parentCommentId ? "comment-card comment-reply" : "comment-card"}
                            key={comment.id}
                          >
                            <div className="response-heading">
                              <strong>{comment.authorId}</strong>
                              <small>{new Date(comment.createdAt).toLocaleString()}</small>
                            </div>
                            {parent ? <small>Reply to {parent.authorId}</small> : null}
                            {commentEditing ? (
                              <div className="response-form">
                                <label>
                                  Comment
                                  <textarea
                                    value={editCommentBody}
                                    onChange={(event) => setEditCommentBody(event.target.value)}
                                  />
                                </label>
                                <label>
                                  Mention human IDs (optional)
                                  <input
                                    value={editCommentMentionIds}
                                    onChange={(event) => setEditCommentMentionIds(event.target.value)}
                                    placeholder="usr_qa_lead, usr_architect"
                                  />
                                </label>
                                <div className="member-form-actions">
                                  <button
                                    className="secondary"
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => void saveCommentEdit()}
                                  >
                                    Save edit
                                  </button>
                                  <button
                                    className="text-button"
                                    type="button"
                                    onClick={() => setEditingCommentId(undefined)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p>{comment.body}</p>
                                {comment.mentionedPrincipalIds && comment.mentionedPrincipalIds.length > 0 ? (
                                  <small>Mentioned: {comment.mentionedPrincipalIds.join(", ")}</small>
                                ) : null}
                                {comment.revisionHistory && comment.revisionHistory.length > 0 ? (
                                  <details className="nested-disclosure">
                                    <summary>
                                      Edit history{" "}
                                      <span className="section-count">{comment.revisionHistory.length}</span>
                                    </summary>
                                    {comment.revisionHistory.map((revision) => (
                                      <div className="history-item" key={revision.id}>
                                        <small>
                                          {new Date(revision.editedAt).toLocaleString()} · edited by{" "}
                                          {revision.editedById}
                                        </small>
                                        <p>{revision.body}</p>
                                      </div>
                                    ))}
                                  </details>
                                ) : null}
                                {selectedQuestion.editableCommentIds.includes(comment.id) ? (
                                  <button
                                    className="text-button"
                                    type="button"
                                    onClick={() => beginCommentEdit(comment)}
                                  >
                                    Edit comment
                                  </button>
                                ) : null}
                                {selectedQuestion.status !== "accepted" ? (
                                  <button
                                    className="text-button"
                                    type="button"
                                    onClick={() => setReplyToCommentId(comment.id)}
                                  >
                                    Reply
                                  </button>
                                ) : null}
                              </>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                  {selectedQuestion.status !== "accepted" ? (
                    <div className="response-form">
                      {replyToCommentId ? (
                        <div className="replying-to">
                          Replying to{" "}
                          {selectedQuestion.comments.find((comment) => comment.id === replyToCommentId)?.authorId ??
                            "comment"}
                          <button className="text-button" type="button" onClick={() => setReplyToCommentId(undefined)}>
                            Cancel reply
                          </button>
                        </div>
                      ) : null}
                      <label htmlFor="comment-body">Clarification or comment</label>
                      <textarea
                        id="comment-body"
                        value={commentBody}
                        onChange={(event) => setCommentBody(event.target.value)}
                        placeholder="Ask a focused follow-up or add evidence for the decision owner."
                      />
                      <label htmlFor="comment-mentions">Mention human IDs (optional)</label>
                      <input
                        id="comment-mentions"
                        value={commentMentionIds}
                        onChange={(event) => setCommentMentionIds(event.target.value)}
                        placeholder="usr_qa_lead, usr_architect"
                      />
                      <button
                        className="secondary"
                        type="button"
                        disabled={submitting || commentBody.trim().length < 2}
                        onClick={() => void addQuestionComment()}
                      >
                        {submitting ? "Posting comment…" : replyToCommentId ? "Post reply" : "Post clarification"}
                      </button>
                    </div>
                  ) : null}
                </details>

                {selectedQuestion.risk === "protected" ? (
                  <details className="detail-disclosure">
                    <summary>
                      Protected policy review <span className="section-count">{selectedQuestion.reviews.length}</span>
                    </summary>
                    {selectedQuestion.reviews.length === 0 ? (
                      <p className="muted-copy">
                        {selectedQuestion.requiredReviewerRoles.length > 0
                          ? `No policy review has been recorded. Required human roles: ${selectedQuestion.requiredReviewerRoles.join(", ")}.`
                          : "This protected policy is satisfied by its required owner role and has no separate reviewer role."}
                      </p>
                    ) : (
                      <div className="response-list">
                        {selectedQuestion.reviews.map((review) => (
                          <article className="response-card" key={review.id}>
                            <div className="response-heading">
                              <strong>{review.reviewerId}</strong>
                              <span className={`status status-${review.status}`}>{review.status}</span>
                            </div>
                            <small>
                              {new Date(review.createdAt).toLocaleString()} · {review.reviewerRole}
                            </small>
                            <div className="response-rationale">
                              <strong>Rationale:</strong> {review.rationale}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                    {selectedQuestion.reviewRoles.length > 0 ? (
                      <div className="response-form">
                        <label htmlFor="review-status">Review outcome</label>
                        <select
                          id="review-status"
                          value={reviewStatus}
                          onChange={(event) => setReviewStatus(event.target.value as "approved" | "rejected")}
                        >
                          <option value="approved">Approve policy review</option>
                          <option value="rejected">Reject policy review</option>
                        </select>
                        <label htmlFor="review-rationale">Policy review rationale</label>
                        <textarea
                          id="review-rationale"
                          value={reviewRationale}
                          onChange={(event) => setReviewRationale(event.target.value)}
                          placeholder="Explain the evidence or gap for the required role."
                        />
                        <button
                          className="secondary"
                          type="button"
                          disabled={submitting || reviewRationale.trim().length < 10}
                          onClick={() => void reviewQuestion()}
                        >
                          {submitting ? "Recording review…" : "Record policy review"}
                        </button>
                      </div>
                    ) : null}
                    {selectedQuestion.approvalOverride ? (
                      <div className="accepted">
                        <strong>Administrative override recorded.</strong>{" "}
                        {selectedQuestion.approvalOverride.changedById} ·{" "}
                        {new Date(selectedQuestion.approvalOverride.createdAt).toLocaleString()}
                        <div>{selectedQuestion.approvalOverride.reason}</div>
                      </div>
                    ) : null}
                    {selectedQuestion.canOverrideApproval ? (
                      <div className="response-form">
                        <h3>Administrative approval override</h3>
                        <p className="muted-copy">
                          Use only when the protected requirement cannot be satisfied through the configured human
                          reviewer route. This action is audited under your identity.
                        </p>
                        <label htmlFor="override-rationale">Decision rationale</label>
                        <textarea
                          id="override-rationale"
                          value={overrideRationale}
                          onChange={(event) => setOverrideRationale(event.target.value)}
                          placeholder="Explain the decision and the evidence supporting it."
                        />
                        <label htmlFor="override-reason">Override reason</label>
                        <textarea
                          id="override-reason"
                          value={overrideReason}
                          onChange={(event) => setOverrideReason(event.target.value)}
                          placeholder="Explain why the configured approval requirement cannot be completed."
                        />
                        <button
                          className="secondary"
                          type="button"
                          disabled={
                            submitting || overrideRationale.trim().length < 10 || overrideReason.trim().length < 10
                          }
                          onClick={() => void overrideQuestionApproval()}
                        >
                          {submitting ? "Recording override…" : "Accept with administrative override"}
                        </button>
                      </div>
                    ) : null}
                  </details>
                ) : null}

                {selectedQuestion.status === "accepted" ? (
                  <div className="accepted">
                    <strong>Decision accepted.</strong> Future agent context requests can retrieve{" "}
                    {selectedQuestion.decisionId}.
                  </div>
                ) : !selectedQuestion.canAccept ? (
                  <div className="owner-routing">
                    <strong>Shared review only.</strong> Add a response here; the configured owner or required security
                    reviewer must accept the decision from My Inbox.
                  </div>
                ) : (
                  <section className="approval-panel">
                    <div className="approval-heading">
                      <span>
                        <BridgeIcon name="decisions" size={20} />
                      </span>
                      <div>
                        <h3>Human approval</h3>
                        <p>
                          Accepting creates the authoritative Bridge decision. The agent recommendation remains
                          advisory.
                        </p>
                      </div>
                    </div>
                    <label htmlFor="rationale">Required decision rationale</label>
                    <textarea
                      id="rationale"
                      required
                      maxLength={5000}
                      placeholder="Explain your choice in at least 10 characters."
                      value={rationale}
                      onChange={(event) => setRationale(event.target.value)}
                    />
                    <button
                      className="primary"
                      type="button"
                      disabled={submitting || !selectedOption || rationale.trim().length < 10}
                      onClick={() => void acceptDecision()}
                    >
                      {submitting ? "Creating decision…" : "Accept selected answer"}
                    </button>
                  </section>
                )}
              </div>
            </article>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
