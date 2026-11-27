'use client';

import { useState } from 'react';
import { useBillStore } from '@/store/billStore';

interface PeopleListFormProps {
  onComplete?: () => void;
}

export default function PeopleListForm({ onComplete }: PeopleListFormProps) {
  const [newPersonName, setNewPersonName] = useState('');
  const [groupName, setGroupName] = useState('');
  const [error, setError] = useState('');

  const {
    people,
    payerMode,
    paidByPersonId,
    savedGroups,
    addPerson,
    removePerson,
    setPayerMode,
    setPaidByPersonId,
    saveCurrentGroup,
    loadSavedGroup,
    deleteSavedGroup,
  } = useBillStore();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newPersonName.trim();
    if (!trimmedName) {
      setError('Enter a name.');
      return;
    }
    if (people.some((p) => p.name.toLowerCase() === trimmedName.toLowerCase())) {
      setError('This person is already in the split.');
      return;
    }
    addPerson(trimmedName);
    setNewPersonName('');
    setError('');
  };

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || people.length < 2) return;
    saveCurrentGroup(groupName);
    setGroupName('');
  };

  const canProceed = people.length >= 2;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
            Who&apos;s sharing this bill?
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Add at least 2 people or load a saved dining group.
          </p>
        </div>

        <div
          className="inline-flex w-fit rounded-full border p-1"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border)',
          }}
        >
          <button
            type="button"
            onClick={() => setPayerMode('single')}
            className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor:
                payerMode === 'single' ? 'var(--color-btn-primary-bg)' : 'transparent',
              color:
                payerMode === 'single' ? 'var(--color-btn-primary-text)' : 'var(--color-text-muted)',
            }}
          >
            Single Payer
          </button>
          <button
            type="button"
            onClick={() => setPayerMode('multi')}
            className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor:
                payerMode === 'multi' ? 'var(--color-btn-primary-bg)' : 'transparent',
              color:
                payerMode === 'multi' ? 'var(--color-btn-primary-text)' : 'var(--color-text-muted)',
            }}
          >
            Multiple Payers
          </button>
        </div>
      </div>

      {/* Saved Groups */}
      {savedGroups.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
            Saved Groups
          </p>
          <div className="flex flex-wrap gap-2">
            {savedGroups.map((group) => (
              <div
                key={group.id}
                className="inline-flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-2 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-subtle)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <button
                  type="button"
                  onClick={() => loadSavedGroup(group.id)}
                  className="font-semibold hover:underline"
                >
                  + {group.name} ({group.memberNames.length})
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedGroup(group.id)}
                  aria-label={`Delete group ${group.name}`}
                  className="rounded-full p-0.5 opacity-70 hover:opacity-100"
                  style={{ color: 'var(--color-danger-text)' }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Person Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <input
            type="text"
            value={newPersonName}
            onChange={(e) => setNewPersonName(e.target.value)}
            placeholder="Enter a name (e.g. Rohan, Priya)"
            className="input-token w-full px-4 py-2.5 text-sm"
          />
          {error && (
            <p className="mt-1.5 text-xs font-medium" style={{ color: 'var(--color-danger-text)' }}>
              {error}
            </p>
          )}
        </div>
        <button type="submit" className="btn-pill-primary px-6 py-2.5 text-sm">
          Add Person
        </button>
      </form>

      {/* People Cards */}
      {people.length > 0 ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((person) => {
              const isPayer = payerMode === 'single' && paidByPersonId === person.id;
              return (
                <div
                  key={person.id}
                  className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: isPayer ? 'var(--color-accent)' : 'var(--color-border)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                      style={{
                        backgroundColor: 'var(--color-accent-soft)',
                        color: 'var(--color-accent)',
                      }}
                    >
                      {person.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                        {person.name}
                      </p>
                      {payerMode === 'single' ? (
                        <button
                          type="button"
                          onClick={() => setPaidByPersonId(person.id)}
                          className="text-xs font-medium transition-colors"
                          style={{
                            color: isPayer ? 'var(--color-accent)' : 'var(--color-text-muted)',
                          }}
                        >
                          {isPayer ? '✓ Paid the bill' : 'Mark as payer'}
                        </button>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          Enter amounts paid on Summary
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removePerson(person.id)}
                    aria-label={`Remove ${person.name}`}
                    className="rounded-lg p-1.5"
                    style={{ color: 'var(--color-danger-text)' }}
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>

          {canProceed && (
            <form
              onSubmit={handleSaveGroup}
              className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center"
              style={{
                backgroundColor: 'var(--color-bg-alt)',
                borderColor: 'var(--color-border)',
              }}
            >
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Save these people as a group (e.g. Flatmates)"
                className="input-token flex-1 px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={!groupName.trim()}
                className="btn-pill-secondary px-4 py-1.5 text-xs disabled:opacity-50"
              >
                Save Group Preset
              </button>
            </form>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl border border-dashed py-10 text-center"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            No people added yet. Start by typing a name above.
          </p>
        </div>
      )}

      {people.length === 1 && (
        <div
          className="rounded-xl border p-3.5 text-sm"
          style={{
            backgroundColor: 'var(--color-warning-soft)',
            borderColor: 'var(--color-warning)',
            color: 'var(--color-warning-text)',
          }}
        >
          Add at least one more person to split the bill.
        </div>
      )}

      {canProceed && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onComplete}
            className="btn-pill-primary px-7 py-3 text-sm"
          >
            Continue to Share Assignment
          </button>
        </div>
      )}
    </div>
  );
}
