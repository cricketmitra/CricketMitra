int _parseInt(dynamic v, [int fallback = 0]) {
  if (v == null) return fallback;
  if (v is int) return v;
  if (v is double) return v.round();
  return (double.tryParse(v.toString().trim()) ?? fallback.toDouble()).round();
}

enum UserRole {
  spectator,
  player,
  captain,
  scorer,
  organizer,
  admin,
}

UserRole parseRole(String? raw) {
  final val = (raw ?? '').trim().toLowerCase();
  if (val == 'admin') return UserRole.admin;
  if (val == 'organizer' || val == 'host') return UserRole.organizer;
  if (val == 'scorer' || val == 'umpire') return UserRole.scorer;
  if (val == 'team_manager' || val == 'captain') return UserRole.captain;
  if (val == 'player') return UserRole.player;
  return UserRole.spectator;
}

String roleToDb(UserRole role) {
  switch (role) {
    case UserRole.admin:
      return 'admin';
    case UserRole.organizer:
      return 'organizer';
    case UserRole.scorer:
      return 'scorer';
    case UserRole.captain:
      return 'team_manager';
    case UserRole.player:
      return 'player';
    case UserRole.spectator:
      return 'spectator';
  }
}

class UserSession {
  final String id;
  final String username;
  final String name;
  final String phone;
  final UserRole role;
  final String tournamentName;
  final String assignedMatch;
  final String? avatarUrl;
  final bool hasDualRole;

  const UserSession({
    required this.id,
    required this.username,
    required this.name,
    required this.phone,
    required this.role,
    this.tournamentName = '',
    this.assignedMatch = '',
    this.avatarUrl,
    this.hasDualRole = false,
  });

  factory UserSession.guest() => const UserSession(
        id: 'guest',
        username: '',
        name: 'Guest Viewer',
        phone: '',
        role: UserRole.spectator,
      );

  UserSession copyWith({
    String? name,
    String? phone,
    UserRole? role,
    String? tournamentName,
    String? assignedMatch,
    String? avatarUrl,
    bool? hasDualRole,
  }) {
    return UserSession(
      id: id,
      username: username,
      name: name ?? this.name,
      phone: phone ?? this.phone,
      role: role ?? this.role,
      tournamentName: tournamentName ?? this.tournamentName,
      assignedMatch: assignedMatch ?? this.assignedMatch,
      avatarUrl: avatarUrl ?? this.avatarUrl,
      hasDualRole: hasDualRole ?? this.hasDualRole,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'username': username,
        'name': name,
        'phone': phone,
        'role': roleToDb(role),
        'tournamentName': tournamentName,
        'assignedMatch': assignedMatch,
        'avatarUrl': avatarUrl,
        'hasDualRole': hasDualRole,
      };

  factory UserSession.fromJson(Map<String, dynamic> json) => UserSession(
        id: json['id']?.toString() ?? '',
        username: json['username']?.toString() ?? '',
        name: json['name']?.toString() ?? 'User',
        phone: json['phone']?.toString() ?? '',
        role: parseRole(json['role']?.toString()),
        tournamentName: json['tournamentName']?.toString() ?? '',
        assignedMatch: json['assignedMatch']?.toString() ?? '',
        avatarUrl: json['avatarUrl']?.toString(),
        hasDualRole: json['hasDualRole'] == true,
      );
}

class TournamentModel {
  final String id;
  final String name;
  final String slug;
  final String venueName;
  final String startDate;
  final String endDate;
  final int overs;
  final String ballType;
  final String matchType;
  final int entryFee;
  final int prizeFirst;
  final int prizeSecond;
  final int teamLimit;
  final int registeredTeamsCount;
  final String contactNumber;
  final String status;
  final String? organizerId;
  final String? ownerAccountId;
  final bool ownerReviewRequired;
  final String? archivedAt;
  final String? bannerUrl;
  final String? logoUrl;
  final List<String> rules;
  final Map<String, dynamic> prizeDetails;

  const TournamentModel({
    required this.id,
    required this.name,
    required this.slug,
    required this.venueName,
    required this.startDate,
    required this.endDate,
    required this.overs,
    required this.ballType,
    required this.matchType,
    required this.entryFee,
    required this.prizeFirst,
    required this.prizeSecond,
    required this.teamLimit,
    required this.registeredTeamsCount,
    required this.contactNumber,
    required this.status,
    this.organizerId,
    this.ownerAccountId,
    this.ownerReviewRequired = false,
    this.archivedAt,
    this.bannerUrl,
    this.logoUrl,
    this.rules = const [],
    this.prizeDetails = const {},
  });

  bool get allowReEntry => prizeDetails['allow_team_reentry'] == true;
  bool get allowMultiTeamPlayer => prizeDetails['allow_multi_team_player'] == true;
  String get organizerUpiId => prizeDetails['organizer_upi_id']?.toString() ?? '';
  bool get isPendingApproval {
    final s = status.toLowerCase();
    final a = prizeDetails['approval_state']?.toString().toLowerCase() ?? '';
    return s == 'draft' || s == 'pending_approval' || a == 'pending_approval';
  }
  bool get isRejected {
    final s = status.toLowerCase();
    final a = prizeDetails['approval_state']?.toString().toLowerCase() ?? '';
    return s == 'cancelled' || s == 'rejected' || a == 'rejected';
  }
  bool get isApprovedPublic => !isPendingApproval && !isRejected && status.toLowerCase() != 'hidden' && status.toLowerCase() != 'suspended';
  String get statusLabel {
    final s = status.toLowerCase();
    if (isPendingApproval) return 'PENDING APPROVAL';
    if (isRejected) return 'REJECTED';
    if (s == 'registration_open') return 'ENTRIES OPEN';
    if (s == 'published') return 'APPROVED';
    if (s == 'ongoing') return 'LIVE NOW';
    return s.replaceAll('_', ' ').toUpperCase();
  }
  String get trophySummary {
    final parts = <String>[];
    final td = prizeDetails['trophy_details']?.toString().trim() ?? '';
    final wt = prizeDetails['winner_trophy']?.toString().trim() ?? '';
    final mos = prizeDetails['man_of_the_series']?.toString().trim() ?? '';
    if (td.isNotEmpty) parts.add(td);
    if (wt.isNotEmpty && !td.contains(wt)) parts.add(wt);
    if (mos.isNotEmpty && !td.contains(mos)) parts.add('MOS: $mos');
    return parts.join(' • ');
  }

  factory TournamentModel.fromJson(Map<String, dynamic> j) {
    final pd = (j['prize_details'] is Map<String, dynamic>)
        ? j['prize_details'] as Map<String, dynamic>
        : <String, dynamic>{};
    final rawRules = j['rules'];
    final parsedRules = rawRules is List
        ? rawRules.map((e) => e.toString()).toList()
        : <String>[];
    return TournamentModel(
      id: j['id']?.toString() ?? '',
      name: j['name']?.toString() ?? 'Tournament',
      slug: j['slug']?.toString() ?? '',
      venueName: j['venue_name']?.toString() ?? 'Local Ground',
      startDate: j['start_date']?.toString() ?? '',
      endDate: j['end_date']?.toString() ?? '',
      overs: _parseInt(j['overs'], 10),
      ballType: j['ball_type']?.toString() ?? 'green_tennis',
      matchType: j['match_type']?.toString() ?? 'T20',
      entryFee: _parseInt(j['entry_fee']),
      prizeFirst: _parseInt(j['prize_first']) > 0
          ? _parseInt(j['prize_first'])
          : _parseInt(pd['first_prize']),
      prizeSecond: _parseInt(j['prize_second']) > 0
          ? _parseInt(j['prize_second'])
          : _parseInt(pd['second_prize']),
      teamLimit: _parseInt(j['team_limit'], 16),
      registeredTeamsCount: _parseInt(j['registered_teams_count']),
      contactNumber: j['contact_number']?.toString() ?? '',
      status: j['status']?.toString() ?? 'registration_open',
      organizerId: j['organizer_id']?.toString(),
      ownerAccountId: j['owner_account_id']?.toString(),
      ownerReviewRequired: j['owner_review_required'] == true,
      archivedAt: j['archived_at']?.toString(),
      bannerUrl: j['banner_url']?.toString(),
      logoUrl: j['logo_url']?.toString(),
      rules: parsedRules,
      prizeDetails: pd,
    );
  }
}

class RegistrationModel {
  final String id;
  final String tournamentId;
  final String teamName;
  final String captainName;
  final String captainPhone;
  final String cityVillage;
  final String utrNumber;
  final int amountPaid;
  final String paymentStatus;
  final String status;
  final String? logoUrl;
  final List<dynamic> squad;

  const RegistrationModel({
    required this.id,
    required this.tournamentId,
    required this.teamName,
    required this.captainName,
    required this.captainPhone,
    required this.cityVillage,
    required this.utrNumber,
    required this.amountPaid,
    required this.paymentStatus,
    required this.status,
    this.logoUrl,
    this.squad = const [],
  });

  factory RegistrationModel.fromJson(Map<String, dynamic> j) => RegistrationModel(
        id: j['id']?.toString() ?? '',
        tournamentId: j['tournament_id']?.toString() ?? '',
        teamName: j['team_name']?.toString() ?? '',
        captainName: j['captain_name']?.toString() ?? '',
        captainPhone: j['captain_phone']?.toString() ?? '',
        cityVillage: j['city_village']?.toString() ?? '',
        utrNumber: j['utr_number']?.toString() ?? '',
        amountPaid: _parseInt(j['amount_paid']),
        paymentStatus: j['payment_status']?.toString() ?? 'pending',
        status: j['status']?.toString() ?? 'pending',
        logoUrl: j['logo_url']?.toString(),
        squad: j['squad'] is List ? j['squad'] as List<dynamic> : const [],
      );
}

class MatchModel {
  final String id;
  final String tournamentId;
  final String roundName;
  final String matchType;
  final String venue;
  final int overs;
  final String status;
  final String scorerId;
  final String teamAId;
  final String teamBId;
  final String teamAName;
  final String teamBName;
  final String? tossWinnerTeamId;
  final String? tossDecision;
  final String? tossRecordedBy;
  final String? tossRecordedAt;
  final String? youtubeLiveUrl;
  final String? winnerTeamId;
  final int runs;
  final int wickets;
  final int balls;
  final String strikerName;
  final String nonStrikerName;
  final String bowlerName;
  final String bowStylePlaceholder = '';
  final String winMargin;
  final String? matchDate;

  const MatchModel({
    required this.id,
    required this.tournamentId,
    required this.roundName,
    required this.matchType,
    required this.venue,
    required this.overs,
    required this.status,
    this.scorerId = '',
    this.teamAId = '',
    this.teamBId = '',
    required this.teamAName,
    required this.teamBName,
    this.tossWinnerTeamId,
    this.tossDecision,
    this.tossRecordedBy,
    this.tossRecordedAt,
    this.youtubeLiveUrl,
    this.winnerTeamId,
    this.runs = 0,
    this.wickets = 0,
    this.balls = 0,
    this.strikerName = 'Striker',
    this.nonStrikerName = 'Non-Striker',
    this.bowlerName = 'Bowler',
    this.winMargin = '',
    this.matchDate,
  });

  bool get hasRecordedToss =>
      (tossWinnerTeamId != null && tossWinnerTeamId!.isNotEmpty) &&
      (tossDecision == 'bat' || tossDecision == 'bowl');

  String get tossWinnerName {
    if (tossWinnerTeamId == null || tossWinnerTeamId!.isEmpty) return '';
    if (tossWinnerTeamId == teamBId) return teamBName;
    if (tossWinnerTeamId == teamAId) return teamAName;
    return teamAName;
  }

  bool get _teamBBatsFirst {
    if (!hasRecordedToss) return false;
    return (tossWinnerTeamId == teamBId && tossDecision == 'bat') ||
        (tossWinnerTeamId == teamAId && tossDecision == 'bowl');
  }

  String get firstBattingTeamName => _teamBBatsFirst ? teamBName : teamAName;
  String get secondBattingTeamName => _teamBBatsFirst ? teamAName : teamBName;

  String get tossSummary => hasRecordedToss
      ? '$tossWinnerName won the toss and elected to ${tossDecision == 'bowl' ? 'bowl' : 'bat'}.'
      : '';

  MatchModel copyWith({
    String? status,
    String? tossWinnerTeamId,
    String? tossDecision,
    String? tossRecordedBy,
    String? tossRecordedAt,
    String? winMargin,
  }) {
    return MatchModel(
      id: id,
      tournamentId: tournamentId,
      roundName: roundName,
      matchType: matchType,
      venue: venue,
      overs: overs,
      status: status ?? this.status,
      scorerId: scorerId,
      teamAId: teamAId,
      teamBId: teamBId,
      teamAName: teamAName,
      teamBName: teamBName,
      tossWinnerTeamId: tossWinnerTeamId ?? this.tossWinnerTeamId,
      tossDecision: tossDecision ?? this.tossDecision,
      tossRecordedBy: tossRecordedBy ?? this.tossRecordedBy,
      tossRecordedAt: tossRecordedAt ?? this.tossRecordedAt,
      youtubeLiveUrl: youtubeLiveUrl,
      runs: runs,
      wickets: wickets,
      balls: balls,
      strikerName: strikerName,
      nonStrikerName: nonStrikerName,
      bowlerName: bowlerName,
      winMargin: winMargin ?? this.winMargin,
      matchDate: matchDate,
    );
  }

  String get oversFormatted => '${balls ~/ 6}.${balls % 6}';

  DateTime? get matchDateTime =>
      (matchDate != null && matchDate!.isNotEmpty) ? DateTime.tryParse(matchDate!)?.toUtc() : null;

  String get formattedDateTime {
    final utc = matchDateTime;
    if (utc == null) return '';
    // Asia/Kolkata (IST) is fixed UTC+05:30 with no daylight saving.
    final dt = utc.add(const Duration(hours: 5, minutes: 30));
    final d = dt.day.toString().padLeft(2, '0');
    final m = dt.month.toString().padLeft(2, '0');
    final y = dt.year.toString();
    final hour12 = dt.hour % 12 == 0 ? 12 : dt.hour % 12;
    final min = dt.minute.toString().padLeft(2, '0');
    final ampm = dt.hour >= 12 ? 'PM' : 'AM';
    return '$d/$m/$y • ${hour12.toString().padLeft(2, '0')}:$min $ampm IST';
  }

  factory MatchModel.fromJson(
    Map<String, dynamic> j, {
    Map<String, String> teamNames = const {},
    Map<String, dynamic>? snapshot,
  }) {
    final tAId = j['team_a_id']?.toString() ?? '';
    final tBId = j['team_b_id']?.toString() ?? '';
    final round = j['round_name']?.toString() ?? '';
    var aName = teamNames[tAId] ?? '';
    var bName = teamNames[tBId] ?? '';
    if ((aName.isEmpty || bName.isEmpty) && round.contains(' vs ')) {
      final parts = round.split(' vs ');
      if (aName.isEmpty) aName = parts.first.trim();
      if (bName.isEmpty && parts.length > 1) bName = parts[1].trim();
    }
    final snap = snapshot?['snapshot'] is Map<String, dynamic>
        ? snapshot!['snapshot'] as Map<String, dynamic>
        : (snapshot?['state'] is Map<String, dynamic>
            ? snapshot!['state'] as Map<String, dynamic>
            : const <String, dynamic>{});
    final strikerObj = snap['current_striker'];
    final nonStrikerObj = snap['current_non_striker'];
    final bowlerObj = snap['current_bowler'];
    return MatchModel(
      id: j['id']?.toString() ?? '',
      tournamentId: j['tournament_id']?.toString() ?? '',
      roundName: round.isEmpty ? 'Match Fixture' : round,
      matchType: j['match_type']?.toString() ?? 'CUSTOM',
      venue: j['venue']?.toString() ?? 'Cricket Ground',
      overs: _parseInt(j['overs'], 10),
      status: j['status']?.toString() ?? 'scheduled',
      scorerId: j['scorer_id']?.toString() ?? '',
      teamAId: tAId,
      teamBId: tBId,
      teamAName: aName.isEmpty ? (snap['batting_team_name']?.toString() ?? 'Team A') : aName,
      teamBName: bName.isEmpty ? (snap['bowling_team_name']?.toString() ?? 'Team B') : bName,
      tossWinnerTeamId: j['toss_winner_team_id']?.toString(),
      tossDecision: j['toss_decision']?.toString(),
      tossRecordedBy: j['toss_recorded_by']?.toString(),
      tossRecordedAt: j['toss_recorded_at']?.toString(),
      youtubeLiveUrl: j['youtube_stream_url']?.toString() ?? j['youtube_live_url']?.toString(),
      winnerTeamId: j['winner_team_id']?.toString(),
      runs: _parseInt(snap['total_runs'] ?? snap['runs']),
      wickets: _parseInt(snap['total_wickets'] ?? snap['wickets']),
      balls: _parseInt(snap['legal_balls'] ?? snap['balls']),
      strikerName: (strikerObj is Map ? strikerObj['player_name'] : snap['striker'])?.toString() ?? 'Striker',
      nonStrikerName: (nonStrikerObj is Map ? nonStrikerObj['player_name'] : snap['non_striker'])?.toString() ?? 'Non-Striker',
      bowlerName: (bowlerObj is Map ? bowlerObj['player_name'] : snap['bowler'])?.toString() ?? 'Bowler',
      winMargin: j['win_margin']?.toString() ?? '',
      matchDate: j['match_date']?.toString(),
    );
  }
}

class PlayerModel {
  final String id;
  final String fullName;
  final String playingRole;
  final String battingStyle;
  final String bowlingStyle;
  final String? profilePhotoUrl;
  final String city;
  final String phone;
  final int matches;
  final int runs;
  final int wickets;
  final String status;
  final String? archivedAt;
  final String? mergedIntoPlayerId;

  const PlayerModel({
    required this.id,
    required this.fullName,
    required this.playingRole,
    this.battingStyle = 'Right-Handed',
    this.bowlingStyle = 'None',
    this.profilePhotoUrl,
    required this.city,
    this.phone = '',
    this.matches = 0,
    this.runs = 0,
    this.wickets = 0,
    this.status = 'active',
    this.archivedAt,
    this.mergedIntoPlayerId,
  });

  int get mvpPoints => runs + (wickets * 20);

  factory PlayerModel.fromJson(Map<String, dynamic> j) => PlayerModel(
        id: j['id']?.toString() ?? '',
        fullName: j['full_name']?.toString() ?? j['name']?.toString() ?? 'Player',
        playingRole: j['playing_role']?.toString() ?? j['role']?.toString() ?? 'All-Rounder',
        battingStyle: j['batting_style']?.toString() ?? 'Right-Handed',
        bowlingStyle: j['bowling_style']?.toString() ?? 'None',
        profilePhotoUrl: j['profile_photo_url']?.toString(),
        city: j['city']?.toString() ?? '',
        phone: j['phone']?.toString() ?? '',
        matches: _parseInt(j['matches']),
        runs: _parseInt(j['runs']),
        wickets: _parseInt(j['wickets']),
        status: j['status']?.toString() ?? 'active',
        archivedAt: j['archived_at']?.toString(),
        mergedIntoPlayerId: j['merged_into_player_id']?.toString(),
      );
}

class TeamModel {
  final String id;
  final String name;
  final String shortName;
  final String city;
  final int matchesWon;
  final String? logoUrl;

  const TeamModel({
    required this.id,
    required this.name,
    required this.shortName,
    required this.city,
    this.matchesWon = 0,
    this.logoUrl,
  });

  factory TeamModel.fromJson(Map<String, dynamic> j) => TeamModel(
        id: j['id']?.toString() ?? '',
        name: j['name']?.toString() ?? 'Team',
        shortName: j['short_name']?.toString() ?? '',
        city: j['city']?.toString() ?? '',
        matchesWon: _parseInt(j['matches_won']),
        logoUrl: j['logo_url']?.toString(),
      );
}

class ManagedAccountModel {
  final String id;
  final String name;
  final String username;
  final String phone;
  final String role;
  final String tournamentName;
  final String assignedMatch;
  final String status;

  const ManagedAccountModel({
    required this.id,
    required this.name,
    required this.username,
    required this.phone,
    required this.role,
    required this.tournamentName,
    required this.assignedMatch,
    required this.status,
  });

  factory ManagedAccountModel.fromJson(Map<String, dynamic> j) => ManagedAccountModel(
        id: j['id']?.toString() ?? '',
        name: j['name']?.toString() ?? '',
        username: j['username']?.toString() ?? '',
        phone: j['phone']?.toString() ?? '',
        role: j['role']?.toString() ?? 'scorer',
        tournamentName: j['tournament_name']?.toString() ?? '',
        assignedMatch: j['assigned_match']?.toString() ?? 'All Matches',
        status: j['status']?.toString() ?? 'active',
      );
}
