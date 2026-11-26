import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { SpotError } from '../../types';

interface ErrorBannerProps {
  error: SpotError;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  error,
  onRetry,
  onDismiss,
}) => {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3.5 text-sm text-[var(--text-primary)] flex items-start gap-3"
    >
      <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0 space-y-1">
        <p className="font-semibold leading-snug">{error.what}</p>
        <p className="text-xs text-[var(--text-secondary)]">{error.why}</p>
        <p className="text-xs text-[var(--text-primary)]/90">
          <span className="font-medium">Next step:</span> {error.nextStep}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
};
