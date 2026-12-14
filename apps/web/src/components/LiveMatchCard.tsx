'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { MatchScoreSnapshot } from '@cricketmitra/shared';
import { Activity, ArrowRight, Shield, Zap, Share2, Sparkles, CloudRain, Coins, Gift, PenTool } from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/authService';
import { MatchPosterModal } from './MatchPosterModal';
import { AiMatchReportModal } from './AiMatchReportModal';
import { RainDlsModal } from './RainDlsModal';
import { FanCheerMeter } from './FanCheerMeter';
import { DigitalTossModal } from './DigitalTossModal';
import { PlayerInaamModal } from './PlayerInaamModal';
import { calculateWinProbability } from '../lib/cricketAiService';

interface LiveMatchCardProps {
  snapshot: MatchScoreSnapshot;
  tournamentName?: string;
  roundName?: string;
  venueName?: string;
}

export default function LiveMatchCard({
  snapshot,
  tournamentName = 'CricketMitra Tournament',
  roundName = 'Live Match',
  venueName = 'Cricket Ground',
}: LiveMatchCardProps) {
  const [showPoster, setShowPoster] = useState(false);
  const [showAiReport, setShowAiReport] = useState(false);
  const [showDls, setShowDls] = useState(false);
  const [showToss, setShowToss] = useState(false);
  const [inaamPlayer, setInaamPlayer] = useState<{ name: string; team: string; role: string } | null>(null);
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
  }, []);

  const isScorerOrAdmin = Boolean(
    session && (session.role === 'scorer' || session.role === 'admin')
  );

  const winProb = calculateWinProbability({
    target: snapshot.target_runs ?? Math.max(1, snapshot.total_runs + 1),
    currentRuns: snapshot.total_runs,
    currentWickets: snapshot.total_wickets,
    ballsRemaining: snapshot.balls_remaining ?? Math.max(0, snapshot.max_overs * 6 - snapshot.legal_balls),
    currentRunRate: snapshot.current_run_rate,
    requiredRunRate: snapshot.required_run_rate ?? snapshot.current_run_rate,
  });
  return (
    <div className="bg-white rounded-2xl border-2 border-[#16A36A] shadow-xl overflow-hidden transition-all hover:shadow-2xl">
      {/* Top Header */}
      <div className="bg-[#102D24] text-white px-4 py-3 flex items-center justify-between border-b border-emerald-800">
        <div className="flex items-center gap-2">
          <span className="flex h-3 w-3 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
          </span>
          <span className="text-xs font-black tracking-wider text-red-400 uppercase">
            LIVE MATCH
          </span>
          <span className="text-xs text-emerald-300">• {tournamentName}</span>
        </div>
        <span className="text-xs text-amber-300 font-medium">{roundName}</span>
      </div>

      {/* Main Scoreboard Area */}
      <div className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          {/* Batting Team (Chasing or Setting) */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#102D24] text-[#F4B942] font-black text-sm flex items-center justify-center shrink-0 border-2 border-[#16A36A] shadow-xs">
              {(snapshot.batting_team_name || 'TM').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-black px-2 py-0.5 rounded uppercase">
                  Batting • {snapshot.current_innings === 2 ? '2nd Inn' : '1st Inn'}
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  vs {snapshot.bowling_team_name || 'Opponent'}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-[#102D24] mt-0.5">
                {snapshot.batting_team_name}
              </h3>
            </div>
          </div>

          {/* Big Score Display */}
          <div className="flex items-baseline gap-2.5 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
            <span className="text-3xl sm:text-4xl font-black text-[#16A36A] tracking-tight">
              {snapshot.total_runs}/{snapshot.total_wickets}
            </span>
            <div className="text-right">
              <div className="text-xs sm:text-sm font-black text-slate-700">
                {snapshot.overs_formatted} / {snapshot.max_overs} ov
              </div>
              <div className="text-[10px] font-bold text-slate-500">
                CRR {Number(snapshot.current_run_rate || 0).toFixed(2)}
                {snapshot.required_run_rate !== undefined && snapshot.required_run_rate > 0
                  ? ` • RRR ${Number(snapshot.required_run_rate).toFixed(2)}`
                  : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Target and Equation Box */}
        {snapshot.target_runs && snapshot.runs_needed !== undefined && snapshot.balls_remaining !== undefined && (
          <div className="my-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-bold text-emerald-950">
              <Zap size={16} className="text-[#16A36A]" />
              <span>
                Need <span className="text-[#16A36A] text-base font-black">{snapshot.runs_needed}</span> runs to win ({snapshot.balls_remaining} balls remaining)
              </span>
            </div>
            <div className="flex items-center gap-3 text-slate-600 font-medium">
              <span>CRR: <strong className="text-slate-900">{snapshot.current_run_rate}</strong></span>
              {snapshot.required_run_rate !== undefined && (
                <span>RRR: <strong className="text-amber-600">{snapshot.required_run_rate}</strong></span>
              )}
            </div>
          </div>
        )}

        {/* AI Win-Probability Win-O-Meter */}
        <div className="my-3 p-3 bg-gradient-to-r from-emerald-950 via-slate-900 to-blue-950 rounded-xl border border-emerald-500/30 text-white space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-bold text-amber-300">AI Win-O-Meter</span>
            </div>
            <span className="text-[11px] text-slate-300">{winProb.narrativeText}</span>
          </div>

          <div className="space-y-1">
            <div className="h-2 rounded-full bg-slate-800 flex overflow-hidden">
              <div
                style={{ width: `${winProb.battingTeamWinPercent}%` }}
                className="bg-emerald-500 transition-all duration-500"
              />
              <div
                style={{ width: `${winProb.bowlingTeamWinPercent}%` }}
                className="bg-blue-500 transition-all duration-500"
              />
            </div>
            <div className="flex justify-between text-[11px] font-bold">
              <span className="text-emerald-400">{snapshot.batting_team_name}: {winProb.battingTeamWinPercent}%</span>
              <span className="text-blue-400">Defending: {winProb.bowlingTeamWinPercent}%</span>
            </div>
          </div>
        </div>

        {/* Batsmen and Bowler on Field */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
          {/* Batsmen */}
          <div className="space-y-1.5 text-xs sm:text-sm">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Batsmen at Crease
            </div>
            <div className="flex justify-between items-center font-bold text-slate-800">
              <span className="flex items-center gap-1.5 text-emerald-800">
                <span>{snapshot.current_striker.player_name} *</span>
                <button
                  type="button"
                  onClick={() =>
                    setInaamPlayer({
                      name: snapshot.current_striker.player_name,
                      team: snapshot.batting_team_name,
                      role: 'Striker Batsman',
                    })
                  }
                  className="text-[10px] bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 active:scale-95 transition-all shadow-2xs"
                  title="Send Cash Inaam via UPI"
                >
                  <Gift size={10} />
                  <span>Inaam</span>
                </button>
              </span>
              <span>
                {snapshot.current_striker.runs}{' '}
                <span className="text-slate-400 font-normal">({snapshot.current_striker.balls}b)</span>
              </span>
            </div>
            <div className="flex justify-between items-center font-medium text-slate-700">
              <span>{snapshot.current_non_striker.player_name}</span>
              <span>
                {snapshot.current_non_striker.runs}{' '}
                <span className="text-slate-400 font-normal">({snapshot.current_non_striker.balls}b)</span>
              </span>
            </div>
          </div>

          {/* Bowler */}
          <div className="space-y-1.5 text-xs sm:text-sm sm:border-l sm:border-slate-200 sm:pl-3">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Current Bowler
            </div>
            <div className="flex justify-between items-center font-bold text-slate-800">
              <span className="flex items-center gap-1.5">
                <span>{snapshot.current_bowler.player_name}</span>
                <button
                  type="button"
                  onClick={() =>
                    setInaamPlayer({
                      name: snapshot.current_bowler.player_name,
                      team: snapshot.bowling_team_name,
                      role: 'Bowler',
                    })
                  }
                  className="text-[10px] bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 active:scale-95 transition-all shadow-2xs"
                  title="Send Cash Inaam via UPI"
                >
                  <Gift size={10} />
                  <span>Inaam</span>
                </button>
              </span>
              <span className="text-slate-600">
                {snapshot.current_bowler.wickets}/{snapshot.current_bowler.runs_conceded}{' '}
                <span className="text-slate-400 font-normal">({snapshot.current_bowler.overs_formatted} ov)</span>
              </span>
            </div>
            <div className="text-xs text-slate-500 flex justify-between">
              <span>Economy: {snapshot.current_bowler.economy}</span>
              <span>Partnership: {snapshot.partnership.runs} ({snapshot.partnership.balls}b)</span>
            </div>
          </div>
        </div>

        {/* Fan Cheering & Noise Meter */}
        <div className="my-4">
          <FanCheerMeter
            teamAName={snapshot.batting_team_name}
            teamBName={snapshot.bowling_team_name || 'Bowling Team'}
          />
        </div>

        {/* Recent Balls Reel */}
        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <span className="uppercase tracking-wider text-[11px]">Last Balls:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(snapshot.recent_balls.length > 0 ? snapshot.recent_balls.slice(-6) : ['•']).map((ball, idx) => {
                const isWicket = ball.includes('W');
                const isSix = ball === '6';
                const isFour = ball === '4';
                const isExtra = ball.toLowerCase().includes('wd') || ball.toLowerCase().includes('nb');
                const display = ball === '0' ? '•' : ball;
                return (
                  <span
                    key={idx}
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-black border ${
                      isWicket
                        ? 'bg-red-600 text-white border-red-700'
                        : isSix
                        ? 'bg-purple-600 text-white border-purple-700'
                        : isFour
                        ? 'bg-blue-600 text-white border-blue-700'
                        : isExtra
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {display}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* CTAs & Mobile-Friendly Action Bar */}
        <div className="mt-4 pt-3 space-y-3 border-t border-slate-100">
          {/* Venue & Locality Tag */}
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5 font-medium truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
              <span className="truncate">{venueName}</span>
            </span>
            <span className="text-[11px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
              Verified Grassroots Match
            </span>
          </div>

          {/* Primary Action Buttons (Thumb Zone Optimized) */}
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <Link
              href={snapshot.match_id ? `/match/${snapshot.match_id}` : '/live'}
              className="flex-1 bg-[#102D24] hover:bg-[#16A36A] active:scale-[0.98] text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md min-h-[44px] cursor-pointer"
            >
              <span>View Full Ball-by-Ball Scorecard</span>
              <ArrowRight size={15} />
            </Link>

            <div className="flex items-center gap-2">
              {/* Only verified Scorers or Admins see Scorer Console button */}
              {isScorerOrAdmin && (
                <Link
                  href={`/scorer/${snapshot.match_id}`}
                  className="flex-1 sm:flex-initial bg-amber-400 hover:bg-amber-500 active:scale-[0.98] text-[#102D24] font-black py-3 px-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm min-h-[44px] cursor-pointer"
                  title="Official Ground Scorer Pad"
                >
                  <PenTool size={14} />
                  <span>Scorer Console</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setShowPoster(true)}
                className="bg-emerald-50 hover:bg-emerald-100 active:scale-[0.98] text-emerald-800 border border-emerald-300 font-bold py-3 px-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all min-h-[44px] cursor-pointer"
                title="Generate and Share Match Poster"
              >
                <Share2 size={15} />
                <span>Poster</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAiReport(true)}
                className="bg-purple-50 hover:bg-purple-100 active:scale-[0.98] text-purple-900 border border-purple-300 font-bold py-3 px-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all min-h-[44px] cursor-pointer"
                title="AI Match Insights & Hindi Match News"
              >
                <Sparkles size={14} className="text-purple-600" />
                <span className="hidden sm:inline">AI News</span>
              </button>
            </div>
          </div>

          {/* Scorer & Match Official Quick Tools Ribbon (Only visible to Scorer or Admin) */}
          {isScorerOrAdmin && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 pb-0.5 -mx-1 px-1 border-t border-slate-100/80">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                Official Tools:
              </span>
              <button
                type="button"
                onClick={() => setShowToss(true)}
                className="shrink-0 bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-900 border border-amber-300 font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-all min-h-[32px] cursor-pointer"
              >
                <Coins size={13} className="text-amber-600" />
                <span>Digital Toss</span>
              </button>

              <button
                type="button"
                onClick={() => setShowDls(true)}
                className="shrink-0 bg-blue-50 hover:bg-blue-100 active:scale-95 text-blue-900 border border-blue-300 font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition-all min-h-[32px] cursor-pointer"
              >
                <CloudRain size={13} className="text-blue-600" />
                <span>Rain DLS</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <AiMatchReportModal
        isOpen={showAiReport}
        onClose={() => setShowAiReport(false)}
        matchData={{
          tournamentName,
          matchNumber: roundName,
          venue: venueName,
          teamA: {
            name: snapshot.bowling_team_name,
            score: snapshot.target_runs ? snapshot.target_runs - 1 : 0,
            wickets: 0,
            overs: `${snapshot.max_overs}.0`,
          },
          teamB: {
            name: snapshot.batting_team_name,
            score: snapshot.total_runs,
            wickets: snapshot.total_wickets,
            overs: snapshot.overs_formatted,
            topBatter: { name: snapshot.current_striker.player_name, runs: snapshot.current_striker.runs, balls: snapshot.current_striker.balls, fours: snapshot.current_striker.fours, sixes: snapshot.current_striker.sixes },
          },
          result: 'Match in Progress',
          winnerTeam: snapshot.batting_team_name,
          margin: snapshot.runs_needed !== undefined ? `${snapshot.runs_needed} runs needed` : 'In Progress',
          manOfTheMatch: {
            name: snapshot.current_striker.player_name,
            team: snapshot.batting_team_name,
            performance: `${snapshot.current_striker.runs} runs (${snapshot.current_striker.balls}b)`,
            points: snapshot.current_striker.runs,
          },
        }}
      />

      <MatchPosterModal
        isOpen={showPoster}
        onClose={() => setShowPoster(false)}
        tournamentName={tournamentName}
        matchTitle={roundName}
        locality={venueName}
        teamA={{
          name: snapshot.batting_team_name,
          score: `${snapshot.total_runs}/${snapshot.total_wickets}`,
          overs: `${snapshot.overs_formatted} ov`,
        }}
        teamB={{
          name: snapshot.bowling_team_name,
          score: snapshot.target_runs ? `${snapshot.target_runs - 1}` : 'Yet to bat',
          overs: snapshot.target_runs ? `${snapshot.max_overs}.0 ov` : '0.0 ov',
        }}
        resultSummary={
          snapshot.runs_needed !== undefined && snapshot.balls_remaining !== undefined
            ? `Need ${snapshot.runs_needed} runs to win in ${snapshot.balls_remaining} balls`
            : 'Match in Progress'
        }
      />

      <RainDlsModal
        isOpen={showDls}
        onClose={() => setShowDls(false)}
        initialOriginalOvers={snapshot.max_overs}
        initialTeam1Score={snapshot.target_runs ? snapshot.target_runs - 1 : snapshot.total_runs}
        initialTeam1Wickets={snapshot.target_runs ? 0 : snapshot.total_wickets}
      />

      <DigitalTossModal
        isOpen={showToss}
        onClose={() => setShowToss(false)}
        team1Name={snapshot.bowling_team_name}
        team2Name={snapshot.batting_team_name}
        matchTitle={`${tournamentName} • ${roundName}`}
      />

      <PlayerInaamModal
        isOpen={!!inaamPlayer}
        onClose={() => setInaamPlayer(null)}
        playerName={inaamPlayer?.name}
        teamName={inaamPlayer?.team}
        playerRole={inaamPlayer?.role}
      />
    </div>
  );
}
