'use client';

import React, { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useBillStore } from '@/store/billStore';
import { ExtractedItem, OcrResponse, OcrItem } from '@/types';
import {
  compressReceiptImage,
  formatCurrency,
  validateFileSize,
  validateFileType,
} from '@/utils';
import { runLocalTesseractOcr } from '@/utils/tesseractOcr';
import EditableItemsTable from './EditableItemsTable';
import ErrorModal from './ErrorModal';

interface BillUploaderProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
  initialMode?: 'upload' | 'manual';
}

export default function BillUploader({
  onSuccess,
  onError,
  initialMode = 'upload',
}: BillUploaderProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'upload' | 'manual'>(initialMode);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('');
  const [ocrResults, setOcrResults] = useState<OcrResponse | null>(null);
  const [editableItems, setEditableItems] = useState<ExtractedItem[]>([]);
  const [error, setError] = useState('');
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorDetails, setErrorDetails] = useState<{
    title: string;
    message: string;
    errorType?: string;
  }>({ title: '', message: '' });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    items: storedItems,
    merchantName,
    billDate,
    receiptImage,
    receiptTotal,
    taxAmount,
    serviceCharge,
    tipAmount,
    discountAmount,
    billHistory,
    setItems,
    setBillMetadata,
    setReceiptImage,
    loadBillFromHistory,
    duplicateBillFromHistory,
    deleteBillFromHistory,
    reset,
  } = useBillStore();

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
        setError('');
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        setSelectedFile(file);
        setError('');
        setOcrResults(null);
        setEditableItems([]);
      }
    }
  };

  const validateFile = (file: File): boolean => {
    if (!validateFileType(file)) {
      setError('Only image files (JPG, PNG, WebP) are allowed.');
      return false;
    }
    if (!validateFileSize(file, 10)) {
      setError('File size must be less than 10 MB.');
      return false;
    }
    return true;
  };

  const applyOcrResponse = (data: OcrResponse) => {
    setOcrResults(data);
    const extractedItems: ExtractedItem[] = data.items.map((item: OcrItem) => ({
      item_name: item.description,
      quantity: item.quantity,
      unit_price: item.unitPrice,
    }));
    setEditableItems(extractedItems);

    if (data.metadata) {
      setBillMetadata({
        merchantName: data.metadata.merchantName,
        billDate: data.metadata.billDate || new Date().toISOString().split('T')[0],
        receiptTotal: data.metadata.receiptTotal,
        taxAmount: data.metadata.taxAmount,
        serviceCharge: data.metadata.serviceCharge,
        tipAmount: data.metadata.tipAmount,
        discountAmount: data.metadata.discountAmount,
      });
    }
  };

  const processWithGemini = async () => {
    if (!selectedFile) return;

    setLoading(true);
    setLoadingLabel('Extracting with Gemini Vision...');
    setError('');
    setOcrResults(null);

    try {
      const { file: uploadFile, previewDataUrl } = await compressReceiptImage(selectedFile);
      setReceiptImage(previewDataUrl);

      const formData = new FormData();
      formData.append('file', uploadFile);

      const response = await fetch('/api/gemini', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        const errorType = result?.errorType;
        let title = 'Processing Error';
        let message = result?.error || `Request failed (HTTP ${response.status}).`;

        if (errorType === 'MISSING_API_KEY') {
          title = 'Gemini API Key Missing';
          message =
            'GOOGLE_AI_API_KEY is not configured. You can use Free Offline OCR right in your browser or Manual Entry.';
        } else if (errorType === 'GEMINI_PROCESSING_ERROR') {
          title = 'AI Extraction Failed';
          message =
            result?.error ||
            'Could not extract items cleanly from this image. Try Free Offline OCR or Manual Entry.';
        }

        setErrorDetails({ title, message, errorType });
        setShowErrorModal(true);
        setError(message);
        onError?.(message);
        return;
      }

      applyOcrResponse(result.data as OcrResponse);
    } catch (err) {
      const title = 'Network Error';
      const message =
        err instanceof Error
          ? err.message
          : 'Network error occurred while processing image. Try Free Offline OCR or Manual Entry.';
      setErrorDetails({ title, message, errorType: 'NETWORK_ERROR' });
      setShowErrorModal(true);
      setError(message);
      onError?.(message);
    } finally {
      setLoading(false);
      setLoadingLabel('');
    }
  };

  const processWithOfflineTesseract = async () => {
    if (!selectedFile) return;

    setLoading(true);
    setLoadingLabel('Running offline OCR (0%)...');
    setError('');
    setOcrResults(null);

    try {
      const { file: ocrFile, previewDataUrl } = await compressReceiptImage(selectedFile);
      setReceiptImage(previewDataUrl);

      const data = await runLocalTesseractOcr(ocrFile, (pct) => {
        setLoadingLabel(`Running offline OCR (${pct}%)...`);
      });
      applyOcrResponse(data);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Offline OCR could not parse items from this photo.';
      setError(message);
      onError?.(message);
    } finally {
      setLoading(false);
      setLoadingLabel('');
    }
  };

  const resetUploader = () => {
    setSelectedFile(null);
    setOcrResults(null);
    setEditableItems([]);
    setError('');
    setShowErrorModal(false);
    setErrorDetails({ title: '', message: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleManualBillCreation = () => {
    const defaultItems: ExtractedItem[] = [
      { item_name: 'Item 1', quantity: 1, unit_price: 0 },
      { item_name: 'Item 2', quantity: 1, unit_price: 0 },
    ];
    setReceiptImage(null);
    setBillMetadata({
      merchantName: '',
      billDate: new Date().toISOString().split('T')[0],
      receiptTotal: null,
      taxAmount: 0,
      serviceCharge: 0,
      tipAmount: 0,
      discountAmount: 0,
    });
    setEditableItems(defaultItems);
    setOcrResults({
      items: defaultItems.map((item) => ({
        description: item.item_name,
        quantity: item.quantity,
        unitPrice: item.unit_price,
      })),
      totalAmount: 0,
      fileName: 'Manual Entry',
      processedAt: new Date().toISOString(),
      mode: 'manual',
    });
  };

  const handleResumeDraft = () => {
    setEditableItems(storedItems);
    setOcrResults({
      items: storedItems.map((item) => ({
        description: item.item_name,
        quantity: item.quantity,
        unitPrice: item.unit_price,
      })),
      totalAmount: storedItems.reduce((s, i) => s + i.quantity * i.unit_price, 0),
      fileName: merchantName || 'Saved Draft',
      processedAt: new Date().toISOString(),
      mode: 'manual',
    });
  };

  const switchMode = (newMode: 'upload' | 'manual') => {
    setMode(newMode);
    resetUploader();
  };

  const handleConfirmItems = () => {
    const cleaned = editableItems.filter((i) => i.item_name.trim().length > 0);
    if (cleaned.length === 0) {
      setError('Add at least one item before continuing.');
      return;
    }
    setItems(cleaned);
    onSuccess?.();
  };

  const itemsSubtotal = editableItems.reduce(
    (total, item) => total + item.quantity * item.unit_price,
    0
  );
  const calculatedGrand = Math.max(
    0,
    itemsSubtotal + taxAmount + serviceCharge + tipAmount - discountAmount
  );
  const receiptDiff =
    receiptTotal !== null ? Math.round((calculatedGrand - receiptTotal) * 100) / 100 : null;

  const handleZoneClick = (e: React.MouseEvent) => {
    if (loading || ocrResults) return;
    if (e.isTrusted) {
      setTimeout(() => fileInputRef.current?.click(), 0);
    }
  };

  return (
    <div className="space-y-6">
      {/* Draft Banner when persisted items exist */}
      {storedItems.length > 0 && !ocrResults && (
        <div
          className="flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-border-strong)',
          }}
        >
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
              Active draft: {merchantName || 'Untitled Bill'} ({storedItems.length} items)
            </p>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Saved locally in your browser — edit items or jump straight to share assignment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResumeDraft}
              className="btn-pill-secondary px-4 py-2 text-xs"
            >
              Edit Items
            </button>
            <button
              type="button"
              onClick={() => router.push('/assign')}
              className="btn-pill-primary px-4 py-2 text-xs"
            >
              Resume Split
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="btn-pill-secondary px-3 py-2 text-xs"
              style={{ color: 'var(--color-danger-text)' }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-full border p-1"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border)',
          }}
          role="tablist"
          aria-label="Bill input mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'upload'}
            onClick={() => switchMode('upload')}
            className="whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm"
            style={{
              backgroundColor: mode === 'upload' ? 'var(--color-btn-primary-bg)' : 'transparent',
              color: mode === 'upload' ? 'var(--color-btn-primary-text)' : 'var(--color-text-muted)',
            }}
          >
            Scan Receipt Image
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manual'}
            onClick={() => switchMode('manual')}
            className="whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm"
            style={{
              backgroundColor: mode === 'manual' ? 'var(--color-btn-primary-bg)' : 'transparent',
              color: mode === 'manual' ? 'var(--color-btn-primary-text)' : 'var(--color-text-muted)',
            }}
          >
            Manual Entry
          </button>
        </div>

        {receiptImage && ocrResults && (
          <button
            type="button"
            onClick={() => setShowReceiptPreview((prev) => !prev)}
            className="btn-pill-secondary px-4 py-2 text-xs font-semibold"
          >
            {showReceiptPreview ? 'Hide Receipt Photo' : 'Show Receipt Photo'}
          </button>
        )}
      </div>

      {/* Upload Dropzone */}
      {mode === 'upload' && !ocrResults && (
        <div className="space-y-4">
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={handleZoneClick}
            className="rounded-2xl border-2 border-dashed p-8 text-center transition-all sm:p-10"
            style={{
              cursor: loading ? 'default' : 'pointer',
              backgroundColor: dragActive
                ? 'var(--color-accent-soft)'
                : 'var(--color-surface-subtle)',
              borderColor: dragActive
                ? 'var(--color-accent)'
                : selectedFile
                  ? 'var(--color-success)'
                  : 'var(--color-border-strong)',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*"
              onChange={handleFileSelect}
              multiple={false}
            />

            {!selectedFile ? (
              <div className="space-y-3">
                <div
                  className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--color-surface)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-accent)',
                  }}
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                </div>
                <div>
                  <p className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                    Drop a receipt photo or tap to browse
                  </p>
                  <p className="mt-1 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                    Supports JPG, PNG, WebP up to 10 MB — use Gemini AI or keyless browser Tesseract OCR
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <span
                  className="rounded-full px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--color-success-soft)',
                    color: 'var(--color-success-text)',
                  }}
                >
                  Ready to scan
                </span>
                <p className="text-base font-semibold" style={{ color: 'var(--color-text)' }}>
                  {selectedFile.name}
                </p>
                <p className="font-mono-num text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB — click zone to replace
                </p>
              </div>
            )}
          </div>

          {selectedFile && (
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetUploader}
                disabled={loading}
                className="btn-pill-secondary px-5 py-2.5 text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={processWithOfflineTesseract}
                disabled={loading}
                className="btn-pill-secondary px-5 py-2.5 text-sm disabled:opacity-50"
              >
                Free Offline OCR (Tesseract)
              </button>
              <button
                type="button"
                onClick={processWithGemini}
                disabled={loading}
                className="btn-pill-primary px-7 py-2.5 text-sm disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    <span>{loadingLabel || 'Extracting...'}</span>
                  </>
                ) : (
                  <span>Extract with Gemini AI</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual Entry Starter */}
      {mode === 'manual' && !ocrResults && (
        <div
          className="rounded-2xl border p-8 text-center"
          style={{
            backgroundColor: 'var(--color-surface-subtle)',
            borderColor: 'var(--color-border)',
          }}
        >
          <p className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Start a manual bill
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm" style={{ color: 'var(--color-text-muted)' }}>
            No receipt photo handy? Add items, quantities, taxes, and discounts directly.
          </p>
          <button
            type="button"
            onClick={handleManualBillCreation}
            className="btn-pill-primary mt-5 px-6 py-2.5 text-sm"
          >
            Create Blank Bill
          </button>
        </div>
      )}

      {error && (
        <div
          className="rounded-xl border p-3.5 text-sm"
          style={{
            backgroundColor: 'var(--color-danger-soft)',
            borderColor: 'var(--color-danger)',
            color: 'var(--color-danger-text)',
          }}
        >
          {error}
        </div>
      )}

      {/* Extracted / Editable Items Review */}
      {ocrResults && editableItems.length > 0 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                Review Extracted Bill
              </h3>
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                {ocrResults.mode === 'tesseract-local'
                  ? 'Parsed locally via Tesseract OCR — verify names, prices, and taxes.'
                  : ocrResults.mode === 'gemini-vision'
                    ? 'Extracted via Gemini Vision — verify line items and taxes before assigning.'
                    : 'Edit items, taxes, and metadata below before assigning shares.'}
              </p>
            </div>
            <button
              type="button"
              onClick={resetUploader}
              className="btn-pill-secondary px-4 py-2 text-xs font-semibold"
            >
              Start Over
            </button>
          </div>

          {/* Receipt Metadata & Taxes with quick % GST presets */}
          <div
            className="grid grid-cols-1 gap-3 rounded-2xl border p-4 sm:grid-cols-2 lg:grid-cols-6"
            style={{
              backgroundColor: 'var(--color-surface-subtle)',
              borderColor: 'var(--color-border)',
            }}
          >
            <div className="lg:col-span-2">
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Restaurant / Title
              </label>
              <input
                type="text"
                value={merchantName}
                onChange={(e) => setBillMetadata({ merchantName: e.target.value })}
                placeholder="e.g. Third Wave Coffee"
                className="input-token w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Bill Date
              </label>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillMetadata({ billDate: e.target.value })}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-1">
                <label className="text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  Tax / GST (₹)
                </label>
                <div className="flex gap-1">
                  {[5, 18].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setBillMetadata({
                          taxAmount: Math.round(itemsSubtotal * (pct / 100) * 100) / 100,
                        })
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
                value={taxAmount}
                onChange={(e) => setBillMetadata({ taxAmount: parseFloat(e.target.value) || 0 })}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Fee / Tip (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={serviceCharge + tipAmount}
                onChange={(e) =>
                  setBillMetadata({
                    serviceCharge: parseFloat(e.target.value) || 0,
                    tipAmount: 0,
                  })
                }
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Discount (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountAmount}
                onChange={(e) => setBillMetadata({ discountAmount: parseFloat(e.target.value) || 0 })}
                className="input-token font-mono-num w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Reconciliation Banner */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
            style={{
              backgroundColor:
                receiptDiff !== null && Math.abs(receiptDiff) > 1
                  ? 'var(--color-warning-soft)'
                  : 'var(--color-success-soft)',
              borderColor:
                receiptDiff !== null && Math.abs(receiptDiff) > 1
                  ? 'var(--color-warning)'
                  : 'var(--color-success)',
              color:
                receiptDiff !== null && Math.abs(receiptDiff) > 1
                  ? 'var(--color-warning-text)'
                  : 'var(--color-success-text)',
            }}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Items: <strong className="font-mono-num">{formatCurrency(itemsSubtotal)}</strong>
              </span>
              <span>
                Calculated Total:{' '}
                <strong className="font-mono-num">{formatCurrency(calculatedGrand)}</strong>
              </span>
              {receiptTotal !== null && (
                <span>
                  Printed Receipt Total:{' '}
                  <strong className="font-mono-num">{formatCurrency(receiptTotal)}</strong>
                </span>
              )}
            </div>
            {receiptDiff !== null && Math.abs(receiptDiff) > 1 && (
              <span className="font-mono-num text-xs font-semibold">
                Difference: {receiptDiff > 0 ? '+' : ''}
                {formatCurrency(receiptDiff)} (check item prices or fees)
              </span>
            )}
          </div>

          {/* Side-by-side Receipt Photo + Table */}
          <div
            className={`grid gap-5 ${
              showReceiptPreview && receiptImage
                ? 'lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]'
                : 'grid-cols-1'
            }`}
          >
            {showReceiptPreview && receiptImage && (
              <figure className="surface-card overflow-hidden p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receiptImage}
                  alt="Uploaded receipt preview"
                  className="max-h-[540px] w-full rounded-xl object-contain"
                />
                <figcaption
                  className="mt-2 text-center text-xs"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Original receipt reference
                </figcaption>
              </figure>
            )}

            <EditableItemsTable items={editableItems} onChange={setEditableItems} />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleConfirmItems}
              className="btn-pill-primary px-8 py-3 text-sm"
            >
              Confirm Items &amp; Add People
            </button>
          </div>
        </div>
      )}

      {/* Recent Bills History */}
      {billHistory.length > 0 && !ocrResults && (
        <div className="space-y-3 pt-2">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--color-text-muted)' }}>
            Recent Saved Bills
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {billHistory.slice(0, 6).map((saved) => {
              const total =
                saved.items.reduce((s, i) => s + i.quantity * i.unit_price, 0) +
                saved.taxAmount +
                saved.serviceCharge +
                saved.tipAmount -
                saved.discountAmount;
              return (
                <div
                  key={saved.id}
                  className="surface-card flex flex-col justify-between gap-3 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold" style={{ color: 'var(--color-text)' }}>
                        {saved.merchantName}
                      </p>
                      <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--color-accent)' }}>
                        {formatCurrency(Math.max(0, total))}
                      </span>
                    </div>
                    <p className="mt-1 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      {saved.billDate} • {saved.items.length} items • {saved.people.length} people
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        loadBillFromHistory(saved.id);
                        router.push('/summary');
                      }}
                      className="btn-pill-secondary flex-1 px-3 py-1.5 text-xs"
                    >
                      Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        duplicateBillFromHistory(saved.id);
                        router.push('/assign');
                      }}
                      className="btn-pill-secondary px-3 py-1.5 text-xs"
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBillFromHistory(saved.id)}
                      aria-label={`Delete ${saved.merchantName}`}
                      className="rounded-full p-1.5 text-xs"
                      style={{ color: 'var(--color-danger-text)' }}
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ErrorModal
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title={errorDetails.title}
        message={errorDetails.message}
        errorType={errorDetails.errorType}
        onTryOfflineOcr={selectedFile ? processWithOfflineTesseract : undefined}
        onSwitchManual={() => switchMode('manual')}
      />
    </div>
  );
}
