'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';

interface LedgerEntry {
  id: string;
  label: string;
  type: 'income' | 'expense';
  amount: number;
}

export default function HostExpenseLedger() {
  const [entries, setEntries] = useState<LedgerEntry[]>([
    { id: '1', label: 'Team Entry Fees (8 Teams)', type: 'income', amount: 16000 },
    { id: '2', label: 'Ground & Pitch Preparation', type: 'expense', amount: 3500 },
    { id: '3', label: 'Tennis/Leather Balls & Stumps', type: 'expense', amount: 2200 },
    { id: '4', label: 'Winner & Runner-Up Prize Pool', type: 'expense', amount: 8000 },
  ]);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [whatsappGroupLink, setWhatsappGroupLink] = useState('');
  const [groupSaved, setGroupSaved] = useState(false);

  const totalIncome = entries.filter((e) => e.type === 'income').reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = entries.filter((e) => e.type === 'expense').reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(amount, 10);
    if (!label.trim() || !num || num <= 0) return;
    setEntries((prev) => [
      ...prev,
      { id: `l-${Date.now()}`, label: label.trim(), type, amount: num },
    ]);
    setLabel('');
    setAmount('');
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
        {entries.map((entry) => (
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
                onClick={() => setEntries((prev) => prev.filter((x) => x.id !== entry.id))}
                className="text-slate-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
        <div className="font-black text-[#102D24]">Approved Captains WhatsApp Group Invite Link</div>
        <div className="flex flex-wrap gap-2">
          <input
            type="url"
            value={whatsappGroupLink}
            onChange={(e) => setWhatsappGroupLink(e.target.value)}
            placeholder="https://chat.whatsapp.com/..."
            className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-200 font-semibold"
          />
          <button
            type="button"
            onClick={() => {
              if (!whatsappGroupLink.trim()) return;
              try {
                localStorage.setItem('cricketmitra_captains_wa_link', whatsappGroupLink.trim());
              } catch {
                // ignore storage error
              }
              setGroupSaved(true);
              setTimeout(() => setGroupSaved(false), 3000);
            }}
            className="px-4 py-2 rounded-xl bg-[#102D24] text-[#F4B942] font-black cursor-pointer"
          >
            Save Group Link
          </button>
        </div>
        {groupSaved && (
          <div className="font-bold text-emerald-700">
            Captains WhatsApp invite link saved for approved teams.
          </div>
        )}
      </div>
    </div>
  );
}
