'use client';

import React from 'react';
import Link from 'next/link';
import { Trophy } from 'lucide-react';

export function SkeletonCardList({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4"
        >
          <div className="space-y-2 flex-1">
            <div className="h-4 w-44 bg-slate-200 rounded-lg" />
            <div className="h-3 w-28 bg-slate-100 rounded-lg" />
          </div>
          <div className="h-8 w-20 bg-slate-200 rounded-xl" />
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
    <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-xs">
      <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
        <Trophy size={22} className="text-[#16A36A]" />
      </div>
      <h3 className="text-base font-black text-[#102D24]">{title}</h3>
      <p className="text-xs text-slate-500 max-w-md mx-auto">{subtitle}</p>
      {actionLabel && actionHref && (
        <div className="pt-1">
          <Link
            href={actionHref}
            className="inline-flex items-center gap-1.5 bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black px-5 py-2.5 rounded-xl transition-transform active:scale-95"
          >
            {actionLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
