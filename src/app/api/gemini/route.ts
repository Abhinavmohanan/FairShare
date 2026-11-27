import { NextRequest, NextResponse } from 'next/server';

interface RawExtractedItem {
  item_name: string;
  quantity: number;
  unit_price: number;
}

interface RawGeminiExtraction {
  merchant_name?: string;
  bill_date?: string;
  items: RawExtractedItem[];
  tax_amount?: number;
  service_charge?: number;
  tip_amount?: number;
  discount_amount?: number;
  receipt_total?: number | null;
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    merchant_name: { type: 'STRING' },
    bill_date: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          item_name: { type: 'STRING' },
          quantity: { type: 'NUMBER' },
          unit_price: { type: 'NUMBER' },
        },
        required: ['item_name', 'quantity', 'unit_price'],
      },
    },
    tax_amount: { type: 'NUMBER' },
    service_charge: { type: 'NUMBER' },
    tip_amount: { type: 'NUMBER' },
    discount_amount: { type: 'NUMBER' },
    receipt_total: { type: 'NUMBER', nullable: true },
  },
  required: ['items'],
};

function sanitizeNonNegativeNumber(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
    return 0;
  }
  return Math.max(0, Math.round(val * 100) / 100);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided', errorType: 'VALIDATION_ERROR' },
        { status: 400 }
      );
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { success: false, error: 'Only image files are allowed', errorType: 'VALIDATION_ERROR' },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: 'File size must be less than 10MB', errorType: 'VALIDATION_ERROR' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GOOGLE_AI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Google AI API key is not configured. Add GOOGLE_AI_API_KEY to your environment variables.',
          errorType: 'MISSING_API_KEY',
        },
        { status: 500 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = file.type;

    const prompt = `
Analyze this receipt/bill image and extract structured bill details and ALL line items.

Return a JSON object with:
- "merchant_name": Restaurant or store name (empty string if not visible)
- "bill_date": Receipt date in YYYY-MM-DD format if visible, otherwise empty string
- "items": Array of ALL food/beverage/product line items with:
  - "item_name": Clear item name
  - "quantity": Numeric quantity (default 1 if omitted)
  - "unit_price": Price per single unit (if the receipt shows line total for qty > 1, divide by quantity to get unit_price)
- "tax_amount": Combined CGST + SGST + VAT + GST/tax amount as a positive number (0 if none)
- "service_charge": Service charge / convenience fee / packaging fee as a positive number (0 if none)
- "tip_amount": Tip / gratuity amount as a positive number (0 if none)
- "discount_amount": Discount / promo / coupon deduction as a positive number (0 if none)
- "receipt_total": Final payable grand total printed on the receipt (null if not visible)

IMPORTANT:
- Extract every single line item; do not put taxes, discounts, subtotals, or grand totals inside "items".
- Use numeric values only (no currency symbols).
`;

    const maxRetries = 3;
    const baseDelay = 1000;
    const maxDelay = 10000;
    let lastError: Error | null = null;
    let response: Response | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        if (attempt > 0 && lastError && !lastError.message.includes('Rate limit exceeded')) {
          const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);

        response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': apiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    {
                      inline_data: {
                        mime_type: mimeType,
                        data: base64Data,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                topK: 1,
                topP: 1,
                maxOutputTokens: 4096,
                responseMimeType: 'application/json',
                responseSchema: RESPONSE_SCHEMA,
              },
            }),
            signal: controller.signal,
          }
        );

        clearTimeout(timeoutId);

        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          const waitTime = retryAfter ? parseInt(retryAfter, 10) * 1000 : 2000;
          lastError = new Error(`Rate limit exceeded (attempt ${attempt + 1}/${maxRetries})`);
          if (attempt < maxRetries - 1) {
            await new Promise((resolve) => setTimeout(resolve, waitTime));
            continue;
          }
        }

        if (response.ok) {
          break;
        }

        const errorBody = await response.text();
        throw new Error(`Gemini API request failed (${response.status}): ${errorBody}`);
      } catch (error) {
        lastError = error as Error;
        if (error instanceof Error && error.name === 'AbortError') {
          if (attempt === maxRetries - 1) {
            throw new Error('Request timed out after multiple attempts. Please try again.');
          }
          continue;
        }
        if (attempt < maxRetries - 1 && error instanceof TypeError) {
          continue;
        }
        throw error;
      }
    }

    if (!response || !response.ok) {
      if (response?.status === 429) {
        throw new Error('RATE_LIMIT_EXCEEDED: API rate limit exceeded. Please wait and try again.');
      }
      throw lastError || new Error('Failed to get response from Gemini API');
    }

    const result = await response.json();
    const candidate = result.candidates?.[0];
    const generatedText: string | undefined = candidate?.content?.parts?.[0]?.text;

    if (!generatedText) {
      throw new Error('No response returned from Gemini');
    }

    let parsed: RawGeminiExtraction | RawExtractedItem[];
    try {
      parsed = JSON.parse(generatedText);
    } catch {
      const objMatch = generatedText.match(/\{[\s\S]*\}/);
      const arrMatch = generatedText.match(/\[[\s\S]*\]/);
      if (objMatch) {
        parsed = JSON.parse(objMatch[0]);
      } else if (arrMatch) {
        parsed = JSON.parse(arrMatch[0]);
      } else {
        throw new Error('Could not parse structured JSON from Gemini response.');
      }
    }

    const rawItems: RawExtractedItem[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.items)
        ? parsed.items
        : [];

    const validItems = rawItems.filter((item) => {
      const hasName = typeof item.item_name === 'string' && item.item_name.trim().length > 0;
      const hasQuantity =
        typeof item.quantity === 'number' && !Number.isNaN(item.quantity) && item.quantity > 0;
      const hasPrice =
        typeof item.unit_price === 'number' && !Number.isNaN(item.unit_price) && item.unit_price >= 0;
      return hasName && hasQuantity && hasPrice;
    });

    if (validItems.length === 0) {
      throw new Error('No valid line items could be extracted from the image. Please try a clearer photo or manual entry.');
    }

    const metaSource: RawGeminiExtraction = Array.isArray(parsed) ? { items: rawItems } : parsed;
    const totalAmount = validItems.reduce(
      (total, item) => total + item.quantity * item.unit_price,
      0
    );

    const receiptTotalRaw = metaSource.receipt_total;
    const receiptTotal =
      typeof receiptTotalRaw === 'number' && !Number.isNaN(receiptTotalRaw) && receiptTotalRaw > 0
        ? Math.round(receiptTotalRaw * 100) / 100
        : null;

    return NextResponse.json({
      success: true,
      data: {
        items: validItems.map((item) => ({
          description: item.item_name.trim(),
          quantity: Math.round(item.quantity * 100) / 100,
          unitPrice: Math.round(item.unit_price * 100) / 100,
        })),
        totalAmount: Math.round(totalAmount * 100) / 100,
        fileName: file.name,
        processedAt: new Date().toISOString(),
        mode: 'gemini-vision',
        metadata: {
          merchantName: typeof metaSource.merchant_name === 'string' ? metaSource.merchant_name.trim() : '',
          billDate: typeof metaSource.bill_date === 'string' ? metaSource.bill_date.trim() : '',
          taxAmount: sanitizeNonNegativeNumber(metaSource.tax_amount),
          serviceCharge: sanitizeNonNegativeNumber(metaSource.service_charge),
          tipAmount: sanitizeNonNegativeNumber(metaSource.tip_amount),
          discountAmount: sanitizeNonNegativeNumber(metaSource.discount_amount),
          receiptTotal,
        },
      },
    });
  } catch (error) {
    console.error('Gemini processing failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process image with Gemini AI',
        errorType: 'GEMINI_PROCESSING_ERROR',
      },
      { status: 500 }
    );
  }
}
