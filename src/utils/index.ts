import {
  DiscountSplitMode,
  ExtractedItem,
  PayerMode,
  Person,
  PersonSummary,
  RoundingStep,
  SettlementTransfer,
  ShareSnapshot,
  TipSplitMode,
} from '@/types';

/**
 * Distributes a quantity across weights while keeping 2-decimal precision
 * and ensuring the distributed shares sum exactly to the rounded quantity.
 */
export function distributeQuantityByWeights(quantity: number, weights: number[]): number[] {
  const totalWeight = weights.reduce((sum, w) => sum + (w > 0 ? w : 0), 0);
  if (totalWeight <= 0 || weights.length === 0) {
    return weights.map(() => 0);
  }

  const targetUnits = Math.round(quantity * 100);
  const rawUnits = weights.map((w) => (w > 0 ? (w / totalWeight) * targetUnits : 0));
  const floored = rawUnits.map((u) => Math.floor(u));
  let remainder = targetUnits - floored.reduce((s, u) => s + u, 0);

  const order = rawUnits
    .map((u, idx) => ({ idx, frac: u - floored[idx], weight: weights[idx] }))
    .filter((entry) => entry.weight > 0)
    .sort((a, b) => b.frac - a.frac);

  let ptr = 0;
  while (remainder > 0 && order.length > 0) {
    floored[order[ptr % order.length].idx] += 1;
    remainder -= 1;
    ptr += 1;
  }

  return floored.map((u) => u / 100);
}

export function calculateSplit(
  items: ExtractedItem[],
  shares: number[][],
  people: Person[]
): number[] {
  return people.map((_, personIndex) => {
    return items.reduce((total, item, itemIndex) => {
      const personShare = shares[itemIndex]?.[personIndex] || 0;
      return total + personShare * item.unit_price;
    }, 0);
  });
}

export interface SummaryCalculationOptions {
  taxAmount: number;
  serviceCharge?: number;
  tipAmount?: number;
  discountAmount?: number;
  discountSplitMode?: DiscountSplitMode;
  discountParticipantIds?: string[];
  tipSplitMode?: TipSplitMode;
  roundToNearest?: RoundingStep;
}

export function calculatePersonSummaries(
  items: ExtractedItem[],
  shares: number[][],
  people: Person[],
  optionsOrTax: number | SummaryCalculationOptions
): PersonSummary[] {
  const opts: SummaryCalculationOptions =
    typeof optionsOrTax === 'number' ? { taxAmount: optionsOrTax } : optionsOrTax;

  const taxAmount = Math.max(0, opts.taxAmount || 0);
  const serviceCharge = Math.max(0, opts.serviceCharge || 0);
  const tipAmount = Math.max(0, opts.tipAmount || 0);
  const discountAmount = Math.max(0, opts.discountAmount || 0);
  const discountSplitMode: DiscountSplitMode = opts.discountSplitMode || 'proportional';
  const tipSplitMode: TipSplitMode = opts.tipSplitMode || 'proportional';
  const roundToNearest: RoundingStep = opts.roundToNearest || 0;

  const subtotals = calculateSplit(items, shares, people);
  const totalSubtotal = subtotals.reduce((sum, subtotal) => sum + subtotal, 0);
  const activePeopleCount = subtotals.filter((s) => s > 0).length || people.length;

  const selectedIds =
    opts.discountParticipantIds && opts.discountParticipantIds.length > 0
      ? new Set(opts.discountParticipantIds)
      : null;

  const discountEligibleIndices = people
    .map((p, idx) => ({ p, idx, sub: subtotals[idx] || 0 }))
    .filter(({ p, sub }) =>
      selectedIds ? selectedIds.has(p.id) : sub > 0 || totalSubtotal === 0
    );

  const discountEligibleSubtotal = discountEligibleIndices.reduce((s, e) => s + e.sub, 0);
  const discountEligibleCount = discountEligibleIndices.length;

  return people.map((person, index) => {
    const subtotal = subtotals[index] || 0;
    const ratio = totalSubtotal > 0 ? subtotal / totalSubtotal : 0;

    const isDiscountEligible = selectedIds
      ? selectedIds.has(person.id)
      : subtotal > 0 || totalSubtotal === 0;

    let discountShare = 0;
    if (discountAmount > 0 && isDiscountEligible && discountEligibleCount > 0) {
      if (discountSplitMode === 'equal') {
        discountShare = discountAmount / discountEligibleCount;
      } else {
        discountShare =
          discountEligibleSubtotal > 0
            ? (subtotal / discountEligibleSubtotal) * discountAmount
            : discountAmount / discountEligibleCount;
      }
    }

    const taxShare = ratio * taxAmount;
    const serviceChargeShare = ratio * serviceCharge;
    const tipShare =
      tipSplitMode === 'equal'
        ? activePeopleCount > 0 && (subtotal > 0 || totalSubtotal === 0)
          ? tipAmount / activePeopleCount
          : 0
        : ratio * tipAmount;

    const rawTotal = Math.max(
      0,
      subtotal - discountShare + taxShare + serviceChargeShare + tipShare
    );

    const finalTotal =
      roundToNearest > 0 ? Math.round(rawTotal / roundToNearest) * roundToNearest : rawTotal;

    return {
      person,
      subtotal,
      discountShare,
      taxShare,
      serviceChargeShare,
      tipShare,
      rawTotal,
      finalTotal,
    };
  });
}

/**
 * Calculates minimal transfers to settle the bill for either a single payer
 * or multiple counter payers using greedy creditor-debtor matching.
 */
export function calculateSettlements(
  summaries: PersonSummary[],
  paidByPersonId: string | null,
  payerMode: PayerMode = 'single',
  payerAmounts: Record<string, number> = {}
): SettlementTransfer[] {
  if (payerMode === 'single') {
    if (!paidByPersonId) return [];
    const payer = summaries.find((s) => s.person.id === paidByPersonId)?.person;
    if (!payer) return [];

    return summaries
      .filter((s) => s.person.id !== paidByPersonId && s.finalTotal > 0.005)
      .map((s) => ({
        from: s.person,
        to: payer,
        amount: Math.round(s.finalTotal * 100) / 100,
      }));
  }

  // Multi-payer mode: net = paid - owed
  const debtors: { person: Person; remaining: number }[] = [];
  const creditors: { person: Person; remaining: number }[] = [];

  for (const s of summaries) {
    const paid = Math.max(0, payerAmounts[s.person.id] || 0);
    const net = Math.round((paid - s.finalTotal) * 100) / 100;
    if (net < -0.005) {
      debtors.push({ person: s.person, remaining: Math.abs(net) });
    } else if (net > 0.005) {
      creditors.push({ person: s.person, remaining: net });
    }
  }

  debtors.sort((a, b) => b.remaining - a.remaining);
  creditors.sort((a, b) => b.remaining - a.remaining);

  const transfers: SettlementTransfer[] = [];
  let di = 0;
  let ci = 0;

  while (di < debtors.length && ci < creditors.length) {
    const debtor = debtors[di];
    const creditor = creditors[ci];
    const amount = Math.round(Math.min(debtor.remaining, creditor.remaining) * 100) / 100;

    if (amount > 0.005) {
      transfers.push({ from: debtor.person, to: creditor.person, amount });
    }

    debtor.remaining = Math.round((debtor.remaining - amount) * 100) / 100;
    creditor.remaining = Math.round((creditor.remaining - amount) * 100) / 100;

    if (debtor.remaining <= 0.005) di += 1;
    if (creditor.remaining <= 0.005) ci += 1;
  }

  return transfers;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPdfCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildUpiUri(upiId: string, payeeName: string, amount: number, note: string): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim() || 'FairShare',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note.slice(0, 50),
  });
  return `upi://pay?${params.toString()}`;
}

export function validateFileType(file: File): boolean {
  return file.type.startsWith('image/');
}

export function validateFileSize(file: File, maxSizeMB: number = 10): boolean {
  return file.size <= maxSizeMB * 1024 * 1024;
}

/**
 * Compresses large receipt photos client-side while keeping text sharp for OCR.
 */
export async function compressReceiptImage(
  file: File,
  maxDimension: number = 1800,
  quality: number = 0.85
): Promise<{ file: File; previewDataUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { file, previewDataUrl: dataUrl };
  }

  ctx.drawImage(img, 0, 0, width, height);

  const previewMax = 900;
  const previewScale = Math.min(1, previewMax / Math.max(img.width, img.height));
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = Math.round(img.width * previewScale);
  previewCanvas.height = Math.round(img.height * previewScale);
  const previewCtx = previewCanvas.getContext('2d');
  previewCtx?.drawImage(img, 0, 0, previewCanvas.width, previewCanvas.height);
  const previewDataUrl = previewCanvas.toDataURL('image/jpeg', 0.68);

  if (file.size <= 1.2 * 1024 * 1024 && scale === 1) {
    return { file, previewDataUrl };
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality)
  );
  if (!blob) {
    return { file, previewDataUrl };
  }

  const compressedName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  const compressedFile = new File([blob], compressedName, { type: 'image/jpeg' });
  return { file: compressedFile, previewDataUrl };
}

export function encodeShareSnapshot(snapshot: ShareSnapshot): string {
  const json = JSON.stringify(snapshot);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareSnapshot(token: string): ShareSnapshot | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.people)) {
      return null;
    }
    return parsed as ShareSnapshot;
  } catch {
    return null;
  }
}
