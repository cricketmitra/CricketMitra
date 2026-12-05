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
  revisedTarget: number;
  parScore: number;
  resourceFactor: number;
  summary: string;
}

/**
 * Computes a fair grassroots DLS / rain-revised target for limited-overs matches.
 * Uses remaining overs proportion adjusted for wickets in hand.
 */
export function calculateDlsTarget(input: DlsInput): DlsResult {
  const scheduled = Math.max(1, input.scheduledOvers);
  const revised = Math.max(1, Math.min(scheduled, input.revisedOvers));
  const wicketsLost = Math.max(0, Math.min(9, input.wicketsLost ?? 0));

  const overRatio = revised / scheduled;
  const wicketAdjustment = 1 + wicketsLost * 0.035;
  const resourceFactor = Number(Math.max(0.15, Math.min(1, overRatio * wicketAdjustment)).toFixed(3));

  const parScore = Math.floor(input.firstInningsRuns * resourceFactor);
  const revisedTarget = parScore + 1;

  return {
    revisedTarget,
    parScore,
    resourceFactor,
    summary: `Revised Target: ${revisedTarget} runs in ${revised} overs (Par: ${parScore})`,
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

  return [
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
    },
  ];
}
