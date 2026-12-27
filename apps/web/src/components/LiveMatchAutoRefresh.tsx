'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, WifiOff } from 'lucide-react';

const AUTO_REFRESH_MS = 2500;

export function LiveMatchAutoRefresh({ isLive }: { isLive: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number>(() => Date.now());
  const [secondsAgo, setSecondsAgo] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(true);

  const refresh = () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      return;
    }
    startTransition(() => {
      router.refresh();
      const now = Date.now();
      setLastUpdatedMs(now);
      setSecondsAgo(0);
    });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      refresh();
    };
    const handleOffline = () => setIsOnline(false);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!isLive) return;
    const tickTimer = setInterval(() => {
      setSecondsAgo(Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000)));
    }, 1000);
    const refreshTimer = setInterval(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      startTransition(() => {
        router.refresh();
        const now = Date.now();
        setLastUpdatedMs(now);
        setSecondsAgo(0);
      });
    }, AUTO_REFRESH_MS);
    return () => {
      clearInterval(tickTimer);
      clearInterval(refreshTimer);
    };
  }, [isLive, router, lastUpdatedMs]);

  if (!isLive) return null;

  return (
    <button
      type="button"
      onClick={refresh}
      disabled={isPending}
      className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl border transition-colors disabled:opacity-60 ${
        isOnline
          ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400/50'
          : 'bg-amber-600 text-white border-amber-400/60'
      }`}
      title={isOnline ? 'Auto-refreshes every 2.5 seconds. Tap to refresh now.' : 'Offline — will reconnect automatically'}
    >
      {isOnline ? (
        <RefreshCw size={13} className={isPending ? 'animate-spin' : ''} />
      ) : (
        <WifiOff size={13} />
      )}
      <span>
        {!isOnline
          ? 'Reconnecting…'
          : isPending
          ? 'Refreshing…'
          : `Live • Updated ${secondsAgo}s ago`}
      </span>
    </button>
  );
}
