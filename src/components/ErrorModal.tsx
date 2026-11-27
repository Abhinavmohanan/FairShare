'use client';

import { useEffect } from 'react';

interface ErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  errorType?: string;
  onTryOfflineOcr?: () => void;
  onSwitchManual?: () => void;
}

export default function ErrorModal({
  isOpen,
  onClose,
  title,
  message,
  errorType,
  onTryOfflineOcr,
  onSwitchManual,
}: ErrorModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isWarning = errorType === 'MISSING_API_KEY';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 backdrop-blur-sm transition-opacity"
        style={{ backgroundColor: 'rgba(4, 6, 14, 0.68)' }}
        onClick={onClose}
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="surface-raised relative w-full max-w-md overflow-hidden border"
          style={{
            borderColor: isWarning ? 'var(--color-warning)' : 'var(--color-danger)',
          }}
        >
          <div
            className="flex items-center justify-between border-b px-6 py-4"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: isWarning ? 'var(--color-warning-soft)' : 'var(--color-danger-soft)',
                  color: isWarning ? 'var(--color-warning-text)' : 'var(--color-danger-text)',
                }}
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                  />
                </svg>
              </span>
              <h3 className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                {title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg p-1.5 transition-colors"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-4 p-6">
            <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
              {message}
            </p>

            {errorType === 'MISSING_API_KEY' && (
              <div
                className="rounded-xl border p-4 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--color-accent-soft)',
                  borderColor: 'var(--color-border-strong)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <p className="mb-2 font-semibold" style={{ color: 'var(--color-accent)' }}>
                  How to configure Gemini OCR
                </p>
                <ol className="list-inside list-decimal space-y-1">
                  <li>
                    Generate a key in{' '}
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      Google AI Studio
                    </a>
                  </li>
                  <li>
                    Add <code className="font-mono-num rounded px-1 py-0.5">GOOGLE_AI_API_KEY=...</code> to{' '}
                    <code className="font-mono-num">.env.local</code>
                  </li>
                  <li>Restart your dev server, or use Free Offline OCR below.</li>
                </ol>
              </div>
            )}
          </div>

          <div
            className="flex flex-wrap justify-end gap-2 border-t px-6 py-4"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {onSwitchManual && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchManual();
                }}
                className="btn-pill-secondary px-4 py-2 text-xs"
              >
                Manual Entry
              </button>
            )}
            {onTryOfflineOcr && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTryOfflineOcr();
                }}
                className="btn-pill-primary px-4 py-2 text-xs"
              >
                Try Free Offline OCR
              </button>
            )}
            {!onTryOfflineOcr && (
              <button type="button" onClick={onClose} className="btn-pill-primary px-5 py-2 text-xs">
                Got it
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
