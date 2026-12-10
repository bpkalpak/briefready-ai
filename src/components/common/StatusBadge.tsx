import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MinusCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  ClarificationPriority,
  RequirementStatus,
  ScopeChangeDecision,
} from '../../types/briefready';

export const RequirementStatusBadge: React.FC<{ status: RequirementStatus }> = ({ status }) => {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)] whitespace-nowrap shrink-0">
        <HelpCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)] whitespace-nowrap shrink-0">
      <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
      Missing
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: ClarificationPriority }> = ({ priority }) => {
  const styles: Record<ClarificationPriority, string> = {
    critical:
      'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]',
    high: 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]',
    medium:
      'bg-[var(--surface)] text-[var(--ink)] border-[var(--border-strong)]',
    low: 'bg-transparent text-[var(--ink-muted)] border-[var(--border)]',
  };

  const label = priority.charAt(0).toUpperCase() + priority.slice(1);
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border whitespace-nowrap shrink-0 ${styles[priority]}`}
    >
      {priority === 'critical' && <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {priority === 'high' && <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  );
};

export const ScopeDecisionBadge: React.FC<{ decision: ScopeChangeDecision }> = ({ decision }) => {
  if (decision === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)] whitespace-nowrap shrink-0">
        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
        Approved into Scope
      </span>
    );
  }
  if (decision === 'deferred') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] whitespace-nowrap shrink-0">
        <MinusCircle className="w-3 h-3" aria-hidden="true" />
        Deferred to Phase 2
      </span>
    );
  }
  if (decision === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--border)] text-[var(--ink-muted)] whitespace-nowrap shrink-0">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] font-bold rounded-md border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning)] whitespace-nowrap shrink-0">
      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
      Pending Review
    </span>
  );
};
