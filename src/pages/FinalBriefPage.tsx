import { reviewedBrief, clarificationSummary, criterionEligible } from '../utils/briefReview';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useProjectStore } from '../context/ProjectStoreContext';
import { BriefApiError, type RequestedAnalysisMode } from '../services/briefApiService';
import type { AcceptanceCriterion, SuggestionProvenance } from '../types/briefready';
import {
  exportProjectBriefAsMarkdown,
  exportProjectBriefAsPlainText,
  triggerFileDownload,
} from '../utils/exportBrief';
import { createStableId } from '../utils/scoring';

const ProvenanceTag: React.FC<{ provenance: SuggestionProvenance }> = ({
  provenance,
}) => {
  if (provenance === 'source_backed') {
    return (
      <span
        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] font-bold whitespace-nowrap shrink-0"
        style={{ color: 'var(--success)' }}
      >
        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
        Confirmed Source Fact
      </span>
    );
  }
  if (provenance === 'gemini_suggestion') {
    return (
      <span
        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] font-bold whitespace-nowrap shrink-0"
        style={{ color: 'var(--accent)' }}
      >
        <Sparkles className="w-3 h-3" aria-hidden="true" />
        Gemini AI Suggestion (Draft)
      </span>
    );
  }
  if (provenance === 'deterministic_suggestion') {
    return (
      <span
        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] font-bold whitespace-nowrap shrink-0"
        style={{ color: 'var(--warning)' }}
      >
        <Sparkles className="w-3 h-3" aria-hidden="true" />
        Deterministic Suggestion (Draft)
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] font-bold whitespace-nowrap shrink-0"
      style={{ color: 'var(--warning)' }}
    >
      <Sparkles className="w-3 h-3" aria-hidden="true" />
      {provenance === 'user_authored' ? 'Human-authored' : 'Suggested / Draft Addition'}
    </span>
  );
};

export const FinalBriefPage: React.FC = () => {
  const {
    activeProject,
    updateFinalBrief,
    toggleCriterionApproval,
    updateAcceptanceCriterion,
    removeAcceptanceCriterion,
    addAcceptanceCriterion,
    generateAdditionalAcceptanceCriteria,
    navigateToEvidence,
  } = useProjectStore();

  const [copiedMode, setCopiedMode] = useState<'md' | 'txt' | null>(null);
  const [editingOverview, setEditingOverview] = useState(false);
  const [overviewDraft, setOverviewDraft] = useState(activeProject.finalBrief.overview);
  const [editingCommercials, setEditingCommercials] = useState(false);
  const [timelineDraft, setTimelineDraft] = useState(activeProject.finalBrief.timeline);
  const [budgetDraft, setBudgetDraft] = useState(activeProject.finalBrief.budget);
  const [newListItemText, setNewListItemText] = useState('');
  const [newListTarget, setNewListTarget] = useState<
    'objectives' | 'deliverables' | 'inScope' | 'outOfScope' | 'dependencies'
  >('deliverables');
  const [generatingAC, setGeneratingAC] = useState(false);
  const [acError, setAcError] = useState<string | null>(null);
  const [editingAcId, setEditingAcId] = useState<string | null>(null);
  const [acDraft, setAcDraft] = useState<{
    given: string;
    when: string;
    then: string;
    verificationMethod: string;
  } | null>(null);
  const [newAc, setNewAc] = useState({
    given: '',
    when: '',
    then: '',
    verificationMethod: '',
    requirementId: '',
  });
  const acInFlightRef = useRef(false);

  useEffect(() => {
    setOverviewDraft(activeProject.finalBrief.overview);
    setTimelineDraft(activeProject.finalBrief.timeline);
    setBudgetDraft(activeProject.finalBrief.budget);
    setEditingOverview(false);
    setEditingCommercials(false);
    setEditingAcId(null);
    setAcDraft(null);
    setAcError(null);
  }, [activeProject.id]);

  const confirmedReqs = activeProject.requirements.filter((r) => r.status === 'confirmed');
  const openQuestions = activeProject.clarificationQuestions.filter((q) => q.status === 'open');
  const brief = reviewedBrief(activeProject);

  const [copyDenied, setCopyDenied] = useState(false);
  const handleCopy = async (mode: 'md' | 'txt') => {
    const content =
      mode === 'md'
        ? exportProjectBriefAsMarkdown(activeProject)
        : exportProjectBriefAsPlainText(activeProject);
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      setCopyDenied(true);
      setCopiedMode(null);
      return;
    }
    setCopyDenied(false);
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode((prev) => (prev === mode ? null : prev)), 2000);
  };

  const handleDownload = (mode: 'md' | 'txt') => {
    const slug = activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (mode === 'md') {
      triggerFileDownload(
        `${slug}-brief.md`,
        exportProjectBriefAsMarkdown(activeProject),
        'text/markdown;charset=utf-8'
      );
    } else {
      triggerFileDownload(
        `${slug}-brief.txt`,
        exportProjectBriefAsPlainText(activeProject),
        'text/plain;charset=utf-8'
      );
    }
  };

  const handleAddListItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListItemText.trim()) return;
    const item = {
      id: createStableId('item'),
      text: newListItemText.trim(),
      provenance: 'user_authored' as const,
    };
    updateFinalBrief({
      [newListTarget]: [...activeProject.finalBrief[newListTarget], item],
    });
    setNewListItemText('');
  };

  const handleAddAc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAc.given.trim() || !newAc.when.trim() || !newAc.then.trim()) return;
    addAcceptanceCriterion(newAc);
    setNewAc({ given: '', when: '', then: '', verificationMethod: '', requirementId: '' });
  };

  const handleGenerateSmartAc = async (modeOverride?: RequestedAnalysisMode) => {
    if (acInFlightRef.current) return;
    acInFlightRef.current = true;
    setGeneratingAC(true);
    setAcError(null);
    try {
      await generateAdditionalAcceptanceCriteria(modeOverride);
    } catch (err) {
      setAcError(
        err instanceof BriefApiError
          ? err.message
          : 'Unable to generate acceptance criteria. Retry or use Deterministic Fallback.'
      );
    } finally {
      acInFlightRef.current = false;
      setGeneratingAC(false);
    }
  };

  const startEditingAc = (ac: AcceptanceCriterion) => {
    setEditingAcId(ac.id);
    setAcDraft({
      given: ac.given,
      when: ac.when,
      then: ac.then,
      verificationMethod: ac.verificationMethod,
    });
  };

  const saveEditingAc = (ac: AcceptanceCriterion) => {
    if (!acDraft) return;
    updateAcceptanceCriterion(ac.id, {
      given: acDraft.given.trim() || ac.given,
      when: acDraft.when.trim() || ac.when,
      then: acDraft.then.trim() || ac.then,
      verificationMethod: acDraft.verificationMethod.trim() || ac.verificationMethod,
    });
    setEditingAcId(null);
    setAcDraft(null);
  };

  return (
    <div className="space-y-8">
      {/* Header & Export Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <p className="swiss-label">
            Structured Client-Ready Brief · Distinguishes Confirmed Source Facts from Suggested Additions
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.04em] leading-[0.95] text-[var(--ink)] mt-3">
            Final Project Brief
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy('md')}
            className="btn-swiss-secondary py-2 px-3"
          >
            {copiedMode === 'md' ? (
              <Check className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
            ) : (
              <ClipboardCopy className="w-3.5 h-3.5" />
            )}
            <span>{copiedMode === 'md' ? 'Copied MD' : 'Copy Markdown'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopy('txt')}
            className="btn-swiss-secondary py-2 px-3"
          >
            {copiedMode === 'txt' ? (
              <Check className="w-3.5 h-3.5" style={{ color: 'var(--success)' }} />
            ) : (
              <ClipboardCopy className="w-3.5 h-3.5" />
            )}
            <span>{copiedMode === 'txt' ? 'Copied Text' : 'Copy Plain Text'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownload('md')}
            className="btn-swiss-primary py-2 px-3.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .md</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownload('txt')}
            className="btn-swiss-secondary py-2 px-3"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .txt</span>
          </button>
          {copyDenied && <span role="status">Clipboard unavailable. Use Download .md or .txt.</span>}
        </div>
      </div>

      {/* Main Brief Document */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Overview */}
          <section className="swiss-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                  01. Project Overview
                </h2>
                <ProvenanceTag provenance={brief.overviewProvenance} />
              </div>
              <button
                type="button"
                onClick={() => {
                  setOverviewDraft(brief.overview);
                  setEditingOverview((v) => !v);
                }}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{editingOverview ? 'Cancel' : 'Edit'}</span>
              </button>
            </div>

            {editingOverview ? (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={overviewDraft}
                  onChange={(e) => setOverviewDraft(e.target.value)}
                  className="swiss-input p-3 text-sm leading-relaxed"
                />
                <button
                  type="button"
                  onClick={() => {
                    updateFinalBrief({
                      overview: overviewDraft,
                      overviewProvenance: 'user_authored',
                    });
                    setEditingOverview(false);
                  }}
                  className="btn-swiss-primary py-1.5 px-3.5"
                >
                  Save Overview
                </button>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{brief.overview}</p>
            )}
          </section>

          {/* 2. Confirmed Requirements (Evidence-Backed) */}
          <section className="swiss-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                02. Confirmed Requirements ({confirmedReqs.length})
              </h2>
              <ProvenanceTag provenance="source_backed" />
            </div>

            {confirmedReqs.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">
                No requirements have been confirmed yet. Resolve unclear items in the Clarification Center.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {confirmedReqs.map((req) => (
                  <div
                    key={req.id}
                    className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink)]">
                        <span
                          className="font-mono text-xs mr-2"
                          style={{ color: 'var(--accent)' }}
                        >
                          {req.code}
                        </span>
                        {req.title}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)] mt-1.5 leading-relaxed">
                        {req.description}
                      </p>
                      {req.evidenceRefs[0]?.quote ? (
                        <p className="text-xs italic text-[var(--ink-muted)] mt-2">
                          Evidence: “{req.evidenceRefs[0].quote}”
                        </p>
                      ) : (
                        <p className="text-xs mt-2" style={{ color: 'var(--warning)' }}>
                          Manual Confirmation (No verbatim source quote attached)
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateToEvidence(req.id)}
                      className="font-mono text-[10px] uppercase tracking-[0.08em] font-bold hover:underline whitespace-nowrap shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      View Source
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Objectives, Deliverables, In-Scope, Out-of-Scope, Dependencies */}
          <section className="swiss-card space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                03. Objectives, Deliverables & Scope Boundaries
              </h2>
              <span className="swiss-label">Add custom items below</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(
                [
                  { key: 'objectives', title: 'Objectives' },
                  { key: 'deliverables', title: 'Deliverables' },
                  { key: 'inScope', title: 'In-Scope' },
                  { key: 'outOfScope', title: 'Out-of-Scope' },
                ] as const
              ).map((group) => (
                <div key={group.key} className="space-y-2.5">
                  <h3 className="swiss-label text-[var(--ink)]">{group.title}</h3>
                  <ul className="divide-y divide-[var(--border)] text-xs text-[var(--ink)]">
                    {brief[group.key].map((item) => (
                      <li key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                        <span className="leading-relaxed">{item.text}</span>
                        <span
                          className="font-mono text-[10px] uppercase tracking-[0.06em] font-bold shrink-0"
                          style={{
                            color:
                              item.provenance === 'source_backed'
                                ? 'var(--success)'
                                : item.provenance === 'gemini_suggestion'
                                ? 'var(--accent)'
                                : 'var(--warning)',
                          }}
                        >
                          {item.provenance === 'source_backed'
                            ? 'Source'
                            : item.provenance === 'gemini_suggestion'
                            ? 'Gemini Draft'
                            : item.provenance === 'deterministic_suggestion'
                            ? 'Fallback Draft'
                            : item.provenance === 'user_authored' ? 'Human-authored' : 'Suggested'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Dependencies */}
            <div className="pt-4 border-t border-[var(--border)] space-y-2.5">
              <h3 className="swiss-label text-[var(--ink)]">Dependencies</h3>
              <ul className="divide-y divide-[var(--border)] text-xs text-[var(--ink)]">
                {brief.dependencies.map((dep) => (
                  <li key={dep.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span>· {dep.text}</span>
                    <ProvenanceTag provenance={dep.provenance} />
                  </li>
                ))}
              </ul>
            </div>

            {/* Inline Append Form */}
            <form
              onSubmit={handleAddListItem}
              className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2.5"
            >
              <select
                value={newListTarget}
                onChange={(e) => setNewListTarget(e.target.value as typeof newListTarget)}
                className="swiss-input sm:w-40 px-3 py-2 text-xs"
              >
                <option value="objectives">Objective</option>
                <option value="deliverables">Deliverable</option>
                <option value="inScope">In-Scope</option>
                <option value="outOfScope">Out-of-Scope</option>
                <option value="dependencies">Dependency</option>
              </select>
              <input
                type="text"
                value={newListItemText}
                onChange={(e) => setNewListItemText(e.target.value)}
                placeholder="Add editable brief line item (tagged as Suggested Addition)..."
                className="swiss-input flex-1 px-3 py-2 text-xs"
              />
              <button type="submit" className="btn-swiss-primary py-2 px-3.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </form>
          </section>

          {/* 4. Smart Acceptance Criteria Generator */}
          <section className="swiss-card space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--ink)]">
                  04. Smart Acceptance Criteria ({activeProject.acceptanceCriteria.length})
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-1">
                  Testable Given / When / Then acceptance rules linked to confirmed requirements.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleGenerateSmartAc('auto')}
                disabled={generatingAC}
                className="btn-swiss-primary py-2 px-3.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{generatingAC ? 'Generating...' : 'Generate Smart Criteria'}</span>
              </button>
            </div>

            {acError && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs"
              >
                <span className="flex items-center gap-1.5 text-[var(--ink)]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--danger)' }} />
                  {acError}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleGenerateSmartAc('auto')}
                    className="font-mono text-[10px] uppercase underline"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleGenerateSmartAc('deterministic')}
                    className="btn-swiss-primary py-1 px-2.5 text-[10px]"
                  >
                    Use Deterministic Fallback
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {activeProject.acceptanceCriteria.map((ac) => {
                const isEditingAc = editingAcId === ac.id && acDraft;
                return (
                  <div
                    key={ac.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-mono font-bold text-[var(--ink)]">{ac.code}</span>
                        {ac.requirementCode && (
                          <span className="font-mono font-bold" style={{ color: 'var(--accent)' }}>
                            {ac.requirementCode}
                          </span>
                        )}
                        <ProvenanceTag provenance={ac.provenance} />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!criterionEligible(ac, activeProject.requirements)}
                          onClick={() => toggleCriterionApproval(ac.id)}
                          className="px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase tracking-[0.06em] font-bold border transition-colors"
                          style={{
                            color: ac.approved ? 'var(--success)' : 'var(--ink-muted)',
                            borderColor: ac.approved
                              ? 'var(--success-border)'
                              : 'var(--border)',
                            backgroundColor: ac.approved ? 'var(--success-bg)' : 'var(--panel)',
                          }}
                        >
                          {!criterionEligible(ac, activeProject.requirements) ? 'Pending requirement review' : ac.approved ? 'Approved Criterion' : 'Approve Criterion'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditingAc(ac)}
                          aria-label={`Edit ${ac.code}`}
                          title={`Edit ${ac.code}`}
                          className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--ink)]"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAcceptanceCriterion(ac.id)}
                          aria-label={`Remove ${ac.code}`}
                          title={`Remove ${ac.code}`}
                          className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--panel)] text-[var(--ink-muted)] hover:text-[var(--danger)] hover:border-[var(--danger)]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {isEditingAc && acDraft ? (
                      <div className="space-y-2.5 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={acDraft.given}
                            onChange={(e) =>
                              setAcDraft((d) => (d ? { ...d, given: e.target.value } : d))
                            }
                            aria-label="Given"
                            className="swiss-input px-2.5 py-1.5 text-xs bg-[var(--panel)]"
                          />
                          <input
                            type="text"
                            value={acDraft.when}
                            onChange={(e) =>
                              setAcDraft((d) => (d ? { ...d, when: e.target.value } : d))
                            }
                            aria-label="When"
                            className="swiss-input px-2.5 py-1.5 text-xs bg-[var(--panel)]"
                          />
                          <input
                            type="text"
                            value={acDraft.then}
                            onChange={(e) =>
                              setAcDraft((d) => (d ? { ...d, then: e.target.value } : d))
                            }
                            aria-label="Then"
                            className="swiss-input px-2.5 py-1.5 text-xs bg-[var(--panel)]"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={acDraft.verificationMethod}
                            onChange={(e) =>
                              setAcDraft((d) =>
                                d ? { ...d, verificationMethod: e.target.value } : d
                              )
                            }
                            aria-label="Verification method"
                            className="swiss-input flex-1 px-2.5 py-1.5 text-xs bg-[var(--panel)]"
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAcId(null);
                                setAcDraft(null);
                              }}
                              className="btn-swiss-secondary py-1 px-3"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditingAc(ac)}
                              className="btn-swiss-primary py-1 px-3"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--ink)] space-y-1 leading-relaxed">
                        <p>
                          <strong className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mr-1.5">
                            Given:
                          </strong>
                          {ac.given}
                        </p>
                        <p>
                          <strong className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mr-1.5">
                            When:
                          </strong>
                          {ac.when}
                        </p>
                        <p>
                          <strong className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] mr-1.5">
                            Then:
                          </strong>
                          {ac.then}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--ink-muted)] pt-1">
                          Verification: {ac.verificationMethod}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add Custom Acceptance Criterion */}
            <form
              onSubmit={handleAddAc}
              className="pt-4 border-t border-[var(--border)] space-y-2.5"
            >
              <p className="swiss-label text-[var(--ink)]">Add Custom Acceptance Criterion</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newAc.given}
                  onChange={(e) => setNewAc((a) => ({ ...a, given: e.target.value }))}
                  placeholder="Given (precondition)..."
                  className="swiss-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newAc.when}
                  onChange={(e) => setNewAc((a) => ({ ...a, when: e.target.value }))}
                  placeholder="When (user action)..."
                  className="swiss-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newAc.then}
                  onChange={(e) => setNewAc((a) => ({ ...a, then: e.target.value }))}
                  placeholder="Then (verifiable outcome)..."
                  className="swiss-input px-3 py-2 text-xs"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  value={newAc.requirementId}
                  onChange={(e) => setNewAc((a) => ({ ...a, requirementId: e.target.value }))}
                  className="swiss-input sm:w-56 px-3 py-2 text-xs"
                >
                  <option value="">Link to Requirement (optional)</option>
                  {activeProject.requirements.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newAc.verificationMethod}
                  onChange={(e) => setNewAc((a) => ({ ...a, verificationMethod: e.target.value }))}
                  placeholder="Verification method (e.g. E2E Playwright check)"
                  className="swiss-input flex-1 px-3 py-2 text-xs"
                />
                <button type="submit" className="btn-swiss-primary py-2 px-4">
                  Add Criterion
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right Sidebar inside Final Brief: Timeline, Budget & Unresolved Questions */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Timeline & Budget */}
          <section className="swiss-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="swiss-label text-[var(--ink)]">Timeline & Budget</h2>
              <button
                type="button"
                onClick={() => {
                  setTimelineDraft(brief.timeline);
                  setBudgetDraft(brief.budget);
                  setEditingCommercials((v) => !v);
                }}
                className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                {editingCommercials ? 'Cancel' : 'Edit'}
              </button>
            </div>

            {editingCommercials ? (
              <div className="space-y-3">
                <div>
                  <label className="swiss-label block mb-1.5">Timeline</label>
                  <input
                    type="text"
                    value={timelineDraft}
                    onChange={(e) => setTimelineDraft(e.target.value)}
                    className="swiss-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="swiss-label block mb-1.5">Budget</label>
                  <input
                    type="text"
                    value={budgetDraft}
                    onChange={(e) => setBudgetDraft(e.target.value)}
                    className="swiss-input px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateFinalBrief({
                      timeline: timelineDraft,
                      timelineProvenance: 'user_authored',
                      budget: budgetDraft,
                      budgetProvenance: 'user_authored',
                    });
                    setEditingCommercials(false);
                  }}
                  className="btn-swiss-primary py-1.5 px-3.5"
                >
                  Save Timeline & Budget
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="swiss-label">Timeline</span>
                    <ProvenanceTag provenance={brief.timelineProvenance} />
                  </div>
                  <p className="font-mono text-base font-bold text-[var(--ink)] mt-2">
                    {brief.timeline}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="swiss-label">Budget</span>
                    <ProvenanceTag provenance={brief.budgetProvenance} />
                  </div>
                  <p className="font-mono text-base font-bold text-[var(--ink)] mt-2">
                    {brief.budget}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Unresolved Questions */}
          <section className="swiss-card space-y-4">
            <h2 className="swiss-label text-[var(--ink)]">
              Unresolved Questions ({openQuestions.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">{clarificationSummary(activeProject)}</p>
            {openQuestions.length > 0 && (
              <ul className="divide-y divide-[var(--border)] text-xs">
                {openQuestions.map((q) => (
                  <li key={q.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between swiss-label">
                      <span className="text-[var(--ink)] font-bold">{q.code}</span>
                      <span style={{ color: 'var(--warning)' }}>{q.priority}</span>
                    </div>
                    <p className="text-[var(--ink)] leading-relaxed">{q.question}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
