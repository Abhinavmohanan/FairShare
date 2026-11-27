export interface ExtractedItem {
  item_name: string;
  quantity: number;
  unit_price: number;
}

export interface OcrItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface BillMetadata {
  merchantName: string;
  billDate: string;
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  discountAmount: number;
  receiptTotal: number | null;
}

export interface OcrResponse {
  items: OcrItem[];
  totalAmount: number;
  fileName: string;
  processedAt: string;
  mode?: 'gemini-vision' | 'tesseract-local' | 'manual';
  metadata?: BillMetadata;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  errorType?: 'MISSING_API_KEY' | 'GEMINI_PROCESSING_ERROR' | 'NETWORK_ERROR' | 'VALIDATION_ERROR';
}

export interface ApiSuccessResponse {
  success: true;
  data: OcrResponse;
}

export interface Person {
  id: string;
  name: string;
}

export interface SavedGroup {
  id: string;
  name: string;
  memberNames: string[];
  createdAt: string;
}

export type TipSplitMode = 'proportional' | 'equal';
export type DiscountSplitMode = 'proportional' | 'equal';
export type PayerMode = 'single' | 'multi';
export type RoundingStep = 0 | 1 | 5 | 10;

export interface SavedBill {
  id: string;
  merchantName: string;
  billDate: string;
  savedAt: string;
  items: ExtractedItem[];
  people: Person[];
  shares: number[][];
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  discountAmount: number;
  discountSplitMode?: DiscountSplitMode;
  discountParticipantIds?: string[];
  receiptTotal: number | null;
  tipSplitMode: TipSplitMode;
  payerMode: PayerMode;
  paidByPersonId: string | null;
  payerAmounts: Record<string, number>;
  upiId: string;
  roundToNearest: RoundingStep;
}

export interface ShareSnapshot {
  merchantName: string;
  billDate: string;
  items: ExtractedItem[];
  people: Person[];
  shares: number[][];
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  discountAmount: number;
  discountSplitMode?: DiscountSplitMode;
  discountParticipantIds?: string[];
  receiptTotal: number | null;
  tipSplitMode: TipSplitMode;
  payerMode?: PayerMode;
  paidByPersonId: string | null;
  payerAmounts?: Record<string, number>;
  upiId: string;
  roundToNearest: RoundingStep;
}

export interface PersonSummary {
  person: Person;
  subtotal: number;
  discountShare: number;
  taxShare: number;
  serviceChargeShare: number;
  tipShare: number;
  rawTotal: number;
  finalTotal: number;
}

export interface SettlementTransfer {
  from: Person;
  to: Person;
  amount: number;
}
