'use client';

import { useState } from 'react';
import { useBillStore } from '@/store/billStore';
import { formatCurrency } from '@/utils';

interface ShareAssignmentTableProps {
  onComplete?: () => void;
}

type SplitEditMode = 'toggles' | 'ratios' | 'percent' | 'exact';

export default function ShareAssignmentTable({ onComplete }: ShareAssignmentTableProps) {
  const [editMode, setEditMode] = useState<SplitEditMode>('toggles');
  const [ratios, setRatios] = useState<Record<number, number[]>>({});
  const [percents, setPercents] = useState<Record<number, number[]>>({});
  const [showReceipt, setShowReceipt] = useState(false);

  const {
    people,
    items,
    shares,
    receiptImage,
    updateShare,
    splitItemEqually,
    setItemRatioShares,
    splitAllItemsEqually,
    clearAllShares,
    getUnassignedQuantity,
    isAllItemsAssigned,
    getPersonSubtotal,
  } = useBillStore();

  const handleTogglePersonForItem = (itemIndex: number, personIndex: number) => {
    const row = shares[itemIndex] || [];
    const activeIndices = people
      .map((_, idx) => idx)
      .filter((idx) => (row[idx] || 0) > 0);

    const isSelected = activeIndices.includes(personIndex);
    const nextIndices = isSelected
      ? activeIndices.filter((idx) => idx !== personIndex)
      : [...activeIndices, personIndex];

    splitItemEqually(itemIndex, nextIndices);
  };

  const handleExactChange = (itemIndex: number, personIndex: number, value: string) => {
    const numValue = Math.round((parseFloat(value) || 0) * 100) / 100;
    updateShare(itemIndex, personIndex, numValue);
  };

  const getRatioRow = (itemIndex: number): number[] => {
    if (ratios[itemIndex] && ratios[itemIndex].length === people.length) {
      return ratios[itemIndex];
    }
    const row = shares[itemIndex] || [];
    const total = row.reduce((s, v) => s + v, 0);
    if (total <= 0) return new Array(people.length).fill(0);
    const minNonZero = Math.min(...row.filter((v) => v > 0));
    return row.map((v) =>
      v > 0 && minNonZero > 0 ? Math.round((v / minNonZero) * 100) / 100 : 0
    );
  };

  const handleRatioChange = (itemIndex: number, personIndex: number, value: string) => {
    const nextRow = [...getRatioRow(itemIndex)];
    nextRow[personIndex] = Math.max(0, parseFloat(value) || 0);
    setRatios((prev) => ({ ...prev, [itemIndex]: nextRow }));
    setItemRatioShares(itemIndex, nextRow);
  };

  const getPercentRow = (itemIndex: number): number[] => {
    if (percents[itemIndex] && percents[itemIndex].length === people.length) {
      return percents[itemIndex];
    }
    const item = items[itemIndex];
    const row = shares[itemIndex] || [];
    if (!item || item.quantity <= 0) return new Array(people.length).fill(0);
    return row.map((v) => Math.round(((v / item.quantity) * 100) * 10) / 10);
  };

  const handlePercentChange = (itemIndex: number, personIndex: number, value: string) => {
    const nextRow = [...getPercentRow(itemIndex)];
    nextRow[personIndex] = Math.max(0, Math.min(100, parseFloat(value) || 0));
    setPercents((prev) => ({ ...prev, [itemIndex]: nextRow }));

    const sumPct = nextRow.reduce((s, p) => s + p, 0);
    if (Math.abs(sumPct - 100) < 0.05) {
      setItemRatioShares(itemIndex, nextRow);
    } else {
      const item = items[itemIndex];
      if (item) {
        nextRow.forEach((pct, pIdx) => {
          updateShare(itemIndex, pIdx, (item.quantity * pct) / 100);
        });
      }
    }
  };

  const canProceed = isAllItemsAssigned();

  return (
    <div className="space-y-6">
      {/* Header + Toolbar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
            Assign Shares
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Tap people who shared an item, use Ratios (`2x:1x`) or Percentages (`%`), or enter exact quantities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex flex-wrap rounded-full border p-1"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border)',
            }}
          >
            {(
              [
                { id: 'toggles', label: 'Quick Toggles' },
                { id: 'ratios', label: 'Ratios (1x)' },
                { id: 'percent', label: 'Percent (%)' },
                { id: 'exact', label: 'Exact Qty' },
              ] as { id: SplitEditMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEditMode(tab.id)}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor:
                    editMode === tab.id ? 'var(--color-btn-primary-bg)' : 'transparent',
                  color:
                    editMode === tab.id
                      ? 'var(--color-btn-primary-text)'
                      : 'var(--color-text-muted)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setRatios({});
              setPercents({});
              splitAllItemsEqually();
            }}
            className="btn-pill-secondary px-3.5 py-2 text-xs font-semibold"
          >
            Split All Equally
          </button>
          <button
            type="button"
            onClick={() => {
              setRatios({});
              setPercents({});
              clearAllShares();
            }}
            className="btn-pill-secondary px-3.5 py-2 text-xs"
          >
            Clear All
          </button>
          {receiptImage && (
            <button
              type="button"
              onClick={() => setShowReceipt((p) => !p)}
              className="btn-pill-secondary px-3.5 py-2 text-xs"
            >
              {showReceipt ? 'Hide Receipt' : 'View Receipt'}
            </button>
          )}
        </div>
      </div>

      {showReceipt && receiptImage && (
        <figure className="surface-card overflow-hidden p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={receiptImage}
            alt="Receipt reference"
            className="mx-auto max-h-96 rounded-xl object-contain"
          />
        </figure>
      )}

      {items.length === 0 ? (
        <div className="surface-card py-12 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
          No items found. Return to the uploader to add a bill first.
        </div>
      ) : (
        <>
          {/* Quick Toggles Mode */}
          {editMode === 'toggles' && (
            <div className="space-y-3">
              {items.map((item, itemIndex) => {
                const unassigned = getUnassignedQuantity(itemIndex);
                const isComplete = Math.abs(unassigned) < 0.01;
                const row = shares[itemIndex] || [];
                const everyoneIndices = people.map((_, idx) => idx);

                return (
                  <div
                    key={itemIndex}
                    className="rounded-2xl border p-4 transition-colors"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: isComplete ? 'var(--color-border)' : 'var(--color-warning)',
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                          {item.item_name}
                        </p>
                        <p className="font-mono-num mt-0.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          Qty {item.quantity} × {formatCurrency(item.unit_price)} ={' '}
                          <span style={{ color: 'var(--color-text)' }}>
                            {formatCurrency(item.quantity * item.unit_price)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                          style={{
                            backgroundColor: isComplete
                              ? 'var(--color-success-soft)'
                              : 'var(--color-warning-soft)',
                            color: isComplete
                              ? 'var(--color-success-text)'
                              : 'var(--color-warning-text)',
                          }}
                        >
                          {isComplete ? 'Assigned' : `${unassigned.toFixed(2)} left`}
                        </span>
                        <button
                          type="button"
                          onClick={() => splitItemEqually(itemIndex, everyoneIndices)}
                          className="btn-pill-secondary px-3 py-1 text-xs"
                        >
                          Everyone
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {people.map((person, personIndex) => {
                        const share = row[personIndex] || 0;
                        const active = share > 0;
                        return (
                          <button
                            key={person.id}
                            type="button"
                            onClick={() => handleTogglePersonForItem(itemIndex, personIndex)}
                            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all"
                            style={{
                              backgroundColor: active
                                ? 'var(--color-btn-primary-bg)'
                                : 'var(--color-surface)',
                              color: active
                                ? 'var(--color-btn-primary-text)'
                                : 'var(--color-text-secondary)',
                              borderColor: active
                                ? 'var(--color-btn-primary-bg)'
                                : 'var(--color-border)',
                            }}
                          >
                            <span>{person.name}</span>
                            {active && (
                              <span className="font-mono-num opacity-80">
                                ({share.toFixed(2).replace(/\.00$/, '')})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Ratio Mode (1x, 2x, 3x...) */}
          {editMode === 'ratios' && (
            <div className="space-y-3">
              {items.map((item, itemIndex) => {
                const ratioRow = getRatioRow(itemIndex);
                const unassigned = getUnassignedQuantity(itemIndex);
                const isComplete = Math.abs(unassigned) < 0.01;
                return (
                  <div
                    key={itemIndex}
                    className="rounded-2xl border p-4"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: isComplete ? 'var(--color-border)' : 'var(--color-warning)',
                    }}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                          {item.item_name}
                        </p>
                        <p className="font-mono-num text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          Qty {item.quantity} • Total {formatCurrency(item.quantity * item.unit_price)}
                        </p>
                      </div>
                      <span
                        className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: isComplete
                            ? 'var(--color-success-soft)'
                            : 'var(--color-warning-soft)',
                          color: isComplete
                            ? 'var(--color-success-text)'
                            : 'var(--color-warning-text)',
                        }}
                      >
                        {isComplete ? 'Auto-balanced' : 'Enter weights'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {people.map((person, personIndex) => {
                        const qtyShare = shares[itemIndex]?.[personIndex] || 0;
                        return (
                          <div
                            key={person.id}
                            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                            style={{
                              backgroundColor: 'var(--color-surface)',
                              borderColor: 'var(--color-border)',
                            }}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                                {person.name}
                              </p>
                              <p className="font-mono-num text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                                Share: {qtyShare.toFixed(2)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={ratioRow[personIndex] || 0}
                                onChange={(e) =>
                                  handleRatioChange(itemIndex, personIndex, e.target.value)
                                }
                                className="input-token font-mono-num w-16 px-2 py-1 text-right text-sm"
                              />
                              <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                                x
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Percentage Mode */}
          {editMode === 'percent' && (
            <div className="space-y-3">
              {items.map((item, itemIndex) => {
                const pctRow = getPercentRow(itemIndex);
                const pctSum = Math.round(pctRow.reduce((s, v) => s + v, 0) * 10) / 10;
                const isComplete = Math.abs(pctSum - 100) < 0.2;
                return (
                  <div
                    key={itemIndex}
                    className="rounded-2xl border p-4"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: isComplete ? 'var(--color-border)' : 'var(--color-warning)',
                    }}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                          {item.item_name}
                        </p>
                        <p className="font-mono-num text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          Qty {item.quantity} • Total {formatCurrency(item.quantity * item.unit_price)}
                        </p>
                      </div>
                      <span
                        className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: isComplete
                            ? 'var(--color-success-soft)'
                            : 'var(--color-warning-soft)',
                          color: isComplete
                            ? 'var(--color-success-text)'
                            : 'var(--color-warning-text)',
                        }}
                      >
                        {pctSum}% / 100%
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {people.map((person, personIndex) => (
                        <div
                          key={person.id}
                          className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                          style={{
                            backgroundColor: 'var(--color-surface)',
                            borderColor: 'var(--color-border)',
                          }}
                        >
                          <span className="truncate text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                            {person.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              max="100"
                              value={pctRow[personIndex] || 0}
                              onChange={(e) =>
                                handlePercentChange(itemIndex, personIndex, e.target.value)
                              }
                              className="input-token font-mono-num w-20 px-2 py-1 text-right text-sm"
                            />
                            <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                              %
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Exact Quantity Matrix View */}
          {editMode === 'exact' && (
            <>
              <div className="surface-card hidden overflow-hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead
                      style={{
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderBottom: '1px solid var(--color-border)',
                      }}
                    >
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                          Item
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                          Qty
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                          Unit Price
                        </th>
                        {people.map((person) => (
                          <th
                            key={person.id}
                            className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            {person.name}
                          </th>
                        ))}
                        <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                          Unassigned
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, itemIndex) => {
                        const unassigned = getUnassignedQuantity(itemIndex);
                        const hasError = Math.abs(unassigned) > 0.01;
                        return (
                          <tr key={itemIndex} className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                            <td className="px-4 py-3 text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                              {item.item_name}
                            </td>
                            <td className="font-mono-num px-4 py-3 text-right text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                              {item.quantity}
                            </td>
                            <td className="font-mono-num px-4 py-3 text-right text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                              {formatCurrency(item.unit_price)}
                            </td>
                            {people.map((person, personIndex) => (
                              <td key={person.id} className="px-3 py-2.5 text-center">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  max={item.quantity}
                                  value={shares[itemIndex]?.[personIndex] || 0}
                                  onChange={(e) =>
                                    handleExactChange(itemIndex, personIndex, e.target.value)
                                  }
                                  className="input-token font-mono-num w-20 px-2 py-1.5 text-center text-sm"
                                />
                              </td>
                            ))}
                            <td
                              className="font-mono-num px-4 py-3 text-right text-sm font-semibold"
                              style={{
                                color: hasError
                                  ? 'var(--color-danger-text)'
                                  : 'var(--color-success-text)',
                              }}
                            >
                              {unassigned.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-3 lg:hidden">
                {items.map((item, itemIndex) => {
                  const unassigned = getUnassignedQuantity(itemIndex);
                  const hasError = Math.abs(unassigned) > 0.01;
                  return (
                    <div
                      key={itemIndex}
                      className="rounded-2xl border p-4"
                      style={{
                        backgroundColor: 'var(--color-surface-subtle)',
                        borderColor: 'var(--color-border)',
                      }}
                    >
                      <div className="mb-3 flex justify-between gap-2">
                        <span className="font-semibold" style={{ color: 'var(--color-text)' }}>
                          {item.item_name}
                        </span>
                        <span className="font-mono-num text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          Qty {item.quantity} • {formatCurrency(item.unit_price)}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {people.map((person, personIndex) => (
                          <div key={person.id} className="flex items-center justify-between gap-2">
                            <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                              {person.name}
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              max={item.quantity}
                              value={shares[itemIndex]?.[personIndex] || 0}
                              onChange={(e) =>
                                handleExactChange(itemIndex, personIndex, e.target.value)
                              }
                              className="input-token font-mono-num w-24 px-2.5 py-1.5 text-right text-sm"
                            />
                          </div>
                        ))}
                      </div>
                      <div
                        className="mt-3 flex justify-between border-t pt-2 text-xs font-semibold"
                        style={{ borderColor: 'var(--color-border)' }}
                      >
                        <span style={{ color: 'var(--color-text-muted)' }}>Unassigned</span>
                        <span
                          className="font-mono-num"
                          style={{
                            color: hasError ? 'var(--color-danger-text)' : 'var(--color-success-text)',
                          }}
                        >
                          {unassigned.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Live Subtotals */}
          <div
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--color-bg-alt)',
              borderColor: 'var(--color-border)',
            }}
          >
            <h3 className="font-display mb-3 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
              Live Subtotals (before tax &amp; tip)
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {people.map((person, personIndex) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                    {person.name}
                  </span>
                  <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--color-accent)' }}>
                    {formatCurrency(getPersonSubtotal(personIndex))}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <p
              className="text-sm font-medium"
              style={{
                color: canProceed ? 'var(--color-success-text)' : 'var(--color-warning-text)',
              }}
            >
              {canProceed
                ? 'All items fully assigned. Ready for summary.'
                : 'Assign every item completely (0.00 unassigned) to continue.'}
            </p>
            <button
              type="button"
              onClick={onComplete}
              disabled={!canProceed}
              className="btn-pill-primary px-8 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-45"
            >
              Continue to Summary
            </button>
          </div>
        </>
      )}
    </div>
  );
}
