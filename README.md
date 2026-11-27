# FairShare

A Next.js 15 application that extracts itemized restaurant bills using Google Gemini Vision or keyless client-side Tesseract.js OCR, splits shared items fairly with remainder-safe math, and exports PDF statements, PNG receipt cards, WhatsApp summaries, interactive claimable links, and UPI QR settlements.

## Features

- **Structured AI & Offline OCR**: Uses `gemini-2.5-flash` via `POST /api/gemini` (extracting merchant name, date, line items, GST/tax, service charge, tip, discounts, and printed grand total) plus a keyless browser-side `tesseract.js` fallback.
- **Manual Entry, Side-by-Side Photo Preview & Reconciliation**: Edit items inline, inspect the compressed receipt photo, apply quick GST/tip `%` presets, and verify against the printed receipt total.
- **4 Split Modes**:
  - **Quick Toggles**: Tap who shared each item with automatic `0.01` remainder distribution.
  - **Ratios (`1x / 2x`)**: Assign weighted shares that auto-balance.
  - **Percentages (`%`)**: Split items by percentage.
  - **Exact Quantities**: Enter raw decimal or integer portions.
- **Single & Multiple Payers + UPI Settlements**: Track one payer or split counter payments across multiple people, calculate minimal settlement transfers, and generate clickable `upi://pay` links + UPI QR codes.
- **Saved Groups & Bill History**: Persist drafts, frequent dining groups, and past bills locally in `localStorage` with one-click duplicate/re-split.
- **Rich Exports & Interactive Claim Links**:
  - Redesigned A4 PDF split statement (`jsPDF`)
  - High-DPI PNG receipt card
  - Compact or itemized WhatsApp & clipboard summaries
  - Zero-login `/summary?share=...` link with **"Claim My Items"** interactive mode
- **Light & Dark Themes**: Token-driven light and dark modes with system preference detection.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Configure Gemini API key in `.env.local` for AI receipt scanning:
   ```env
   GOOGLE_AI_API_KEY=your-gemini-api-key
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).
