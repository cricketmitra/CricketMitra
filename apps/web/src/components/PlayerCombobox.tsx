'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Player } from '@cricketmitra/shared';
import {
  searchPlayersInRegistry,
  getOrCreatePlayer,
} from '../lib/playerService';
import {
  Search,
  UserPlus,
  CheckCircle2,
  AlertTriangle,
  X,
  User,
  Shield,
  Phone,
  MapPin,
} from 'lucide-react';

interface PlayerComboboxProps {
  onSelectPlayer: (player: Player) => void;
  tournamentId?: string;
  teamId?: string;
  teamName?: string;
  allowMultiTeamInSameTournament?: boolean;
}

export default function PlayerCombobox({
  onSelectPlayer,
  tournamentId,
  teamId,
  teamName,
}: PlayerComboboxProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<Player[]>([]);
  const [showNewPlayerModal, setShowNewPlayerModal] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'warn' } | null>(null);

  // New Player Form State
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newRole, setNewRole] = useState<Player['playing_role']>('Batsman');
  const [newBattingStyle, setNewBattingStyle] = useState<Player['batting_style']>('Right-hand bat');
  const [newBowlingStyle, setNewBowlingStyle] = useState<Player['bowling_style']>('Right-arm medium');

  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Real-time server search query
  useEffect(() => {
    let active = true;
    searchPlayersInRegistry(query).then((results) => {
      if (active) setSearchResults(results);
    });
    return () => {
      active = false;
    };
  }, [query]);

  const handlePickExisting = (player: Player) => {
    onSelectPlayer(player);
    setQuery('');
    setIsOpen(false);
    setNotice({
      text: `Selected verified player: ${player.full_name} (${player.city}) – ${player.runs} runs, ${player.wickets} wickets preserved.`,
      type: 'success',
    });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCreateNewPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCity.trim()) return;

    let res: Awaited<ReturnType<typeof getOrCreatePlayer>>;
    try {
      res = await getOrCreatePlayer({
        fullName: newName.trim(),
        phone: newPhone.trim(),
        city: newCity.trim(),
        playingRole: newRole,
        battingStyle: newBattingStyle,
        bowlingStyle: newBowlingStyle,
        teamName: teamName || '',
      });
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : 'Could not register player.',
        type: 'warn',
      });
      setTimeout(() => setNotice(null), 5000);
      return;
    }

    onSelectPlayer(res.player);
    setShowNewPlayerModal(false);
    setQuery('');
    setIsOpen(false);

    // Reset form
    setNewName('');
    setNewPhone('');
    setNewCity('');

    if (res.isExisting) {
      setNotice({
        text: `⚠️ Duplicate Prevented: ${res.player.full_name} (${res.player.city}) already exists! Linked to original profile.`,
        type: 'warn',
      });
    } else {
      setNotice({
        text: `✓ Added new verified player: ${res.player.full_name} (${res.player.city}).`,
        type: 'success',
      });
    }
    setTimeout(() => setNotice(null), 5000);
  };

  return (
    <div ref={containerRef} className="relative w-full space-y-2">
      {notice && (
        <div
          className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all ${
            notice.type === 'warn'
              ? 'bg-amber-100 text-amber-900 border border-amber-300'
              : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
          }`}
        >
          {notice.type === 'warn' ? (
            <AlertTriangle size={16} className="text-amber-700 shrink-0" />
          ) : (
            <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Input Box */}
      <div className="relative flex items-center bg-white rounded-2xl border-2 border-slate-300 focus-within:border-emerald-600 transition-all overflow-hidden shadow-sm">
        <div className="pl-3.5 text-slate-400">
          <Search size={18} />
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search player by name, phone, or town to add to squad..."
          className="w-full px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            className="pr-3 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Dropdown Results */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-72 overflow-y-auto divide-y divide-slate-100 z-50">
          <div className="p-2.5 bg-[#F4F7F5] flex items-center justify-between text-[11px] font-bold text-slate-600">
            <span>Verified Players Database ({searchResults.length})</span>
            <button
              type="button"
              onClick={() => {
                setShowNewPlayerModal(true);
                setIsOpen(false);
              }}
              className="text-[#16A36A] hover:text-emerald-800 font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <UserPlus size={13} />
              <span>+ Add New Player</span>
            </button>
          </div>

          {searchResults.length > 0 ? (
            searchResults.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePickExisting(p)}
                className="w-full p-3 flex items-center justify-between hover:bg-emerald-50 text-left transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#102D24] text-[#F4B942] font-black flex items-center justify-center text-xs shrink-0">
                    {p.full_name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-[#102D24] group-hover:text-emerald-800 flex items-center gap-1.5 truncate">
                      <span>{p.full_name}</span>
                      <span className="text-[10px] font-semibold text-slate-400">({p.city})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {p.playing_role} • {p.matches} matches • {p.runs} runs • {p.wickets} wkts
                    </div>
                  </div>
                </div>

                <span className="shrink-0 text-[11px] font-bold text-[#16A36A] bg-emerald-100 px-2.5 py-1 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  + Select
                </span>
              </button>
            ))
          ) : (
            <div className="p-4 text-center space-y-2">
              <p className="text-xs text-slate-500 font-medium">
                No existing player found matching &quot;{query}&quot;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setNewName(query);
                  setShowNewPlayerModal(true);
                  setIsOpen(false);
                }}
                className="bg-[#16A36A] hover:bg-emerald-600 text-white font-bold text-xs px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow"
              >
                <UserPlus size={14} />
                <span>Register &quot;{query}&quot; as New Player</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* New Player Modal with Duplicate Detection */}
      {showNewPlayerModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-[#102D24]">Register New Player to Database</h3>
                <p className="text-[11px] text-slate-400">Profile will be saved permanently and cannot be duplicated.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewPlayerModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateNewPlayer} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Player Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Vicky Kumar Singh"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    WhatsApp / Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-emerald-600"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Used for duplicate verification.</p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Home City / District <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="Enter city or locality"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Playing Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  <option value="Top-order Batsman">Top-order Batsman</option>
                  <option value="Middle-order Batsman">Middle-order Batsman</option>
                  <option value="Wicketkeeper Batsman">Wicketkeeper Batsman</option>
                  <option value="All-rounder">All-rounder</option>
                  <option value="Bowler">Bowler</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Batting Style</label>
                  <select
                    value={newBattingStyle}
                    onChange={(e) => setNewBattingStyle(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
                  >
                    <option value="Right-hand bat">Right-hand bat</option>
                    <option value="Left-hand bat">Left-hand bat</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bowling Style</label>
                  <select
                    value={newBowlingStyle}
                    onChange={(e) => setNewBowlingStyle(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
                  >
                    <option value="Right-arm fast">Right-arm fast</option>
                    <option value="Right-arm medium">Right-arm medium</option>
                    <option value="Right-arm spin">Right-arm spin</option>
                    <option value="Left-arm spin">Left-arm spin</option>
                    <option value="Left-arm fast">Left-arm fast</option>
                    <option value="None">None (Pure Batsman)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  className="flex-1 bg-[#102D24] hover:bg-emerald-900 text-white font-bold py-2.5 rounded-xl shadow active:scale-95 transition-all cursor-pointer"
                >
                  Save & Add to Squad
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewPlayerModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
