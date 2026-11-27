'use client';

import { createWorker } from 'tesseract.js';
import { BillMetadata, OcrItem, OcrResponse } from '@/types';

const SKIP_LINE_RE =
  /\b(invoice|bill\s*no|order\s*no|table\s*no|gstin|fssai|cashier|server|date|time|tel|phone|thank\s*you|visit\s*again|subtotal|sub\s*total|net\s*amount|round\s*off|change|cash|upi|card)\b/i;

const TAX_LINE_RE = /\b(cgst|sgst|igst|gst|vat|tax)\b/i;
const SERVICE_LINE_RE = /\b(service\s*charge|delivery|packaging|packing|convenience)\b/i;
const TIP_LINE_RE = /\b(tip|gratuity)\b/i;
const DISCOUNT_LINE_RE = /\b(discount|promo|coupon|savings|offer)\b/i;
const TOTAL_LINE_RE = /\b(grand\s*total|total\s*payable|net\s*payable|amount\s*payable|total)\b/i;

function extractTrailingAmount(line: string): { textWithoutAmount: string; amount: number | null } {
  const match = line.match(/(?:₹|rs\.?|inr)?\s*(-?\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?)\s*$/i);
  if (!match) return { textWithoutAmount: line, amount: null };
  const rawNum = parseFloat(match[1].replace(/,/g, ''));
  if (Number.isNaN(rawNum)) return { textWithoutAmount: line, amount: null };
  return {
    textWithoutAmount: line.slice(0, match.index).trim(),
    amount: Math.abs(rawNum),
  };
}

export function parseReceiptText(rawText: string, fileName: string): OcrResponse {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1);

  const items: OcrItem[] = [];
  let taxAmount = 0;
  let serviceCharge = 0;
  let tipAmount = 0;
  let discountAmount = 0;
  let receiptTotal: number | null = null;
  let merchantName = '';

  // Heuristic: first clean alphabetic line before numbers is often merchant name
  for (const line of lines.slice(0, 4)) {
    if (/^[a-zA-Z][a-zA-Z\s&'.-]{2,40}$/.test(line) && !SKIP_LINE_RE.test(line)) {
      merchantName = line;
      break;
    }
  }

  for (const line of lines) {
    const { textWithoutAmount, amount } = extractTrailingAmount(line);
    if (amount === null || amount > 50000) continue;

    if (TAX_LINE_RE.test(line)) {
      taxAmount = Math.round((taxAmount + amount) * 100) / 100;
      continue;
    }
    if (SERVICE_LINE_RE.test(line)) {
      serviceCharge = Math.round((serviceCharge + amount) * 100) / 100;
      continue;
    }
    if (TIP_LINE_RE.test(line)) {
      tipAmount = Math.round((tipAmount + amount) * 100) / 100;
      continue;
    }
    if (DISCOUNT_LINE_RE.test(line)) {
      discountAmount = Math.round((discountAmount + amount) * 100) / 100;
      continue;
    }
    if (TOTAL_LINE_RE.test(line)) {
      if (receiptTotal === null || amount > receiptTotal) {
        receiptTotal = amount;
      }
      continue;
    }
    if (SKIP_LINE_RE.test(line)) {
      continue;
    }

    // Try detecting quantity like "2 x Masala Dosa" or "Masala Dosa 2 180.00"
    let description = textWithoutAmount;
    let quantity = 1;
    let unitPrice = amount;

    const leadingQtyMatch = description.match(/^(\d+(?:\.\d+)?)\s*[xX×*]?\s+(.+)$/);
    const trailingQtyMatch = description.match(/^(.+?)\s+(\d+(?:\.\d+)?)(?:\s+[₹Rs.\d,]+)?$/i);

    if (leadingQtyMatch) {
      const q = parseFloat(leadingQtyMatch[1]);
      if (q > 0 && q <= 50) {
        quantity = q;
        description = leadingQtyMatch[2].trim();
        unitPrice = Math.round((amount / quantity) * 100) / 100;
      }
    } else if (trailingQtyMatch) {
      const q = parseFloat(trailingQtyMatch[2]);
      if (q > 0 && q <= 50 && trailingQtyMatch[1].length >= 2) {
        quantity = q;
        description = trailingQtyMatch[1].trim();
        unitPrice = Math.round((amount / quantity) * 100) / 100;
      }
    }

    description = description.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9)]+$/g, '').trim();
    if (description.length >= 2 && /[a-zA-Z]/.test(description) && unitPrice >= 0) {
      items.push({
        description,
        quantity,
        unitPrice,
      });
    }
  }

  const totalAmount = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const metadata: BillMetadata = {
    merchantName,
    billDate: new Date().toISOString().split('T')[0],
    taxAmount,
    serviceCharge,
    tipAmount,
    discountAmount,
    receiptTotal,
  };

  return {
    items,
    totalAmount: Math.round(totalAmount * 100) / 100,
    fileName,
    processedAt: new Date().toISOString(),
    mode: 'tesseract-local',
    metadata,
  };
}

export async function runLocalTesseractOcr(
  file: File,
  onProgress?: (pct: number) => void
): Promise<OcrResponse> {
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    const parsed = parseReceiptText(text, file.name);
    if (parsed.items.length === 0) {
      throw new Error(
        'Offline OCR could not detect clear item rows from this photo. Try a sharper image or Manual Entry.'
      );
    }
    return parsed;
  } finally {
    await worker.terminate();
  }
}
