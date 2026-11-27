'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BillUploader from '@/components/BillUploader';

const FAQS = [
  {
    q: 'How does FairShare split shared items like appetizers or pitchers?',
    a: 'Tap the people who shared any item in Quick Toggles and FairShare divides the quantity across them evenly—distributing any leftover 0.01 rounding unit cleanly so unassigned quantities always hit 0.00.',
  },
  {
    q: 'Does Gemini extract taxes, service charges, and discounts automatically?',
    a: 'Yes. The scanner extracts line items alongside restaurant name, date, GST/tax, service charge, tip, discount, and the printed grand total so you can verify everything matches before splitting.',
  },
  {
    q: 'Can I use FairShare without configuring a Gemini API key?',
    a: 'Yes. Switch to Manual Entry in the workspace below to build any bill by hand, assign shares, apply taxes or discounts, and export PDF, PNG, WhatsApp, or UPI settlements.',
  },
  {
    q: 'Where is my bill data stored?',
    a: 'Active drafts, saved dining groups, and bill history are stored locally in your browser via localStorage. Nothing is persisted on a remote database unless you explicitly generate a shareable link.',
  },
  {
    q: 'Why does PDF export look clean on mobile and desktop?',
    a: 'FairShare renders a structured A4 statement with tabular rupee formatting (Rs.), settlement instructions, and per-person itemized cards that never break mid-card across pages.',
  },
  {
    q: 'How do UPI payment links and QR codes work?',
    a: 'Select who paid the bill and enter their UPI ID on the Summary page. FairShare computes net transfers and generates scannable UPI QR codes and direct upi://pay links for each friend.',
  },
];

export default function Home() {
  const router = useRouter();
  const [uploaderKey, setUploaderKey] = useState(0);
  const [uploaderMode, setUploaderMode] = useState<'upload' | 'manual'>('upload');
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  const jumpToWorkspace = (mode: 'upload' | 'manual') => {
    setUploaderMode(mode);
    setUploaderKey((k) => k + 1);
    const el = document.getElementById('workspace');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  return (
    <div>
      {/* 1. Hero — Split text + authentic product preview on alternate ground */}
      <section
        className="border-b py-16 sm:py-24"
        style={{
          backgroundColor: 'var(--color-bg-alt)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h1
              className="font-display text-[40px] font-bold leading-[1.08] tracking-tight sm:text-[56px]"
              style={{ color: 'var(--color-text)' }}
            >
              Split every receipt down to the last item.
            </h1>
            <p
              className="mt-5 max-w-xl text-base leading-relaxed sm:text-lg"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              Upload a restaurant bill, toggle who shared what without decimal guesswork, apportion GST and tip fairly, and export crisp PDF statements or UPI settlements.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => jumpToWorkspace('upload')}
                className="btn-pill-primary px-6 py-3 text-sm"
              >
                Scan a Receipt
              </button>
              <button
                type="button"
                onClick={() => jumpToWorkspace('manual')}
                className="btn-pill-secondary px-6 py-3 text-sm"
              >
                Enter Items Manually
              </button>
            </div>

            <div
              className="mt-10 grid grid-cols-3 gap-4 border-t pt-6"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div>
                <p className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                  Gemini Vision
                </p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  Items, tax &amp; discounts
                </p>
              </div>
              <div>
                <p className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                  Exact Math
                </p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  Zero 0.01 rounding locks
                </p>
              </div>
              <div>
                <p className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                  4 Exports
                </p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  PDF, PNG, WhatsApp, Link
                </p>
              </div>
            </div>
          </div>

          {/* Authentic Product Preview with Ice-Blue Glow (no fake browser chrome) */}
          <div className="relative lg:col-span-6">
            <div className="hero-glow pointer-events-none absolute -inset-6 rounded-3xl" aria-hidden="true" />
            <div className="surface-raised relative overflow-hidden p-5 sm:p-6">
              <div
                className="flex items-center justify-between border-b pb-4"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-accent)' }}>
                    Sample Split Breakdown
                  </p>
                  <p className="font-display mt-0.5 text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                    Bistro Courtyard
                  </p>
                </div>
                <span className="font-mono-num text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                  ₹2,205.00
                </span>
              </div>

              <div className="mt-4 space-y-2.5 text-sm">
                {[
                  { item: 'Wood-Fired Margherita (1/3 each)', shared: 'Aarav, Diya, Kabir', price: '₹680.00' },
                  { item: 'Truffle Fries', shared: 'Diya, Kabir', price: '₹390.00' },
                  { item: 'Iced Pour Over × 2', shared: 'Aarav, Diya', price: '₹520.00' },
                  { item: 'Pasta Arrabbiata', shared: 'Kabir', price: '₹510.00' },
                ].map((row) => (
                  <div
                    key={row.item}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      borderColor: 'var(--color-border)',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium" style={{ color: 'var(--color-text)' }}>
                        {row.item}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                        {row.shared}
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 font-semibold" style={{ color: 'var(--color-text)' }}>
                      {row.price}
                    </span>
                  </div>
                ))}
              </div>

              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--color-accent-soft)',
                  borderColor: 'var(--color-border-strong)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <span>GST (5%) ₹105.00 split proportionally</span>
                <span className="font-mono-num font-bold" style={{ color: 'var(--color-accent)' }}>
                  Diya &amp; Kabir owe Aarav
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Bill Uploader Workspace */}
      <section id="workspace" className="py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>
              Start your split
            </h2>
            <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--color-text-muted)' }}>
              Upload a photo of your bill or start manually. Your draft saves automatically in your browser.
            </p>
          </div>

          <div className="surface-card p-5 sm:p-8">
            <BillUploader
              key={uploaderKey}
              initialMode={uploaderMode}
              onSuccess={() => router.push('/assign')}
              onError={(err) => console.error('Upload error:', err)}
            />
          </div>
        </div>
      </section>

      {/* 3. Features — Alternating rows */}
      <section
        id="features"
        className="border-y py-16 sm:py-24"
        style={{
          backgroundColor: 'var(--color-bg-alt)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="mx-auto max-w-[1200px] space-y-16 px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
                Receipt reading that captures taxes and discounts too
              </h2>
              <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--color-text-secondary)' }}>
                Instead of forcing you to squint at the paper bill again on the final screen, FairShare extracts merchant name, date, GST, service charge, tip, discounts, and the printed total in one pass—then flags any mismatch.
              </p>
            </div>
            <div className="surface-card p-5 lg:col-span-6">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border p-3.5" style={{ backgroundColor: 'var(--color-surface-subtle)', borderColor: 'var(--color-border)' }}>
                  <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Calculated Total</p>
                  <p className="font-mono-num mt-1 text-lg font-bold" style={{ color: 'var(--color-text)' }}>₹1,845.00</p>
                </div>
                <div className="rounded-xl border p-3.5" style={{ backgroundColor: 'var(--color-surface-subtle)', borderColor: 'var(--color-border)' }}>
                  <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Printed Receipt</p>
                  <p className="font-mono-num mt-1 text-lg font-bold" style={{ color: 'var(--color-accent)' }}>₹1,845.00</p>
                </div>
              </div>
              <p className="mt-3 text-xs font-medium" style={{ color: 'var(--color-success-text)' }}>
                Reconciled cleanly against printed bill total
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="surface-card order-2 p-5 lg:order-1 lg:col-span-6">
              <div className="flex flex-wrap gap-2">
                {['Ananya (0.34)', 'Vikram (0.33)', 'Meera (0.33)'].map((chip) => (
                  <span
                    key={chip}
                    className="font-mono-num rounded-full px-3.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--color-btn-primary-bg)',
                      color: 'var(--color-btn-primary-text)',
                    }}
                  >
                    {chip}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                3-way split of 1 shared dish distributes the 0.01 remainder automatically—no manual math required.
              </p>
            </div>
            <div className="order-1 lg:order-2 lg:col-span-6">
              <h2 className="font-display text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
                Tap-to-split shares without decimal headaches
              </h2>
              <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--color-text-secondary)' }}>
                Toggle who shared each plate with one tap, split the whole bill equally in one click, or switch to exact quantities when someone had two drinks instead of one. Save frequent dining crews as reusable presets.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold sm:text-3xl" style={{ color: 'var(--color-text)' }}>
                Exports built for real group chats and UPI
              </h2>
              <p className="mt-3 text-sm leading-relaxed sm:text-base" style={{ color: 'var(--color-text-secondary)' }}>
                Download an editorial A4 PDF statement, a dark-mode PNG receipt card for WhatsApp, an itemized text breakdown, or a read-only link—complete with scannable UPI QR codes for whoever paid.
              </p>
            </div>
            <div className="surface-card grid grid-cols-2 gap-3 p-5 lg:col-span-6">
              {['PDF Statement', 'PNG Receipt Card', 'WhatsApp Breakdown', 'UPI QR & Link'].map((label) => (
                <div
                  key={label}
                  className="rounded-xl border px-3.5 py-3 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--color-surface-subtle)',
                    borderColor: 'var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Process — Connected 3 steps */}
      <section id="process" className="py-16 sm:py-24">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>
            Three steps from photo to settled
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Upload or enter',
                desc: 'Drop a receipt photo for Gemini extraction or start a manual table. Edit any line item, tax, or discount inline.',
              },
              {
                num: '02',
                title: 'Add people & tap shares',
                desc: 'Load a saved group or type names, pick who paid, and toggle who shared each dish.',
              },
              {
                num: '03',
                title: 'Export & settle',
                desc: 'Review net transfers, scan UPI QR codes, and export a PDF statement, PNG card, WhatsApp summary, or shareable URL.',
              },
            ].map((step) => (
              <div key={step.num} className="surface-card p-6">
                <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--color-accent)' }}>
                  {step.num}
                </span>
                <h3 className="font-display mt-3 text-xl font-bold" style={{ color: 'var(--color-text)' }}>
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FAQ — Expandable accordion on alternate ground */}
      <section
        id="faq"
        className="border-t py-16 sm:py-24"
        style={{
          backgroundColor: 'var(--color-bg-alt)',
          borderColor: 'var(--color-border)',
        }}
      >
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>
            Frequently asked questions
          </h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIndices.includes(idx);
              return (
                <div key={item.q} className="surface-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-sm font-semibold sm:text-base" style={{ color: 'var(--color-text)' }}>
                      {item.q}
                    </span>
                    <span
                      className="font-mono-num shrink-0 text-lg leading-none"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div
                      className="border-t px-5 py-4 text-sm leading-relaxed"
                      style={{
                        borderColor: 'var(--color-border)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Closing — Inverted full-width banner */}
      <section
        className="py-16 sm:py-20"
        style={{
          backgroundColor: 'var(--color-inverse-bg)',
          color: 'var(--color-inverse-text)',
        }}
      >
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-display text-2xl font-bold sm:text-4xl">
              Ready to split tonight&apos;s bill?
            </h2>
            <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--color-inverse-muted)' }}>
              Scan a receipt or enter items manually in seconds.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => jumpToWorkspace('upload')}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-full px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--color-inverse-btn-bg)',
                color: 'var(--color-inverse-btn-text)',
              }}
            >
              Scan a Receipt
            </button>
            <button
              type="button"
              onClick={() => jumpToWorkspace('manual')}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-full border px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-80"
              style={{
                borderColor: 'var(--color-inverse-muted)',
                color: 'var(--color-inverse-text)',
              }}
            >
              Manual Entry
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
