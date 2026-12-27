'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, WifiOff, Zap } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';

const AUTO_REFRESH_MS = 12000;

export function LiveMatchAutoRefresh({ isLive, matchId }: { isLive: boolean; matchId?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number>(() => Date.now());
  const [secondsAgo, setSecondsAgo] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [rtConnected, setRtConnected] = useState<boolean>(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Free-tier Supabase Realtime Broadcast subscription (<200ms push, zero extra DB polling)
  useEffect(() => {
    if (!isLive || !supabase) {
      setRtConnected(false);
      return;
    }
    const topic = matchId ? `match:${matchId}` : 'live:all';
    const channel = supabase
      .channel(topic, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'score_update' }, () => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
          startTransition(() => {
            router.refresh();
            const now = Date.now();
            setLastUpdatedMs(now);
            setSecondsAgo(0);
          });
        }, 180);
      })
      .subscribe((status) => {
        setRtConnected(status === 'SUBSCRIBED');
      });

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      setRtConnected(false);
      supabase?.removeChannel(channel);
    };
  }, [isLive, matchId, router]);

  useEffect(() => {
    if (!isLive) return;
    const tickTimer = setInterval(() => {
      setSecondsAgo(Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000)));
    }, 1000);
    // Keep lightweight fallback poll only when Realtime is disconnected (saves free-tier requests)
    const refreshTimer = setInterval(() => {
      if (rtConnected) return;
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
  }, [isLive, router, lastUpdatedMs, rtConnected]);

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
      title={
        !isOnline
          ? 'Offline — will reconnect automatically'
          : rtConnected
          ? 'Live Realtime Broadcast connected (<200ms updates). Tap to refresh now.'
          : 'Auto-refreshes every 12 seconds. Tap to refresh now.'
      }
    >
      {!isOnline ? (
        <WifiOff size={13} />
      ) : isPending ? (
        <RefreshCw size={13} className="animate-spin" />
      ) : rtConnected ? (
        <Zap size={13} className="text-amber-300" />
      ) : (
        <RefreshCw size={13} />
      )}
      <span>
        {!isOnline
          ? 'Reconnecting…'
          : isPending
          ? 'Updating…'
          : rtConnected
          ? `Live RT • ${secondsAgo}s ago`
          : `Live • Updated ${secondsAgo}s ago`}
      </span>
    </button>
  );
}
