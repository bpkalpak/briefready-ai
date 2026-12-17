import { clarificationSummary } from '../utils/briefReview';
import { ShareRequirement } from '../components/ShareRequirement';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FlaskConical,
  MessageSquareQuote,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { PriorityBadge, RequirementStatusBadge } from '../components/common/StatusBadge';
import { useProjectStore } from '../context/ProjectStoreContext';
import { BriefApiError, type RequestedAnalysisMode } from '../services/briefApiService';
import { ClarificationPriority, ClarificationQuestion } from '../types/briefready';

const PRIORITY_ORDER: Record<ClarificationPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const ClarificationCenterPage: React.FC = () => {
  const {
    activeProject,
    submitClarificationReply,
    acceptProposedChange,
    rejectProposedChange,
    undoProposedChange,
    navigateToEvidence,
  } = useProjectStore();

  const [priorityFilter, setPriorityFilter] = useState<'all' | ClarificationPriority>('all');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(
    () => activeProject.clarificationQuestions[0]?.id ?? null
  );
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setSelectedQuestionId(activeProject.clarificationQuestions[0]?.id ?? null);
    setDiffError(null);
    setDecisionError(null);
  }, [activeProject.id]);

  const sortedQuestions = useMemo(() => {
    return [...activeProject.clarificationQuestions]
      .filter((q) => (priorityFilter === 'all' ? true : q.priority === priorityFilter))
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  }, [activeProject.clarificationQuestions, priorityFilter]);

  const activeQuestion: ClarificationQuestion | null = useMemo(() => {
    return (
      activeProject.clarificationQuestions.find((q) => q.id === selectedQuestionId) ??
      sortedQuestions[0] ??
      null
    );
  }, [activeProject.clarificationQuestions, selectedQuestionId, sortedQuestions]);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setCopiedId(null);
      setDecisionError('Clipboard unavailable. Select the question text to copy it manually.');
    }
  };

  const handleCopyAllOpen = () => {
    const openQs = sortedQuestions.filter((q) => q.status === 'open');
    const sourceList = openQs.length > 0 ? openQs : sortedQuestions;
    const formatted = sourceList
      .map(
        (q, i) =>
          `${i + 1}. [${q.priority.toUpperCase()}] (${q.code}) ${q.question}\n   Why it matters: ${q.impactExplanation}`
      )
      .join('\n\n');
    handleCopyText('all', formatted);
  };

  const submitDiff = async (modeOverride?: RequestedAnalysisMode) => {
    if (!activeQuestion || !replyText.trim() || inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setDiffError(null);
    setDecisionError(null);
    try {
      await submitClarificationReply(activeQuestion.id, replyText, modeOverride);
      setReplyText('');
    } catch (err) {
      setDiffError(
        err instanceof BriefApiError
          ? err.message
          : 'Unable to generate clarification diff. Please retry or use Deterministic Fallback.'
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitDiff('auto');
  };

  const primaryOriginalMessage = activeProject.sourceMessages[0]?.originalText ?? '';

  return (
    <div className="space-y-8">
      {activeQuestion && <ShareRequirement requirement={activeProject.requirements.find(r=>activeQuestion.linkedRequirementIds.includes(r.id))} question={activeQuestion} />}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <p className="swiss-label">
            Ranked Clarification Questions & Clarification Diff Engine · Original client text stays untouched
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.04em] leading-[0.95] text-[var(--ink)] mt-3">
            Clarification Center
          </h1>
          <p className="text-xs text-[var(--ink-muted)]">{clarificationSummary(activeProject)}</p>
        </div>

        <button
          type="button"
          onClick={handleCopyAllOpen}
          disabled={sortedQuestions.length === 0}
          className="btn-swiss-primary"
        >
          {copiedId === 'all' ? (
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{copiedId === 'all' ? 'Copied All Questions' : 'Copy All Questions'}</span>
        </button>
      </div>

      {/* Priority Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter questions by priority"
          className="inline-flex flex-wrap items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
        >
          {(['all', 'critical', 'high', 'medium', 'low'] as const).map((prio) => {
            const active = priorityFilter === prio;
            const count =
              prio === 'all'
                ? activeProject.clarificationQuestions.length
                : activeProject.clarificationQuestions.filter((q) => q.priority === prio).length;
            return (
              <button
                key={prio}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPriorityFilter(prio)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-[0.06em] font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--bg)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {prio} ({count})
              </button>
            );
          })}
        </div>

        <span className="swiss-label tabular-nums">
          {activeProject.proposedChanges.filter((c) => c.status === 'pending').length} pending diffs ·{' '}
          {activeProject.proposedChanges.filter((c) => c.status === 'accepted').length} accepted
        </span>
      </div>

      {sortedQuestions.length === 0 ? (
        <EmptyState
          icon={MessageSquareQuote}
          title="No clarification questions in this priority"
          description="Switch the priority filter to All or open another scenario in the Demo Workspace."
          actionLabel="Show All Questions"
          onAction={() => setPriorityFilter('all')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Ranked Clarification Questions */}
          <section aria-label="Ranked clarification questions" className="lg:col-span-6 space-y-3">
            {sortedQuestions.map((q) => {
              const isSelected = activeQuestion?.id === q.id;
              return (
                <article
                  key={q.id}
                  onClick={() => setSelectedQuestionId(q.id)}
                  className={`rounded-2xl border p-5 cursor-pointer transition-colors bg-[var(--panel)] ${
                    isSelected
                      ? 'border-[var(--accent)]'
                      : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 swiss-label">
                      <span className="text-[var(--ink)] font-bold">{q.code}</span>
                      <PriorityBadge priority={q.priority} />
                      <span>{q.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.status}</span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyText(q.id, `${q.code} (${q.priority.toUpperCase()}): ${q.question}`);
                      }}
                      className="btn-swiss-secondary py-1 px-2.5 text-[10px]"
                      aria-label={`Copy ${q.code}`}
                    >
                      {copiedId === q.id ? (
                        <Check className="w-3 h-3" style={{ color: 'var(--success)' }} />
                      ) : (
                        <ClipboardCopy className="w-3 h-3" />
                      )}
                      <span>{copiedId === q.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <h2 className="font-display text-lg font-semibold text-[var(--ink)] mt-2.5 leading-snug">
                    {q.question}
                  </h2>

                  <p className="text-xs text-[var(--ink-muted)] mt-2 leading-relaxed">
                    <strong className="font-semibold text-[var(--ink)]">Impact:</strong>{' '}
                    {q.impactExplanation}
                  </p>
                  {q.rankingReason && (
                    <p className="font-mono text-[11px] text-[var(--ink-muted)] mt-1.5">
                      {q.rankingReason}
                    </p>
                  )}

                  {q.linkedRequirementIds.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-wrap items-center gap-2.5 text-[11px]">
                      <span className="swiss-label">Linked:</span>
                      {q.linkedRequirementIds.map((rid) => {
                        const req = activeProject.requirements.find((r) => r.id === rid);
                        if (!req) return null;
                        return (
                          <button
                            key={rid}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigateToEvidence(req.id);
                            }}
                            className="font-mono text-[11px] font-bold hover:underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            {req.code}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </section>

          {/* Right: Client Reply Input + Clarification Diff Engine */}
          <section className="lg:col-span-6 space-y-6">
            {/* Client Reply Input Card */}
            {activeQuestion && (
              <form onSubmit={handleSubmitReply} className="swiss-card space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                      Record Client Reply for {activeQuestion.code}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      Generates a before-and-after requirement diff without modifying the original client message.
                    </p>
                  </div>
                  {activeQuestion.suggestedReplyExample && (
                    <button
                      type="button"
                      onClick={() => setReplyText(activeQuestion.suggestedReplyExample ?? '')}
                      className="btn-swiss-secondary py-1.5 px-3 text-[10px]"
                    >
                      <FlaskConical className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                      <span>Sample Reply</span>
                    </button>
                  )}
                </div>

                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Paste the client's response to ${activeQuestion.code}...`}
                  aria-label="Client reply text"
                  className="swiss-input px-3.5 py-2.5 text-xs leading-relaxed"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="swiss-label tabular-nums">
                    Original preserved ({primaryOriginalMessage.length} chars)
                  </span>
                  <button
                    type="submit"
                    disabled={submitting || !replyText.trim()}
                    className="btn-swiss-primary"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{submitting ? 'Generating Diff...' : 'Generate Clarification Diff'}</span>
                  </button>
                </div>

                {diffError && (
                  <div
                    role="alert"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs"
                  >
                    <span className="flex items-center gap-1.5 text-[var(--ink)]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--danger)' }} />
                      {diffError}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void submitDiff('auto')}
                        className="font-mono text-[10px] uppercase underline"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => void submitDiff('deterministic')}
                        className="btn-swiss-primary py-1 px-2.5 text-[10px]"
                      >
                        Use Deterministic Fallback
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* Clarification Diff Engine List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                <h2 className="swiss-label text-[var(--ink)]">
                  Clarification Diff Engine ({activeProject.proposedChanges.length})
                </h2>
                <span className="swiss-label">Accept, Reject, or Undo</span>
              </div>

              {decisionError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs"
                >
                  <span className="flex items-center gap-1.5 text-[var(--ink)]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--danger)' }} />
                    {decisionError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDecisionError(null)}
                    className="font-mono text-[10px] uppercase underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {activeProject.proposedChanges.length === 0 ? (
                <EmptyState
                  icon={MessageSquareQuote}
                  title="No clarification diffs generated yet"
                  description="Select a question on the left and enter a client reply (or click Sample Reply) to inspect the Before vs After diff."
                />
              ) : (
                activeProject.proposedChanges.map((diff) => (
                  <article key={diff.id} className="swiss-card p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                      <div className="flex flex-wrap items-center gap-2 swiss-label">
                        <span className="text-[var(--ink)] font-bold">
                          {diff.requirementCode}
                        </span>
                        <span>·</span>
                        <span>{diff.createdAt}</span>
                        {diff.analysisMode && (
                          <>
                            <span>·</span>
                            <span>
                              {diff.analysisMode === 'gemini_live'
                                ? 'Gemini AI'
                                : 'Deterministic Fallback'}
                            </span>
                          </>
                        )}
                      </div>

                      <span
                        className="font-mono text-[10px] uppercase tracking-[0.06em] px-2 py-0.5 rounded-md border font-bold"
                        style={{
                          color:
                            diff.status === 'accepted'
                              ? 'var(--success)'
                              : diff.status === 'rejected'
                              ? 'var(--ink-muted)'
                              : 'var(--ink)',
                          borderColor:
                            diff.status === 'accepted'
                              ? 'var(--success-border)'
                              : 'var(--border-strong)',
                          backgroundColor:
                            diff.status === 'accepted' ? 'var(--success-bg)' : 'var(--surface)',
                        }}
                      >
                        {diff.status === 'pending'
                          ? 'Pending Approval'
                          : diff.status === 'accepted'
                          ? 'Accepted & Applied'
                          : 'Rejected'}
                      </span>
                    </div>

                    {/* Side-by-Side Before & After Diff */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="swiss-label" style={{ color: 'var(--danger)' }}>
                            Before
                          </span>
                          <RequirementStatusBadge status={diff.before.status} />
                        </div>
                        <p className="text-xs text-[var(--ink)] leading-relaxed">
                          {diff.before.description}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="swiss-label" style={{ color: 'var(--success)' }}>
                            After Update
                          </span>
                          <RequirementStatusBadge status={diff.after.status} />
                        </div>
                        <p className="text-xs text-[var(--ink)] leading-relaxed">
                          {diff.after.description}
                        </p>
                      </div>
                    </div>

                    {/* Brief Field Side Effects */}
                    {(diff.briefFieldUpdates.budget ||
                      diff.briefFieldUpdates.timeline ||
                      diff.briefFieldUpdates.outOfScope) && (
                      <div className="text-xs text-[var(--ink-muted)] bg-[var(--surface)] rounded-xl border border-[var(--border)] p-3 flex flex-wrap items-center gap-2">
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                        <span>Also updates Final Brief:</span>
                        {diff.briefFieldUpdates.budget && (
                          <span className="font-mono text-[var(--ink)]">
                            Budget → {diff.briefFieldUpdates.budget}
                          </span>
                        )}
                        {diff.briefFieldUpdates.timeline && (
                          <span className="font-mono text-[var(--ink)]">
                            Timeline → {diff.briefFieldUpdates.timeline}
                          </span>
                        )}
                        {diff.briefFieldUpdates.outOfScope && (
                          <span className="font-mono text-[var(--ink)]">
                            Adds Out-of-Scope boundary
                          </span>
                        )}
                      </div>
                    )}

                    {/* Action Controls */}
                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      {diff.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => rejectProposedChange(diff.id)}
                            className="btn-swiss-secondary py-1.5 px-3"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = acceptProposedChange(diff.id);
                              setDecisionError(res.ok ? null : res.error ?? 'Unable to apply diff.');
                            }}
                            className="btn-swiss-primary py-1.5 px-3.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Accept Diff</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => undoProposedChange(diff.id)}
                          className="btn-swiss-secondary py-1.5 px-3"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Undo Decision</span>
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
