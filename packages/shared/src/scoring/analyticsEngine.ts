/**
 * CricketMitra - Analytics, Chart Series, Commentary & Player Archetype Engine
 * Pure, isomorphic helpers shared across Web & Mobile.
 */

export interface OverSeriesPoint {
  over: number;
  runs: number;
  wickets: number;
  cumulativeRuns: number;
  runRate: number;
  requiredRunRate?: number;
}

export interface RunDistribution {
  dots: number;
  ones: number;
  twos: number;
  threes: number;
  fours: number;
  sixes: number;
  extras: number;
  totalRuns: number;
  boundaryRuns: number;
  boundaryPercentage: number;
  dotBallPercentage: number;
}

export interface PlayerArchetypeInput {
  playingRole?: string;
  runs?: number;
  matches?: number;
  battingAverage?: number;
  strikeRate?: number;
  sixes?: number;
  wickets?: number;
  economy?: number;
  isCaptain?: boolean;
}

export interface PlayerArchetypeBadge {
  label: string;
  tone: 'gold' | 'emerald' | 'purple' | 'blue' | 'slate';
  description: string;
}

/**
 * Generates Manhattan (runs/over), Worm (cumulative), and Run Rate series
 * from an array of per-over runs and wickets.
 */
export function computeInningsChartSeries(
  runsPerOver: number[],
  wicketsPerOver: number[] = [],
  targetRuns?: number,
  totalAllocatedOvers?: number
): OverSeriesPoint[] {
  let cumulative = 0;
  return runsPerOver.map((runs, idx) => {
    const over = idx + 1;
    cumulative += runs;
    const wickets = wicketsPerOver[idx] ?? 0;
    const runRate = Number((cumulative / over).toFixed(2));
    let requiredRunRate: number | undefined;
    if (
      targetRuns !== undefined &&
      totalAllocatedOvers !== undefined &&
      totalAllocatedOvers > over
    ) {
      const remainingRuns = Math.max(0, targetRuns - cumulative);
      const remainingOvers = totalAllocatedOvers - over;
      requiredRunRate = Number((remainingRuns / remainingOvers).toFixed(2));
    }
    return {
      over,
      runs,
      wickets,
      cumulativeRuns: cumulative,
      runRate,
      requiredRunRate,
    };
  });
}

/**
 * Computes run-type distribution (dots, 1s, 2s, 3s, 4s, 6s, extras) & boundary %.
 */
export function computeRunDistribution(input: {
  dots: number;
  ones: number;
  twos: number;
  threes: number;
  fours: number;
  sixes: number;
  extras: number;
}): RunDistribution {
  const boundaryRuns = input.fours * 4 + input.sixes * 6;
  const totalRuns =
    input.ones +
    input.twos * 2 +
    input.threes * 3 +
    boundaryRuns +
    input.extras;
  const totalBalls =
    input.dots +
    input.ones +
    input.twos +
    input.threes +
    input.fours +
    input.sixes;

  return {
    ...input,
    totalRuns,
    boundaryRuns,
    boundaryPercentage:
      totalRuns > 0 ? Number(((boundaryRuns / totalRuns) * 100).toFixed(1)) : 0,
    dotBallPercentage:
      totalBalls > 0 ? Number(((input.dots / totalBalls) * 100).toFixed(1)) : 0,
  };
}

export const SHOT_ZONES = [
  'Deep Cover',
  'Extra Cover',
  'Long Off',
  'Straight',
  'Long On',
  'Deep Mid-Wicket',
  'Square Leg',
  'Fine Leg',
  'Third Man',
  'Deep Point',
] as const;

export type ShotZone = (typeof SHOT_ZONES)[number];

export interface WagonWheelSector {
  zone: ShotZone;
  angleDeg: number;
  runs: number;
  fours: number;
  sixes: number;
  shots: number;
  percentage: number;
}

/**
 * Computes polar Wagon Wheel sectors across 10 fielding zones.
 */
export function computeWagonWheelZones(
  shots: Array<{ zone: string; runs: number }>
): WagonWheelSector[] {
  const counts = new Map<ShotZone, { runs: number; fours: number; sixes: number; shots: number }>();
  for (const z of SHOT_ZONES) {
    counts.set(z, { runs: 0, fours: 0, sixes: 0, shots: 0 });
  }
  let totalRuns = 0;
  for (const s of shots) {
    const zone = SHOT_ZONES.find((z) => z.toLowerCase() === s.zone.toLowerCase()) ?? 'Straight';
    const entry = counts.get(zone)!;
    entry.runs += s.runs;
    entry.shots += 1;
    if (s.runs === 4) entry.fours += 1;
    if (s.runs === 6) entry.sixes += 1;
    totalRuns += s.runs;
  }

  return SHOT_ZONES.map((zone, idx) => {
    const entry = counts.get(zone)!;
    return {
      zone,
      angleDeg: idx * (360 / SHOT_ZONES.length),
      runs: entry.runs,
      fours: entry.fours,
      sixes: entry.sixes,
      shots: entry.shots,
      percentage: totalRuns > 0 ? Number(((entry.runs / totalRuns) * 100).toFixed(1)) : 0,
    };
  });
}

/**
 * Generates CricHeroes-style ball-by-ball commentary enriched with shot zone & context.
 */
export function generateBallCommentary(params: {
  overBall: string;
  batterName: string;
  bowlerName: string;
  runs: number;
  isWicket?: boolean;
  dismissalType?: string;
  extraType?: 'wide' | 'no_ball' | 'bye' | 'leg_bye' | 'penalty';
  shotZone?: string;
}): string {
  const {
    overBall,
    batterName,
    bowlerName,
    runs,
    isWicket,
    dismissalType,
    extraType,
    shotZone,
  } = params;

  const zoneText = shotZone ? ` towards ${shotZone}` : '';

  if (isWicket) {
    const how = dismissalType ? dismissalType.replace('_', ' ') : 'out';
    return `${overBall} • WICKET! ${bowlerName} strikes! ${batterName} departs (${how})${zoneText}.`;
  }

  if (extraType === 'wide') {
    return `${overBall} • WIDE! ${bowlerName} strays down the channel, ${runs} extra run(s) added.`;
  }
  if (extraType === 'no_ball') {
    return `${overBall} • NO BALL! Overstepped by ${bowlerName}, free hit coming up (${runs} run(s)).`;
  }
  if (extraType === 'bye' || extraType === 'leg_bye') {
    return `${overBall} • ${extraType === 'bye' ? 'BYE' : 'LEG BYE'}! ${runs} run(s) sneaked${zoneText}.`;
  }
  if (extraType === 'penalty') {
    return `${overBall} • PENALTY! ${runs} penalty run(s) awarded to the batting side.`;
  }

  if (runs === 6) {
    return `${overBall} • SIX! Massive hit by ${batterName} off ${bowlerName}${zoneText || ' over the ropes'}!`;
  }
  if (runs === 4) {
    return `${overBall} • FOUR! Crisp stroke by ${batterName}${zoneText || ' piercing the gap'}!`;
  }
  if (runs === 0) {
    return `${overBall} • Dot ball. Tight line from ${bowlerName} to ${batterName}.`;
  }
  return `${overBall} • ${runs} run${runs > 1 ? 's' : ''}. ${batterName} works ${bowlerName}${zoneText}.`;
}

/**
 * Classifies a player into CricHeroes-style archetype badges based on career stats.
 */
export function classifyPlayerArchetypes(
  player: PlayerArchetypeInput
): PlayerArchetypeBadge[] {
  const badges: PlayerArchetypeBadge[] = [];

  if (player.isCaptain) {
    badges.push({
      label: 'Captain',
      tone: 'gold',
      description: 'Team skipper & tactical leader',
    });
  }

  const sr = player.strikeRate ?? 0;
  const avg = player.battingAverage ?? 0;
  const sixes = player.sixes ?? 0;
  const wickets = player.wickets ?? 0;
  const econ = player.economy ?? 99;

  if (sr >= 145 || sixes >= 15) {
    badges.push({
      label: sixes >= 20 ? 'Destroyer' : 'Hard Hitter',
      tone: 'purple',
      description: 'Explosive boundary & six-hitting striker',
    });
  } else if (avg >= 32) {
    badges.push({
      label: 'Classicist',
      tone: 'emerald',
      description: 'Consistent anchor with high batting average',
    });
  }

  if (wickets >= 15) {
    badges.push({
      label: 'Spearhead',
      tone: 'blue',
      description: 'Strike wicket-taker leading the attack',
    });
  }

  if (econ > 0 && econ <= 6.2 && wickets >= 5) {
    badges.push({
      label: 'Economist',
      tone: 'emerald',
      description: 'Disciplined bowler who dries up runs',
    });
  }

  if (badges.length === 0) {
    badges.push({
      label: 'Aspirant',
      tone: 'slate',
      description: 'Rising grassroots cricketer',
    });
  }

  return badges;
}
