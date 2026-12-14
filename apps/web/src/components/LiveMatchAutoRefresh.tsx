'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function LiveMatchAutoRefresh({ isLive }: { isLive: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      router.refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [isLive, router]);

  if (!isLive) return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-red-600/20 text-red-200 border border-red-400/40 px-2.5 py-1 rounded-full">
      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping" />
      <span>Live Sync (15s)</span>
    </span>
  );
}
