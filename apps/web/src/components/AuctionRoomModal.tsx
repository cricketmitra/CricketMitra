'use client';

import React, { useState } from 'react';
import { Gavel, X, DollarSign, Users, Award, CheckCircle2, ChevronRight, Trophy, Sparkles } from 'lucide-react';

export interface AuctionRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentName?: string;
}

export function AuctionRoomModal({
  isOpen,
  onClose,
  tournamentName = 'Sarotiya Premier League 2026',
}: AuctionRoomModalProps) {
  // Auction Teams State
  const [teams, setTeams] = useState([
    { id: 't1', name: 'Sarotiya Super Kings', purseRemaining: 34500, totalPurse: 50000, playersBought: 8 },
    { id: 't2', name: 'Mahagama Royals', purseRemaining: 38000, totalPurse: 50000, playersBought: 7 },
    { id: 't3', name: 'Urjanagar Blasters', purseRemaining: 41000, totalPurse: 50000, playersBought: 6 },
    { id: 't4', name: 'Kahalgaon Panthers', purseRemaining: 45000, totalPurse: 50000, playersBought: 5 },
  ]);

  // Auction Player Queue State
  const [playerQueue, setPlayerQueue] = useState([
    {
      id: 'ap1',
      name: 'Vicky Singh',
      role: 'Top-Order Batsman',
      locality: 'Sarotiya, Mahagama',
      basePrice: 1000,
      matches: 24,
      runs: 684,
      strikeRate: 158.4,
      highestScore: 84,
    },
    {
      id: 'ap2',
      name: 'Alok Kumar',
      role: 'Right-Arm Fast Bowler',
      locality: 'Mahagama Bazar',
      basePrice: 1000,
      matches: 22,
      runs: 142,
      wickets: 28,
      economy: 6.2,
      highestScore: 32,
    },
    {
      id: 'ap3',
      name: 'Praveen Das',
      role: 'All-Rounder',
      locality: 'Godda Town',
      basePrice: 1500,
      matches: 18,
      runs: 412,
      wickets: 15,
      strikeRate: 144.2,
      highestScore: 65,
    },
  ]);

  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(2500);
  const [leadingTeam, setLeadingTeam] = useState('Sarotiya Super Kings');
  const [soldHistory, setSoldHistory] = useState([
    { playerName: 'Md. Faisal', teamName: 'Sarotiya Super Kings', amount: 5500, role: 'All-Rounder' },
    { playerName: 'Rizwan Ahmad', teamName: 'Mahagama Royals', amount: 4000, role: 'Wicketkeeper Batsman' },
  ]);

  const [announcement, setAnnouncement] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentPlayer = playerQueue[currentPlayerIndex] || null;

  const handlePlaceBid = (increment: number, teamName: string) => {
    const newBid = currentBid + increment;
    setCurrentBid(newBid);
    setLeadingTeam(teamName);
    setAnnouncement(`New bid: ₹${newBid.toLocaleString()} by ${teamName}!`);
  };

  const handleSellPlayer = () => {
    if (!currentPlayer) return;

    // Deduct purse from leading team
    setTeams(teams.map(t => {
      if (t.name === leadingTeam) {
        return {
          ...t,
          purseRemaining: Math.max(0, t.purseRemaining - currentBid),
          playersBought: t.playersBought + 1,
        };
      }
      return t;
    }));

    // Record sold history
    setSoldHistory([
      {
        playerName: currentPlayer.name,
        teamName: leadingTeam,
        amount: currentBid,
        role: currentPlayer.role,
      },
      ...soldHistory,
    ]);

    setAnnouncement(`🔨 SOLD! ${currentPlayer.name} goes to ${leadingTeam} for ₹${currentBid.toLocaleString()}!`);

    // Next player
    if (currentPlayerIndex < playerQueue.length - 1) {
      setCurrentPlayerIndex(prev => prev + 1);
      setCurrentBid(playerQueue[currentPlayerIndex + 1].basePrice);
      setLeadingTeam('Sarotiya Super Kings');
    } else {
      setCurrentPlayerIndex(playerQueue.length);
    }
  };

  const handlePassPlayer = () => {
    if (!currentPlayer) return;
    setAnnouncement(`UNSOLD! ${currentPlayer.name} passes to the accelerated round.`);
    if (currentPlayerIndex < playerQueue.length - 1) {
      setCurrentPlayerIndex(prev => prev + 1);
      setCurrentBid(playerQueue[currentPlayerIndex + 1].basePrice);
    } else {
      setCurrentPlayerIndex(playerQueue.length);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-amber-500/40 rounded-3xl shadow-2xl overflow-hidden my-auto text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-800/90 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Gavel className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <span>IPL-Style Live Player Auction Room</span>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-500/30">
                  Live Bidding Stage
                </span>
              </h3>
              <p className="text-xs text-slate-400">{tournamentName} • Auctioneer Deck</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Announcement Banner */}
        {announcement && (
          <div className="bg-amber-500 text-slate-950 font-black text-xs py-2 px-4 text-center animate-pulse">
            {announcement}
          </div>
        )}

        {/* Main Grid: Podium + Team Purses */}
        <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          {/* Left: Player Under The Hammer (2 Cols) */}
          <div className="lg:col-span-2 space-y-4">
            {currentPlayer ? (
              <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/40 border-2 border-amber-500/50 shadow-2xl space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                      Under The Hammer
                    </span>
                    <h2 className="text-2xl font-black text-white mt-1">{currentPlayer.name}</h2>
                    <p className="text-xs text-emerald-400 font-semibold">{currentPlayer.role} • {currentPlayer.locality}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase block font-bold">Base Price</span>
                    <span className="text-base font-black text-slate-300">₹{currentPlayer.basePrice.toLocaleString()}</span>
                  </div>
                </div>

                {/* Player Quick Stats */}
                <div className="grid grid-cols-4 gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800 text-center">
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">Matches</span>
                    <span className="text-sm font-bold text-white">{currentPlayer.matches}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">Runs</span>
                    <span className="text-sm font-bold text-emerald-400">{currentPlayer.runs}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">Strike Rate</span>
                    <span className="text-sm font-bold text-amber-400">{currentPlayer.strikeRate || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">HS / Wkts</span>
                    <span className="text-sm font-bold text-white">{currentPlayer.wickets || currentPlayer.highestScore}</span>
                  </div>
                </div>

                {/* Current Bid Display */}
                <div className="p-4 rounded-xl bg-slate-900/90 border border-amber-500/40 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Current Highest Bid</span>
                    <span className="text-3xl font-black text-amber-400 tracking-tight">₹{currentBid.toLocaleString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Leading Bidder</span>
                    <span className="text-sm font-black text-emerald-300">{leadingTeam}</span>
                  </div>
                </div>

                {/* Interactive Bid Buttons */}
                <div className="space-y-2 pt-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Quick Bidding as Team:</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {teams.map(team => (
                      <button
                        key={team.id}
                        onClick={() => handlePlaceBid(500, team.name)}
                        className="py-2 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-amber-500 text-[11px] font-bold transition-all active:scale-95 text-left"
                      >
                        <span className="block truncate text-slate-200">{team.name}</span>
                        <span className="text-amber-400 text-[10px]">+₹500 Bid</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Auctioneer Hammer Actions */}
                <div className="flex items-center gap-3 pt-3 border-t border-slate-800">
                  <button
                    onClick={handleSellPlayer}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-black text-sm bg-amber-500 hover:bg-amber-400 text-slate-950 transition-all shadow-lg active:scale-95"
                  >
                    <Gavel className="w-4 h-4 text-slate-950" />
                    <span>Hammer Down (SOLD to {leadingTeam})</span>
                  </button>
                  <button
                    onClick={handlePassPlayer}
                    className="py-3 px-4 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                  >
                    Pass / Unsold
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-2">
                <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
                <h3 className="text-lg font-black text-white">All Players Auctioned!</h3>
                <p className="text-slate-400">All registered squad positions have been filled across participating clubs.</p>
              </div>
            )}
          </div>

          {/* Right: Team Purse Balances & Sold Roster (1 Col) */}
          <div className="space-y-4">
            {/* Team Purse Balances */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <h4 className="font-bold text-sm text-white flex items-center justify-between">
                <span>Team Purse Balances</span>
                <span className="text-[10px] text-slate-500">₹50k Max</span>
              </h4>
              <div className="space-y-2">
                {teams.map(team => (
                  <div key={team.id} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-200 block truncate max-w-[130px]">{team.name}</span>
                      <span className="text-[10px] text-slate-500">{team.playersBought} players acquired</span>
                    </div>
                    <span className="font-mono font-black text-emerald-400 text-xs">
                      ₹{team.purseRemaining.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Sold Ledger */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <h4 className="font-bold text-sm text-white flex items-center justify-between">
                <span>Recently Sold</span>
                <span className="text-[10px] text-slate-500">{soldHistory.length} Players</span>
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {soldHistory.map((sold, idx) => (
                  <div key={idx} className="p-2 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between text-[11px]">
                    <div>
                      <strong className="text-white block">{sold.playerName}</strong>
                      <span className="text-slate-400 text-[10px]">{sold.teamName}</span>
                    </div>
                    <span className="font-mono font-bold text-amber-400">₹{sold.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
