import jsPDF from 'jspdf';
import {
  ExtractedItem,
  PersonSummary,
  SettlementTransfer,
} from '@/types';
import { formatPdfCurrency } from '@/utils';

export interface PdfExportPayload {
  merchantName: string;
  billDate: string;
  items: ExtractedItem[];
  shares: number[][];
  summaries: PersonSummary[];
  settlements: SettlementTransfer[];
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  discountAmount: number;
  upiId: string;
  paidByLabel: string | null;
}

const COLORS = {
  ink: [11, 13, 26] as [number, number, number],
  slate: [34, 36, 51] as [number, number, number],
  muted: [92, 97, 118] as [number, number, number],
  accent: [165, 216, 255] as [number, number, number],
  accentDeep: [3, 105, 161] as [number, number, number],
  paper: [246, 247, 251] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  line: [216, 221, 233] as [number, number, number],
  green: [21, 128, 61] as [number, number, number],
};

export async function generateSplitPdf(payload: PdfExportPayload): Promise<void> {
  const {
    merchantName,
    billDate,
    items,
    shares,
    summaries,
    settlements,
    taxAmount,
    serviceCharge,
    tipAmount,
    discountAmount,
    upiId,
    paidByLabel,
  } = payload;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  const subtotalSum = summaries.reduce((s, p) => s + p.subtotal, 0);
  const grandTotal = summaries.reduce((s, p) => s + p.finalTotal, 0);
  const displayTitle = merchantName.trim() || 'FairShare Bill Split';
  const displayDate = billDate || new Date().toISOString().split('T')[0];

  const ensureSpace = (neededHeight: number, currentY: number): number => {
    if (currentY + neededHeight > pageHeight - 18) {
      pdf.addPage();
      return 18;
    }
    return currentY;
  };

  pdf.setFillColor(...COLORS.ink);
  pdf.rect(0, 0, pageWidth, 38, 'F');
  pdf.setFillColor(...COLORS.accent);
  pdf.rect(0, 38, pageWidth, 1.4, 'F');

  pdf.setTextColor(...COLORS.accent);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('FAIRSHARE · ITEMIZED SPLIT STATEMENT', margin, 12);

  pdf.setTextColor(...COLORS.white);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  const truncatedTitle =
    displayTitle.length > 36 ? `${displayTitle.slice(0, 34)}...` : displayTitle;
  pdf.text(truncatedTitle, margin, 22);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(214, 214, 213);
  const subtitleParts = [`Date: ${displayDate}`, `${summaries.length} people`, `${items.length} items`];
  if (paidByLabel) subtitleParts.push(`Paid by: ${paidByLabel.slice(0, 32)}`);
  pdf.text(subtitleParts.join('  •  '), margin, 30);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...COLORS.accent);
  pdf.text('GRAND TOTAL', pageWidth - margin, 14, { align: 'right' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(...COLORS.white);
  pdf.text(formatPdfCurrency(grandTotal), pageWidth - margin, 24, { align: 'right' });

  let y = 48;

  const metrics = [
    { label: 'Items Subtotal', value: formatPdfCurrency(subtotalSum) },
    { label: 'Tax / GST', value: formatPdfCurrency(taxAmount) },
    { label: 'Service + Tip', value: formatPdfCurrency(serviceCharge + tipAmount) },
    { label: 'Discount', value: discountAmount > 0 ? `-${formatPdfCurrency(discountAmount)}` : formatPdfCurrency(0) },
  ];

  const colW = (contentWidth - 9) / 4;
  metrics.forEach((m, idx) => {
    const x = margin + idx * (colW + 3);
    pdf.setFillColor(...COLORS.paper);
    pdf.setDrawColor(...COLORS.line);
    pdf.roundedRect(x, y, colW, 17, 2, 2, 'FD');

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLORS.muted);
    pdf.text(m.label.toUpperCase(), x + 3.5, y + 6);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLORS.ink);
    pdf.text(m.value, x + 3.5, y + 13);
  });

  y += 25;

  if (settlements.length > 0) {
    const boxHeight = 14 + settlements.length * 6.5 + (upiId ? 6 : 0);
    y = ensureSpace(boxHeight, y);

    pdf.setFillColor(238, 246, 255);
    pdf.setDrawColor(186, 219, 247);
    pdf.roundedRect(margin, y, contentWidth, boxHeight, 2.5, 2.5, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLORS.accentDeep);
    pdf.text('Settlement Instructions', margin + 5, y + 7.5);

    if (upiId) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(`UPI ID: ${upiId}`, pageWidth - margin - 5, y + 7.5, { align: 'right' });
    }

    let sy = y + 14;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...COLORS.ink);
    settlements.forEach((tr) => {
      pdf.text(`•  ${tr.from.name} pays ${tr.to.name}`, margin + 5, sy);
      pdf.setFont('helvetica', 'bold');
      pdf.text(formatPdfCurrency(tr.amount), pageWidth - margin - 5, sy, { align: 'right' });
      pdf.setFont('helvetica', 'normal');
      sy += 6.5;
    });

    y += boxHeight + 8;
  }

  y = ensureSpace(28 + summaries.length * 9, y);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(...COLORS.ink);
  pdf.text('Summary by Person', margin, y);
  y += 5;

  pdf.setFillColor(...COLORS.ink);
  pdf.rect(margin, y, contentWidth, 8.5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...COLORS.white);

  const colPositions = {
    person: margin + 3.5,
    sub: margin + 74,
    tax: margin + 106,
    extras: margin + 138,
    total: pageWidth - margin - 3.5,
  };

  pdf.text('PERSON', colPositions.person, y + 5.7);
  pdf.text('SUBTOTAL', colPositions.sub, y + 5.7, { align: 'right' });
  pdf.text('TAX', colPositions.tax, y + 5.7, { align: 'right' });
  pdf.text('FEE / TIP / DISC', colPositions.extras, y + 5.7, { align: 'right' });
  pdf.text('FINAL TOTAL', colPositions.total, y + 5.7, { align: 'right' });
  y += 8.5;

  summaries.forEach((summary, idx) => {
    y = ensureSpace(9, y);
    if (idx % 2 === 1) {
      pdf.setFillColor(...COLORS.paper);
      pdf.rect(margin, y, contentWidth, 8.5, 'F');
    }
    pdf.setDrawColor(...COLORS.line);
    pdf.line(margin, y + 8.5, pageWidth - margin, y + 8.5);

    const extras = summary.serviceChargeShare + summary.tipShare - summary.discountShare;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...COLORS.ink);
    pdf.text(summary.person.name.slice(0, 24), colPositions.person, y + 5.7);

    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...COLORS.slate);
    pdf.text(formatPdfCurrency(summary.subtotal), colPositions.sub, y + 5.7, { align: 'right' });
    pdf.text(formatPdfCurrency(summary.taxShare), colPositions.tax, y + 5.7, { align: 'right' });
    pdf.text(
      `${extras < 0 ? '-' : ''}${formatPdfCurrency(Math.abs(extras))}`,
      colPositions.extras,
      y + 5.7,
      { align: 'right' }
    );

    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...COLORS.green);
    pdf.text(formatPdfCurrency(summary.finalTotal), colPositions.total, y + 5.7, {
      align: 'right',
    });

    y += 8.5;
  });

  pdf.setFillColor(238, 241, 248);
  pdf.rect(margin, y, contentWidth, 9.5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...COLORS.ink);
  pdf.text('Total', colPositions.person, y + 6.4);
  pdf.text(formatPdfCurrency(subtotalSum), colPositions.sub, y + 6.4, { align: 'right' });
  pdf.text(formatPdfCurrency(taxAmount), colPositions.tax, y + 6.4, { align: 'right' });
  const netExtras = serviceCharge + tipAmount - discountAmount;
  pdf.text(
    `${netExtras < 0 ? '-' : ''}${formatPdfCurrency(Math.abs(netExtras))}`,
    colPositions.extras,
    y + 6.4,
    { align: 'right' }
  );
  pdf.setTextColor(...COLORS.accentDeep);
  pdf.text(formatPdfCurrency(grandTotal), colPositions.total, y + 6.4, { align: 'right' });
  y += 17;

  y = ensureSpace(24, y);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(...COLORS.ink);
  pdf.text('Itemized Breakdown by Person', margin, y);
  y += 6;

  summaries.forEach((summary, personIndex) => {
    const personLines: { name: string; detail: string; cost: string }[] = [];
    items.forEach((item, itemIndex) => {
      const share = shares[itemIndex]?.[personIndex] || 0;
      if (share > 0) {
        const cost = share * item.unit_price;
        personLines.push({
          name: item.item_name,
          detail: `${share.toFixed(2).replace(/\.00$/, '')} x ${formatPdfCurrency(item.unit_price)}`,
          cost: formatPdfCurrency(cost),
        });
      }
    });

    const cardHeight = 14 + Math.max(1, personLines.length) * 5.8 + 8;
    y = ensureSpace(cardHeight, y);

    pdf.setFillColor(...COLORS.white);
    pdf.setDrawColor(...COLORS.line);
    pdf.roundedRect(margin, y, contentWidth, cardHeight, 2, 2, 'FD');

    pdf.setFillColor(...COLORS.paper);
    pdf.rect(margin + 0.3, y + 0.3, contentWidth - 0.6, 9, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...COLORS.ink);
    pdf.text(summary.person.name, margin + 4, y + 6.2);

    pdf.setTextColor(...COLORS.accentDeep);
    pdf.text(`Final: ${formatPdfCurrency(summary.finalTotal)}`, pageWidth - margin - 4, y + 6.2, {
      align: 'right',
    });

    let lineY = y + 14;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    if (personLines.length === 0) {
      pdf.setTextColor(...COLORS.muted);
      pdf.text('No items assigned', margin + 4, lineY);
      lineY += 5.8;
    } else {
      personLines.forEach((line) => {
        pdf.setTextColor(...COLORS.ink);
        pdf.text(`• ${line.name.slice(0, 42)}`, margin + 4, lineY);
        pdf.setTextColor(...COLORS.muted);
        pdf.text(line.detail, pageWidth - margin - 34, lineY, { align: 'right' });
        pdf.setTextColor(...COLORS.ink);
        pdf.text(line.cost, pageWidth - margin - 4, lineY, { align: 'right' });
        lineY += 5.8;
      });
    }

    pdf.setDrawColor(...COLORS.line);
    pdf.line(margin + 4, lineY - 1.5, pageWidth - margin - 4, lineY - 1.5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(...COLORS.muted);
    pdf.text(
      `Subtotal: ${formatPdfCurrency(summary.subtotal)}  |  Tax: ${formatPdfCurrency(summary.taxShare)}  |  Fee/Tip: ${formatPdfCurrency(summary.serviceChargeShare + summary.tipShare)}  |  Discount: -${formatPdfCurrency(summary.discountShare)}`,
      margin + 4,
      lineY + 3.2
    );

    y += cardHeight + 5;
  });

  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    pdf.setPage(p);
    pdf.setDrawColor(...COLORS.line);
    pdf.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...COLORS.muted);
    pdf.text('Generated by FairShare', margin, pageHeight - 7);
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  const safeSlug = displayTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bill';
  pdf.save(`fairshare-${safeSlug}-${displayDate}.pdf`);
}
