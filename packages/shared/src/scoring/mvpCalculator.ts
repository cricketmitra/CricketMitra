/**
 * CricketMitra - MVP & Fair Play Awards Calculator
 * Computes objective Player Performance Points to determine Man of the Match,
 * Orange Cap (Top Run Scorer), and Purple Cap (Top Wicket Taker).
 */

export interface PlayerMatchPerformance {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  batting?: {
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    isOut: boolean;
  };
  bowling?: {
    overs: number;
    maidens: number;
    runsConceded: number;
    wickets: number;
    dotBalls: number;
  };
  fielding?: {
    catches: number;
    runOuts: number;
    stumpings: number;
  };
}

export interface PlayerPointsBreakdown {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  battingPoints: number;
  bowlingPoints: number;
  fieldingPoints: number;
  bonusPoints: number;
  totalPoints: number;
  highlightText: string;
}

/**
 * Calculates MVP points for an individual player in a match.
 */
export function calculatePlayerMVPPoints(performance: PlayerMatchPerformance): PlayerPointsBreakdown {
  let battingPoints = 0;
  let bowlingPoints = 0;
  let fieldingPoints = 0;
  let bonusPoints = 0;
  const highlights: string[] = [];

  // 1. Batting Points
  if (performance.batting) {
    const { runs, balls, fours, sixes } = performance.batting;
    battingPoints += runs * 1.0;
    battingPoints += fours * 1.0;
    battingPoints += sixes * 2.5;

    // Milestone bonuses
    if (runs >= 100) {
      bonusPoints += 35;
      highlights.push(`Century (${runs})`);
    } else if (runs >= 50) {
      bonusPoints += 15;
      highlights.push(`Fifty (${runs})`);
    } else if (runs >= 30) {
      bonusPoints += 5;
    }

    // Strike Rate Bonus (minimum 15 balls faced)
    if (balls >= 15) {
      const strikeRate = (runs / balls) * 100;
      if (strikeRate >= 200) {
        bonusPoints += 15;
      } else if (strikeRate >= 150) {
        bonusPoints += 8;
      }
    }

    if (runs > 0) {
      highlights.push(`${runs} off ${balls}b`);
    }
  }

  // 2. Bowling Points
  if (performance.bowling) {
    const { overs, maidens, runsConceded, wickets, dotBalls } = performance.bowling;
    bowlingPoints += wickets * 25.0;
    bowlingPoints += maidens * 15.0;
    bowlingPoints += dotBalls * 1.0;

    // Haul bonuses
    if (wickets >= 5) {
      bonusPoints += 35;
      highlights.push(`5-Wicket Haul (${wickets}/${runsConceded})`);
    } else if (wickets >= 3) {
      bonusPoints += 15;
      highlights.push(`3-Wicket Haul (${wickets}/${runsConceded})`);
    } else if (wickets > 0) {
      highlights.push(`${wickets}/${runsConceded} (${overs} ov)`);
    }

    // Economy Bonus (minimum 2 overs bowled)
    if (overs >= 2) {
      const economy = runsConceded / overs;
      if (economy <= 5.0) {
        bonusPoints += 12;
      } else if (economy <= 6.5) {
        bonusPoints += 6;
      }
    }
  }

  // 3. Fielding Points
  if (performance.fielding) {
    const { catches, runOuts, stumpings } = performance.fielding;
    fieldingPoints += catches * 10.0;
    fieldingPoints += runOuts * 15.0;
    fieldingPoints += stumpings * 12.0;

    if (catches > 0) highlights.push(`${catches} catch${catches > 1 ? 'es' : ''}`);
    if (runOuts > 0) highlights.push(`${runOuts} run out`);
    if (stumpings > 0) highlights.push(`${stumpings} stumping`);
  }

  const totalPoints = Math.round((battingPoints + bowlingPoints + fieldingPoints + bonusPoints) * 10) / 10;

  return {
    playerId: performance.playerId,
    playerName: performance.playerName,
    teamId: performance.teamId,
    teamName: performance.teamName,
    battingPoints: Math.round(battingPoints * 10) / 10,
    bowlingPoints: Math.round(bowlingPoints * 10) / 10,
    fieldingPoints: Math.round(fieldingPoints * 10) / 10,
    bonusPoints: Math.round(bonusPoints * 10) / 10,
    totalPoints,
    highlightText: highlights.join(' • ') || 'Contribution to squad',
  };
}

/**
 * Ranks all players and selects the Man of the Match.
 */
export function determineManOfTheMatch(performances: PlayerMatchPerformance[]): {
  manOfTheMatch: PlayerPointsBreakdown | null;
  rankings: PlayerPointsBreakdown[];
} {
  if (performances.length === 0) {
    return { manOfTheMatch: null, rankings: [] };
  }
  const points = performances.map(calculatePlayerMVPPoints);
  points.sort((a, b) => b.totalPoints - a.totalPoints);

  return {
    manOfTheMatch: points[0] ?? null,
    rankings: points,
  };
}
