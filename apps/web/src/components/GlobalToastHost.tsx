'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { subscribeWebToast, showWebToast, WebToastItem } from '../lib/toastBus';

export default function GlobalToastHost() {
  const [toasts, setToasts] = useState<WebToastItem[]>([]);

  useEffect(() => {
    const unsub = subscribeWebToast((item) => {
      setToasts((prev) => [item, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, 4500);
    });

    const originalAlert = window.alert;
    window.alert = (message?: unknown) => {
      const text = String(message ?? '').trim();
      if (!text) return;
      const lower = text.toLowerCase();
      const isError =
        lower.includes('error') ||
        lower.includes('fail') ||
        lower.includes('invalid') ||
        lower.includes('cannot') ||
        lower.includes('blocked') ||
        lower.includes('deactivated');
      showWebToast(
        isError ? 'error' : 'success',
        isError ? 'Action Failed' : 'Notification',
        text
      );
    };

    return () => {
      unsub();
      window.alert = originalAlert;
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((t) => {
        const isErr = t.type === 'error';
        const isSuccess = t.type === 'success';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-2xl p-3.5 shadow-2xl border flex items-start gap-2.5 backdrop-blur-md transition-all ${
              isErr
                ? 'bg-red-950/95 border-red-500/60 text-white'
                : isSuccess
                ? 'bg-[#102D24]/95 border-[#16A36A] text-white'
                : 'bg-slate-900/95 border-slate-700 text-white'
            }`}
          >
            {isErr ? (
              <AlertCircle size={18} className="text-red-400 shrink-0 mt-0.5" />
            ) : isSuccess ? (
              <CheckCircle2 size={18} className="text-[#16A36A] shrink-0 mt-0.5" />
            ) : (
              <Info size={18} className="text-[#F4B942] shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0 text-xs">
              <div className="font-black tracking-tight">{t.title}</div>
              {t.reason && (
                <div className="text-[11px] text-white/85 mt-0.5 leading-snug break-words">
                  {t.reason}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-white/60 hover:text-white p-0.5 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
