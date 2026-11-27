'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from './ThemeProvider';
import { useBillStore } from '@/store/billStore';

export default function Navigation() {
  const pathname = usePathname();
  const { resolved, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const { items, people } = useBillStore();

  const navLinks = [
    { href: '/', label: 'Splitter' },
    { href: '/assign', label: 'Assign', badge: items.length > 0 ? `${items.length}` : undefined },
    { href: '/summary', label: 'Summary', badge: people.length > 0 ? `${people.length}` : undefined },
    { href: '/#faq', label: 'FAQ' },
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-bg) 86%, transparent)',
        borderColor: 'var(--color-border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
          onClick={() => setMenuOpen(false)}
        >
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
          <span
            className="font-display text-lg font-extrabold tracking-tight"
            style={{ color: 'var(--color-text)' }}
          >
            FairShare
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navLinks.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--color-accent-soft)' : 'transparent',
                  color: active ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                }}
              >
                <span>{link.label}</span>
                {link.badge && (
                  <span
                    className="font-mono-num rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none"
                    style={{
                      backgroundColor: 'var(--color-surface-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggle}
            aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`}
            className="btn-pill-secondary h-9 w-9 p-0 text-sm"
            title={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`}
          >
            {resolved === 'dark' ? (
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                />
              </svg>
            )}
          </button>

          <Link
            href="/#workspace"
            className="btn-pill-primary hidden px-4 py-2 text-xs sm:inline-flex"
          >
            Split a Bill
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Toggle navigation menu"
            className="btn-pill-secondary h-9 w-9 p-0 md:hidden"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {menuOpen && (
        <div
          className="border-t px-4 py-4 md:hidden"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
          }}
        >
          <div className="flex flex-col gap-1.5">
            {navLinks.map((link) => {
              const active = link.href === '/' ? pathname === '/' : pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium"
                  style={{
                    backgroundColor: active ? 'var(--color-accent-soft)' : 'var(--color-surface-subtle)',
                    color: active ? 'var(--color-accent)' : 'var(--color-text)',
                  }}
                >
                  <span>{link.label}</span>
                  {link.badge && (
                    <span
                      className="font-mono-num rounded-full px-2 py-0.5 text-xs"
                      style={{
                        backgroundColor: 'var(--color-bg)',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {link.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
