'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';

interface LedgerEntry {
  id: string;
  label: string;
  type: 'income' | 'expense';
  amount: number;
}

async function callEntitiesApi(payload: Record<string, unknown>): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch('/api/entities/manage', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success === false) {
      return { ok: false, error: json?.error || `Request failed (${res.status})` };
    }
    return { ok: true, data: json?.data };
  } catch {
    return { ok: false, error: 'Network request failed' };
  }
}

export default function HostExpenseLedger() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    callEntitiesApi({
      entity: 'platform_settings',
      action: 'get_setting',
      key: 'organizer_ledger_expenses',
    }).then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setEntries(res.data as LedgerEntry[]);
      } else if (!res.ok) {
        setError(res.error || 'Could not load ledger from server.');
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistEntries = async (next: LedgerEntry[]): Promise<boolean> => {
    setError(null);
    const res = await callEntitiesApi({
      entity: 'platform_settings',
      action: 'save_setting',
      key: 'organizer_ledger_expenses',
      value: next,
    });
    if (!res.ok) {
      setError(res.error || 'Could not save ledger to server.');
      return false;
    }
    setEntries(next);
    return true;
  };

  const totalIncome = entries.filter((e) => e.type === 'income').reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = entries.filter((e) => e.type === 'expense').reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(amount, 10);
    if (!label.trim() || !num || num <= 0) return;
    const next: LedgerEntry[] = [
      ...entries,
      { id: `l-${Date.now()}`, label: label.trim(), type, amount: num },
    ];
    const ok = await persistEntries(next);
    if (ok) {
      setLabel('');
      setAmount('');
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-black text-sm text-[#102D24] uppercase tracking-wider flex items-center gap-2">
          <Wallet size={16} className="text-[#16A36A]" />
          <span>Tournament Expense &amp; Prize Money Ledger (Host Only)</span>
        </h3>
        <div className="flex flex-wrap gap-2 text-xs font-black">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700">
            In: ₹{totalIncome.toLocaleString('en-IN')}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700">
            Out: ₹{totalExpense.toLocaleString('en-IN')}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg ${
              netBalance >= 0 ? 'bg-[#102D24] text-[#F4B942]' : 'bg-red-600 text-white'
            }`}
          >
            Net: ₹{netBalance.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex flex-wrap gap-2 text-xs">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Item (e.g. Umpire Fee / Sponsor)"
          className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-200 font-semibold"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'income' | 'expense')}
          className="px-3 py-2 rounded-xl border border-slate-200 font-bold bg-[#F4F7F5]"
        >
          <option value="income">+ Income</option>
          <option value="expense">- Expense / Prize</option>
        </select>
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount ₹"
          className="w-28 px-3 py-2 rounded-xl border border-slate-200 font-bold"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#16A36A] text-white font-black flex items-center gap-1 cursor-pointer"
        >
          <Plus size={14} />
          <span>Add</span>
        </button>
      </form>

      <div className="divide-y divide-slate-100 text-xs">
        {loading ? (
          <div className="py-2 text-slate-500 font-semibold">Loading ledger from server...</div>
        ) : entries.length === 0 ? (
          <div className="py-2 text-slate-500 font-semibold">No ledger entries saved yet.</div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
              <span className="font-bold text-[#102D24]">{entry.label}</span>
              <div className="flex items-center gap-3">
                <span
                  className={`font-black ${
                    entry.type === 'income' ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {entry.type === 'income' ? '+' : '-'}₹{entry.amount.toLocaleString('en-IN')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void persistEntries(entries.filter((x) => x.id !== entry.id));
                  }}
                  aria-label={`Remove ${entry.label}`}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
