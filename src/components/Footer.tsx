import Link from 'next/link';

export default function Footer() {
  return (
    <footer
      className="mt-auto border-t"
      style={{
        backgroundColor: 'var(--color-bg-alt)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: 'var(--color-accent-soft)',
                  borderColor: 'var(--color-border-strong)',
                  color: 'var(--color-accent)',
                }}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                  />
                </svg>
              </span>
              <span className="font-display text-lg font-extrabold" style={{ color: 'var(--color-text)' }}>
                FairShare
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
              Itemized receipt scanning and proportional split math built for dinners, flatmates, and group outings — stored locally in your browser.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text)' }}>
                Workflow
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li>
                  <Link href="/" className="whitespace-nowrap hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    Upload Bill
                  </Link>
                </li>
                <li>
                  <Link href="/assign" className="whitespace-nowrap hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    Assign Shares
                  </Link>
                </li>
                <li>
                  <Link href="/summary" className="whitespace-nowrap hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    Split Summary
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text)' }}>
                Features
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li>
                  <Link href="/#features" className="whitespace-nowrap hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    AI Receipt Parsing
                  </Link>
                </li>
                <li>
                  <Link href="/#process" className="whitespace-nowrap hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    Proportional Tax &amp; Tip
                  </Link>
                </li>
                <li>
                  <Link href="/#faq" className="whitespace-nowrap hover:underline" style={{ color: 'var(--color-text-muted)' }}>
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-text)' }}>
                Open Source
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li>
                  <a
                    href="https://github.com/Abhinavmohanan/FairShare"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whitespace-nowrap hover:underline"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Repository
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/Abhinavmohanan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="whitespace-nowrap hover:underline"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Abhinav Mohanan
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div
          className="mt-10 flex flex-col items-start justify-between gap-3 border-t pt-6 text-xs sm:flex-row sm:items-center"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
        >
          <p>FairShare — Built with Next.js, Zustand, and Gemini Vision.</p>
          <p>All bill drafts stay in your browser unless you share a snapshot link.</p>
        </div>
      </div>
    </footer>
  );
}
