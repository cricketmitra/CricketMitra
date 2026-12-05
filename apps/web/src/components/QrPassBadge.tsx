'use client';

import React, { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';

interface QrPassBadgeProps {
  code: string;
  label: string;
}

/**
 * Deterministic visual QR-style verification matrix for Match Day ID Pass.
 */
export default function QrPassBadge({ code, label }: QrPassBadgeProps) {
  const cells = useMemo(() => {
    const grid: boolean[] = [];
    let seed = 0;
    for (let i = 0; i < code.length; i++) {
      seed = (seed * 31 + code.charCodeAt(i)) >>> 0;
    }
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const isCorner =
          (r < 3 && c < 3) || (r < 3 && c >= 6) || (r >= 6 && c < 3);
        if (isCorner) {
          grid.push(true);
        } else {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          grid.push((seed & 1) === 1);
        }
      }
    }
    return grid;
  }, [code]);

  return (
    <div className="bg-white text-[#102D24] rounded-2xl p-3 border border-emerald-200 flex items-center gap-3 shadow-sm">
      <svg
        viewBox="0 0 90 90"
        className="w-16 h-16 shrink-0 rounded-lg bg-white p-1 border border-slate-200"
        aria-label={`Verification QR for ${label}`}
      >
        {cells.map((filled, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          return filled ? (
            <rect
              key={idx}
              x={c * 10 + 1}
              y={r * 10 + 1}
              width="8"
              height="8"
              rx="1.5"
              fill="#102D24"
            />
          ) : null;
        })}
      </svg>
      <div className="min-w-0">
        <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-[#16A36A]">
          <ShieldCheck size={12} />
          <span>Match Day QR Pass</span>
        </div>
        <div className="text-xs font-black truncate">{label}</div>
        <div className="text-[10px] font-mono text-slate-500 truncate">{code}</div>
      </div>
    </div>
  );
}
