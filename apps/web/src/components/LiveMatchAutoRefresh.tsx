'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

const AUTO_REFRESH_MS = 15000;

export function LiveMatchAutoRefresh({ isLive }: { isLive: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);

  const refresh = () => {
    startTransition(() => {
      router.refresh();
      setRefreshedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    });
  };

  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => {
      startTransition(() => {
        router.refresh();
        setRefreshedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      });
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isLive, router]);

  if (!isLive) return null;

  return (
    <button
      type="button"
      onClick={refresh}
      disabled={isPending}
      className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-emerald-600/90 hover:bg-emerald-500 text-white border border-emerald-400/50 px-3 py-1.5 rounded-xl transition-colors disabled:opacity-60"
      title={refreshedAt ? `Last refreshed at ${refreshedAt}` : 'Auto-refreshes every 15 seconds'}
    >
      <RefreshCw size={13} className={isPending ? 'animate-spin' : ''} />
      <span>{isPending ? 'Refreshing...' : 'Auto Refresh (15s)'}</span>
    </button>
  );
}
