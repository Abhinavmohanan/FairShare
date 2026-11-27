'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PeopleListForm from '@/components/PeopleListForm';
import ShareAssignmentTable from '@/components/ShareAssignmentTable';
import { useBillStore } from '@/store/billStore';

export default function AssignPage() {
  const router = useRouter();
  const { items, people } = useBillStore();
  const [step, setStep] = useState<'people' | 'shares'>('people');

  useEffect(() => {
    if (items.length === 0) {
      router.push('/');
    }
  }, [items.length, router]);

  useEffect(() => {
    if (people.length >= 2 && step === 'people') {
      // Allow user to stay on step 1 if they clicked back, or start cleanly
    }
  }, [people.length, step]);

  const handleBack = () => {
    if (step === 'shares') {
      setStep('people');
    } else {
      router.push('/');
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Redirecting to bill uploader...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      {/* Stepper Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={handleBack}
          className="btn-pill-secondary w-fit px-4 py-2 text-xs font-semibold"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          {step === 'shares' ? 'Back to People' : 'Back to Upload'}
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setStep('people')}
            className="whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors"
            style={{
              backgroundColor:
                step === 'people' ? 'var(--color-btn-primary-bg)' : 'var(--color-success-soft)',
              color:
                step === 'people' ? 'var(--color-btn-primary-text)' : 'var(--color-success-text)',
            }}
          >
            1. Add People
          </button>
          <span style={{ color: 'var(--color-text-muted)' }}>→</span>
          <span
            className="whitespace-nowrap rounded-full px-3.5 py-1.5"
            style={{
              backgroundColor:
                step === 'shares' ? 'var(--color-btn-primary-bg)' : 'var(--color-surface-subtle)',
              color:
                step === 'shares' ? 'var(--color-btn-primary-text)' : 'var(--color-text-muted)',
            }}
          >
            2. Assign Shares
          </span>
          <span style={{ color: 'var(--color-text-muted)' }}>→</span>
          <span
            className="whitespace-nowrap rounded-full px-3.5 py-1.5"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              color: 'var(--color-text-muted)',
            }}
          >
            3. Summary
          </span>
        </div>
      </div>

      <div className="surface-card p-5 sm:p-8">
        {step === 'people' ? (
          <PeopleListForm onComplete={() => setStep('shares')} />
        ) : (
          <ShareAssignmentTable onComplete={() => router.push('/summary')} />
        )}
      </div>
    </div>
  );
}
