/**
 * CricketMitra Mobile - Central Cricket Data Store
 * Provides permanent player profiles, deduplication logic,
 * tournament host rules, Top 10 leaderboards, and universal search.
 */

import {
  fetchSupabaseTournaments,
  fetchSupabasePlayers,
} from './supabaseMobile';

export interface PlayerRecord {
  id: string;
  name: string;
  phone: string; // WhatsApp / Phone deduplication anchor
  locality: string;
  role: 'Batsman' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper';
  battingStyle: string;
  bowlingStyle: string;
  matchesPlayed: number;
  totalRuns: number;
  highestScore: string;
  fifties: number;
  hundreds: number;
  strikeRate: number;
  sixes: number;
  fours: number;
  wickets: number;
  economy: number;
  bestBowling: string;
  lastPlayedDate: string;
  lastMatch: string;
  groundsPlayed: string[]; // "Kaha Kaha Khela Hai"
  teamsRepresented: string[];
  verifiedId: string;
}

export interface TournamentRuleSet {
  allowReEntry: boolean; // Ek team haar jaane ke baad dobara entry le sakti hai ya nahi
  allowMultiTeamPlayer: boolean; // Ek hi tournament mein multiple teams se khel sakta hai ya nahi
  allowMultiTournamentPlayer: boolean; // Alag alag tournaments mein khel sakta hai (Default: true)
  maxSquadSize: number;
  minSquadSize: number;
}

export interface MobileTournament {
  id: string;
  name: string;
  locality: string;
  dates: string;
  status: 'ongoing' | 'registration_open' | 'completed';
  prize: string;
  entryFee: string;
  advanceDeposit?: number;
  organizerUpiId?: string;
  teamLimit?: number;
  overs: string;
  ballType: 'Leather' | 'Tennis';
  hostName: string;
  hostPhone: string;
  rules: TournamentRuleSet;
  teamsCount: number;
  registeredTeams: Array<{
    id: string;
    name: string;
    captain: string;
    captainPhone: string;
    isReEntry: boolean;
    utrNumber?: string;
    rejectionReason?: string;
    status: 'approved' | 'pending' | 'rejected';
  }>;
}

export const INITIAL_PLAYERS: PlayerRecord[] = [
  {
    id: 'p-01',
    name: 'Vicky Singh',
    phone: '+91 98765 43210',
    locality: 'Sarotiya, Mahagama (814165)',
    role: 'All-Rounder',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Medium Fast',
    matchesPlayed: 48,
    totalRuns: 1420,
    highestScore: '94*',
    fifties: 11,
    hundreds: 0,
    strikeRate: 154.3,
    sixes: 68,
    fours: 112,
    wickets: 52,
    economy: 6.8,
    bestBowling: '4/18',
    lastPlayedDate: '10 Nov 2026',
    lastMatch: 'SPL 2026 Match 7 vs Mahagama Royals',
    groundsPlayed: [
      'Gandhi Maidan, Sarotiya',
      'High School Ground, Mahagama',
      'Gandhi Stadium, Godda',
      'Kahalgaon Thermal Ground',
    ],
    teamsRepresented: ['Sarotiya Super Kings', 'Godda XI'],
    verifiedId: 'CM-PLY-814165-0001',
  },
  {
    id: 'p-02',
    name: 'Aman Kumar',
    phone: '+91 98765 43211',
    locality: 'Sarotiya, Mahagama',
    role: 'Batsman',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Off Spin',
    matchesPlayed: 42,
    totalRuns: 1310,
    highestScore: '104*',
    fifties: 9,
    hundreds: 1,
    strikeRate: 162.5,
    sixes: 74,
    fours: 98,
    wickets: 18,
    economy: 7.4,
    bestBowling: '3/22',
    lastPlayedDate: '10 Nov 2026',
    lastMatch: 'SPL 2026 Match 7 vs Mahagama Royals',
    groundsPlayed: [
      'Gandhi Maidan, Sarotiya',
      'Urjanagar Ground, Mahagama',
      'Gandhi Stadium, Godda',
    ],
    teamsRepresented: ['Sarotiya Super Kings'],
    verifiedId: 'CM-PLY-814165-0002',
  },
  {
    id: 'p-03',
    name: 'Rahul Ansari',
    phone: '+91 99341 55667',
    locality: 'Mahagama, Godda',
    role: 'Bowler',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Fast',
    matchesPlayed: 55,
    totalRuns: 340,
    highestScore: '38',
    fifties: 0,
    hundreds: 0,
    strikeRate: 124.0,
    sixes: 18,
    fours: 24,
    wickets: 78,
    economy: 5.9,
    bestBowling: '5/12',
    lastPlayedDate: '10 Nov 2026',
    lastMatch: 'SPL 2026 Match 7 vs Sarotiya Super Kings',
    groundsPlayed: [
      'High School Ground, Mahagama',
      'Gandhi Maidan, Sarotiya',
      'Pirpainti Ground, Bhagalpur',
      'Gandhi Stadium, Godda',
    ],
    teamsRepresented: ['Mahagama Royals', 'Mahagama Stars'],
    verifiedId: 'CM-PLY-814154-0003',
  },
  {
    id: 'p-04',
    name: 'Prince Tiwari',
    phone: '+91 98112 33445',
    locality: 'Kahalgaon, Bhagalpur',
    role: 'Batsman',
    battingStyle: 'Left Hand Bat',
    bowlingStyle: 'Right Arm Leg Spin',
    matchesPlayed: 36,
    totalRuns: 1140,
    highestScore: '88',
    fifties: 8,
    hundreds: 0,
    strikeRate: 148.8,
    sixes: 55,
    fours: 84,
    wickets: 8,
    economy: 8.1,
    bestBowling: '2/20',
    lastPlayedDate: '08 Nov 2026',
    lastMatch: 'SPL 2026 Match 5 vs Urjanagar Blasters',
    groundsPlayed: ['Kahalgaon Thermal Ground', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Kahalgaon Strikers'],
    verifiedId: 'CM-PLY-813203-0004',
  },
  {
    id: 'p-05',
    name: 'Md. Arbaaz',
    phone: '+91 97711 22334',
    locality: 'Mahagama, Godda',
    role: 'Wicket-Keeper',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'None',
    matchesPlayed: 44,
    totalRuns: 1050,
    highestScore: '76',
    fifties: 7,
    hundreds: 0,
    strikeRate: 139.2,
    sixes: 42,
    fours: 88,
    wickets: 0,
    economy: 0,
    bestBowling: '0/0',
    lastPlayedDate: '10 Nov 2026',
    lastMatch: 'SPL 2026 Match 7 vs Sarotiya Super Kings',
    groundsPlayed: [
      'High School Ground, Mahagama',
      'Gandhi Maidan, Sarotiya',
      'Gandhi Stadium, Godda',
    ],
    teamsRepresented: ['Mahagama Royals'],
    verifiedId: 'CM-PLY-814154-0005',
  },
  {
    id: 'p-06',
    name: 'Sachin Yadav',
    phone: '+91 93041 99881',
    locality: 'Urjanagar, Mahagama',
    role: 'Bowler',
    battingStyle: 'Left Hand Bat',
    bowlingStyle: 'Left Arm Orthodox',
    matchesPlayed: 39,
    totalRuns: 280,
    highestScore: '32',
    fifties: 0,
    hundreds: 0,
    strikeRate: 118.0,
    sixes: 12,
    fours: 19,
    wickets: 59,
    economy: 5.6,
    bestBowling: '4/14',
    lastPlayedDate: '09 Nov 2026',
    lastMatch: 'SPL 2026 Match 6 vs Godda Warriors',
    groundsPlayed: [
      'Urjanagar Ground, Mahagama',
      'Gandhi Maidan, Sarotiya',
      'High School Ground, Mahagama',
    ],
    teamsRepresented: ['Urjanagar Blasters'],
    verifiedId: 'CM-PLY-814154-0006',
  },
  {
    id: 'p-07',
    name: 'Deepak Murmu',
    phone: '+91 94701 44552',
    locality: 'Godda Town',
    role: 'Bowler',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Off Break',
    matchesPlayed: 32,
    totalRuns: 190,
    highestScore: '24',
    fifties: 0,
    hundreds: 0,
    strikeRate: 105.0,
    sixes: 6,
    fours: 14,
    wickets: 46,
    economy: 6.2,
    bestBowling: '4/21',
    lastPlayedDate: '09 Nov 2026',
    lastMatch: 'SPL 2026 Match 6 vs Urjanagar Blasters',
    groundsPlayed: ['Gandhi Stadium, Godda', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Godda Warriors'],
    verifiedId: 'CM-PLY-814133-0007',
  },
  {
    id: 'p-08',
    name: 'Rajnish Mishra',
    phone: '+91 96081 22331',
    locality: 'Meharama, Godda',
    role: 'Batsman',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Medium',
    matchesPlayed: 28,
    totalRuns: 890,
    highestScore: '82*',
    fifties: 6,
    hundreds: 0,
    strikeRate: 145.6,
    sixes: 49,
    fours: 65,
    wickets: 12,
    economy: 7.8,
    bestBowling: '2/15',
    lastPlayedDate: '07 Nov 2026',
    lastMatch: 'SPL 2026 Match 4 vs Sarotiya Super Kings',
    groundsPlayed: ['Meharama High School Ground', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Meharama Titans'],
    verifiedId: 'CM-PLY-814160-0008',
  },
  {
    id: 'p-09',
    name: 'Suraj Hansda',
    phone: '+91 97091 88776',
    locality: 'Boarijor, Godda',
    role: 'All-Rounder',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Fast Medium',
    matchesPlayed: 31,
    totalRuns: 720,
    highestScore: '65',
    fifties: 4,
    hundreds: 0,
    strikeRate: 151.2,
    sixes: 38,
    fours: 54,
    wickets: 34,
    economy: 6.5,
    bestBowling: '3/16',
    lastPlayedDate: '06 Nov 2026',
    lastMatch: 'SPL 2026 Match 3 vs Mahagama Royals',
    groundsPlayed: ['Boarijor Ground', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Santhal Pargana Challengers'],
    verifiedId: 'CM-PLY-814165-0009',
  },
  {
    id: 'p-10',
    name: 'Amitabh Jha',
    phone: '+91 91221 66554',
    locality: 'Pathargama, Godda',
    role: 'Batsman',
    battingStyle: 'Left Hand Bat',
    bowlingStyle: 'Right Arm Medium',
    matchesPlayed: 25,
    totalRuns: 680,
    highestScore: '71',
    fifties: 5,
    hundreds: 0,
    strikeRate: 138.4,
    sixes: 32,
    fours: 51,
    wickets: 6,
    economy: 7.9,
    bestBowling: '1/18',
    lastPlayedDate: '05 Nov 2026',
    lastMatch: 'SPL 2026 Match 2 vs Urjanagar Blasters',
    groundsPlayed: ['Pathargama Ground', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Pathargama Panthers'],
    verifiedId: 'CM-PLY-814147-0010',
  },
  {
    id: 'p-11',
    name: 'Gaurav Dubey',
    phone: '+91 93341 77665',
    locality: 'Kahalgaon, Bhagalpur',
    role: 'Bowler',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Leg Break',
    matchesPlayed: 29,
    totalRuns: 160,
    highestScore: '22',
    fifties: 0,
    hundreds: 0,
    strikeRate: 110.0,
    sixes: 5,
    fours: 11,
    wickets: 38,
    economy: 6.1,
    bestBowling: '4/19',
    lastPlayedDate: '08 Nov 2026',
    lastMatch: 'SPL 2026 Match 5 vs Urjanagar Blasters',
    groundsPlayed: ['Kahalgaon Thermal Ground', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Kahalgaon Strikers'],
    verifiedId: 'CM-PLY-813203-0011',
  },
  {
    id: 'p-12',
    name: 'Manish Soren',
    phone: '+91 98351 12244',
    locality: 'Sundarpahari, Godda',
    role: 'All-Rounder',
    battingStyle: 'Right Hand Bat',
    bowlingStyle: 'Right Arm Medium',
    matchesPlayed: 22,
    totalRuns: 540,
    highestScore: '59',
    fifties: 3,
    hundreds: 0,
    strikeRate: 142.0,
    sixes: 27,
    fours: 41,
    wickets: 25,
    economy: 6.9,
    bestBowling: '3/24',
    lastPlayedDate: '04 Nov 2026',
    lastMatch: 'SPL 2026 Match 1 vs Godda Warriors',
    groundsPlayed: ['Sundarpahari Ground', 'Gandhi Maidan, Sarotiya'],
    teamsRepresented: ['Sundarpahari Lions'],
    verifiedId: 'CM-PLY-814156-0012',
  },
];

export const INITIAL_TOURNAMENTS: MobileTournament[] = [
  {
    id: 't-spl-2026',
    name: 'Sarotiya Premier League 2026 (Season 4)',
    locality: 'Sarotiya, Mahagama, Godda (814165)',
    dates: '01 Nov – 15 Nov 2026',
    status: 'ongoing',
    prize: '₹25,000 + Trophy',
    entryFee: '₹1,500',
    overs: 'T20 (Leather Ball)',
    ballType: 'Leather',
    hostName: 'Pramod Kumar',
    hostPhone: '+91 91234 56789',
    teamsCount: 16,
    rules: {
      allowReEntry: true, // Host allowed eliminated teams to re-enter via knockout pool
      allowMultiTeamPlayer: false, // Rule: Ek khiladi ek hi tournament mein 2 team se nahi khel sakta
      allowMultiTournamentPlayer: true,
      maxSquadSize: 15,
      minSquadSize: 11,
    },
    registeredTeams: [
      {
        id: 'tm-1',
        name: 'Sarotiya Super Kings',
        captain: 'Vicky Singh',
        captainPhone: '+91 98765 43210',
        isReEntry: false,
        status: 'approved',
      },
      {
        id: 'tm-2',
        name: 'Mahagama Royals',
        captain: 'Md. Arbaaz',
        captainPhone: '+91 97711 22334',
        isReEntry: false,
        status: 'approved',
      },
      {
        id: 'tm-3',
        name: 'Urjanagar Blasters',
        captain: 'Sachin Yadav',
        captainPhone: '+91 93041 99881',
        isReEntry: true,
        status: 'approved',
      },
      {
        id: 'tm-4',
        name: 'Godda Warriors',
        captain: 'Deepak Murmu',
        captainPhone: '+91 94701 44552',
        isReEntry: false,
        status: 'approved',
      },
    ],
  },
  {
    id: 't-mah-t10',
    name: 'Mahagama Subdivision T10 Knockout Cup',
    locality: 'High School Ground, Mahagama',
    dates: '20 Nov – 28 Nov 2026',
    status: 'registration_open',
    prize: '₹15,000 + Trophy',
    entryFee: '₹1,000',
    overs: 'T10 (Tennis Ball)',
    ballType: 'Tennis',
    hostName: 'Kishore Jha',
    hostPhone: '+91 94311 88990',
    teamsCount: 24,
    rules: {
      allowReEntry: false, // Knockout strict: no re-entry
      allowMultiTeamPlayer: false,
      allowMultiTournamentPlayer: true,
      maxSquadSize: 14,
      minSquadSize: 10,
    },
    registeredTeams: [
      {
        id: 'tm-11',
        name: 'Mahagama Stars',
        captain: 'Ahmad Raza',
        captainPhone: '+91 98351 99221',
        isReEntry: false,
        status: 'approved',
      },
      {
        id: 'tm-12',
        name: 'Boarijor Tigers',
        captain: 'Suraj Hansda',
        captainPhone: '+91 97091 88776',
        isReEntry: false,
        status: 'pending',
      },
    ],
  },
  {
    id: 't-gda-open',
    name: 'Godda District Open Championship 2026',
    locality: 'Gandhi Stadium, Godda',
    dates: '05 Dec – 18 Dec 2026',
    status: 'registration_open',
    prize: '₹51,000 + Trophy',
    entryFee: '₹2,500',
    overs: 'T20 (Leather Ball)',
    ballType: 'Leather',
    hostName: 'District Cricket Association',
    hostPhone: '+91 98000 77665',
    teamsCount: 32,
    rules: {
      allowReEntry: false,
      allowMultiTeamPlayer: false,
      allowMultiTournamentPlayer: true,
      maxSquadSize: 16,
      minSquadSize: 11,
    },
    registeredTeams: [],
  },
];

class CricketDataStore {
  private static instance: CricketDataStore;
  private players: PlayerRecord[] = [];
  private tournaments: MobileTournament[] = [];

  private constructor() {}

  public static getInstance(): CricketDataStore {
    if (!CricketDataStore.instance) {
      CricketDataStore.instance = new CricketDataStore();
    }
    return CricketDataStore.instance;
  }

  public getAllPlayers(): PlayerRecord[] {
    return [...this.players];
  }

  public getPlayerById(id: string): PlayerRecord | undefined {
    return this.players.find((p) => p.id === id);
  }

  /**
   * Duplicate Player Detection:
   * Checks if player already exists by phone/WhatsApp number OR name + locality.
   * If existing, returns the existing record so it can be re-used rather than duplicating.
   */
  public findDuplicatePlayer(
    name: string,
    phone: string,
    locality: string
  ): PlayerRecord | null {
    const cleanPhone = phone.replace(/[\s-]/g, '');
    const cleanName = name.trim().toLowerCase();
    const cleanLoc = locality.trim().toLowerCase();

    // 1. Check exact phone / WhatsApp number match
    if (cleanPhone.length >= 10) {
      const matchByPhone = this.players.find((p) => {
        const pClean = p.phone.replace(/[\s-]/g, '');
        return (
          pClean.endsWith(cleanPhone.slice(-10)) ||
          cleanPhone.endsWith(pClean.slice(-10))
        );
      });
      if (matchByPhone) return matchByPhone;
    }

    // 2. Check name + locality match
    const matchByNameLoc = this.players.find(
      (p) =>
        p.name.toLowerCase() === cleanName &&
        p.locality.toLowerCase().includes(cleanLoc)
    );
    if (matchByNameLoc) return matchByNameLoc;

    return null;
  }

  /**
   * Registers a new player with duplicate safety check.
   */
  public registerPlayer(
    playerData: Omit<PlayerRecord, 'id' | 'verifiedId'>
  ): { player: PlayerRecord; isNew: boolean } {
    const existing = this.findDuplicatePlayer(
      playerData.name,
      playerData.phone,
      playerData.locality
    );

    if (existing) {
      return { player: existing, isNew: false };
    }

    const newId = `p-${Date.now()}`;
    const verifiedId = `CM-PLY-${Math.floor(100000 + Math.random() * 900000)}-${this.players.length + 1}`;
    const newPlayer: PlayerRecord = {
      ...playerData,
      id: newId,
      verifiedId,
    };
    this.players.push(newPlayer);
    return { player: newPlayer, isNew: true };
  }

  public async syncFromSupabase(): Promise<void> {
    try {
      const [dbTournaments, dbPlayers] = await Promise.all([
        fetchSupabaseTournaments(),
        fetchSupabasePlayers(),
      ]);
      if (Array.isArray(dbTournaments)) {
        this.tournaments = dbTournaments.map((t: any) => ({
          id: t.id,
          name: t.name,
          locality: t.venue_name || 'India',
          dates: `${t.start_date || ''} - ${t.end_date || ''}`,
          status:
            t.status === 'ongoing' || t.status === 'completed'
              ? t.status
              : 'registration_open',
          prize: `₹${Number(t.prize_first || 25000).toLocaleString('en-IN')}`,
          entryFee: `₹${Number(t.entry_fee || 1000).toLocaleString('en-IN')}`,
          overs: `${t.overs || 20} Overs`,
          ballType: t.ball_type === 'leather' ? 'Leather' : 'Tennis',
          hostName: t.organizer_name || 'Tournament Host',
          hostPhone: t.contact_number || '',
          rules: {
            allowReEntry: Boolean(t.allow_team_reentry),
            allowMultiTeamPlayer: Boolean(t.allow_multi_team_player_in_same_tournament),
            allowMultiTournamentPlayer: true,
            maxSquadSize: 15,
            minSquadSize: 11,
          },
          teamsCount: t.registered_teams_count || 0,
          registeredTeams: [],
        }));
      }
      if (Array.isArray(dbPlayers)) {
        this.players = dbPlayers.map((p: any) => ({
          id: p.id,
          name: p.full_name,
          phone: p.phone || '',
          locality: p.city || 'India',
          role: (p.playing_role as PlayerRecord['role']) || 'Batsman',
          battingStyle: p.batting_style || 'Right Hand Bat',
          bowlingStyle: p.bowling_style || 'Right Arm Medium',
          matchesPlayed: p.matches || 0,
          totalRuns: p.runs || 0,
          highestScore: String(p.highest_score || '0'),
          fifties: p.fifties || 0,
          hundreds: p.hundreds || 0,
          strikeRate: Number(p.batting_strike_rate || 0),
          sixes: p.sixes || 0,
          fours: p.fours || 0,
          wickets: p.wickets || 0,
          economy: Number(p.bowling_economy || 0),
          bestBowling: p.best_bowling_figures || '0/0',
          lastPlayedDate: p.last_match_date || '',
          lastMatch: '',
          groundsPlayed: p.venues_played_at || [],
          teamsRepresented: p.teams_played_for || [],
          verifiedId: p.id,
        }));
      }
    } catch {
      // Keep offline cache if network unavailable
    }
  }

  public getAllTournaments(): MobileTournament[] {
    return [...this.tournaments];
  }

  public getTournamentById(id: string): MobileTournament | undefined {
    return this.tournaments.find((t) => t.id === id);
  }

  /**
   * Team Registration with Host Rules Enforcement:
   * - Validates whether re-entry is allowed if team was previously eliminated.
   */
  public registerTeamForTournament(
    tournamentId: string,
    teamName: string,
    captainName: string,
    captainPhone: string,
    isReEntry: boolean
  ): { success: boolean; message: string } {
    const tournament = this.tournaments.find((t) => t.id === tournamentId);
    if (!tournament) {
      return { success: false, message: 'Tournament not found' };
    }

    if (isReEntry && !tournament.rules.allowReEntry) {
      return {
        success: false,
        message:
          'Is tournament mein re-entry allowed nahi hai. Tournament Host ne re-entry disable kiya hai.',
      };
    }

    // Check if team name already exists
    const existingTeam = tournament.registeredTeams.find(
      (t) => t.name.toLowerCase() === teamName.trim().toLowerCase()
    );
    if (existingTeam && !isReEntry) {
      return {
        success: false,
        message: 'Ye team pehle se registered hai.',
      };
    }

    tournament.registeredTeams.push({
      id: `tm-${Date.now()}`,
      name: teamName,
      captain: captainName,
      captainPhone,
      isReEntry,
      status: 'pending',
    });

    return {
      success: true,
      message: isReEntry
        ? 'Re-entry request tournament host ke pass approval ke liye bhej di gayi hai.'
        : 'Team registration successfully submitted for host approval.',
    };
  }

  /**
   * Top 10 Leaderboards across 6 categories
   */
  public getTop10OrangeCap(): PlayerRecord[] {
    return [...this.players].sort((a, b) => b.totalRuns - a.totalRuns).slice(0, 10);
  }

  public getTop10PurpleCap(): PlayerRecord[] {
    return [...this.players].sort((a, b) => b.wickets - a.wickets).slice(0, 10);
  }

  public getTop10Sixes(): PlayerRecord[] {
    return [...this.players].sort((a, b) => b.sixes - a.sixes).slice(0, 10);
  }

  public getTop10StrikeRate(): PlayerRecord[] {
    return [...this.players]
      .filter((p) => p.totalRuns >= 200)
      .sort((a, b) => b.strikeRate - a.strikeRate)
      .slice(0, 10);
  }

  public getTop10Economy(): PlayerRecord[] {
    return [...this.players]
      .filter((p) => p.wickets >= 10 && p.economy > 0)
      .sort((a, b) => a.economy - b.economy)
      .slice(0, 10);
  }

  public getTop10Matches(): PlayerRecord[] {
    return [...this.players].sort((a, b) => b.matchesPlayed - a.matchesPlayed).slice(0, 10);
  }

  /**
   * Universal Search Engine
   */
  public universalSearch(query: string): {
    players: PlayerRecord[];
    tournaments: MobileTournament[];
    teams: Array<{ teamName: string; tournamentName: string; captain: string }>;
  } {
    const q = query.trim().toLowerCase();
    if (!q) {
      return { players: [], tournaments: [], teams: [] };
    }

    const matchedPlayers = this.players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.locality.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q)
    );

    const matchedTournaments = this.tournaments.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.locality.toLowerCase().includes(q) ||
        t.overs.toLowerCase().includes(q)
    );

    const matchedTeams: Array<{
      teamName: string;
      tournamentName: string;
      captain: string;
    }> = [];

    this.tournaments.forEach((t) => {
      t.registeredTeams.forEach((tm) => {
        if (
          tm.name.toLowerCase().includes(q) ||
          tm.captain.toLowerCase().includes(q)
        ) {
          matchedTeams.push({
            teamName: tm.name,
            tournamentName: t.name,
            captain: tm.captain,
          });
        }
      });
    });

    return {
      players: matchedPlayers,
      tournaments: matchedTournaments,
      teams: matchedTeams,
    };
  }
}

export const cricketStore = CricketDataStore.getInstance();
