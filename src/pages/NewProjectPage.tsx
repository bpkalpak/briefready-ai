import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useProjectStore } from '../context/ProjectStoreContext';
import { NEW_PROJECT_SYNTHETIC_SAMPLE } from '../data/syntheticFixtures';
import {
  BriefApiError,
  briefApiService,
  type RequestedAnalysisMode,
} from '../services/briefApiService';
import type { AnalysisExecutionMode } from '../types/briefready';

export const NewProjectPage: React.FC = () => {
  const { addAnalyzedProject, setCurrentPage, backendHealth } = useProjectStore();

  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [domainTag, setDomainTag] = useState('');
  const [requestText, setRequestText] = useState('');
  const [selectedMode, setSelectedMode] = useState<RequestedAnalysisMode>('auto');
  const [simulateError, setSimulateError] = useState(false);

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const inFlightRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [createdProjectSummary, setCreatedProjectSummary] = useState<{
    name: string;
    reqCount: number;
    questionCount: number;
    conflictCount: number;
    mode: AnalysisExecutionMode;
    model?: string;
    notice: string;
  } | null>(null);

  const charCount = requestText.length;
  const maxChars = 6000;

  const handleLoadSyntheticSample = () => {
    setProjectName(NEW_PROJECT_SYNTHETIC_SAMPLE.projectName);
    setClientName(NEW_PROJECT_SYNTHETIC_SAMPLE.clientName);
    setDomainTag(NEW_PROJECT_SYNTHETIC_SAMPLE.domainTag);
    setRequestText(NEW_PROJECT_SYNTHETIC_SAMPLE.requestText);
    setStatus('idle');
    setErrorMessage(null);
    setErrorCode(null);
  };

  const runAnalysis = async (modeOverride?: RequestedAnalysisMode, forceNoSimFail = false) => {
    setErrorMessage(null);
    setErrorCode(null);

    if (!projectName.trim()) {
      setStatus('error');
      setErrorMessage('Please enter a project name before running analysis.');
      return;
    }

    if (requestText.trim().length < 30) {
      setStatus('error');
      setErrorMessage(
        'Please enter at least 30 characters of client request text so evidence spans can be extracted.'
      );
      return;
    }

    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const effectiveMode = modeOverride ?? selectedMode;
    setStatus('loading');
    try {
      const response = await briefApiService.analyzeProjectRequest({
        projectName,
        clientName: clientName || 'Client Stakeholder',
        domainTag: domainTag || 'Web Application',
        requestText,
        mode: effectiveMode,
        simulateFailure: forceNoSimFail ? false : simulateError,
      });

      addAnalyzedProject(response.project);
      setCreatedProjectSummary({
        name: response.project.name,
        reqCount: response.project.requirements.length,
        questionCount: response.project.clarificationQuestions.length,
        conflictCount: response.project.conflicts.length,
        mode: response.meta.mode,
        model: response.meta.model,
        notice: response.meta.notice,
      });
      setStatus('success');
    } catch (err) {
      setStatus('error');
      if (err instanceof BriefApiError) {
        setErrorCode(err.code);
        setErrorMessage(err.message);
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to analyze client request.');
      }
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div>
          <p className="swiss-label">
            {backendHealth.demoOnly
              ? 'Public demonstration · Deterministic analysis'
              : backendHealth.modelAllowlisted === false
              ? backendHealth.modelValidationError ??
                'Configured model not on free-tier allowlist · Deterministic fallback available'
              : backendHealth.geminiConfigured
              ? `Server-side Gemini (${backendHealth.model}) · Deterministic fallback available`
              : 'Server-side Deterministic Mode · Configure GEMINI_API_KEY on server for live Gemini'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.04em] leading-[0.95] text-[var(--ink)] mt-3">
            Start New Project Brief
          </h1>
        </div>

        <button
          type="button"
          onClick={handleLoadSyntheticSample}
          className="btn-swiss-secondary"
        >
          <FlaskConical className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>Load Synthetic Example</span>
        </button>
      </div>

      {/* Form Card */}
      <form onSubmit={handleAnalyze} className="swiss-card space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label htmlFor="project-name-input" className="swiss-label block mb-2">
              Project Name <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <input
              id="project-name-input"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. BrightLeaf Dental Portal"
              className="swiss-input px-3.5 py-2.5 text-sm placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div>
            <label htmlFor="client-name-input" className="swiss-label block mb-2">
              Client / Stakeholder
            </label>
            <input
              id="client-name-input"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Dr. Kavita Rao"
              className="swiss-input px-3.5 py-2.5 text-sm placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div>
            <label htmlFor="domain-tag-input" className="swiss-label block mb-2">
              Domain / Category
            </label>
            <input
              id="domain-tag-input"
              type="text"
              value={domainTag}
              onChange={(e) => setDomainTag(e.target.value)}
              placeholder="e.g. SaaS, Retail, Healthcare"
              className="swiss-input px-3.5 py-2.5 text-sm placeholder:text-[var(--ink-muted)]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <label htmlFor="client-request-textarea" className="swiss-label">
              Raw Client Request (Email, Slack Thread, or Meeting Notes){' '}
              <span style={{ color: 'var(--danger)' }}>*</span>
            </label>
            <span
              className="font-mono text-[11px] tabular-nums"
              style={{ color: charCount > maxChars ? 'var(--danger)' : 'var(--ink-muted)' }}
            >
              {charCount} / {maxChars} chars
            </span>
          </div>

          <textarea
            id="client-request-textarea"
            rows={10}
            maxLength={maxChars}
            value={requestText}
            onChange={(e) => setRequestText(e.target.value)}
            placeholder="Paste the client's original email or discovery notes here. BriefReady AI preserves this text verbatim and links every requirement back to exact character offsets."
            className="swiss-input px-4 py-3.5 text-sm leading-relaxed placeholder:text-[var(--ink-muted)]"
          />
          <p className="mt-2 text-xs text-[var(--ink-muted)]">
            Free-tier demo notice: Please use synthetic or redacted client text. Content stays in browser memory only and is never stored or logged.
          </p>
        </div>

        {/* Error State */}
        {status === 'error' && errorMessage && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-xs"
          >
            <div className="flex items-start gap-2.5 flex-1">
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--danger)' }}
                aria-hidden="true"
              />
              <div>
                <p
                  className="font-mono text-[11px] uppercase tracking-[0.08em] font-bold"
                  style={{ color: 'var(--danger)' }}
                >
                  Analysis Blocked{errorCode ? ` (${errorCode})` : ''}
                </p>
                <p className="mt-1 text-[var(--ink)]">{errorMessage}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void runAnalysis(selectedMode, true)}
                className="btn-swiss-secondary py-1.5 px-3"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => void runAnalysis('deterministic', true)}
                className="btn-swiss-primary py-1.5 px-3"
              >
                Use Deterministic Fallback
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimulateError(false);
                  setStatus('idle');
                  setErrorMessage(null);
                  setErrorCode(null);
                }}
                className="font-mono text-[11px] uppercase underline whitespace-nowrap px-2 text-[var(--ink)]"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Loading State */}
        {status === 'loading' && (
          <div
            aria-live="polite"
            className="p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] space-y-3"
          >
            <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--ink)]">
              <Loader2
                className="w-4 h-4 animate-spin"
                style={{ color: 'var(--accent)' }}
                aria-hidden="true"
              />
              <span>
                Extracting evidence spans, verifying verbatim quotes, detecting missing parameters, and checking conflicts...
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="h-1 rounded-full bg-[var(--accent)]/60 animate-pulse" />
              <div className="h-1 rounded-full bg-[var(--accent)]/60 animate-pulse" />
              <div className="h-1 rounded-full bg-[var(--accent)]/60 animate-pulse" />
            </div>
          </div>
        )}

        {/* Success State */}
        {status === 'success' && createdProjectSummary && (
          <div
            role="status"
            className="p-4 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--success)' }}
              />
              <div className="text-xs text-[var(--ink)]">
                <p className="font-semibold">
                  {createdProjectSummary.name} ·{' '}
                  {createdProjectSummary.mode === 'gemini_live'
                    ? createdProjectSummary.model
                      ? `Gemini AI (${createdProjectSummary.model})`
                      : 'Gemini AI'
                    : 'Deterministic Fallback (Not Gemini AI)'}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {createdProjectSummary.reqCount} requirements ·{' '}
                  {createdProjectSummary.questionCount} clarification questions ·{' '}
                  {createdProjectSummary.conflictCount} conflicts detected
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentPage('workspace')}
              className="btn-swiss-primary"
            >
              <span>Inspect Evidence Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Controls Footer */}
        <div className="pt-5 border-t border-[var(--border)] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="inline-flex flex-wrap items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
              {(
                [
                  { id: 'auto', label: backendHealth.geminiConfigured ? 'Auto (Gemini)' : 'Auto' },
                  { id: 'gemini', label: backendHealth.demoOnly ? 'Gemini Live (disabled)' : 'Gemini Live' },
                  { id: 'deterministic', label: 'Deterministic' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={backendHealth.demoOnly && opt.id === 'gemini'}
                  onClick={() => setSelectedMode(opt.id)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-[0.06em] font-bold transition-colors whitespace-nowrap ${
                    selectedMode === opt.id
                      ? 'bg-[var(--ink)] text-[var(--bg)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simulateError}
                onChange={(e) => setSimulateError(e.target.checked)}
                className="accent-[var(--accent)] rounded"
              />
              <span>Simulate error</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setProjectName('');
                setClientName('');
                setDomainTag('');
                setRequestText('');
                setStatus('idle');
                setErrorMessage(null);
                setErrorCode(null);
                setCreatedProjectSummary(null);
              }}
              className="btn-swiss-secondary"
            >
              Clear Form
            </button>
            <button
              type="submit"
              disabled={status === 'loading'}
              className="btn-swiss-primary"
            >
              {status === 'loading' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Analyze Requirements</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
