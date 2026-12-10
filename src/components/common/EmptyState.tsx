import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--panel)]">
      <div className="w-10 h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--accent)] mb-3">
        <Icon className="w-4 h-4" aria-hidden="true" />
      </div>
      <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h3>
      <p className="text-xs text-[var(--ink-muted)] mt-1.5 max-w-md leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-swiss-primary mt-5"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
