import React from 'react';
import { Flame, Trophy, Target, Crown } from 'lucide-react';

interface PlayerStat {
  id?: string;
  full_name?: string;
  name?: string;
  team_name?: string;
  runs?: number;
  wickets?: number;
  sixes?: number;
  catches?: number;
}

interface TournamentCapsTrackerProps {
  players: PlayerStat[];
}

export default function TournamentCapsTracker({ players }: TournamentCapsTrackerProps) {
  if (!Array.isArray(players) || players.length === 0) return null;

  const getName = (p: PlayerStat) => p.full_name || p.name || 'Player';
  const orange = [...players].sort((a, b) => (b.runs || 0) - (a.runs || 0))[0];
  const purple = [...players].sort((a, b) => (b.wickets || 0) - (a.wickets || 0))[0];
  const sixes = [...players].sort((a, b) => (b.sixes || 0) - (a.sixes || 0))[0];
  const mvpScore = (p: PlayerStat) =>
    (p.runs || 0) + (p.wickets || 0) * 25 + (p.catches || 0) * 10;
  const mvp = [...players].sort((a, b) => mvpScore(b) - mvpScore(a))[0];

  const hasAnyStats =
    (orange?.runs || 0) > 0 ||
    (purple?.wickets || 0) > 0 ||
    (sixes?.sixes || 0) > 0 ||
    mvpScore(mvp || {}) > 0;

  if (!hasAnyStats) return null;

  const cards = [
    (orange?.runs || 0) > 0
      ? {
          title: 'Orange Cap',
          subtitle: 'Top Run Scorer',
          name: getName(orange),
          team: orange?.team_name,
          metric: `${orange?.runs || 0} Runs`,
          icon: Flame,
          accent: 'text-amber-600 bg-amber-50 border-amber-200',
        }
      : null,
    (purple?.wickets || 0) > 0
      ? {
          title: 'Purple Cap',
          subtitle: 'Top Wicket Taker',
          name: getName(purple),
          team: purple?.team_name,
          metric: `${purple?.wickets || 0} Wkts`,
          icon: Trophy,
          accent: 'text-purple-700 bg-purple-50 border-purple-200',
        }
      : null,
    (sixes?.sixes || 0) > 0
      ? {
          title: 'Most Sixes',
          subtitle: 'Power Hitter',
          name: getName(sixes),
          team: sixes?.team_name,
          metric: `${sixes?.sixes || 0} Sixes`,
          icon: Target,
          accent: 'text-red-600 bg-red-50 border-red-200',
        }
      : null,
    mvpScore(mvp || {}) > 0
      ? {
          title: 'Tournament MVP',
          subtitle: 'Live Impact Leader',
          name: getName(mvp),
          team: mvp?.team_name,
          metric: `${mvpScore(mvp)} Pts`,
          icon: Crown,
          accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        }
      : null,
  ].filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (cards.length === 0) return null;

  return (
    <section className="cm-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-black text-[#102D24]">
            Live Caps &amp; MVP Tracker
          </h2>
          <p className="text-xs text-slate-500">
            Auto-calculated from recorded match performances.
          </p>
        </div>
        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-[#16A36A] border border-emerald-200">
          Auto Updated
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.title}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-black uppercase ${c.accent}`}>
                  <Icon size={12} aria-hidden="true" />
                  <span>{c.title}</span>
                </span>
              </div>
              <div className="font-black text-sm text-[#102D24] truncate">{c.name}</div>
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-slate-500 truncate">{c.team || c.subtitle}</span>
                <span className="font-black text-[#102D24] shrink-0">{c.metric}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
