'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { useBillStore } from '@/store/billStore';
import { RoundingStep, ShareSnapshot } from '@/types';
import {
  buildUpiUri,
  calculatePersonSummaries,
  calculateSettlements,
  decodeShareSnapshot,
  distributeQuantityByWeights,
  encodeShareSnapshot,
  formatCurrency,
} from '@/utils';
import { generateSplitPdf } from '@/utils/pdfExport';
import {
  buildFormattedSummaryText,
  buildWhatsAppShareUrl,
  generateReceiptCardPng,
} from '@/utils/exportFormats';

interface SummaryViewProps {
  onReset?: () => void;
}

export default function SummaryView({ onReset }: SummaryViewProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const shareToken = searchParams.get('share');

  const store = useBillStore();

  const decodedSnapshot = useMemo(() => {
    if (!shareToken) return null;
    return decodeShareSnapshot(shareToken);
  }, [shareToken]);

  const [sharedDraft, setSharedDraft] = useState<ShareSnapshot | null>(null);
  const [claimMode, setClaimMode] = useState(false);
  const [claimPersonIndex, setClaimPersonIndex] = useState<number>(0);

  useEffect(() => {
    setSharedDraft(decodedSnapshot);
    setClaimMode(false);
    setClaimPersonIndex(0);
  }, [decodedSnapshot]);

  const isSharedView = Boolean(sharedDraft);

  const activeData = sharedDraft
    ? {
        merchantName: sharedDraft.merchantName,
        billDate: sharedDraft.billDate,
        items: sharedDraft.items,
        people: sharedDraft.people,
        shares: sharedDraft.shares,
        taxAmount: sharedDraft.taxAmount,
        serviceCharge: sharedDraft.serviceCharge,
        tipAmount: sharedDraft.tipAmount,
        discountAmount: sharedDraft.discountAmount,
        discountSplitMode: sharedDraft.discountSplitMode || 'proportional',
        discountParticipantIds: sharedDraft.discountParticipantIds || [],
        receiptTotal: sharedDraft.receiptTotal,
        tipSplitMode: sharedDraft.tipSplitMode,
        payerMode: sharedDraft.payerMode || 'single',
        paidByPersonId: sharedDraft.paidByPersonId,
        payerAmounts: sharedDraft.payerAmounts || {},
        upiId: sharedDraft.upiId,
        roundToNearest: sharedDraft.roundToNearest,
      }
    : {
        merchantName: store.merchantName,
        billDate: store.billDate,
        items: store.items,
        people: store.people,
        shares: store.shares,
        taxAmount: store.taxAmount,
        serviceCharge: store.serviceCharge,
        tipAmount: store.tipAmount,
        discountAmount: store.discountAmount,
        discountSplitMode: store.discountSplitMode,
        discountParticipantIds: store.discountParticipantIds,
        receiptTotal: store.receiptTotal,
        tipSplitMode: store.tipSplitMode,
        payerMode: store.payerMode,
        paidByPersonId: store.paidByPersonId,
        payerAmounts: store.payerAmounts,
        upiId: store.upiId,
        roundToNearest: store.roundToNearest,
      };

  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingPng, setIsGeneratingPng] = useState(false);
  const [detailedShare, setDetailedShare] = useState(true);
  const [copiedState, setCopiedState] = useState<'text' | 'link' | 'saved' | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const summaries = useMemo(
    () =>
      calculatePersonSummaries(activeData.items, activeData.shares, activeData.people, {
        taxAmount: activeData.taxAmount,
        serviceCharge: activeData.serviceCharge,
        tipAmount: activeData.tipAmount,
        discountAmount: activeData.discountAmount,
        discountSplitMode: activeData.discountSplitMode,
        discountParticipantIds: activeData.discountParticipantIds,
        tipSplitMode: activeData.tipSplitMode,
        roundToNearest: activeData.roundToNearest,
      }),
    [
      activeData.items,
      activeData.shares,
      activeData.people,
      activeData.taxAmount,
      activeData.serviceCharge,
      activeData.tipAmount,
      activeData.discountAmount,
      activeData.discountSplitMode,
      activeData.discountParticipantIds,
      activeData.tipSplitMode,
      activeData.roundToNearest,
    ]
  );

  const settlements = useMemo(
    () =>
      calculateSettlements(
        summaries,
        activeData.paidByPersonId,
        activeData.payerMode,
        activeData.payerAmounts
      ),
    [summaries, activeData.paidByPersonId, activeData.payerMode, activeData.payerAmounts]
  );

  const paidByLabel = useMemo(() => {
    if (activeData.payerMode === 'multi') {
      const contributors = activeData.people
        .filter((p) => (activeData.payerAmounts[p.id] || 0) > 0)
        .map((p) => `${p.name} (${formatCurrency(activeData.payerAmounts[p.id] || 0)})`);
      return contributors.length > 0 ? contributors.join(', ') : null;
    }
    return activeData.people.find((p) => p.id === activeData.paidByPersonId)?.name || null;
  }, [activeData.payerMode, activeData.people, activeData.payerAmounts, activeData.paidByPersonId]);

  const totalSubtotal = summaries.reduce((sum, s) => sum + s.subtotal, 0);
  const grandTotal = summaries.reduce((sum, s) => sum + s.finalTotal, 0);
  const multiPaidTotal = Object.values(activeData.payerAmounts).reduce((s, v) => s + (v || 0), 0);

  useEffect(() => {
    let cancelled = false;
    const upi = activeData.upiId.trim();
    if (!upi || settlements.length === 0) {
      setQrMap({});
      return;
    }

    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const tr of settlements) {
        const key = `${tr.from.id}-${tr.to.id}`;
        const uri = buildUpiUri(
          upi,
          tr.to.name,
          tr.amount,
          `${activeData.merchantName || 'FairShare'} - ${tr.from.name}`
        );
        try {
          next[key] = await QRCode.toDataURL(uri, {
            width: 160,
            margin: 1,
            color: { dark: '#0b0d1a', light: '#ffffff' },
          });
        } catch {
          // ignore QR errors on malformed input
        }
      }
      if (!cancelled) setQrMap(next);
    };

    generateAll();
    return () => {
      cancelled = true;
    };
  }, [activeData.upiId, activeData.merchantName, settlements]);

  const showNotice = (kind: 'text' | 'link' | 'saved') => {
    setCopiedState(kind);
    setTimeout(() => setCopiedState(null), 2200);
  };

  const handleToggleClaimItem = (itemIndex: number) => {
    if (!sharedDraft) return;
    const item = sharedDraft.items[itemIndex];
    if (!item) return;

    const currentRow = sharedDraft.shares[itemIndex] || new Array(sharedDraft.people.length).fill(0);
    const activeIndices = sharedDraft.people
      .map((_, idx) => idx)
      .filter((idx) => (currentRow[idx] || 0) > 0);

    const hasMe = activeIndices.includes(claimPersonIndex);
    const nextIndices = hasMe
      ? activeIndices.filter((idx) => idx !== claimPersonIndex)
      : [...activeIndices, claimPersonIndex];

    const weights = sharedDraft.people.map((_, idx) => (nextIndices.includes(idx) ? 1 : 0));
    const distributed = distributeQuantityByWeights(item.quantity, weights);

    const nextShares = sharedDraft.shares.map((r) => [...r]);
    nextShares[itemIndex] = distributed;
    setSharedDraft({ ...sharedDraft, shares: nextShares });
  };

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      await generateSplitPdf({
        merchantName: activeData.merchantName,
        billDate: activeData.billDate,
        items: activeData.items,
        shares: activeData.shares,
        summaries,
        settlements,
        taxAmount: activeData.taxAmount,
        serviceCharge: activeData.serviceCharge,
        tipAmount: activeData.tipAmount,
        discountAmount: activeData.discountAmount,
        upiId: activeData.upiId,
        paidByLabel,
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    setIsGeneratingPng(true);
    try {
      await generateReceiptCardPng({
        merchantName: activeData.merchantName,
        billDate: activeData.billDate,
        summaries,
        settlements,
        paidByLabel,
        upiId: activeData.upiId,
        taxAmount: activeData.taxAmount,
        serviceCharge: activeData.serviceCharge,
        tipAmount: activeData.tipAmount,
        discountAmount: activeData.discountAmount,
      });
    } finally {
      setIsGeneratingPng(false);
    }
  };

  const handleWhatsApp = () => {
    const url = buildWhatsAppShareUrl({
      merchantName: activeData.merchantName,
      billDate: activeData.billDate,
      items: activeData.items,
      shares: activeData.shares,
      summaries,
      settlements,
      paidByLabel,
      upiId: activeData.upiId,
      detailed: detailedShare,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    const text = buildFormattedSummaryText({
      merchantName: activeData.merchantName,
      billDate: activeData.billDate,
      items: activeData.items,
      shares: activeData.shares,
      summaries,
      settlements,
      paidByLabel,
      upiId: activeData.upiId,
      detailed: detailedShare,
    });
    await navigator.clipboard.writeText(text);
    showNotice('text');
  };

  const handleCopyShareLink = async () => {
    const token = encodeShareSnapshot({
      merchantName: activeData.merchantName,
      billDate: activeData.billDate,
      items: activeData.items,
      people: activeData.people,
      shares: activeData.shares,
      taxAmount: activeData.taxAmount,
      serviceCharge: activeData.serviceCharge,
      tipAmount: activeData.tipAmount,
      discountAmount: activeData.discountAmount,
      discountSplitMode: activeData.discountSplitMode,
      discountParticipantIds: activeData.discountParticipantIds,
      receiptTotal: activeData.receiptTotal,
      tipSplitMode: activeData.tipSplitMode,
      payerMode: activeData.payerMode,
      paidByPersonId: activeData.paidByPersonId,
      payerAmounts: activeData.payerAmounts,
      upiId: activeData.upiId,
      roundToNearest: activeData.roundToNearest,
    });
    const url = `${window.location.origin}/summary?share=${token}`;
    await navigator.clipboard.writeText(url);
    showNotice('link');
  };

  const handleSaveToHistory = () => {
    store.saveCurrentBillToHistory();
    showNotice('saved');
  };

  if (activeData.items.length === 0 || activeData.people.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          No bill data found. Upload a receipt or enter items manually to start.
        </p>
        {onReset && (
          <button type="button" onClick={onReset} className="btn-pill-primary mt-5 px-6 py-2.5 text-sm">
            Go to Uploader
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Shared Link Banner + Interactive Claim My Items Mode */}
      {isSharedView && sharedDraft && (
        <div
          className="space-y-4 rounded-2xl border p-4"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-border-strong)',
          }}
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                Viewing shared split link
              </p>
              <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                Claim the dishes you ordered directly, or import a copy into your browser workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setClaimMode((p) => !p)}
                className="btn-pill-secondary px-4 py-2 text-xs font-semibold"
              >
                {claimMode ? 'Done Claiming' : 'Claim My Items'}
              </button>
              <button
                type="button"
                onClick={() => {
                  store.importShareSnapshot(sharedDraft);
                  router.replace('/summary');
                }}
                className="btn-pill-primary px-5 py-2 text-xs"
              >
                Import &amp; Edit Copy
              </button>
            </div>
          </div>

          {claimMode && (
            <div
              className="space-y-3 rounded-xl border p-4"
              style={{
                backgroundColor: 'var(--color-surface)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold" style={{ color: 'var(--color-text-muted)' }}>
                  Who are you?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {sharedDraft.people.map((person, idx) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setClaimPersonIndex(idx)}
                      className="rounded-full px-3 py-1 text-xs font-semibold"
                      style={{
                        backgroundColor:
                          claimPersonIndex === idx
                            ? 'var(--color-btn-primary-bg)'
                            : 'var(--color-surface-subtle)',
                        color:
                          claimPersonIndex === idx
                            ? 'var(--color-btn-primary-text)'
                            : 'var(--color-text-secondary)',
                      }}
                    >
                      {person.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {sharedDraft.items.map((item, itemIdx) => {
                  const row = sharedDraft.shares[itemIdx] || [];
                  const claimed = (row[claimPersonIndex] || 0) > 0;
                  return (
                    <button
                      key={itemIdx}
                      type="button"
                      onClick={() => handleToggleClaimItem(itemIdx)}
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors"
                      style={{
                        backgroundColor: claimed
                          ? 'var(--color-accent-soft)'
                          : 'var(--color-surface-subtle)',
                        borderColor: claimed ? 'var(--color-accent)' : 'var(--color-border)',
                        color: 'var(--color-text)',
                      }}
                    >
                      <span className="truncate font-medium">{item.item_name}</span>
                      <span className="font-mono-num shrink-0 font-semibold">
                        {claimed ? '✓ Claimed' : formatCurrency(item.quantity * item.unit_price)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="btn-pill-primary px-4 py-2 text-xs"
                >
                  {copiedState === 'link' ? 'Updated Link Copied ✓' : 'Copy Updated Split Link'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-accent)' }}>
            {activeData.billDate || new Date().toISOString().split('T')[0]}
          </p>
          <h2 className="font-display mt-1 text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
            {activeData.merchantName.trim() || 'FairShare Split Summary'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isSharedView && store.receiptImage && (
            <button
              type="button"
              onClick={() => setShowReceipt((p) => !p)}
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              {showReceipt ? 'Hide Receipt' : 'View Receipt'}
            </button>
          )}
          {!isSharedView && (
            <button
              type="button"
              onClick={handleSaveToHistory}
              className="btn-pill-secondary px-4 py-2 text-xs font-semibold"
            >
              {copiedState === 'saved' ? 'Saved to History ✓' : 'Save to History'}
            </button>
          )}
        </div>
      </div>

      {showReceipt && store.receiptImage && !isSharedView && (
        <figure className="surface-card overflow-hidden p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={store.receiptImage}
            alt="Receipt reference"
            className="mx-auto max-h-96 rounded-xl object-contain"
          />
        </figure>
      )}

      {/* Charges, Tip, Discount, Rounding & Payer Controls */}
      {!isSharedView && (
        <div className="surface-card space-y-5 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Tax / GST (₹)
                </label>
                <div className="flex gap-1">
                  {[5, 12, 18].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        store.setTaxAmount(Math.round(totalSubtotal * (pct / 100) * 100) / 100)
                      }
                      className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--color-accent-soft)',
                        color: 'var(--color-accent)',
                      }}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={store.taxAmount}
                onChange={(e) => store.setTaxAmount(parseFloat(e.target.value) || 0)}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Service / Delivery Fee (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={store.serviceCharge}
                onChange={(e) => store.setServiceCharge(parseFloat(e.target.value) || 0)}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Tip (₹)
                </label>
                <div className="flex items-center gap-1.5">
                  {[5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        store.setTipAmount(Math.round(totalSubtotal * (pct / 100) * 100) / 100)
                      }
                      className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--color-accent-soft)',
                        color: 'var(--color-accent)',
                      }}
                    >
                      {pct}%
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      store.setTipSplitMode(
                        store.tipSplitMode === 'proportional' ? 'equal' : 'proportional'
                      )
                    }
                    className="text-[11px] font-semibold underline"
                    style={{ color: 'var(--color-accent)' }}
                  >
                    {store.tipSplitMode === 'proportional' ? 'Proportional' : 'Equal'}
                  </button>
                </div>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={store.tipAmount}
                onChange={(e) => store.setTipAmount(parseFloat(e.target.value) || 0)}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Shared Discount (₹)
                </label>
                <div className="flex items-center gap-1">
                  {[10, 15, 20].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        store.setDiscountAmount(
                          Math.round(totalSubtotal * (pct / 100) * 100) / 100
                        )
                      }
                      className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--color-accent-soft)',
                        color: 'var(--color-accent)',
                      }}
                    >
                      {pct}%
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      store.setDiscountSplitMode(
                        store.discountSplitMode === 'proportional' ? 'equal' : 'proportional'
                      )
                    }
                    className="ml-0.5 text-[11px] font-semibold underline"
                    style={{ color: 'var(--color-accent)' }}
                  >
                    {store.discountSplitMode === 'proportional' ? 'Proportional' : 'Equal'}
                  </button>
                </div>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={store.discountAmount}
                onChange={(e) => store.setDiscountAmount(parseFloat(e.target.value) || 0)}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          {store.discountAmount > 0 && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--color-text-muted)' }}>
                  Discount shared among:
                </span>
                <button
                  type="button"
                  onClick={() => store.clearDiscountParticipants()}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      store.discountParticipantIds.length === 0
                        ? 'var(--color-btn-primary-bg)'
                        : 'var(--color-surface)',
                    color:
                      store.discountParticipantIds.length === 0
                        ? 'var(--color-btn-primary-text)'
                        : 'var(--color-text-secondary)',
                  }}
                >
                  Everyone
                </button>
                {store.people.map((person) => {
                  const selected = store.discountParticipantIds.includes(person.id);
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => store.toggleDiscountParticipant(person.id)}
                      className="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'var(--color-btn-primary-bg)'
                          : 'var(--color-surface)',
                        color: selected
                          ? 'var(--color-btn-primary-text)'
                          : 'var(--color-text-secondary)',
                        borderColor: selected
                          ? 'var(--color-btn-primary-bg)'
                          : 'var(--color-border)',
                      }}
                    >
                      {person.name}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                Split {store.discountSplitMode === 'equal' ? 'equally' : 'by subtotal'}
              </span>
            </div>
          )}

          <div
            className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-3"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Payer Setup
                </label>
                <button
                  type="button"
                  onClick={() =>
                    store.setPayerMode(store.payerMode === 'single' ? 'multi' : 'single')
                  }
                  className="text-[11px] font-semibold underline"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {store.payerMode === 'single' ? 'Switch to Multiple Payers' : 'Switch to Single Payer'}
                </button>
              </div>

              {store.payerMode === 'single' ? (
                <select
                  value={store.paidByPersonId || ''}
                  onChange={(e) => store.setPaidByPersonId(e.target.value || null)}
                  className="input-token w-full px-3 py-2 text-sm"
                >
                  <option value="">No payer selected</option>
                  {store.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  Enter how much each person paid at the counter below.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Receiver UPI ID (for QR &amp; pay links)
              </label>
              <input
                type="text"
                value={store.upiId}
                onChange={(e) => store.setUpiId(e.target.value)}
                placeholder="e.g. name@okicici"
                className="input-token w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Round Per-Person Total
              </label>
              <select
                value={store.roundToNearest}
                onChange={(e) => store.setRoundToNearest(Number(e.target.value) as RoundingStep)}
                className="input-token w-full px-3 py-2 text-sm"
              >
                <option value={0}>Exact (paise)</option>
                <option value={1}>Nearest ₹1</option>
                <option value={5}>Nearest ₹5</option>
                <option value={10}>Nearest ₹10</option>
              </select>
            </div>
          </div>

          {store.payerMode === 'multi' && (
            <div
              className="space-y-3 rounded-xl border p-4"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Counter Payments by Person
                </p>
                <span
                  className="font-mono-num text-xs font-semibold"
                  style={{
                    color:
                      Math.abs(multiPaidTotal - grandTotal) <= 1
                        ? 'var(--color-success-text)'
                        : 'var(--color-warning-text)',
                  }}
                >
                  Paid: {formatCurrency(multiPaidTotal)} / Grand Total: {formatCurrency(grandTotal)}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {store.people.map((person) => (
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
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={store.payerAmounts[person.id] || 0}
                      onChange={(e) =>
                        store.setPayerAmount(person.id, parseFloat(e.target.value) || 0)
                      }
                      className="input-token font-mono-num w-28 px-2.5 py-1 text-right text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Per-Person Breakdown Table / Cards */}
      <div className="surface-card overflow-hidden">
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full border-collapse">
            <thead
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Person
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Subtotal
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Tax
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Fee / Tip
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Discount
                </th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
                  Final Total
                </th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((summary) => (
                <tr key={summary.person.id} className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold"
                        style={{
                          backgroundColor: 'var(--color-accent-soft)',
                          color: 'var(--color-accent)',
                        }}
                      >
                        {summary.person.name.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                          {summary.person.name}
                        </p>
                        {activeData.payerMode === 'single' &&
                          activeData.paidByPersonId === summary.person.id && (
                            <span className="text-[11px] font-semibold" style={{ color: 'var(--color-accent)' }}>
                              Paid the bill
                            </span>
                          )}
                        {activeData.payerMode === 'multi' &&
                          (activeData.payerAmounts[summary.person.id] || 0) > 0 && (
                            <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--color-accent)' }}>
                              Paid {formatCurrency(activeData.payerAmounts[summary.person.id] || 0)}
                            </span>
                          )}
                      </div>
                    </div>
                  </td>
                  <td className="font-mono-num px-4 py-4 text-right text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                    {formatCurrency(summary.subtotal)}
                  </td>
                  <td className="font-mono-num px-4 py-4 text-right text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                    {formatCurrency(summary.taxShare)}
                  </td>
                  <td className="font-mono-num px-4 py-4 text-right text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                    {formatCurrency(summary.serviceChargeShare + summary.tipShare)}
                  </td>
                  <td className="font-mono-num px-4 py-4 text-right text-sm" style={{ color: 'var(--color-text-muted)' }}>
                    {summary.discountShare > 0 ? `-${formatCurrency(summary.discountShare)}` : formatCurrency(0)}
                  </td>
                  <td className="font-mono-num px-5 py-4 text-right text-lg font-bold" style={{ color: 'var(--color-accent)' }}>
                    {formatCurrency(summary.finalTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot style={{ backgroundColor: 'var(--color-surface-subtle)' }}>
              <tr>
                <td className="px-5 py-3.5 text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  Grand Total
                </td>
                <td className="font-mono-num px-4 py-3.5 text-right text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  {formatCurrency(totalSubtotal)}
                </td>
                <td className="font-mono-num px-4 py-3.5 text-right text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  {formatCurrency(activeData.taxAmount)}
                </td>
                <td className="font-mono-num px-4 py-3.5 text-right text-sm font-bold" style={{ color: 'var(--color-text)' }}>
                  {formatCurrency(activeData.serviceCharge + activeData.tipAmount)}
                </td>
                <td className="font-mono-num px-4 py-3.5 text-right text-sm font-bold" style={{ color: 'var(--color-text-muted)' }}>
                  {activeData.discountAmount > 0 ? `-${formatCurrency(activeData.discountAmount)}` : formatCurrency(0)}
                </td>
                <td className="font-mono-num px-5 py-3.5 text-right text-xl font-extrabold" style={{ color: 'var(--color-accent)' }}>
                  {formatCurrency(grandTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 p-4 lg:hidden">
          {summaries.map((summary) => (
            <div
              key={summary.person.id}
              className="rounded-xl border p-4"
              style={{
                backgroundColor: 'var(--color-surface-subtle)',
                borderColor: 'var(--color-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold"
                    style={{
                      backgroundColor: 'var(--color-accent-soft)',
                      color: 'var(--color-accent)',
                    }}
                  >
                    {summary.person.name.charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                      {summary.person.name}
                    </p>
                    {activeData.payerMode === 'single' &&
                      activeData.paidByPersonId === summary.person.id && (
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--color-accent)' }}>
                          Paid the bill
                        </span>
                      )}
                  </div>
                </div>
                <span className="font-mono-num text-lg font-bold" style={{ color: 'var(--color-accent)' }}>
                  {formatCurrency(summary.finalTotal)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5 border-t pt-2.5 text-xs" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}>
                <span>Subtotal: {formatCurrency(summary.subtotal)}</span>
                <span className="text-right">Tax: {formatCurrency(summary.taxShare)}</span>
                <span>Fee/Tip: {formatCurrency(summary.serviceChargeShare + summary.tipShare)}</span>
                <span className="text-right">
                  Disc: -{formatCurrency(summary.discountShare)}
                </span>
              </div>
            </div>
          ))}

          <div
            className="flex items-center justify-between rounded-xl border p-4"
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              borderColor: 'var(--color-border-strong)',
            }}
          >
            <span className="font-bold" style={{ color: 'var(--color-text)' }}>
              Grand Total
            </span>
            <span className="font-mono-num text-xl font-extrabold" style={{ color: 'var(--color-accent)' }}>
              {formatCurrency(grandTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Who Owes Whom + UPI QR */}
      {settlements.length > 0 && (
        <div className="surface-card space-y-4 p-5">
          <div>
            <h3 className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Settlements
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              {paidByLabel
                ? `Paid by ${paidByLabel}. Minimum transfers to settle:`
                : 'Direct transfers to settle up:'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {settlements.map((tr) => {
              const key = `${tr.from.id}-${tr.to.id}`;
              const upiUri = activeData.upiId.trim()
                ? buildUpiUri(
                    activeData.upiId,
                    tr.to.name,
                    tr.amount,
                    `${activeData.merchantName || 'FairShare'} - ${tr.from.name}`
                  )
                : null;
              const qrSrc = qrMap[key];

              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-4 rounded-xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border)',
                  }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
                      {tr.from.name} → {tr.to.name}
                    </p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold" style={{ color: 'var(--color-accent)' }}>
                      {formatCurrency(tr.amount)}
                    </p>
                    {upiUri && (
                      <a
                        href={upiUri}
                        className="btn-pill-secondary mt-2 inline-flex px-3.5 py-1.5 text-xs font-semibold"
                      >
                        Pay via UPI App
                      </a>
                    )}
                  </div>
                  {qrSrc && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrSrc}
                      alt={`UPI QR for ${tr.from.name}`}
                      className="h-20 w-20 shrink-0 rounded-lg border bg-white p-1"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Exports & Sharing */}
      <div className="surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              Export &amp; Share
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Download a formatted PDF statement, PNG receipt card, WhatsApp breakdown, or interactive claimable link.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium" style={{ color: 'var(--color-text-secondary)' }}>
            <input
              type="checkbox"
              checked={detailedShare}
              onChange={(e) => setDetailedShare(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Include itemized breakdown in text/WhatsApp
          </label>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf}
            className="btn-pill-primary px-5 py-2.5 text-xs sm:text-sm disabled:opacity-50"
          >
            {isGeneratingPdf ? 'Building PDF...' : 'Download PDF Statement'}
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isGeneratingPng}
            className="btn-pill-secondary px-5 py-2.5 text-xs sm:text-sm disabled:opacity-50"
          >
            {isGeneratingPng ? 'Rendering PNG...' : 'Download PNG Card'}
          </button>

          <button
            type="button"
            onClick={handleWhatsApp}
            className="btn-pill-secondary px-5 py-2.5 text-xs sm:text-sm"
          >
            Share via WhatsApp
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="btn-pill-secondary px-5 py-2.5 text-xs sm:text-sm"
          >
            {copiedState === 'text' ? 'Copied Summary ✓' : 'Copy Text Summary'}
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="btn-pill-secondary px-5 py-2.5 text-xs sm:text-sm"
          >
            {copiedState === 'link' ? 'Link Copied ✓' : 'Copy Shareable Link'}
          </button>

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="btn-pill-secondary px-5 py-2.5 text-xs sm:text-sm"
              style={{ color: 'var(--color-danger-text)' }}
            >
              Start New Bill
            </button>
          )}
        </div>
      </div>

      {/* Full Item Breakdown */}
      <div
        className="rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--color-bg-alt)',
          borderColor: 'var(--color-border)',
        }}
      >
        <h3 className="font-display mb-3 text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
          Items ({activeData.items.length})
        </h3>
        <div className="space-y-2 text-sm">
          {activeData.items.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 border-b pb-2 last:border-b-0 last:pb-0"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <span style={{ color: 'var(--color-text-secondary)' }}>
                {item.item_name}{' '}
                <span className="font-mono-num text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  ({item.quantity} × {formatCurrency(item.unit_price)})
                </span>
              </span>
              <span className="font-mono-num font-semibold" style={{ color: 'var(--color-text)' }}>
                {formatCurrency(item.quantity * item.unit_price)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
