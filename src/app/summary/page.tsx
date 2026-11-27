'use client';

import { Suspense } from 'react';
import { useRouter } from 'next/navigation';
import SummaryView from '@/components/SummaryView';
import { useBillStore } from '@/store/billStore';

function SummaryPageContent() {
  const router = useRouter();
  const { reset } = useBillStore();

  const handleReset = () => {
    reset();
    router.push('/');
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => router.push('/assign')}
          className="btn-pill-secondary w-fit px-4 py-2 text-xs font-semibold"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Assign
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span
            className="whitespace-nowrap rounded-full px-3.5 py-1.5"
            style={{
              backgroundColor: 'var(--color-success-soft)',
              color: 'var(--color-success-text)',
            }}
          >
            1. People
          </span>
          <span style={{ color: 'var(--color-text-muted)' }}>→</span>
          <span
            className="whitespace-nowrap rounded-full px-3.5 py-1.5"
            style={{
              backgroundColor: 'var(--color-success-soft)',
              color: 'var(--color-success-text)',
            }}
          >
            2. Shares
          </span>
          <span style={{ color: 'var(--color-text-muted)' }}>→</span>
          <span
            className="whitespace-nowrap rounded-full px-3.5 py-1.5"
            style={{
              backgroundColor: 'var(--color-btn-primary-bg)',
              color: 'var(--color-btn-primary-text)',
            }}
          >
            3. Summary
          </span>
        </div>
      </div>

      <div className="surface-card p-5 sm:p-8">
        <SummaryView onReset={handleReset} />
      </div>
    </div>
  );
}

export default function SummaryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center px-4 text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Loading split summary...
        </div>
      }
    >
      <SummaryPageContent />
    </Suspense>
  );
}
