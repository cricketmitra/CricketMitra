'use client';

import React, { useEffect, useState } from 'react';
import { Radio, Tv, Link2, Check, X } from 'lucide-react';
import type { Match, MatchScoreSnapshot } from '../shared/types/index';
import { getYouTubeEmbedUrl } from '../shared/scoring/youtubeHelper';
import { updateMatchStreamUrl } from '../lib/supabaseClient';

interface YouTubeLiveBroadcastPlayerProps {
  match: Match;
  snapshot: MatchScoreSnapshot;
}

export default function YouTubeLiveBroadcastPlayer({
  match,
  snapshot,
}: YouTubeLiveBroadcastPlayerProps) {
  const extraMatch = match as typeof match & { youtube_live_url?: string | null };
  const initialUrl = match.youtube_stream_url || extraMatch.youtube_live_url || '';
  const [streamInput, setStreamInput] = useState(initialUrl);
  const [savedUrl, setSavedUrl] = useState(initialUrl);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [copiedOverlay, setCopiedOverlay] = useState(false);

  const handleCopyOverlayUrl = async () => {
    const url = `${window.location.origin}/match/${match.id}/overlay`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedOverlay(true);
      setTimeout(() => setCopiedOverlay(false), 3000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const liveUrl = match.youtube_stream_url || extraMatch.youtube_live_url || '';
  useEffect(() => {
    setSavedUrl(liveUrl);
    if (!editing) {
      setStreamInput(liveUrl);
    }
  }, [liveUrl, editing]);

  const embedUrl = getYouTubeEmbedUrl(savedUrl);

  const handleSaveStream = async () => {
    const trimmed = streamInput.trim();
    setStreamError(null);
    if (trimmed && !getYouTubeEmbedUrl(trimmed)) {
      setStreamError('Please enter a valid YouTube live URL.');
      return;
    }
    const ok = await updateMatchStreamUrl(match.id, trimmed || null);
    if (!ok) {
      setStreamError('Could not save stream link. Sign in as the assigned scorer or admin.');
      return;
    }
    setSavedUrl(trimmed);
    setEditing(false);
  };

  return (
    <div className="bg-[#0b1f19] rounded-3xl overflow-hidden border-2 border-emerald-800 shadow-xl text-white">
      {/* streamError displayed below */}
      {streamError && (
        <div className="px-4 py-2 bg-red-950 text-red-200 text-xs font-bold">{streamError}</div>
      )}
      {/* Top Broadcast Bar */}
      <div className="px-4 py-2.5 bg-[#102D24] border-b border-emerald-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-black">
          <span className="inline-flex items-center gap-1.5 bg-red-600 text-white px-2.5 py-0.5 rounded-full">
            <Radio size={12} className="animate-pulse" />
            <span>YOUTUBE LIVE + TV TICKER</span>
          </span>
          <span className="text-emerald-200 hidden sm:inline">
            {match.team_a_name} vs {match.team_b_name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyOverlayUrl}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-[#16A36A] hover:bg-emerald-600 text-white px-3 py-1 rounded-xl transition-colors"
            title="Paste this URL as a Browser Source in OBS Studio or Prism Live to show live score on YouTube itself"
          >
            {copiedOverlay ? <Check size={12} /> : <Tv size={12} />}
            <span>{copiedOverlay ? 'OBS Overlay URL Copied!' : 'Copy YouTube OBS Overlay'}</span>
          </button>

          <button
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-emerald-950 hover:bg-emerald-900 text-[#F4B942] border border-emerald-700 px-3 py-1 rounded-xl transition-colors"
          >
            <Link2 size={12} />
            <span>{embedUrl ? 'Change Host Stream' : 'Host: Connect YouTube Live'}</span>
          </button>
        </div>
      </div>

      {/* Host YouTube Channel / Live URL Input */}
      {editing && (
        <div className="p-3 bg-[#091a15] border-b border-emerald-800 flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={streamInput}
            onChange={(e) => setStreamInput(e.target.value)}
            placeholder="Paste YouTube Live URL (e.g. https://youtube.com/live/... or https://youtu.be/...)"
            className="flex-1 px-3 py-2 rounded-xl bg-white/10 border border-emerald-700 text-xs text-white placeholder-emerald-400/60 focus:outline-none focus:border-[#F4B942]"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveStream}
              className="inline-flex items-center gap-1 bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black px-3.5 py-2 rounded-xl"
            >
              <Check size={14} />
              <span>Connect</span>
            </button>
            <button
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl"
            >
              <X size={14} />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Video Player Area */}
      {embedUrl ? (
        <div className="relative w-full aspect-video bg-black">
          <iframe
            src={embedUrl}
            title="CricketMitra YouTube Live Match"
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="px-6 py-8 bg-gradient-to-br from-[#0b1f19] via-[#102D24] to-[#081510] flex flex-col items-center text-center space-y-2.5">
          <Tv size={36} className="text-[#F4B942]" />
          <div className="text-sm font-black text-white">
            Live Video Stream Ready for Tournament Host
          </div>
          <p className="text-xs text-emerald-200/80 max-w-md">
            Tournament host apna YouTube channel live stream link connect karke yahin match broadcast kar sakte hain — niche wala International TV Score Ticker real-time me chalta rahega.
          </p>
        </div>
      )}

      {/* INTERNATIONAL TV-STYLE SCOREBUG TICKER (Attached directly below Video) */}
      <div className="bg-gradient-to-r from-[#091813] via-[#102D24] to-[#091813] border-t-2 border-[#F4B942] px-3 sm:px-5 py-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {/* Left: Team Score + Overs + CRR */}
          <div className="lg:col-span-4 flex items-center justify-between lg:justify-start gap-3 bg-black/30 rounded-2xl px-3.5 py-2 border border-emerald-800/60">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                {snapshot.batting_team_name}
              </div>
              <div className="text-2xl font-black text-[#F4B942] leading-tight">
                {snapshot.total_runs}/{snapshot.total_wickets}
              </div>
            </div>
            <div className="text-right lg:text-left">
              <div className="text-xs font-bold text-white">
                OV {snapshot.overs_formatted}{' '}
                <span className="text-emerald-400">({match.overs})</span>
              </div>
              <div className="text-[11px] font-semibold text-emerald-200">
                CRR: {snapshot.current_run_rate}
                {snapshot.required_run_rate !== undefined && (
                  <span className="text-amber-300"> • RRR: {snapshot.required_run_rate}</span>
                )}
              </div>
            </div>
          </div>

          {/* Center: Batters on Crease */}
          <div className="lg:col-span-4 bg-black/30 rounded-2xl px-3.5 py-2 border border-emerald-800/60 space-y-1 text-xs">
            <div className="flex items-center justify-between font-bold">
              <span className="text-white truncate">★ {snapshot.current_striker.player_name}</span>
              <span className="text-[#F4B942] font-mono">
                {snapshot.current_striker.runs} ({snapshot.current_striker.balls})
              </span>
            </div>
            <div className="flex items-center justify-between text-emerald-200">
              <span className="truncate">{snapshot.current_non_striker.player_name}</span>
              <span className="font-mono">
                {snapshot.current_non_striker.runs} ({snapshot.current_non_striker.balls})
              </span>
            </div>
          </div>

          {/* Right: Bowler + This Over + Chase Equation */}
          <div className="lg:col-span-4 bg-black/30 rounded-2xl px-3.5 py-2 border border-emerald-800/60 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-200 truncate">
                🎳 {snapshot.current_bowler.player_name}
              </span>
              <span className="font-mono font-black text-white">
                {snapshot.current_bowler.wickets}-{snapshot.current_bowler.runs_conceded} (
                {snapshot.current_bowler.overs_formatted})
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {snapshot.recent_balls.slice(-6).map((b, i) => (
                  <span
                    key={i}
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                      b.includes('W')
                        ? 'bg-red-600 text-white'
                        : b === '6'
                        ? 'bg-purple-600 text-white'
                        : b === '4'
                        ? 'bg-blue-600 text-white'
                        : 'bg-emerald-900 text-emerald-100'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
              {snapshot.runs_needed !== undefined && (
                <span className="text-[10px] font-black text-[#F4B942] whitespace-nowrap">
                  Need {snapshot.runs_needed} in {snapshot.balls_remaining}b
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
