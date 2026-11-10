'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Search,
  X,
  User,
  Trophy,
  Shield,
  Activity,
  Flame,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface SearchResultItem {
  id: string;
  type: 'player' | 'tournament' | 'team' | 'match';
  title: string;
  subtitle: string;
  badge?: string;
  badgeColor?: string;
  href: string;
}

export default function UniversalSearchBar() {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);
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

  // Search logic
  useEffect(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const searchableData: SearchResultItem[] = [
      // Players
      { id: 'p1', type: 'player', title: 'Vicky Singh', subtitle: '485 Runs • Top-Order Batsman • Sarotiya', badge: '#1 Orange Cap', badgeColor: 'bg-amber-100 text-amber-800', href: '/player/vicky-singh-sarotiya' },
      { id: 'p2', type: 'player', title: 'Prince Tiwari', subtitle: '410 Runs • Century Maker (104) • Kahalgaon', badge: '100 Club', badgeColor: 'bg-blue-100 text-blue-800', href: '/player/prince-tiwari-kahalgaon' },
      { id: 'p3', type: 'player', title: 'Aman Kumar', subtitle: '382 Runs • 15 Wickets • All-rounder', badge: 'Top All-rounder', badgeColor: 'bg-emerald-100 text-emerald-800', href: '/player/aman-kumar-sarotiya' },
      { id: 'p4', type: 'player', title: 'Rahul Ansari', subtitle: '24 Wickets • 5/21 BBI • Fast Bowler', badge: '#1 Purple Cap', badgeColor: 'bg-purple-100 text-purple-800', href: '/player/rahul-ansari-mahagama' },
      { id: 'p5', type: 'player', title: 'Sachin Yadav', subtitle: '278 Runs • 19 Wickets • Urjanagar', badge: '19 Wickets', badgeColor: 'bg-purple-100 text-purple-800', href: '/player/sachin-yadav-urjanagar' },
      { id: 'p6', type: 'player', title: 'Md. Faizan', subtitle: '295 Runs • 18 Wickets • Bhagalpur', badge: 'Left-Arm Spin', badgeColor: 'bg-emerald-100 text-emerald-800', href: '/player/md-faizan-bhagalpur' },
      { id: 'p7', type: 'player', title: 'Rohit Mahato', subtitle: '350 Runs • Bokaro', badge: '350 Runs', badgeColor: 'bg-amber-100 text-amber-800', href: '/player/rohit-mahato-bokaro' },
      { id: 'p8', type: 'player', title: 'Sunny Soren', subtitle: '248 Runs • 14 Catches • Deoghar', badge: 'Top Keeper', badgeColor: 'bg-sky-100 text-sky-800', href: '/player/sunny-soren-deoghar' },
      
      // Tournaments
      { id: 't1', type: 'tournament', title: 'Sarotiya Premier League 2026 (Season 4)', subtitle: 'T20 Tennis • ₹51,000 Prize • 16 Teams', badge: 'Live Ongoing', badgeColor: 'bg-red-100 text-red-800', href: '/tournaments' },
      { id: 't2', type: 'tournament', title: 'Mahagama Champions Trophy 2026', subtitle: 'T10 Red Tennis • ₹31,000 Prize', badge: 'Registration Open', badgeColor: 'bg-emerald-100 text-emerald-800', href: '/tournaments' },
      { id: 't3', type: 'tournament', title: 'District Rural Cup 2026', subtitle: 'T20 • 24 Teams • ₹75,000 Top Prize', badge: 'Upcoming', badgeColor: 'bg-blue-100 text-blue-800', href: '/tournaments' },
      
      // Teams
      { id: 'tm1', type: 'team', title: 'Sarotiya Super Kings (SSK)', subtitle: 'Captain: Aman Verma • 15 Players • 3 Wins', badge: 'Leader', badgeColor: 'bg-amber-100 text-amber-800', href: '/teams' },
      { id: 'tm2', type: 'team', title: 'Mahagama Royals (MR)', subtitle: 'Captain: Rizwan Ahmad • 14 Players', badge: 'Group A', badgeColor: 'bg-slate-100 text-slate-700', href: '/teams' },
      { id: 'tm3', type: 'team', title: 'Urjanagar Blasters (UB)', subtitle: 'Captain: Suresh Soren • 13 Players', badge: 'Group B', badgeColor: 'bg-slate-100 text-slate-700', href: '/teams' },
      { id: 'tm4', type: 'team', title: 'Godda Warriors (GW)', subtitle: 'Captain: Deepak Roy • 14 Players', badge: 'Group A', badgeColor: 'bg-slate-100 text-slate-700', href: '/teams' },

      // Matches
      { id: 'm1', type: 'match', title: 'Sarotiya Super Kings vs Godda Warriors', subtitle: 'Group Derby Match • Gandhi Maidan • Live Score', badge: 'Live Inning 2', badgeColor: 'bg-red-500 text-white', href: '/live' },
      { id: 'm2', type: 'match', title: 'Mahagama Royals vs Urjanagar Blasters', subtitle: 'Upcoming Match 8 • High School Ground', badge: 'Tomorrow 10:00 AM', badgeColor: 'bg-blue-100 text-blue-800', href: '/matches' },
    ];

    const filtered = searchableData.filter((item) =>
      item.title.toLowerCase().includes(trimmed) ||
      item.subtitle.toLowerCase().includes(trimmed) ||
      (item.badge && item.badge.toLowerCase().includes(trimmed))
    );

    setResults(filtered);
    setIsOpen(true);
  }, [query]);

  const getIcon = (type: SearchResultItem['type']) => {
    switch (type) {
      case 'player':
        return <User size={16} className="text-emerald-700" />;
      case 'tournament':
        return <Trophy size={16} className="text-amber-600" />;
      case 'team':
        return <Shield size={16} className="text-blue-600" />;
      case 'match':
        return <Activity size={16} className="text-red-600" />;
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl mx-auto z-30">
      {/* Search Input Bar */}
      <div className="relative flex items-center bg-white rounded-2xl shadow-lg border-2 border-emerald-600/30 hover:border-emerald-600 focus-within:border-emerald-600 transition-all overflow-hidden">
        <div className="pl-4 text-emerald-800">
          <Search size={20} />
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (query.trim()) setIsOpen(true);
          }}
          placeholder="Search players, tournaments, teams, match scores, or venues..."
          className="w-full px-3.5 py-3 text-xs sm:text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
        />
        {query && (
          <button
            onClick={() => {
              setQuery('');
              setIsOpen(false);
            }}
            className="pr-4 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Instant Dropdown Results */}
      {isOpen && results.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-96 overflow-y-auto divide-y divide-slate-100 z-50">
          <div className="p-2.5 bg-[#F4F7F5] flex items-center justify-between text-[11px] font-bold text-slate-500">
            <span>Matching Results ({results.length})</span>
            <span className="text-emerald-700 font-extrabold">Instant Search</span>
          </div>

          {results.map((res) => (
            <Link
              key={res.id}
              href={res.href}
              onClick={() => setIsOpen(false)}
              className="p-3.5 flex items-center justify-between hover:bg-emerald-50/60 transition-colors group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 group-hover:bg-emerald-100 transition-colors">
                  {getIcon(res.type)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-xs sm:text-sm text-[#102D24] group-hover:text-[#16A36A] truncate">
                      {res.title}
                    </span>
                    {res.badge && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${res.badgeColor || 'bg-slate-100 text-slate-700'}`}>
                        {res.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {res.subtitle}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-slate-400 group-hover:text-[#16A36A] pl-2 transition-transform group-hover:translate-x-0.5">
                <ArrowRight size={16} />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* No results fallback */}
      {isOpen && query.trim() && results.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 text-center z-50">
          <p className="text-xs font-bold text-slate-600">No matching players or tournaments found for &quot;{query}&quot;</p>
          <p className="text-[11px] text-slate-400 mt-1">Try searching by player name (e.g. Vicky, Aman, Rahul), team name, or tournament.</p>
        </div>
      )}
    </div>
  );
}
