/**
 * CricketMitra - DLS / Rain Rule, Super Over & Auto Knockout Generator
 */

export interface DlsInput {
  firstInningsRuns: number;
  scheduledOvers: number;
  revisedOvers: number;
  wicketsLost?: number;
}

export interface DlsResult {
  supported: boolean;
  revisedTarget: number;
  parScore: number;
  resourceFactor: number;
  summary: string;
}

/**
 * Official DLS requires the ICC resource table and match-state inputs (wickets
 * in hand at each interruption, overs remaining). The previous heuristic was
 * not mathematically valid, so DLS calculation is intentionally disabled until
 * a verified implementation is provided. Do not present heuristic output as an
 * official revised target.
 */
export const DLS_SUPPORTED = false;

export function calculateDlsTarget(_input: DlsInput): DlsResult {
  return {
    supported: false,
    revisedTarget: 0,
    parScore: 0,
    resourceFactor: 0,
    summary:
      'DLS revised-target calculation is disabled. This build does not contain a verified ICC DLS resource table; use an official scorer/umpire ruling.',
  };
}

export interface SuperOverConfig {
  overs: number;
  maxWickets: number;
  teamAName: string;
  teamBName: string;
  label: string;
}

export function createSuperOverConfig(teamAName: string, teamBName: string): SuperOverConfig {
  return {
    overs: 1,
    maxWickets: 2,
    teamAName,
    teamBName,
    label: `Super Over: ${teamAName} vs ${teamBName} (1 Over, Max 2 Wickets)`,
  };
}

export interface StandingEntry {
  team_id?: string;
  team_name: string;
  points: number;
  won?: number;
  net_run_rate?: number;
  nrr?: number;
}

export interface KnockoutFixture {
  round_name: string;
  team_a_name: string;
  team_b_name: string;
  team_a_id?: string;
  team_b_id?: string;
}

export function generateKnockoutFixtures(standings: StandingEntry[]): KnockoutFixture[] {
  const sorted = [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const nrrA = a.net_run_rate ?? a.nrr ?? 0;
    const nrrB = b.net_run_rate ?? b.nrr ?? 0;
    if (nrrB !== nrrA) return nrrB - nrrA;
    if ((b.won ?? 0) !== (a.won ?? 0)) return (b.won ?? 0) - (a.won ?? 0);
    return a.team_name.localeCompare(b.team_name);
  });

  if (sorted.length < 2) return [];
  if (sorted.length < 4) {
    return [
      {
        round_name: 'Grand Final',
        team_a_name: sorted[0].team_name,
        team_b_name: sorted[1].team_name,
        team_a_id: sorted[0].team_id,
        team_b_id: sorted[1].team_id,
      },
    ];
  }

  // Build a power-of-two bracket; higher seeds receive byes when the team count
  // is not an exact power of two.
  let bracketSize = 4;
  while (bracketSize < sorted.length) bracketSize *= 2;
  const byes = bracketSize - sorted.length;
  const roundName =
    bracketSize === 4
      ? 'Semi-Final'
      : bracketSize === 8
        ? 'Quarter-Final'
        : bracketSize === 16
          ? 'Round of 16'
          : `Round of ${bracketSize}`;

  const fixtures: KnockoutFixture[] = [];
  const useByeFixtures = bracketSize > 4;
  // Top seeds with byes are emitted as explicit bye fixtures so the bracket
  // remains complete and transparent to organizers.
  for (let seed = 0; seed < byes; seed++) {
    const team = sorted[seed];
    fixtures.push({
      round_name: roundName,
      team_a_name: team.team_name,
      team_b_name: 'BYE',
      team_a_id: team.team_id,
    });
  }

  const players = sorted.slice(byes);
  const pairingCount = players.length / 2;
  if (bracketSize === 4) {
    // Preserve the established 1v4, 2v3 semi-final layout.
    fixtures.push(
      {
        round_name: 'Semi-Final 1',
        team_a_name: sorted[0].team_name,
        team_b_name: sorted[3].team_name,
        team_a_id: sorted[0].team_id,
        team_b_id: sorted[3].team_id,
      },
      {
        round_name: 'Semi-Final 2',
        team_a_name: sorted[1].team_name,
        team_b_name: sorted[2].team_name,
        team_a_id: sorted[1].team_id,
        team_b_id: sorted[2].team_id,
      },
      {
        round_name: 'Grand Final',
        team_a_name: 'Winner SF-1',
        team_b_name: 'Winner SF-2',
      }
    );
    return fixtures;
  }

  for (let i = 0; i < pairingCount; i++) {
    const high = sorted[byes + i];
    const low = players[players.length - 1 - i];
    fixtures.push({
      round_name: roundName,
      team_a_name: high.team_name,
      team_b_name: low.team_name,
      team_a_id: high.team_id,
      team_b_id: low.team_id,
    });
  }

  if (useByeFixtures) {
    const nextRound = bracketSize / 2;
    let roundsLeft = nextRound;
    let roundIndex = 1;
    while (roundsLeft >= 2) {
      const name =
        roundsLeft === 2
          ? 'Grand Final'
          : roundsLeft === 4
            ? 'Semi-Final'
            : roundsLeft === 8
              ? 'Quarter-Final'
              : `Round of ${roundsLeft}`;
      const count = roundsLeft / 2;
      for (let i = 0; i < count; i++) {
        fixtures.push({
          round_name: count > 1 ? `${name} ${i + 1}` : name,
          team_a_name: 'TBD',
          team_b_name: 'TBD',
        });
      }
      roundsLeft /= 2;
      roundIndex++;
    }
  }
  return fixtures;
}
