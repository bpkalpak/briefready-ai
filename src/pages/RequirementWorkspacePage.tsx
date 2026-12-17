import { ShareRequirement } from '../components/ShareRequirement';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  FileSearch,
  Plus,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/common/EmptyState';
import { RequirementStatusBadge } from '../components/common/StatusBadge';
import { useProjectStore } from '../context/ProjectStoreContext';
import { Requirement, RequirementStatus } from '../types/briefready';

export const RequirementWorkspacePage: React.FC = () => {
  const {
    activeProject,
    selectedRequirementId,
    setSelectedRequirementId,
    updateRequirement,
    addMissingOrUnclearRequirement,
  } = useProjectStore();

  const [statusFilter, setStatusFilter] = useState<'all' | RequirementStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    description: string;
    category: string;
    status: RequirementStatus;
    uncertaintyReason: string;
  } | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [newGap, setNewGap] = useState<{
    title: string;
    description: string;
    category: string;
    status: RequirementStatus;
  }>({
    title: '',
    description: '',
    category: 'General Scope',
    status: 'missing',
  });

  const highlightRef = useRef<HTMLSpanElement | null>(null);

  const primaryMessage = activeProject.sourceMessages[0];

  const categories = useMemo(() => {
    const set = new Set(activeProject.requirements.map((r) => r.category));
    return ['all', ...Array.from(set)];
  }, [activeProject.requirements]);

  const filteredRequirements = useMemo(() => {
    return activeProject.requirements.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && req.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          req.code.toLowerCase().includes(q) ||
          req.title.toLowerCase().includes(q) ||
          req.description.toLowerCase().includes(q) ||
          req.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeProject.requirements, statusFilter, categoryFilter, searchQuery]);

  const selectedRequirement = useMemo(() => {
    return (
      activeProject.requirements.find((r) => r.id === selectedRequirementId) ??
      filteredRequirements[0] ??
      null
    );
  }, [activeProject.requirements, selectedRequirementId, filteredRequirements]);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedRequirement?.id]);

  // Build highlighted segments from primary source message
  const messageSegments = useMemo(() => {
    if (!primaryMessage) return [];
    const text = primaryMessage.originalText;

    const spans = activeProject.requirements
      .flatMap((req) =>
        req.evidenceRefs
          .filter(
            (ev) =>
              ev.sourceMessageId === primaryMessage.id &&
              ev.endOffset > ev.startOffset &&
              ev.endOffset <= text.length
          )
          .map((ev) => ({
            reqId: req.id,
            reqCode: req.code,
            reqStatus: req.status,
            start: ev.startOffset,
            end: ev.endOffset,
          }))
      )
      .sort((a, b) => a.start - b.start);

    const nonOverlapping: typeof spans = [];
    let cursor = 0;
    for (const sp of spans) {
      if (sp.start >= cursor) {
        nonOverlapping.push(sp);
        cursor = sp.end;
      } else if (selectedRequirement && sp.reqId === selectedRequirement.id) {
        if (nonOverlapping.length > 0) nonOverlapping.pop();
        nonOverlapping.push(sp);
        cursor = sp.end;
      }
    }

    const parts: Array<{
      text: string;
      span?: (typeof spans)[number];
    }> = [];
    let pos = 0;
    for (const sp of nonOverlapping) {
      if (sp.start > pos) {
        parts.push({ text: text.slice(pos, sp.start) });
      }
      parts.push({ text: text.slice(sp.start, sp.end), span: sp });
      pos = sp.end;
    }
    if (pos < text.length) {
      parts.push({ text: text.slice(pos) });
    }
    return parts;
  }, [primaryMessage, activeProject.requirements, selectedRequirement]);

  const startEditing = (req: Requirement) => {
    setEditingReqId(req.id);
    setEditError(null);
    setEditDraft({
      title: req.title,
      description: req.description,
      category: req.category,
      status: req.status,
      uncertaintyReason: req.uncertaintyReason ?? '',
    });
  };

  const saveEdit = (req: Requirement) => {
    if (!editDraft) return;
    const res = updateRequirement(req.id, {
      title: editDraft.title.trim() || req.title,
      description: editDraft.description.trim() || req.description,
      category: editDraft.category.trim() || req.category,
      status: editDraft.status,
      uncertaintyReason:
        editDraft.status === 'confirmed' ? undefined : editDraft.uncertaintyReason.trim() || undefined,
    });
    if (!res.ok) {
      setEditError(res.error ?? 'Unable to save requirement update.');
      return;
    }
    setEditError(null);
    setEditingReqId(null);
    setEditDraft(null);
  };

  const handleAddGap = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGap.title.trim() || !newGap.description.trim()) return;
    addMissingOrUnclearRequirement(newGap);
    setNewGap({ title: '', description: '', category: 'General Scope', status: 'missing' });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <p className="swiss-label">
            Click-to-Source Evidence · Select any requirement card to highlight its verbatim client quote
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.04em] leading-[0.95] text-[var(--ink)] mt-3">
            Requirement Workspace
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="btn-swiss-secondary"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Log Missing / Unclear Item</span>
        </button>
      </div>

      {/* Add Missing/Unclear inline drawer */}
      {showAddForm && (
        <form
          onSubmit={handleAddGap}
          className="swiss-card border-[var(--accent)] space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="swiss-label text-[var(--ink)]">
              Add Missing or Unclear Requirement Gap
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)]"
              aria-label="Close add gap form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Items without source evidence cannot be marked as source-confirmed until clarified with the client.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newGap.title}
              onChange={(e) => setNewGap((g) => ({ ...g, title: e.target.value }))}
              placeholder="Requirement or gap title"
              className="swiss-input px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newGap.category}
              onChange={(e) => setNewGap((g) => ({ ...g, category: e.target.value }))}
              placeholder="Category"
              className="swiss-input px-3 py-2 text-xs"
            />
            <select
              value={newGap.status}
              onChange={(e) => setNewGap((g) => ({ ...g, status: e.target.value as RequirementStatus }))}
              className="swiss-input px-3 py-2 text-xs"
            >
              <option value="missing">Missing</option>
              <option value="unclear">Unclear</option>
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={newGap.description}
              onChange={(e) => setNewGap((g) => ({ ...g, description: e.target.value }))}
              placeholder="Describe what information is missing or ambiguous..."
              className="swiss-input flex-1 px-3 py-2 text-xs"
            />
            <button type="submit" className="btn-swiss-primary">
              Save Gap
            </button>
          </div>
        </form>
      )}

      {/* Two-Pane Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Pane: Original Client Message (Sticky on Desktop) */}
        <section
          aria-labelledby="source-message-heading"
          className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--panel)]"
        >
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--surface)]">
            <div className="min-w-0">
              <h2
                id="source-message-heading"
                className="swiss-label text-[var(--ink)] truncate"
              >
                Original Client Message (Verbatim)
              </h2>
              {primaryMessage && (
                <p className="text-[11px] text-[var(--ink-muted)] truncate mt-1">
                  {primaryMessage.senderLabel} · {primaryMessage.channel} · {primaryMessage.receivedAt}
                </p>
              )}
            </div>
      {selectedRequirement && <ShareRequirement requirement={selectedRequirement} question={activeProject.clarificationQuestions.find(q=>q.linkedRequirementIds.includes(selectedRequirement.id))} />}
            {selectedRequirement && (
              <span
                className="font-mono text-[11px] font-bold whitespace-nowrap shrink-0"
                style={{ color: 'var(--accent)' }}
              >
                {selectedRequirement.code}
              </span>
            )}
          </div>

          <div className="p-5 sm:p-6 max-h-[540px] overflow-y-auto text-[13.5px] leading-[1.75] text-[var(--ink)] whitespace-pre-wrap">
            {primaryMessage ? (
              messageSegments.map((seg, i) => {
                if (!seg.span) {
                  return <span key={i}>{seg.text}</span>;
                }
                const isActive = selectedRequirement?.id === seg.span.reqId;
                return (
                  <span
                    key={i}
                    ref={isActive ? highlightRef : undefined}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedRequirementId(seg.span!.reqId)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRequirementId(seg.span!.reqId);
                      }
                    }}
                    title={`Click to inspect ${seg.span.reqCode}`}
                    className={`cursor-pointer px-0.5 rounded-[4px] transition-colors ${
                      isActive
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                        : seg.span.reqStatus === 'confirmed'
                        ? 'bg-[var(--success-bg)] underline decoration-[var(--success)] decoration-dotted underline-offset-4'
                        : 'bg-[var(--warning-bg)] underline decoration-[var(--warning)] decoration-dotted underline-offset-4'
                    }`}
                  >
                    {seg.text}
                  </span>
                );
              })
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">No source message found.</p>
            )}
          </div>

          {/* Clarification Replies Appendix */}
          {activeProject.clarificationReplies.length > 0 && (
            <div className="border-t border-[var(--border)] p-5 bg-[var(--surface)] space-y-2.5">
              <p className="swiss-label text-[var(--ink)]">
                Appended Client Clarification Replies ({activeProject.clarificationReplies.length})
              </p>
              {activeProject.clarificationReplies.map((rep) => {
                const linkedReq = activeProject.requirements.find((r) =>
                  r.evidenceRefs.some(
                    (ev) => ev.sourceMessageId === `clarification_reply_${rep.id}`
                  )
                );
                const isActiveReply = Boolean(
                  linkedReq && selectedRequirement?.id === linkedReq.id
                );
                return (
                  <div
                    key={rep.id}
                    role={linkedReq ? 'button' : undefined}
                    tabIndex={linkedReq ? 0 : undefined}
                    onClick={() => {
                      if (linkedReq) setSelectedRequirementId(linkedReq.id);
                    }}
                    onKeyDown={(e) => {
                      if (linkedReq && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setSelectedRequirementId(linkedReq.id);
                      }
                    }}
                    className={`text-xs text-[var(--ink)] bg-[var(--panel)] rounded-xl border p-3 transition-colors ${
                      linkedReq ? 'cursor-pointer' : ''
                    } ${
                      isActiveReply
                        ? 'border-[var(--accent)]'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="swiss-label">Reply · {rep.receivedAt}</p>
                      {linkedReq && (
                        <span
                          className="font-mono text-[10px] font-bold"
                          style={{ color: 'var(--accent)' }}
                        >
                          {linkedReq.code}
                        </span>
                      )}
                    </div>
                    <p className="leading-relaxed">{rep.replyText}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Pane: Structured Requirement Cards */}
        <section aria-labelledby="requirements-list-heading" className="lg:col-span-7 space-y-4">
          {/* Filter & Search Toolbar */}
          <div className="swiss-card p-4 space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requirements by code, keyword, or category..."
                  aria-label="Search requirements"
                  className="swiss-input pl-9 pr-3 py-2 text-xs"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="swiss-input sm:w-48 px-3 py-2 text-xs"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Requirement status filter"
                className="inline-flex flex-wrap items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
              >
                {(['all', 'confirmed', 'unclear', 'missing'] as const).map((tab) => {
                  const active = statusFilter === tab;
                  const count =
                    tab === 'all'
                      ? activeProject.requirements.length
                      : activeProject.requirements.filter((r) => r.status === tab).length;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab)}
                      className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-[0.06em] font-bold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-[var(--ink)] text-[var(--bg)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {tab} ({count})
                    </button>
                  );
                })}
              </div>

              <h2 id="requirements-list-heading" className="swiss-label tabular-nums">
                Showing {filteredRequirements.length} of {activeProject.requirements.length}
              </h2>
            </div>
          </div>

          {/* Requirement Cards */}
          {filteredRequirements.length === 0 ? (
            <EmptyState
              icon={FileSearch}
              title="No matching requirements"
              description="Try clearing your search query or switching the status filter back to All."
              actionLabel="Reset Filters"
              onAction={() => {
                setStatusFilter('all');
                setCategoryFilter('all');
                setSearchQuery('');
              }}
            />
          ) : (
            <div className="space-y-3">
              {filteredRequirements.map((req) => {
                const isSelected = selectedRequirement?.id === req.id;
                const isEditing = editingReqId === req.id && editDraft;
                const hasEvidence = req.evidenceRefs.length > 0;

                return (
                  <article
                    key={req.id}
                    onClick={() => {
                      if (!isEditing) setSelectedRequirementId(req.id);
                    }}
                    className={`rounded-2xl border p-5 transition-colors cursor-pointer bg-[var(--panel)] ${
                      isSelected
                        ? 'border-[var(--accent)]'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {isEditing && editDraft ? (
                      <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono text-xs font-bold"
                            style={{ color: 'var(--accent)' }}
                          >
                            Editing {req.code}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReqId(null);
                                setEditDraft(null);
                              }}
                              className="btn-swiss-secondary py-1 px-3"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit(req)}
                              className="btn-swiss-primary py-1 px-3"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            value={editDraft.title}
                            onChange={(e) =>
                              setEditDraft((d) => (d ? { ...d, title: e.target.value } : d))
                            }
                            className="swiss-input sm:col-span-2 px-3 py-1.5 text-xs"
                          />
                          <select
                            value={editDraft.status}
                            onChange={(e) =>
                              setEditDraft((d) =>
                                d ? { ...d, status: e.target.value as RequirementStatus } : d
                              )
                            }
                            className="swiss-input px-3 py-1.5 text-xs"
                          >
                            <option value="confirmed" disabled={!hasEvidence}>
                              Confirmed{!hasEvidence ? ' (Requires evidence)' : ''}
                            </option>
                            <option value="unclear">Unclear</option>
                            <option value="missing">Missing</option>
                          </select>
                        </div>

                        {!hasEvidence && (
                          <div className="flex items-start gap-2 p-3 rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] text-xs">
                            <ShieldAlert
                              className="w-3.5 h-3.5 shrink-0 mt-0.5"
                              style={{ color: 'var(--warning)' }}
                            />
                            <span className="text-[var(--ink)]">
                              No source or clarification quote linked. Unsupported requirements cannot be saved as Confirmed until clarified.
                            </span>
                          </div>
                        )}

                        {editError && (
                          <div
                            role="alert"
                            className="p-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs"
                            style={{ color: 'var(--danger)' }}
                          >
                            {editError}
                          </div>
                        )}

                        <textarea
                          rows={2}
                          value={editDraft.description}
                          onChange={(e) =>
                            setEditDraft((d) => (d ? { ...d, description: e.target.value } : d))
                          }
                          className="swiss-input px-3 py-2 text-xs"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 swiss-label">
                              <span className="text-[var(--ink)] font-bold">{req.code}</span>
                              <span aria-hidden="true">·</span>
                              <span>{req.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {req.provenance === 'source_backed'
                                  ? 'Source-backed'
                                  : req.provenance === 'clarification_backed'
                                  ? 'Clarification-backed'
                                  : req.provenance === 'manual_unverified'
                                  ? 'Manual (No source quote)'
                                  : 'Gap detected'}
                              </span>
                            </div>
                            <h3 className="font-display text-lg font-semibold text-[var(--ink)] mt-1.5">
                              {req.title}
                            </h3>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <RequirementStatusBadge status={req.status} />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditing(req);
                              }}
                              className="p-1.5 rounded-lg border border-transparent hover:border-[var(--border-strong)] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors"
                              aria-label={`Edit ${req.code}`}
                              title={`Edit ${req.code}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-[var(--ink-muted)] mt-2.5">
                          {req.description}
                        </p>

                        {req.uncertaintyReason && (
                          <div className="mt-3 flex items-start gap-2 text-xs rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3 py-2.5">
                            <AlertTriangle
                              className="w-3.5 h-3.5 shrink-0 mt-0.5"
                              style={{ color: 'var(--warning)' }}
                              aria-hidden="true"
                            />
                            <span className="text-[var(--ink)]">{req.uncertaintyReason}</span>
                          </div>
                        )}

                        {hasEvidence ? (
                          <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
                            <p className="text-xs text-[var(--ink-muted)] italic truncate">
                              “{req.evidenceRefs[0].quote}”
                            </p>
                            <span
                              className="font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0"
                              style={{ color: 'var(--accent)' }}
                            >
                              {req.evidenceRefs[0].confidenceLabel === 'exact_quote'
                                ? `Offset ${req.evidenceRefs[0].startOffset}–${req.evidenceRefs[0].endOffset}`
                                : 'Clarification reply'}
                            </span>
                          </div>
                        ) : (
                          <div
                            className="mt-4 pt-3 border-t border-[var(--border)] font-mono text-[11px]"
                            style={{ color: 'var(--danger)' }}
                          >
                            No supporting quote in client message — clarification needed before confirmation.
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
