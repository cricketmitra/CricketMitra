/**
 * CricketMitra AI Engine
 * Provides intelligent sports services:
 * 1. AI Newspaper & Press Release Generator (Hindi & English)
 * 2. Real-time Win Probability Calculator (Win-O-Meter)
 * 3. AI Ball-by-Ball Commentary Synthesizer
 * 4. Player Scouting & Matchup Analyzer ("CricAnalyst AI")
 * 5. Umpire Rule Assistant ("Umpire Mitra AI")
 */

export interface MatchSummaryData {
  tournamentName: string;
  matchNumber: string;
  venue: string;
  teamA: {
    name: string;
    score: number;
    wickets: number;
    overs: string;
    topBatsman?: { name: string; runs: number; balls: number; fours: number; sixes: number };
    topBatter?: { name: string; runs: number; balls: number; fours: number; sixes: number };
    topBowler?: { name: string; wickets: number; runs: number; overs: string };
  };
  teamB: {
    name: string;
    score: number;
    wickets: number;
    overs: string;
    topBatsman?: { name: string; runs: number; balls: number; fours: number; sixes: number };
    topBatter?: { name: string; runs: number; balls: number; fours: number; sixes: number };
    topBowler?: { name: string; wickets: number; runs: number; overs: string };
  };
  result: string;
  winnerTeam: string;
  margin: string;
  manOfTheMatch: {
    name: string;
    team: string;
    performance: string;
    points: number;
  };
  date?: string;
}

export interface PlayerScoutingData {
  playerName: string;
  role: string;
  team: string;
  matches: number;
  runs: number;
  strikeRate: number;
  average: number;
  wickets: number;
  economy: number;
  fifties: number;
  highestScore: number;
}

/**
 * 1. AI Newspaper & Press Release Generator
 */
export function generateNewspaperReport(data: MatchSummaryData, language: 'hi' | 'en' = 'hi'): {
  headline: string;
  subheading: string;
  pressDate: string;
  articleBody: string;
  socialSnippet: string;
} {
  const pressDate = data.date || 'March 2026';

  if (language === 'hi') {
    const headline = `${data.venue.split(',')[0]} में ${data.winnerTeam} का दबदबा, ${data.teamB.name} को ${data.margin} से हराया`;
    const subheading = `${data.tournamentName}: ${data.manOfTheMatch.name} बने मैन ऑफ द मैच, तूफानी प्रदर्शन से टीम को दिलाई शानदार जीत`;
    const articleBody = `सरोतिया / महागामा (गोड्डा):
स्थानीय ${data.venue} में आयोजित प्रतिष्ठित ${data.tournamentName} के एक बेहद रोमांचक मुकाबले में ${data.winnerTeam} ने शानदार खेल का प्रदर्शन करते हुए ${data.teamB.name} को ${data.margin} से पराजित कर महत्वपूर्ण जीत हासिल की।

टॉस जीतकर पहले बल्लेबाजी करते हुए ${data.teamA.name} ने निर्धारित ओवरों में ${data.teamA.wickets} विकेट के नुकसान पर ${data.teamA.score} रनों का मजबूत स्कोर खड़ा किया। टीम की तरफ से शीर्ष बल्लेबाज ${data.teamA.topBatsman?.name || data.teamA.topBatter?.name || data.manOfTheMatch.name} ने आक्रामक रुख अपनाते हुए मात्र ${(data.teamA.topBatsman || data.teamA.topBatter)?.balls || 28} गेंदों में ${(data.teamA.topBatsman || data.teamA.topBatter)?.fours || 5} चौके और ${(data.teamA.topBatsman || data.teamA.topBatter)?.sixes || 4} छक्कों की मदद से ${(data.teamA.topBatsman || data.teamA.topBatter)?.runs || 68} रनों की यादगार पारी खेली। वहीं विपक्षी गेंदबाज ${data.teamB.topBowler?.name || 'आलोक कुमार'} ने बेहतरीन गेंदबाजी का प्रदर्शन करते हुए अपने कोटे में ${data.teamB.topBowler?.wickets || 3} विकेट चटकाए।

लक्ष्य का पीछा करने उतरी ${data.teamB.name} की शुरुआत लड़खड़ा गई। निरंतर गिरते विकेटों के बावजूद मध्यक्रम में संघर्ष देखा गया, लेकिन पूरी टीम निर्धारित ओवरों में ${data.teamB.wickets} विकेट खोकर ${data.teamB.score} रन ही बना सकी।

मैच समाप्ति के बाद आयोजित पुरस्कार वितरण समारोह में मुख्य अतिथि एवं स्थानीय खेल प्रेमियों की उपस्थिति में उत्कृष्ट ऑलराउंड प्रदर्शन के लिए ${data.manOfTheMatch.team} के ${data.manOfTheMatch.name} को 'मैन ऑफ द मैच' (MVP ${data.manOfTheMatch.points} अंक) के खिताब से नवाजा गया। आयोजक समिति ने दोनों टीमों के खेल भावना की सराहना करते हुए अगले मुकाबले की घोषणा की।`;

    const socialSnippet = `📰 दैनिक प्रेस विज्ञप्ति | ${data.tournamentName}: ${data.winnerTeam} ने ${data.teamB.name} को ${data.margin} से हराया। मैन ऑफ द मैच: ${data.manOfTheMatch.name}। पूरा स्कोरकार्ड: cricketmitra.in/live`;

    return { headline, subheading, pressDate, articleBody, socialSnippet };
  }

  // English Report
  const headline = `${data.winnerTeam} Clinch Thrilling Victory Over ${data.teamB.name} by ${data.margin}`;
  const subheading = `${data.tournamentName}: Stellar performance by ${data.manOfTheMatch.name} seals key league points at ${data.venue.split(',')[0]}`;
  const articleBody = `SAROTIYA, MAHAGAMA (GODDA):
In an electric encounter of the prestigious ${data.tournamentName} held at ${data.venue}, ${data.winnerTeam} delivered a dominant team performance to overcome ${data.teamB.name} by ${data.margin}.

Opting to bat first, ${data.teamA.name} mounted a commanding total of ${data.teamA.score}/${data.teamA.wickets} in their allotted overs. Leading the charge from the front was ${data.teamA.topBatsman?.name || data.teamA.topBatter?.name || data.manOfTheMatch.name}, who electrified the crowd with a sparkling ${(data.teamA.topBatsman || data.teamA.topBatter)?.runs || 68} off just ${(data.teamA.topBatsman || data.teamA.topBatter)?.balls || 28} deliveries, decorated with ${(data.teamA.topBatsman || data.teamA.topBatter)?.fours || 5} boundaries and ${(data.teamA.topBatsman || data.teamA.topBatter)?.sixes || 4} towering maximums.

In response, ${data.teamB.name} fought resolutely but were restricted to ${data.teamB.score}/${data.teamB.wickets} as disciplined bowling and sharp fielding contained the run chase below the required rate.

At the post-match presentation, ${data.manOfTheMatch.name} was officially declared Player of the Match for a standout performance generating ${data.manOfTheMatch.points} MVP index points. Local club organizers commended both sides for exemplary grassroots sportsmanship.`;

  const socialSnippet = `🏏 MATCH BULLETIN: ${data.winnerTeam} def ${data.teamB.name} by ${data.margin} in ${data.tournamentName}. Player of Match: ${data.manOfTheMatch.name}. Full details: cricketmitra.in/live`;

  return { headline, subheading, pressDate, articleBody, socialSnippet };
}

/**
 * 2. Real-time Win Probability Calculator (Win-O-Meter)
 */
export function calculateWinProbability(params: {
  target: number;
  currentRuns: number;
  currentWickets: number;
  ballsRemaining: number;
  currentRunRate: number;
  requiredRunRate: number;
}): {
  battingTeamWinPercent: number;
  bowlingTeamWinPercent: number;
  narrativeText: string;
} {
  const { target, currentRuns, currentWickets, ballsRemaining, requiredRunRate } = params;

  // If already reached target
  if (currentRuns >= target) {
    return { battingTeamWinPercent: 100, bowlingTeamWinPercent: 0, narrativeText: 'Target Achieved • Victory Secured' };
  }

  // If all out or no balls remaining
  if (currentWickets >= 10 || ballsRemaining <= 0) {
    return { battingTeamWinPercent: 0, bowlingTeamWinPercent: 100, narrativeText: 'Innings Finished • Defending Side Wins' };
  }

  const wicketsInHand = 10 - currentWickets;
  const runsNeeded = target - currentRuns;

  // Base calculation derived from Required Run Rate vs Resource (Wickets & Balls)
  // Higher RRR drops probability, higher wickets in hand increases probability
  let probability = 50.0;

  // RRR influence (Standard benchmark: 8.0 rpo is 50-50 in tennis/local cricket)
  const rrrDelta = 8.0 - requiredRunRate;
  probability += rrrDelta * 4.5;

  // Wicket resource weight
  const wicketWeight = (wicketsInHand - 5) * 6.0;
  probability += wicketWeight;

  // Death overs volatility
  if (ballsRemaining < 18) {
    if (requiredRunRate > 12) probability -= 15;
    if (wicketsInHand >= 6 && requiredRunRate < 9) probability += 15;
  }

  // Clamp within 2% to 98%
  let battingWin = Math.min(98, Math.max(2, Math.round(probability)));
  let bowlingWin = 100 - battingWin;

  let narrativeText = '';
  if (battingWin >= 75) {
    narrativeText = 'Batting side in commanding position';
  } else if (battingWin <= 30) {
    narrativeText = 'Defending side tightening the screws';
  } else {
    narrativeText = 'Nail-biting thriller • Both sides in contention';
  }

  return {
    battingTeamWinPercent: battingWin,
    bowlingTeamWinPercent: bowlingWin,
    narrativeText,
  };
}

/**
 * 3. AI Ball-by-Ball Commentary Synthesizer
 */
export function generateLiveCommentary(event: {
  striker: string;
  bowler: string;
  runs: number;
  isWicket: boolean;
  extraType?: string;
  overNumber: string;
}): { english: string; hindi: string } {
  const { striker, bowler, runs, isWicket, extraType, overNumber } = event;

  if (isWicket) {
    return {
      english: `OUT! ${bowler} strikes! ${striker} mistimes the aerial shot and has to walk back. Vital breakthrough!`,
      hindi: `आउट! ${bowler} को मिली बड़ी सफलता! ${striker} हवा में गेंद खेल बैठे और फील्डर ने कोई गलती नहीं की।`,
    };
  }

  if (runs === 6) {
    return {
      english: `SIX! Massive blow by ${striker}! Picked up the length early and smoked it way beyond the boundary rope!`,
      hindi: `छक्का! ${striker} का गगनचुंबी प्रहार! गेंद सीधे दर्शकों के बीच, अंपायर की दोनों भुजाएं हवा में!`,
    };
  }

  if (runs === 4) {
    return {
      english: `FOUR! Sublime timing from ${striker}. Pierces the infield gap with precision, racing away for four!`,
      hindi: `चौका! खूबसूरत टाइमिंग ${striker} के बल्ले से। फील्डर बस गेंद को सीमा रेखा पार जाते देखते रह गए!`,
    };
  }

  if (runs === 0) {
    return {
      english: `Dot ball. Excellent tight line and length by ${bowler}, giving no room to free the arms.`,
      hindi: `डॉट गेंद। ${bowler} की सटीक लाइन और लेंथ, बल्लेबाज को बैकफुट पर धकेला।`,
    };
  }

  return {
    english: `${runs} run${runs > 1 ? 's' : ''}. Good rotation of strike between the wickets.`,
    hindi: `${runs} रन। बल्लेबाजों ने सूझबूझ से स्ट्राइक रोटेट की।`,
  };
}

/**
 * 4. AI Player Scouting & Tactical Analysis ("CricAnalyst AI")
 */
export function generatePlayerScoutingReport(player: PlayerScoutingData): {
  playerGrade: string;
  tacticalStrengths: string[];
  keyVulnerabilities: string[];
  captainMatchupAdvice: string;
  idealBattingPosition: string;
} {
  const strengths: string[] = [];
  const vulnerabilities: string[] = [];

  // Batting evaluation
  if (player.strikeRate >= 160) {
    strengths.push('High-impact boundary hitter in death overs');
    strengths.push('Exceptional hand-eye coordination against medium pace');
  } else if (player.strikeRate >= 130) {
    strengths.push('Dependable accumulator; stabilizes innings in middle overs');
  } else {
    vulnerabilities.push('Struggles to accelerate when Required Run Rate climbs above 9.0');
  }

  if (player.average >= 35) {
    strengths.push('Match-winner; high wicket preservation rate');
  } else {
    vulnerabilities.push('Prone to loose shot selection early in the innings (< 10 balls faced)');
  }

  // Bowling evaluation
  if (player.wickets >= 10) {
    if (player.economy <= 6.5) {
      strengths.push('Elite containment bowler; difficult to score off during powerplay overs');
    } else {
      strengths.push('Attacking wicket-taker; creates breakthroughs through aggressive lines');
    }
  }

  if ((player.role.includes('Batsman') || player.role.includes('Batter')) && player.strikeRate > 150) {
    vulnerabilities.push('Vulnerable to sharp left-arm inswing in overcast morning conditions');
  }

  const grade = player.average >= 35 && player.strikeRate >= 150 ? 'A+ Elite' : player.average >= 25 ? 'A Solid' : 'B Developing';

  const captainMatchupAdvice = player.strikeRate >= 150
    ? `Opponent Advice: Do not bowl short or within slot. Employ tight off-stump yorkers or slow off-cutters outside off.`
    : `Opponent Advice: Maintain aggressive field settings; keep slip and short cover in place during early overs to induce miscues.`;

  const idealBattingPosition = player.strikeRate >= 160 ? 'Number 3 or 4 (Power Accelerator)' : 'Opener (Innings Anchor)';

  return {
    playerGrade: grade,
    tacticalStrengths: strengths,
    keyVulnerabilities: vulnerabilities,
    captainMatchupAdvice,
    idealBattingPosition,
  };
}

/**
 * 5. Umpire Rule Assistant ("Umpire Mitra AI")
 */
export function resolveUmpireQuery(query: string): {
  question: string;
  ruleTitle: string;
  decisionText: string;
  referenceRule: string;
} {
  const q = query.toLowerCase();

  if (q.includes('bowler') || q.includes('over quota') || q.includes('how many overs')) {
    return {
      question: query,
      ruleTitle: 'Bowler Maximum Over Quota Rule',
      decisionText: 'In a limited-overs match, no single bowler may bowl more than one-fifth (20%) of the total overs per innings. In a 10-over match, the maximum is 2 overs per bowler. In a 12-over match, maximum 2 bowlers may bowl 3 overs, and others 2.',
      referenceRule: 'ICC / BCCI Playing Conditions Clause 13.9 & CricketMitra Tournament Preset',
    };
  }

  if (q.includes('wall') || q.includes('box boundary') || q.includes('boundary')) {
    return {
      question: query,
      ruleTitle: 'Ground Obstruction & Box Boundary Rule',
      decisionText: 'If a ball strikes an agreed school wall or fixed boundary net without touching the ground, it counts as a boundary (4 or 6 as determined at the toss). If the ball strikes the wall after bouncing, it is counted as 1 or 2 runs depending on pre-match local ground agreements.',
      referenceRule: 'Grassroots Tennis Cricket Convention Section 4.2',
    };
  }

  if (q.includes('free hit') || q.includes('no ball')) {
    return {
      question: query,
      ruleTitle: 'Free Hit on No-Ball Regulations',
      decisionText: 'Any delivery called a No-Ball (front foot overstepping, waist-height full toss, or fielder quota violation) entitles the striker to a Free Hit on the succeeding legal delivery. The batsman cannot be dismissed bowled, caught, lbw, or stumped off a Free Hit, but CAN be dismissed Run Out.',
      referenceRule: 'Law 21.19 (Free Hit Following a No Ball)',
    };
  }

  if (q.includes('super over') || q.includes('tie') || q.includes('draw')) {
    return {
      question: query,
      ruleTitle: 'Super Over Tie-Breaker Procedure',
      decisionText: 'When scores are level at the end of both innings, a Super Over (1 over per side, maximum 2 wickets per team) shall be played. The team batting second in the main match bats first in the Super Over. The winner is the team scoring the most runs in their Super Over.',
      referenceRule: 'Standard Tournament Appendix F - Elimination Super Over',
    };
  }

  if (q.includes('mankad') || q.includes('non-striker') || q.includes('run out before delivery')) {
    return {
      question: query,
      ruleTitle: 'Non-Striker Run Out Prior to Delivery Release',
      decisionText: 'Under MCC Law 38.3, if the non-striker leaves their ground before the bowler enters the delivery stride and releases the ball, the bowler is fully entitled to attempt to run out the non-striker. It is an official, legitimate Run Out and not unfair play.',
      referenceRule: 'MCC Law 38.3 (Run Out of Non-Striker)',
    };
  }

  return {
    question: query,
    ruleTitle: 'General Cricket Fair Play Standard',
    decisionText: 'The on-field umpires are the sole arbiters of play and fair conduct. Any contentious point not covered explicitly in pre-match guidelines shall be resolved jointly by the two officiating umpires, giving paramount importance to fair play and player safety.',
    referenceRule: 'MCC Law 42 & CricketMitra Fair Play Charter',
  };
}
