'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw, Trophy } from 'lucide-react';

export function SkeletonCardList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3 animate-pulse" role="status" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-5 flex items-center justify-between gap-4"
        >
          <div className="space-y-2 flex-1">
            <div className="h-4 w-44 bg-[var(--surface-muted)] rounded-lg" />
            <div className="h-3 w-28 bg-[var(--surface-muted)] rounded-lg" />
          </div>
          <div className="h-8 w-20 bg-[var(--surface-muted)] rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export function EmptyStateCard({
  title,
  subtitle,
  actionLabel,
  actionHref,
}: {
  title: string;
  subtitle: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="bg-[var(--surface)] rounded-3xl border border-[var(--border)] p-8 text-center space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-[var(--success-bg)] border border-[var(--border)] flex items-center justify-center mx-auto">
        <Trophy size={22} className="text-[var(--brand-action)]" aria-hidden="true" />
      </div>
      <h3 className="text-base font-black text-[var(--text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">{subtitle}</p>
      {actionLabel && actionHref && (
        <div className="pt-1">
          <Link
            href={actionHref}
            className="inline-flex items-center gap-1.5 bg-[var(--brand-action)] hover:bg-[var(--brand-action-hover)] text-white text-xs font-black px-5 py-2.5 rounded-xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-gold)]"
          >
            {actionLabel}
          </Link>
        </div>
      )}
    </div>
  );
}

export function ErrorStateCard({
  title = 'Could not load this section',
  subtitle = 'Please check your connection and try again.',
  actionLabel,
  actionHref,
}: {
  title?: string;
  subtitle?: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div
      role="alert"
      className="bg-[var(--danger-bg)] border border-[var(--border)] rounded-3xl p-6 text-center space-y-2"
    >
      <AlertCircle className="w-7 h-7 text-[var(--danger)] mx-auto" aria-hidden="true" />
      <h3 className="text-sm font-black text-[var(--text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-xl bg-[var(--brand-action)] text-white text-xs font-bold"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          {actionLabel}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-xl bg-[var(--brand-action)] text-white text-xs font-bold"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}
