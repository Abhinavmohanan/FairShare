import { ExtractedItem, PersonSummary, SettlementTransfer } from '@/types';
import { formatCurrency } from '@/utils';

export interface ExportTextOptions {
  merchantName: string;
  billDate: string;
  items: ExtractedItem[];
  shares: number[][];
  summaries: PersonSummary[];
  settlements: SettlementTransfer[];
  paidByLabel: string | null;
  upiId: string;
  detailed: boolean;
}

export function buildFormattedSummaryText(opts: ExportTextOptions): string {
  const {
    merchantName,
    billDate,
    items,
    shares,
    summaries,
    settlements,
    paidByLabel,
    upiId,
    detailed,
  } = opts;

  const title = merchantName.trim() || 'FairShare Bill Split';
  const dateLabel = billDate || new Date().toISOString().split('T')[0];
  const grandTotal = summaries.reduce((sum, s) => sum + s.finalTotal, 0);

  const lines: string[] = [
    `🧾 *${title}*`,
    `📅 ${dateLabel}  •  Total: *${formatCurrency(grandTotal)}*`,
    '',
  ];

  summaries.forEach((summary, personIndex) => {
    lines.push(`👤 *${summary.person.name}* — *${formatCurrency(summary.finalTotal)}*`);
    if (detailed) {
      items.forEach((item, itemIndex) => {
        const share = shares[itemIndex]?.[personIndex] || 0;
        if (share > 0) {
          const cost = share * item.unit_price;
          const shareStr = Number.isInteger(share) ? String(share) : share.toFixed(2);
          lines.push(`   • ${item.item_name} (${shareStr}x): ${formatCurrency(cost)}`);
        }
      });
      const charges = summary.taxShare + summary.serviceChargeShare + summary.tipShare;
      lines.push(`   • Subtotal: ${formatCurrency(summary.subtotal)}`);
      if (charges > 0) {
        lines.push(`   • Tax/Fees/Tip: ${formatCurrency(charges)}`);
      }
      if (summary.discountShare > 0) {
        lines.push(`   • Discount: -${formatCurrency(summary.discountShare)}`);
      }
      lines.push('');
    }
  });

  if (settlements.length > 0) {
    lines.push(detailed ? '💸 *Settlement*' : '\n💸 *Settlement*');
    if (paidByLabel) {
      lines.push(`   Paid by: ${paidByLabel}`);
    }
    settlements.forEach((tr) => {
      lines.push(`   • ${tr.from.name} → ${tr.to.name}: *${formatCurrency(tr.amount)}*`);
    });
    if (upiId.trim()) {
      lines.push(`   • UPI ID: \`${upiId.trim()}\``);
    }
  }

  return lines.join('\n').trim();
}

export function buildWhatsAppShareUrl(opts: ExportTextOptions): string {
  const message = buildFormattedSummaryText(opts);
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export interface ReceiptCardPayload {
  merchantName: string;
  billDate: string;
  summaries: PersonSummary[];
  settlements: SettlementTransfer[];
  paidByLabel: string | null;
  upiId: string;
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  discountAmount: number;
}

export async function generateReceiptCardPng(payload: ReceiptCardPayload): Promise<void> {
  const {
    merchantName,
    billDate,
    summaries,
    settlements,
    paidByLabel,
    upiId,
    taxAmount,
    serviceCharge,
    tipAmount,
    discountAmount,
  } = payload;

  const width = 920;
  const padding = 56;
  const rowHeight = 56;
  const settlementRows = settlements.length > 0 ? settlements.length * 36 + 70 : 0;
  const height = 340 + summaries.length * rowHeight + settlementRows + 90;

  const canvas = document.createElement('canvas');
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  ctx.fillStyle = '#0b0d1a';
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width - 140, 90, 20, width - 140, 90, 320);
  glow.addColorStop(0, 'rgba(165, 216, 255, 0.16)');
  glow.addColorStop(1, 'rgba(11, 13, 26, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const cardX = 28;
  const cardY = 28;
  const cardW = width - 56;
  const cardH = height - 56;
  ctx.fillStyle = '#121522';
  ctx.strokeStyle = '#222433';
  ctx.lineWidth = 2;
  roundRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.stroke();

  const grandTotal = summaries.reduce((s, p) => s + p.finalTotal, 0);
  const title = merchantName.trim() || 'FairShare Split';
  const dateLabel = billDate || new Date().toISOString().split('T')[0];

  ctx.fillStyle = '#a5d8ff';
  ctx.font = '600 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('FAIRSHARE RECEIPT SUMMARY', padding, cardY + 52);

  ctx.fillStyle = '#faf9fa';
  ctx.font = '700 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(title.slice(0, 30), padding, cardY + 96);

  ctx.fillStyle = '#c9cbd4';
  ctx.font = '400 17px system-ui, -apple-system, sans-serif';
  const metaParts = [dateLabel, `${summaries.length} people`];
  if (paidByLabel) metaParts.push(`Paid by ${paidByLabel.slice(0, 28)}`);
  ctx.fillText(metaParts.join('  •  '), padding, cardY + 128);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#a5d8ff';
  ctx.font = '600 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('GRAND TOTAL', width - padding, cardY + 52);
  ctx.fillStyle = '#faf9fa';
  ctx.font = '700 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatCurrency(grandTotal), width - padding, cardY + 98);
  ctx.textAlign = 'left';

  let y = cardY + 162;
  ctx.strokeStyle = '#222433';
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();

  y += 30;
  ctx.fillStyle = '#c9cbd4';
  ctx.font = '500 15px system-ui, -apple-system, sans-serif';
  const chargesText = `Tax ${formatCurrency(taxAmount)}  •  Fees/Tip ${formatCurrency(serviceCharge + tipAmount)}  •  Discount -${formatCurrency(discountAmount)}`;
  ctx.fillText(chargesText, padding, y);

  y += 28;

  summaries.forEach((s, idx) => {
    const ry = y + idx * rowHeight;
    ctx.fillStyle = idx % 2 === 0 ? '#181c2e' : '#141828';
    roundRect(ctx, padding, ry, width - padding * 2, 46, 12);
    ctx.fill();

    ctx.fillStyle = '#faf9fa';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(s.person.name, padding + 18, ry + 29);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a5d8ff';
    ctx.font = '700 19px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatCurrency(s.finalTotal), width - padding - 18, ry + 29);
    ctx.textAlign = 'left';
  });

  y += summaries.length * rowHeight + 22;

  if (settlements.length > 0) {
    ctx.fillStyle = '#a5d8ff';
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('WHO OWES WHOM', padding, y);
    y += 26;

    settlements.forEach((tr) => {
      ctx.fillStyle = '#e5e5e4';
      ctx.font = '500 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${tr.from.name} owes ${tr.to.name}`, padding, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#faf9fa';
      ctx.font = '700 17px system-ui, -apple-system, sans-serif';
      ctx.fillText(formatCurrency(tr.amount), width - padding, y);
      ctx.textAlign = 'left';
      y += 34;
    });

    if (upiId.trim()) {
      ctx.fillStyle = '#c9cbd4';
      ctx.font = '500 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(`UPI: ${upiId.trim()}`, padding, y + 6);
    }
  }

  ctx.fillStyle = '#8b90a3';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('Split cleanly with FairShare', padding, cardY + cardH - 24);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bill';
  a.href = url;
  a.download = `fairshare-${slug}-${dateLabel}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
