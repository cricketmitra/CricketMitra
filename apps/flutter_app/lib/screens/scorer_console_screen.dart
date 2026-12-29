import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../widgets/skeleton_loader.dart';
import 'youtube_live_camera_screen.dart';

/// Matches wicket symbols such as `W`, `W+1`, `W (Bowled)` without treating
/// wide/no-ball symbols (`WD`, `wd`, `NB`) as wickets.
bool _isWicketBallSymbol(String label) {
  final u = label.trim().toUpperCase();
  return u == 'W' ||
      u.startsWith('W+') ||
      u.startsWith('W ') ||
      u.startsWith('W(');
}

class ScorerConsoleScreen extends StatefulWidget {
  final MatchModel? initialMatch;
  final String initialSection;

  const ScorerConsoleScreen({
    super.key,
    this.initialMatch,
    this.initialSection = 'assigned',
  });

  @override
  State<ScorerConsoleScreen> createState() => _ScorerConsoleScreenState();
}

class _ScorerConsoleScreenState extends State<ScorerConsoleScreen> {
  bool _loading = true;
  bool _highContrastMode = false;
  List<MatchModel> _matches = [];
  List<RegistrationModel> _regs = [];
  Set<String> _assignedTournamentIds = {};
  MatchModel? _active;
  int _runs = 0;
  int _wickets = 0;
  int _balls = 0;
  int _innings = 1;
  int? _target;
  int _strikerRuns = 0;
  int _strikerBalls = 0;
  int _strikerFours = 0;
  int _strikerSixes = 0;
  int _nonStrikerRuns = 0;
  int _nonStrikerBalls = 0;
  int _nonStrikerFours = 0;
  int _nonStrikerSixes = 0;
  int _bowlerBalls = 0;
  int _bowlerRuns = 0;
  int _bowlerWickets = 0;
  int _partnershipRuns = 0;
  int _partnershipBalls = 0;
  int _extrasTotal = 0;
  String _lastWicketText = '';
  bool _isFreeHit = false;
  final Set<String> _dismissedBatters = {};
  final Map<String, Map<String, int>> _bowlerStats = {};
  final List<Map<String, dynamic>> _battingCard = [];
  Map<String, dynamic>? _innings1Card;
  int? _oversOverride;
  int? _maxOversPerBowlerOverride;
  bool _hasOfflinePending = false;
  bool _isRecordingBall = false;
  bool _needsNewBowler = false;
  bool _needsNewBatter = false;
  String _pendingBatterSlot = 'striker';
  String? _lastCompletedOverBowler;
  final Set<String> _quotaOverrideBowlers = {};
  final Map<String, List<String>> _manualTeamPlayers = {};
  final Set<String> _playingXI = {};
  final List<String> _recentBalls = [];
  final List<Map<String, dynamic>> _history = [];
  final List<Map<String, dynamic>> _pendingEventQueue = [];
  Future<bool> Function()? _pendingEventRetry;
  final _strikerCtrl = TextEditingController();
  final _nonStrikerCtrl = TextEditingController();
  final _bowlerCtrl = TextEditingController();
  final _motmCtrl = TextEditingController();

  static const Set<String> _placeholderPlayerNames = {
    'batter 1',
    'batter 2',
    'bowler 1',
    'striker',
    'non-striker',
    'non striker',
    'bowler',
    'opener 1',
    'opener 2',
    'next batter',
    'select striker',
    'select non-striker',
    'select bowler',
  };

  bool _isPlaceholderPlayer(String value) {
    final trimmed = value.trim().toLowerCase();
    return trimmed.isEmpty || _placeholderPlayerNames.contains(trimmed);
  }

  String _sanitizePlayerName(String value) {
    return _isPlaceholderPlayer(value) ? '' : value.trim();
  }

  static const _broadcastChannel = MethodChannel('in.cricketmitra.app/broadcast');

  Future<void> _setKeepScreenOn(bool enabled) async {
    try {
      await _broadcastChannel.invokeMethod('setKeepScreenOn', {'enabled': enabled});
    } catch (_) {}
  }

  @override
  void initState() {
    super.initState();
    _setKeepScreenOn(true);
    _load(openInitial: widget.initialMatch != null);
  }

  @override
  void didUpdateWidget(covariant ScorerConsoleScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialSection != widget.initialSection) {
      // Switching scorer hamburger menu item should show that section's view
      // instead of staying stuck on the live scoring keypad.
      setState(() => _active = null);
    } else if (oldWidget.initialMatch?.id != widget.initialMatch?.id && widget.initialMatch != null) {
      _openMatch(widget.initialMatch!);
    }
  }

  @override
  void dispose() {
    _setKeepScreenOn(false);
    _strikerCtrl.dispose();
    _nonStrikerCtrl.dispose();
    _bowlerCtrl.dispose();
    _motmCtrl.dispose();
    super.dispose();
  }

  bool _isScorerAllowedForMatch(UserSession user, MatchModel m) {
    if (user.role != UserRole.scorer) return true;
    if (m.scorerId.isNotEmpty && m.scorerId == user.id) return true;
    final assignScope = user.assignedMatch.trim().toLowerCase();
    final allTournamentMatches = assignScope.isEmpty ||
        assignScope.contains('all') ||
        assignScope == 'live scorer' ||
        assignScope == 'official';
    return allTournamentMatches &&
        m.tournamentId.isNotEmpty &&
        _assignedTournamentIds.contains(m.tournamentId);
  }

  Future<void> _load({bool openInitial = false}) async {
    setState(() => _loading = true);
    final user = AuthService.instance.user;
    final res = await Future.wait([
      SupabaseService.instance.fetchMatches(),
      SupabaseService.instance.fetchRegistrations(),
      if (user.role == UserRole.organizer || user.role == UserRole.scorer)
        SupabaseService.instance.fetchTournaments(),
    ]);
    if (!mounted) return;
    final allMatches = res[0] as List<MatchModel>;
    // Enforce exact match-scoping parity with `/api/scoring`:
    // - Admin: all matches
    // - Organizer: matches in owned tournaments (or explicitly assigned as scorer)
    // - Scorer: matches explicitly assigned to them OR belonging to their assigned tournament
    List<MatchModel> scopedMatches = allMatches;
    if (user.role == UserRole.scorer) {
      final tournaments = res.length > 2 ? (res[2] as List<TournamentModel>) : const <TournamentModel>[];
      final targetTName = user.tournamentName.trim().toLowerCase();
      _assignedTournamentIds = targetTName.isNotEmpty
          ? tournaments
              .where((t) => t.name.trim().toLowerCase() == targetTName)
              .map((t) => t.id)
              .toSet()
          : <String>{};
      scopedMatches = allMatches.where((m) => _isScorerAllowedForMatch(user, m)).toList();
    } else if (user.role == UserRole.organizer) {
      final ownedTournaments = res.length > 2 ? (res[2] as List<TournamentModel>) : const <TournamentModel>[];
      final ownedIds = ownedTournaments
          .where((t) =>
              (t.ownerAccountId != null && t.ownerAccountId == user.id) ||
              (t.organizerId != null && t.organizerId == user.id))
          .map((t) => t.id)
          .toSet();
      scopedMatches = allMatches
          .where((m) =>
              (m.scorerId.isNotEmpty && m.scorerId == user.id) ||
              (m.tournamentId.isNotEmpty && ownedIds.contains(m.tournamentId)))
          .toList();
    }
    setState(() {
      _matches = scopedMatches;
      _regs = res[1] as List<RegistrationModel>;
      _loading = false;
    });
    if (openInitial && widget.initialMatch != null && _active == null) {
      _openMatch(widget.initialMatch!);
    }
  }

  bool _isLiveStatus(String raw) {
    final s = raw.toLowerCase();
    return s == 'live' || s == 'in_progress' || s == 'toss' || s == 'innings_break' || s == 'super_over';
  }

  List<MatchModel> _visibleMatches() {
    switch (widget.initialSection) {
      case 'upcoming':
        return _matches.where((m) {
          final s = m.status.toLowerCase();
          return s == 'scheduled' || s == 'upcoming';
        }).toList();
      case 'live':
        return _matches.where((m) => _isLiveStatus(m.status)).toList();
      case 'results':
        return _matches.where((m) => m.status.toLowerCase() == 'completed').toList();
      default:
        return _matches;
    }
  }

  String _emptyListLabel() {
    switch (widget.initialSection) {
      case 'upcoming':
        return 'No upcoming matches are assigned to you.';
      case 'live':
        return 'No live matches are assigned to you right now.';
      case 'results':
        return 'No completed assigned matches yet.';
      default:
        return 'No matches are assigned to your scorer account yet. Contact the organizer/admin for assignment.';
    }
  }

  List<String> _matchSquadNames() {
    if (_active == null) return [];
    final a = _active!.teamAName.toLowerCase();
    final b = _active!.teamBName.toLowerCase();
    final matched = _regs.where((r) {
      final t = r.teamName.toLowerCase();
      return t == a || t == b;
    }).toList();
    final xiNames = <String>[];
    final restNames = <String>[];
    for (final r in matched) {
      for (final p in r.squad) {
        if (p is Map) {
          final nm = p['name']?.toString().trim() ?? '';
          if (nm.isEmpty) continue;
          if (p['is_playing_xi'] == true) {
            xiNames.add(nm);
          } else {
            restNames.add(nm);
          }
        } else {
          final nm = p.toString().trim();
          if (nm.isNotEmpty) restNames.add(nm);
        }
      }
    }
    for (final list in _manualTeamPlayers.values) {
      restNames.addAll(list);
    }
    return [...xiNames, ...restNames].toSet().toList();
  }

  List<String> _teamSquadNames(String teamName) {
    if (_active == null) return [];
    final target = teamName.trim().toLowerCase();
    final matched = _regs.where((r) => r.teamName.trim().toLowerCase() == target).toList();
    final xiNames = <String>[];
    final restNames = <String>[];
    for (final r in matched) {
      for (final p in r.squad) {
        if (p is Map) {
          final nm = p['name']?.toString().trim() ?? '';
          if (nm.isEmpty) continue;
          if (p['is_playing_xi'] == true) {
            xiNames.add(nm);
          } else {
            restNames.add(nm);
          }
        } else {
          final nm = p.toString().trim();
          if (nm.isNotEmpty) restNames.add(nm);
        }
      }
    }
    final manual = _manualTeamPlayers[target];
    if (manual != null) {
      restNames.addAll(manual);
    }
    final list = [...xiNames, ...restNames].toSet().toList();
    return list.isNotEmpty ? list : _matchSquadNames();
  }

  String _formatOvers(int balls) => '${balls ~/ 6}.${balls % 6}';

  double _oversToDecimal(int balls) => balls <= 0 ? 0.0 : double.parse((balls / 6.0).toStringAsFixed(4));

  String _resolvePlayerId(String playerName) {
    final target = playerName.trim().toLowerCase();
    if (target.isEmpty) return '';
    for (final r in _regs) {
      for (final p in r.squad) {
        if (p is Map) {
          final nm = (p['name'] ?? p['full_name'] ?? '').toString().trim().toLowerCase();
          if (nm == target) {
            return (p['player_id'] ?? p['id'] ?? '').toString().trim();
          }
        }
      }
    }
    return '';
  }

  String _teamIdForName(String teamName) {
    if (_active == null) return '';
    final t = teamName.trim().toLowerCase();
    if (t == _active!.teamAName.trim().toLowerCase()) return _active!.teamAId;
    if (t == _active!.teamBName.trim().toLowerCase()) return _active!.teamBId;
    return '';
  }

  List<Map<String, dynamic>> _buildAllMatchPlayerUpdates() {
    final byKey = <String, Map<String, dynamic>>{};
    void mergeEntry({
      required String name,
      int runs = 0,
      int balls = 0,
      int wickets = 0,
    }) {
      final clean = name.trim();
      if (_isPlaceholderPlayer(clean)) {
        return;
      }
      final pid = _resolvePlayerId(clean);
      final key = pid.isNotEmpty ? pid : clean.toLowerCase();
      final prev = byKey[key];
      byKey[key] = {
        if (pid.isNotEmpty) 'playerId': pid,
        'playerName': clean,
        'runs': (prev?['runs'] as int? ?? 0) + runs,
        'balls': (prev?['balls'] as int? ?? 0) + balls,
        'wickets': (prev?['wickets'] as int? ?? 0) + wickets,
      };
    }

    if (_innings1Card != null) {
      final bat1 = _innings1Card!['batting_card'];
      if (bat1 is List) {
        for (final b in bat1.whereType<Map>()) {
          mergeEntry(
            name: (b['player_name'] ?? '').toString(),
            runs: int.tryParse('${b['runs'] ?? 0}') ?? 0,
            balls: int.tryParse('${b['balls'] ?? 0}') ?? 0,
          );
        }
      }
      final bowl1 = _innings1Card!['bowling_card'];
      if (bowl1 is List) {
        for (final bw in bowl1.whereType<Map>()) {
          mergeEntry(
            name: (bw['player_name'] ?? '').toString(),
            wickets: int.tryParse('${bw['wickets'] ?? 0}') ?? 0,
          );
        }
      }
    }
    for (final b in _battingCard) {
      mergeEntry(
        name: (b['player_name'] ?? '').toString(),
        runs: int.tryParse('${b['runs'] ?? 0}') ?? 0,
        balls: int.tryParse('${b['balls'] ?? 0}') ?? 0,
      );
    }
    mergeEntry(name: _strikerCtrl.text, runs: _strikerRuns, balls: _strikerBalls);
    mergeEntry(name: _nonStrikerCtrl.text, runs: _nonStrikerRuns, balls: _nonStrikerBalls);
    for (final entry in _bowlerStats.entries) {
      mergeEntry(name: entry.key, wickets: entry.value['wickets'] ?? 0);
    }
    final activeBowlerKey = _bowlerCtrl.text.trim();
    if (activeBowlerKey.isNotEmpty && !_bowlerStats.containsKey(activeBowlerKey)) {
      mergeEntry(name: activeBowlerKey, wickets: _bowlerWickets);
    }
    return byKey.values.toList();
  }

  Map<String, dynamic> _computeCompletionTotals(String winnerTeamName) {
    final m = _active;
    if (m == null) {
      return {'winnerRuns': 0, 'loserRuns': 0, 'winnerOversDecimal': 0.0, 'loserOversDecimal': 0.0};
    }
    final firstBat = m.firstBattingTeamName;
    final allottedBalls = (_oversOverride ?? (m.overs > 0 ? m.overs : 10)) * 6;
    final inn1Runs = _innings == 2 ? ((_innings1Card?['total_runs'] as int?) ?? 0) : _runs;
    final inn1BallsRaw = _innings == 2 ? ((_innings1Card?['legal_balls'] as int?) ?? 0) : _balls;
    final inn1Wickets = _innings == 2 ? ((_innings1Card?['total_wickets'] as int?) ?? 0) : _wickets;
    final inn2Runs = _innings == 2 ? _runs : 0;
    final inn2BallsRaw = _innings == 2 ? _balls : 0;
    final inn2Wickets = _innings == 2 ? _wickets : 0;
    // Official cricket NRR rule: an all-out team counts its full allotted overs quota.
    final inn1BallsNrr = (inn1Wickets >= 10 && allottedBalls > 0) ? allottedBalls : inn1BallsRaw;
    final inn2BallsNrr = (inn2Wickets >= 10 && allottedBalls > 0) ? allottedBalls : inn2BallsRaw;
    final winnerIsFirstBat = winnerTeamName.trim().toLowerCase() == firstBat.trim().toLowerCase();
    return {
      'winnerRuns': winnerIsFirstBat ? inn1Runs : inn2Runs,
      'loserRuns': winnerIsFirstBat ? inn2Runs : inn1Runs,
      'winnerOversDecimal': _oversToDecimal(winnerIsFirstBat ? inn1BallsNrr : inn2BallsNrr),
      'loserOversDecimal': _oversToDecimal(winnerIsFirstBat ? inn2BallsNrr : inn1BallsNrr),
    };
  }

  List<Map<String, dynamic>> _computeMotmShortlist() {
    final scores = <String, Map<String, dynamic>>{};
    void addStat({
      required String name,
      int runs = 0,
      int balls = 0,
      int fours = 0,
      int sixes = 0,
      int wickets = 0,
    }) {
      final clean = name.trim();
      if (_isPlaceholderPlayer(clean)) return;
      final pid = _resolvePlayerId(clean);
      final key = pid.isNotEmpty ? pid : clean.toLowerCase();
      final cur = scores[key] ?? {
        'playerId': pid,
        'playerName': clean,
        'runs': 0,
        'balls': 0,
        'fours': 0,
        'sixes': 0,
        'wickets': 0,
      };
      cur['runs'] = (cur['runs'] as int) + runs;
      cur['balls'] = (cur['balls'] as int) + balls;
      cur['fours'] = (cur['fours'] as int) + fours;
      cur['sixes'] = (cur['sixes'] as int) + sixes;
      cur['wickets'] = (cur['wickets'] as int) + wickets;
      final impact = (cur['runs'] as int) + (cur['fours'] as int) * 1 + (cur['sixes'] as int) * 2 + (cur['wickets'] as int) * 25;
      cur['score'] = impact;
      cur['summary'] = '${cur['runs']}R (${cur['balls']}b) • ${cur['wickets']}W';
      scores[key] = cur;
    }

    if (_innings1Card != null) {
      final bat1 = _innings1Card!['batting_card'];
      if (bat1 is List) {
        for (final b in bat1.whereType<Map>()) {
          addStat(
            name: (b['player_name'] ?? '').toString(),
            runs: int.tryParse('${b['runs'] ?? 0}') ?? 0,
            balls: int.tryParse('${b['balls'] ?? 0}') ?? 0,
            fours: int.tryParse('${b['fours'] ?? 0}') ?? 0,
            sixes: int.tryParse('${b['sixes'] ?? 0}') ?? 0,
          );
        }
      }
      final bowl1 = _innings1Card!['bowling_card'];
      if (bowl1 is List) {
        for (final bw in bowl1.whereType<Map>()) {
          addStat(
            name: (bw['player_name'] ?? '').toString(),
            wickets: int.tryParse('${bw['wickets'] ?? 0}') ?? 0,
          );
        }
      }
    }
    for (final b in _battingCard) {
      addStat(
        name: (b['player_name'] ?? '').toString(),
        runs: int.tryParse('${b['runs'] ?? 0}') ?? 0,
        balls: int.tryParse('${b['balls'] ?? 0}') ?? 0,
        fours: int.tryParse('${b['fours'] ?? 0}') ?? 0,
        sixes: int.tryParse('${b['sixes'] ?? 0}') ?? 0,
      );
    }
    addStat(name: _strikerCtrl.text, runs: _strikerRuns, balls: _strikerBalls, fours: _strikerFours, sixes: _strikerSixes);
    addStat(name: _nonStrikerCtrl.text, runs: _nonStrikerRuns, balls: _nonStrikerBalls, fours: _nonStrikerFours, sixes: _nonStrikerSixes);
    for (final entry in _bowlerStats.entries) {
      addStat(name: entry.key, wickets: entry.value['wickets'] ?? 0);
    }
    addStat(name: _bowlerCtrl.text, wickets: _bowlerWickets);

    final list = scores.values.toList()
      ..sort((a, b) => (b['score'] as int).compareTo(a['score'] as int));
    return list.take(5).toList();
  }

  Future<void> _openMotmShortlistDialog() async {
    if (_active == null) return;
    final m = _active!;
    final shortlist = _computeMotmShortlist();
    if (shortlist.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Score deliveries first to build the MOTM statistical shortlist.')),
      );
      return;
    }
    final user = AuthService.instance.user;
    final canConfirm = user.role == UserRole.admin || user.role == UserRole.organizer;
    String selectedId = shortlist.firstWhere(
      (e) => (e['playerId'] as String).isNotEmpty,
      orElse: () => shortlist.first,
    )['playerId'] as String;
    bool busy = false;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setD) => AlertDialog(
          title: const Text('Man of the Match (MOTM)', style: TextStyle(fontWeight: FontWeight.w900)),
          content: SizedBox(
            width: 360,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Statistical impact shortlist (batting, boundaries & wickets):',
                  style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                ),
                const SizedBox(height: 8),
                ...shortlist.map((c) {
                  final pid = (c['playerId'] ?? '').toString();
                  final hasId = pid.isNotEmpty;
                  return RadioListTile<String>(
                    dense: true,
                    value: pid,
                    groupValue: selectedId,
                    onChanged: hasId ? (v) => setD(() => selectedId = v ?? '') : null,
                    title: Text('${c['playerName']} (${c['score']} pts)', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                    subtitle: Text(
                      hasId ? '${c['summary']}' : '${c['summary']} • Add player UUID to squad to nominate',
                      style: const TextStyle(fontSize: 11),
                    ),
                  );
                }),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: busy ? null : () => Navigator.pop(ctx), child: const Text('Close')),
            if (selectedId.isNotEmpty)
              OutlinedButton(
                onPressed: busy
                    ? null
                    : () async {
                        setD(() => busy = true);
                        final picked = shortlist.firstWhere((e) => e['playerId'] == selectedId, orElse: () => shortlist.first);
                        final res = await SupabaseService.instance.nominateMotm(
                          matchId: m.id,
                          playerId: selectedId,
                          score: picked['score'] as num?,
                          summary: '${picked['playerName']} • ${picked['summary']}',
                          stats: picked,
                          shortlist: shortlist,
                        );
                        if (!mounted) return;
                        Navigator.pop(ctx);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(res['ok'] == true
                                ? 'MOTM shortlisted for Organizer/Admin confirmation.'
                                : (res['error']?.toString() ?? 'Could not nominate MOTM.')),
                          ),
                        );
                      },
                child: const Text('Shortlist'),
              ),
            if (canConfirm && selectedId.isNotEmpty)
              ElevatedButton(
                onPressed: busy
                    ? null
                    : () async {
                        setD(() => busy = true);
                        final picked = shortlist.firstWhere((e) => e['playerId'] == selectedId, orElse: () => shortlist.first);
                        final res = await SupabaseService.instance.confirmMotm(
                          matchId: m.id,
                          playerId: selectedId,
                          summary: '${picked['playerName']} • ${picked['summary']}',
                          stats: picked,
                          shortlist: shortlist,
                        );
                        if (!mounted) return;
                        Navigator.pop(ctx);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(res['ok'] == true
                                ? 'Official MOTM Confirmed: ${picked['playerName']}'
                                : (res['error']?.toString() ?? 'Could not confirm MOTM (match must be completed).')),
                          ),
                        );
                      },
                child: const Text('Confirm MOTM'),
              ),
          ],
        ),
      ),
    );
  }

  int get _effectiveMaxOversPerBowler {
    if (_maxOversPerBowlerOverride != null && _maxOversPerBowlerOverride! > 0) {
      return _maxOversPerBowlerOverride!;
    }
    final totalOvers = _oversOverride ?? (_active != null && _active!.overs > 0 ? _active!.overs : 10);
    return totalOvers >= 5 ? (totalOvers / 5).ceil() : 2;
  }

  Future<void> _openBowlerRuleDialog() async {
    final totalOvers = _oversOverride ?? (_active != null && _active!.overs > 0 ? _active!.overs : 10);
    final autoMax = totalOvers >= 5 ? (totalOvers / 5).ceil() : 2;
    final ctrl = TextEditingController(text: '$_effectiveMaxOversPerBowler');
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Bowler Over Limit Rule', style: TextStyle(fontWeight: FontWeight.w900)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Set how many overs 1 bowler can bowl in this $totalOvers-over innings.\nConsecutive overs by the same bowler are always blocked.',
              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [1, 2, 3, 4, 5].map((ov) {
                return ActionChip(
                  label: Text('$ov Ov'),
                  onPressed: () => ctrl.text = '$ov',
                );
              }).toList(),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: ctrl,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(
                labelText: 'Max Overs Per Bowler',
                hintText: 'Auto default: $autoMax',
                border: const OutlineInputBorder(),
                isDense: true,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              setState(() => _maxOversPerBowlerOverride = null);
              Navigator.pop(ctx);
            },
            child: Text('Auto ($autoMax)'),
          ),
          ElevatedButton(
            onPressed: () {
              final parsed = int.tryParse(ctrl.text.trim());
              if (parsed == null || parsed < 1 || parsed > totalOvers) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Enter a valid number between 1 and $totalOvers.')),
                );
                return;
              }
              setState(() => _maxOversPerBowlerOverride = parsed);
              Navigator.pop(ctx);
            },
            child: const Text('Save Rule'),
          ),
        ],
      ),
    );
    ctrl.dispose();
  }

  void _saveCurrentBowlerStats() {
    final name = _bowlerCtrl.text.trim();
    if (_isPlaceholderPlayer(name)) return;
    _bowlerStats[name] = {
      'balls': _bowlerBalls,
      'runs': _bowlerRuns,
      'wickets': _bowlerWickets,
    };
  }

  bool _selectBowler(String newName, {bool enforceRules = true, bool allowOverQuota = false}) {
    final trimmed = newName.trim();
    if (_isPlaceholderPlayer(trimmed)) return false;
    final prev = _bowlerStats[trimmed];
    final prevBalls = trimmed == _bowlerCtrl.text.trim() ? _bowlerBalls : (prev?['balls'] ?? 0);
    final bowledOvers = prevBalls ~/ 6;
    final maxPerBowler = _effectiveMaxOversPerBowler;
    final isLastBowler = _lastCompletedOverBowler != null &&
        trimmed.toLowerCase() == _lastCompletedOverBowler!.toLowerCase();
    final overJustEnded = _needsNewBowler || (_balls > 0 && _balls % 6 == 0);

    // Consecutive overs are strictly blocked — 1-over gap is mandatory.
    if (enforceRules && overJustEnded && isLastBowler) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('$trimmed bowled the previous over. A 1-over gap is required — select a different bowler.'),
        ),
      );
      return false;
    }
    if (enforceRules &&
        bowledOvers >= maxPerBowler &&
        !allowOverQuota &&
        !_quotaOverrideBowlers.contains(trimmed.toLowerCase())) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('$trimmed has already completed $bowledOvers/$maxPerBowler overs. Select from the bowler list to confirm override.'),
        ),
      );
      return false;
    }

    _saveCurrentBowlerStats();
    setState(() {
      if (allowOverQuota) {
        _quotaOverrideBowlers.add(trimmed.toLowerCase());
      }
      _bowlerCtrl.text = trimmed;
      _needsNewBowler = false;
      if (!isLastBowler) {
        _lastCompletedOverBowler = null;
      }
      _bowlerBalls = prev?['balls'] ?? 0;
      _bowlerRuns = prev?['runs'] ?? 0;
      _bowlerWickets = prev?['wickets'] ?? 0;
    });
    _syncCurrent();
    return true;
  }

  Map<String, dynamic>? _findBattingCardRow(String name) {
    final target = name.trim().toLowerCase();
    if (target.isEmpty) return null;
    for (var i = _battingCard.length - 1; i >= 0; i--) {
      final rowName = (_battingCard[i]['player_name'] ?? '').toString().trim().toLowerCase();
      if (rowName == target) return _battingCard[i];
    }
    return null;
  }

  bool _isBatterDismissed(String name) {
    final target = name.trim().toLowerCase();
    if (target.isEmpty) return false;
    return _dismissedBatters.any((e) => e.trim().toLowerCase() == target);
  }

  void _saveOutgoingBatterToCardIfNeeded(TextEditingController ctrl, {String? replacingWith}) {
    final outName = ctrl.text.trim();
    if (outName.isEmpty || _isPlaceholderPlayer(outName)) return;
    if (replacingWith != null && outName.toLowerCase() == replacingWith.trim().toLowerCase()) return;
    if (_isBatterDismissed(outName)) return;

    final isStriker = ctrl == _strikerCtrl;
    final runs = isStriker ? _strikerRuns : _nonStrikerRuns;
    final balls = isStriker ? _strikerBalls : _nonStrikerBalls;
    final fours = isStriker ? _strikerFours : _nonStrikerFours;
    final sixes = isStriker ? _strikerSixes : _nonStrikerSixes;
    if (runs == 0 && balls == 0 && fours == 0 && sixes == 0) return;

    final existingIdx = _battingCard.lastIndexWhere(
      (e) => (e['player_name'] ?? '').toString().trim().toLowerCase() == outName.toLowerCase(),
    );
    final row = {
      'player_name': outName,
      'runs': runs,
      'balls': balls,
      'fours': fours,
      'sixes': sixes,
      'dismissal': 'Retired Hurt',
    };
    if (existingIdx >= 0) {
      _battingCard[existingIdx] = row;
    } else {
      _battingCard.add(row);
    }
  }

  Future<bool> _showOutBatterGuardAndMaybeRestore(
    String name, {
    TextEditingController? targetCtrl,
  }) async {
    final row = _findBattingCardRow(name);
    final r = (row?['runs'] as num?)?.toInt() ?? 0;
    final b = (row?['balls'] as num?)?.toInt() ?? 0;
    final dismissal = (row?['dismissal'] ?? 'Out').toString();
    final wantRestore = await showDialog<bool>(
      context: context,
      builder: (dCtx) => AlertDialog(
        title: Row(
          children: [
            const Icon(Icons.block_rounded, color: AppColors.danger, size: 22),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                '$name Already OUT',
                style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
              ),
            ),
          ],
        ),
        content: Text(
          '"$name" is match mein pehle hi OUT ho chuke hain ($r runs, $b balls • $dismissal).\n\n'
          'Out khiladi dobara batting ke liye nahi aa sakta.\n\n'
          'Agar galti se OUT diya gaya tha, to neeche "Restore" par tap karein — unka purana score safe wapas aa jayega.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dCtx, false),
            child: const Text('Close'),
          ),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
            onPressed: () => Navigator.pop(dCtx, true),
            icon: const Icon(Icons.restore_rounded, size: 18),
            label: const Text('Restore'),
          ),
        ],
      ),
    );
    if (wantRestore != true || !mounted) return false;

    final confirmed = await showConfirmDialog(
      context,
      title: 'Confirm Restore "$name"?',
      message: 'Kya aap sure hain? "$name" ko OUT list se hata kar $r ($b) ke purane record ke saath wapas crease par laya jayega.',
      confirmLabel: 'Yes, Restore',
    );
    if (!confirmed || !mounted) return false;

    HapticFeedback.heavyImpact();
    final ctrl = targetCtrl ?? _strikerCtrl;
    setState(() {
      _saveOutgoingBatterToCardIfNeeded(ctrl, replacingWith: name);
      _dismissedBatters.removeWhere((e) => e.trim().toLowerCase() == name.trim().toLowerCase());
      final idx = _battingCard.lastIndexWhere(
        (e) => (e['player_name'] ?? '').toString().trim().toLowerCase() == name.trim().toLowerCase(),
      );
      int restoredRuns = r;
      int restoredBalls = b;
      int restoredFours = (row?['fours'] as num?)?.toInt() ?? 0;
      int restoredSixes = (row?['sixes'] as num?)?.toInt() ?? 0;
      if (idx >= 0) {
        final removed = _battingCard.removeAt(idx);
        restoredRuns = (removed['runs'] as num?)?.toInt() ?? restoredRuns;
        restoredBalls = (removed['balls'] as num?)?.toInt() ?? restoredBalls;
        restoredFours = (removed['fours'] as num?)?.toInt() ?? restoredFours;
        restoredSixes = (removed['sixes'] as num?)?.toInt() ?? restoredSixes;
      }
      if (_wickets > 0) _wickets--;
      ctrl.text = name;
      if (ctrl == _strikerCtrl) {
        _strikerRuns = restoredRuns;
        _strikerBalls = restoredBalls;
        _strikerFours = restoredFours;
        _strikerSixes = restoredSixes;
      } else {
        _nonStrikerRuns = restoredRuns;
        _nonStrikerBalls = restoredBalls;
        _nonStrikerFours = restoredFours;
        _nonStrikerSixes = restoredSixes;
      }
      _needsNewBatter = false;
    });
    await _syncCurrent();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('"$name" restored with $r ($b) safely!')),
      );
    }
    return true;
  }

  Future<void> _selectBatterIntoSlot(TextEditingController ctrl, String name) async {
    final trimmed = name.trim();
    if (trimmed.isEmpty || _isPlaceholderPlayer(trimmed)) return;
    final otherBatter = ctrl == _strikerCtrl ? _nonStrikerCtrl.text.trim() : _strikerCtrl.text.trim();
    if (!_isPlaceholderPlayer(otherBatter) && trimmed.toLowerCase() == otherBatter.toLowerCase()) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Striker and Non-Striker cannot be the same player.')),
      );
      return;
    }
    if (_isBatterDismissed(trimmed)) {
      await _showOutBatterGuardAndMaybeRestore(trimmed, targetCtrl: ctrl);
      return;
    }

    int nextRuns = 0;
    int nextBalls = 0;
    int nextFours = 0;
    int nextSixes = 0;
    bool resumedRetired = false;

    setState(() {
      _saveOutgoingBatterToCardIfNeeded(ctrl, replacingWith: trimmed);
      final retIdx = _battingCard.lastIndexWhere(
        (e) => (e['player_name'] ?? '').toString().trim().toLowerCase() == trimmed.toLowerCase(),
      );
      if (retIdx >= 0) {
        final prev = _battingCard.removeAt(retIdx);
        nextRuns = (prev['runs'] as num?)?.toInt() ?? 0;
        nextBalls = (prev['balls'] as num?)?.toInt() ?? 0;
        nextFours = (prev['fours'] as num?)?.toInt() ?? 0;
        nextSixes = (prev['sixes'] as num?)?.toInt() ?? 0;
        resumedRetired = true;
      }
      ctrl.text = trimmed;
      _needsNewBatter = false;
      if (ctrl == _strikerCtrl) {
        _strikerRuns = nextRuns;
        _strikerBalls = nextBalls;
        _strikerFours = nextFours;
        _strikerSixes = nextSixes;
      } else if (ctrl == _nonStrikerCtrl) {
        _nonStrikerRuns = nextRuns;
        _nonStrikerBalls = nextBalls;
        _nonStrikerFours = nextFours;
        _nonStrikerSixes = nextSixes;
      }
    });
    if (resumedRetired && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('"$trimmed" resumed batting with saved score $nextRuns ($nextBalls)!')),
      );
    }
    await _syncCurrent();
    if (_needsNewBowler && mounted) {
      _showOverCompleteBowlerPrompt();
    }
  }

  Future<void> _promptManualPlayerName(
    TextEditingController ctrl,
    String title, {
    required bool isBowler,
    String? teamName,
    bool updateCreaseStats = true,
    void Function(String name)? onSelected,
  }) async {
    final entryCtrl = TextEditingController();
    final otherBatter = ctrl == _strikerCtrl ? _nonStrikerCtrl.text.trim() : _strikerCtrl.text.trim();
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: Text('Add New $title'),
        content: TextField(
          controller: entryCtrl,
          autofocus: true,
          textCapitalization: TextCapitalization.characters,
          inputFormatters: [
            TextInputFormatter.withFunction(
              (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
            ),
          ],
          decoration: InputDecoration(
            labelText: '$title Name',
            hintText: 'TYPE PLAYER NAME',
            border: const OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              final entered = entryCtrl.text.trim().toUpperCase();
              if (_isPlaceholderPlayer(entered)) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Please enter a valid player name.')),
                );
                return;
              }
              if (!isBowler && _isBatterDismissed(entered)) {
                Navigator.pop(ctx);
                await _showOutBatterGuardAndMaybeRestore(
                  entered,
                  targetCtrl: updateCreaseStats ? ctrl : null,
                );
                return;
              }
              if (!isBowler &&
                  updateCreaseStats &&
                  !_isPlaceholderPlayer(otherBatter) &&
                  entered.toLowerCase() == otherBatter.toLowerCase()) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Striker and Non-Striker cannot be the same player.')),
                );
                return;
              }
              if (teamName != null && teamName.trim().isNotEmpty) {
                final key = teamName.trim().toLowerCase();
                final list = _manualTeamPlayers.putIfAbsent(key, () => []);
                if (!list.any((e) => e.toLowerCase() == entered.toLowerCase())) {
                  list.add(entered);
                }
              }
              Navigator.pop(ctx);
              if (onSelected != null) {
                onSelected(entered);
                return;
              }
              if (isBowler) {
                _selectBowler(entered);
              } else if (updateCreaseStats) {
                await _selectBatterIntoSlot(ctrl, entered);
              } else {
                setState(() => ctrl.text = entered);
              }
            },
            child: const Text('Add & Select'),
          ),
        ],
      ),
    );
    entryCtrl.dispose();
  }

  void _pickSquadPlayer(TextEditingController ctrl, String title) {
    final isBowler = title.toLowerCase().contains('bowler');
    final isBatter = title.toLowerCase().contains('striker') || title.toLowerCase().contains('batter');
    final battingTeam = _active == null ? '' : (_innings == 2 ? _active!.secondBattingTeamName : _active!.firstBattingTeamName);
    final bowlingTeam = _active == null ? '' : (_innings == 2 ? _active!.firstBattingTeamName : _active!.secondBattingTeamName);
    final teamForManual = isBowler ? bowlingTeam : (isBatter ? battingTeam : '');
    final otherBatter = ctrl == _strikerCtrl ? _nonStrikerCtrl.text.trim() : _strikerCtrl.text.trim();

    var names = _active == null
        ? _matchSquadNames()
        : (isBowler ? _teamSquadNames(bowlingTeam) : _teamSquadNames(battingTeam));
    if (isBatter) {
      final otherLower = otherBatter.trim().toLowerCase();
      final currentLower = ctrl.text.trim().toLowerCase();
      names = names
          .where((n) {
            final nl = n.trim().toLowerCase();
            return nl != otherLower && nl != currentLower;
          })
          .toList();
      // Keep available & retired batters at the top, already-OUT batters below
      names.sort((a, b) {
        final aOut = _isBatterDismissed(a) ? 1 : 0;
        final bOut = _isBatterDismissed(b) ? 1 : 0;
        if (aOut != bOut) return aOut.compareTo(bOut);
        final aRet = _findBattingCardRow(a) != null && aOut == 0 ? 0 : 1;
        final bRet = _findBattingCardRow(b) != null && bOut == 0 ? 0 : 1;
        return aRet.compareTo(bRet);
      });
    } else if (isBowler && _active != null) {
      final batLower = _teamSquadNames(battingTeam).map((e) => e.trim().toLowerCase()).toSet();
      final onlyBowlers = names.where((n) => !batLower.contains(n.trim().toLowerCase())).toList();
      if (onlyBowlers.isNotEmpty) {
        names = onlyBowlers;
      }
    }

    if (names.isEmpty) {
      _promptManualPlayerName(
        ctrl,
        title,
        isBowler: isBowler,
        teamName: teamForManual,
        updateCreaseStats: isBatter,
      );
      return;
    }
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.72),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(16),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('Select $title', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                  ),
                  TextButton.icon(
                    onPressed: () {
                      Navigator.pop(ctx);
                      _promptManualPlayerName(
                        ctrl,
                        title,
                        isBowler: isBowler,
                        teamName: teamForManual,
                        updateCreaseStats: isBatter,
                      );
                    },
                    icon: const Icon(Icons.person_add_alt_1_rounded, size: 16),
                    label: const Text('Add New'),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ...names.map((n) {
                final bStat = isBowler
                    ? (n == _bowlerCtrl.text.trim()
                        ? {'balls': _bowlerBalls, 'runs': _bowlerRuns, 'wickets': _bowlerWickets}
                        : _bowlerStats[n])
                    : null;
                final isOutBatter = isBatter && _isBatterDismissed(n);
                final savedBatRow = isBatter ? _findBattingCardRow(n) : null;
                final isRetiredBatter = isBatter && !isOutBatter && savedBatRow != null;
                final isLastBowler = isBowler &&
                    _lastCompletedOverBowler != null &&
                    n.toLowerCase() == _lastCompletedOverBowler!.toLowerCase() &&
                    (_needsNewBowler || (_balls > 0 && _balls % 6 == 0));
                final maxPerBowler = _effectiveMaxOversPerBowler;
                final bowledOvers = (bStat?['balls'] ?? 0) ~/ 6;
                final maxReached = isBowler && bowledOvers >= maxPerBowler;
                final statusColor = isOutBatter || isLastBowler
                    ? AppColors.danger
                    : (isRetiredBatter || maxReached ? AppColors.warning : AppColors.emerald);
                final String? bSub;
                if (isBowler) {
                  bSub = bStat != null
                      ? '${_formatOvers(bStat['balls'] ?? 0)} Ov • ${bStat['runs'] ?? 0} R • ${bStat['wickets'] ?? 0} W${isLastBowler ? ' • Bowled Last Over (1-over gap required)' : ''}${maxReached && !isLastBowler ? ' • Quota Full ($bowledOvers/$maxPerBowler Ov)' : ''}'
                      : (isLastBowler ? 'Bowled Last Over (1-over gap required)' : null);
                } else if (isOutBatter) {
                  final r = (savedBatRow?['runs'] as num?)?.toInt() ?? 0;
                  final b = (savedBatRow?['balls'] as num?)?.toInt() ?? 0;
                  final d = (savedBatRow?['dismissal'] ?? 'Out').toString();
                  bSub = 'OUT • $r ($b) • $d — Tap to Restore';
                } else if (isRetiredBatter) {
                  final r = (savedBatRow['runs'] as num?)?.toInt() ?? 0;
                  final b = (savedBatRow['balls'] as num?)?.toInt() ?? 0;
                  bSub = 'Retired Hurt • $r ($b) — Tap to Resume';
                } else {
                  bSub = null;
                }
                return ListTile(
                  dense: true,
                  leading: Icon(
                    isBowler
                        ? Icons.sports_baseball_outlined
                        : (isOutBatter
                            ? Icons.block_rounded
                            : (isRetiredBatter ? Icons.healing_rounded : Icons.person_outline)),
                    color: statusColor,
                  ),
                  title: Text(
                    n,
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      color: (isLastBowler || isOutBatter) ? AppColors.textMuted : null,
                      decoration: isOutBatter ? TextDecoration.lineThrough : null,
                    ),
                  ),
                  subtitle: bSub != null ? Text(bSub, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: statusColor)) : null,
                  trailing: isOutBatter
                      ? const Icon(Icons.restore_rounded, size: 18, color: AppColors.emerald)
                      : null,
                  onTap: () async {
                    if (isOutBatter) {
                      Navigator.pop(ctx);
                      await _showOutBatterGuardAndMaybeRestore(n, targetCtrl: ctrl);
                      return;
                    }
                    if (isLastBowler) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('$n bowled the last over. A 1-over gap is required — select a different bowler.')),
                      );
                      return;
                    }
                    bool allowOverQuota = false;
                    if (maxReached) {
                      final confirmed = await showDialog<bool>(
                        context: context,
                        builder: (dCtx) => AlertDialog(
                          title: const Text('Bowler Quota Reached'),
                          content: Text(
                            '$n has already bowled $bowledOvers/$maxPerBowler overs (quota complete).\n\nDo you still want to let $n bowl this over?',
                          ),
                          actions: [
                            TextButton(
                              onPressed: () => Navigator.pop(dCtx, false),
                              child: const Text('Cancel'),
                            ),
                            ElevatedButton(
                              style: ElevatedButton.styleFrom(backgroundColor: AppColors.warning),
                              onPressed: () => Navigator.pop(dCtx, true),
                              child: const Text('Allow Anyway'),
                            ),
                          ],
                        ),
                      );
                      if (confirmed != true) return;
                      allowOverQuota = true;
                    }
                    if (ctx.mounted) Navigator.pop(ctx);
                    if (isBowler) {
                      _selectBowler(n, allowOverQuota: allowOverQuota);
                    } else if (isBatter) {
                      await _selectBatterIntoSlot(ctrl, n);
                    } else {
                      setState(() => ctrl.text = n);
                    }
                  },
                );
              }),
              const Divider(height: 16),
              ListTile(
                dense: true,
                leading: const Icon(Icons.add_circle_outline_rounded, color: AppColors.emerald),
                title: Text(
                  isBowler ? '+ Add New Bowler' : (isBatter ? '+ Add New Batter' : '+ Add New Player'),
                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  _promptManualPlayerName(
                    ctrl,
                    title,
                    isBowler: isBowler,
                    teamName: teamForManual,
                    updateCreaseStats: isBatter,
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _recoveryKey(String matchId) => 'scorer_recovery_$matchId';
  String _queueKey(String matchId) => 'scorer_pending_events_$matchId';

  Future<void> _persistLocalState() async {
    final m = _active;
    if (m == null) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      final payload = {
        'savedAt': DateTime.now().toIso8601String(),
        'runs': _runs,
        'wickets': _wickets,
        'balls': _balls,
        'innings': _innings,
        'target': _target,
        'oversOverride': _oversOverride,
        'maxOversPerBowlerOverride': _maxOversPerBowlerOverride,
        'striker': _strikerCtrl.text,
        'nonStriker': _nonStrikerCtrl.text,
        'bowler': _bowlerCtrl.text,
        'sRuns': _strikerRuns,
        'sBalls': _strikerBalls,
        'sFours': _strikerFours,
        'sSixes': _strikerSixes,
        'nsRuns': _nonStrikerRuns,
        'nsBalls': _nonStrikerBalls,
        'nsFours': _nonStrikerFours,
        'nsSixes': _nonStrikerSixes,
        'bBalls': _bowlerBalls,
        'bRuns': _bowlerRuns,
        'bWkts': _bowlerWickets,
        'pRuns': _partnershipRuns,
        'pBalls': _partnershipBalls,
        'extrasTotal': _extrasTotal,
        'lastWicket': _lastWicketText,
        'isFreeHit': _isFreeHit,
        'needsNewBowler': _needsNewBowler,
        'needsNewBatter': _needsNewBatter,
        'pendingBatterSlot': _pendingBatterSlot,
        'lastCompletedOverBowler': _lastCompletedOverBowler,
        'recentBalls': _recentBalls,
        'dismissedBatters': _dismissedBatters.toList(),
        'bowlerStats': _bowlerStats,
        'battingCard': _battingCard,
        'innings1Card': _innings1Card,
        'hasOfflinePending': _hasOfflinePending,
      };
      await prefs.setString(_recoveryKey(m.id), jsonEncode(payload));
      await prefs.setString(_queueKey(m.id), jsonEncode(_pendingEventQueue));
    } catch (_) {}
  }

  Future<void> _clearLocalState(String matchId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_recoveryKey(matchId));
      await prefs.remove(_queueKey(matchId));
    } catch (_) {}
  }

  Future<void> _restoreLocalQueueIfAny(String matchId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final qRaw = prefs.getString(_queueKey(matchId));
      if (qRaw != null && qRaw.isNotEmpty) {
        final decoded = jsonDecode(qRaw);
        if (decoded is List) {
          _pendingEventQueue
            ..clear()
            ..addAll(decoded.whereType<Map>().map((e) => Map<String, dynamic>.from(e)));
        }
      }
      final rRaw = prefs.getString(_recoveryKey(matchId));
      if (rRaw == null || rRaw.isEmpty || !mounted || _active?.id != matchId) return;
      final saved = jsonDecode(rRaw);
      if (saved is! Map) return;
      // Never offer stale local state on an already-completed match.
      if (_active!.status.toLowerCase() == 'completed') {
        _pendingEventQueue.clear();
        await _clearLocalState(matchId);
        return;
      }
      final savedBalls = int.tryParse('${saved['balls'] ?? 0}') ?? 0;
      final savedRuns = int.tryParse('${saved['runs'] ?? 0}') ?? 0;
      final savedInnings = int.tryParse('${saved['innings'] ?? 1}') ?? 1;
      final hasUnsynced = saved['hasOfflinePending'] == true || _pendingEventQueue.isNotEmpty;
      // If server was cleanly reset to scheduled (0/0, 0 balls) and there are no unsynced offline events, drop stale cache.
      if (_active!.status.toLowerCase() == 'scheduled' && _balls == 0 && _runs == 0 && _wickets == 0 && !hasUnsynced) {
        await _clearLocalState(matchId);
        return;
      }
      final isAheadOfServer = savedInnings > _innings ||
          (savedInnings == _innings && (savedBalls > _balls || savedRuns > _runs));
      if ((isAheadOfServer || hasUnsynced) && mounted) {
        final resume = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Resume Local Match State?'),
            content: Text(
              'Found saved local session: Inn $savedInnings • $savedRuns/${saved['wickets'] ?? 0} (${savedBalls ~/ 6}.${savedBalls % 6} ov)'
              '${_pendingEventQueue.isNotEmpty ? '\n${_pendingEventQueue.length} unsynced ball event(s) queued.' : ''}',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('Use Server Score'),
              ),
              ElevatedButton(
                onPressed: () => Navigator.pop(ctx, true),
                child: const Text('Resume & Sync'),
              ),
            ],
          ),
        );
        if (!mounted || _active?.id != matchId) return;
        if (resume == true) {
          setState(() {
            _runs = savedRuns;
            _wickets = int.tryParse('${saved['wickets'] ?? 0}') ?? 0;
            _balls = savedBalls;
            _innings = savedInnings;
            _target = saved['target'] is int ? saved['target'] as int : null;
            _oversOverride = saved['oversOverride'] is int ? saved['oversOverride'] as int : null;
            _maxOversPerBowlerOverride =
                saved['maxOversPerBowlerOverride'] is int ? saved['maxOversPerBowlerOverride'] as int : null;
            _strikerCtrl.text = _sanitizePlayerName((saved['striker'] ?? '').toString());
            _nonStrikerCtrl.text = _sanitizePlayerName((saved['nonStriker'] ?? '').toString());
            _bowlerCtrl.text = _sanitizePlayerName((saved['bowler'] ?? '').toString());
            _strikerRuns = int.tryParse('${saved['sRuns'] ?? 0}') ?? 0;
            _strikerBalls = int.tryParse('${saved['sBalls'] ?? 0}') ?? 0;
            _strikerFours = int.tryParse('${saved['sFours'] ?? 0}') ?? 0;
            _strikerSixes = int.tryParse('${saved['sSixes'] ?? 0}') ?? 0;
            _nonStrikerRuns = int.tryParse('${saved['nsRuns'] ?? 0}') ?? 0;
            _nonStrikerBalls = int.tryParse('${saved['nsBalls'] ?? 0}') ?? 0;
            _nonStrikerFours = int.tryParse('${saved['nsFours'] ?? 0}') ?? 0;
            _nonStrikerSixes = int.tryParse('${saved['nsSixes'] ?? 0}') ?? 0;
            _bowlerBalls = int.tryParse('${saved['bBalls'] ?? 0}') ?? 0;
            _bowlerRuns = int.tryParse('${saved['bRuns'] ?? 0}') ?? 0;
            _bowlerWickets = int.tryParse('${saved['bWkts'] ?? 0}') ?? 0;
            _partnershipRuns = int.tryParse('${saved['pRuns'] ?? 0}') ?? 0;
            _partnershipBalls = int.tryParse('${saved['pBalls'] ?? 0}') ?? 0;
            _extrasTotal = int.tryParse('${saved['extrasTotal'] ?? 0}') ?? 0;
            _lastWicketText = (saved['lastWicket'] ?? '').toString();
            _isFreeHit = saved['isFreeHit'] == true;
            _needsNewBowler = saved['needsNewBowler'] == true;
            _needsNewBatter = saved['needsNewBatter'] == true;
            _pendingBatterSlot = (saved['pendingBatterSlot'] ?? 'striker').toString();
            _lastCompletedOverBowler = saved['lastCompletedOverBowler']?.toString();
            _hasOfflinePending = hasUnsynced;
            _recentBalls
              ..clear()
              ..addAll((saved['recentBalls'] as List? ?? []).map((e) => e.toString()));
            _dismissedBatters
              ..clear()
              ..addAll((saved['dismissedBatters'] as List? ?? []).map((e) => e.toString()));
            _battingCard
              ..clear()
              ..addAll((saved['battingCard'] as List? ?? [])
                  .whereType<Map>()
                  .map((e) => Map<String, dynamic>.from(e)));
            final bMap = saved['bowlerStats'];
            if (bMap is Map) {
              _bowlerStats.clear();
              for (final entry in bMap.entries) {
                if (entry.value is Map) {
                  _bowlerStats[entry.key.toString()] = (entry.value as Map)
                      .map((k, v) => MapEntry(k.toString(), int.tryParse('$v') ?? 0));
                }
              }
            }
            if (saved['innings1Card'] is Map) {
              _innings1Card = Map<String, dynamic>.from(saved['innings1Card'] as Map);
            }
          });
          await _syncCurrent();
        } else {
          _pendingEventQueue.clear();
          await _clearLocalState(matchId);
        }
      }
    } catch (_) {}
  }

  Future<void> _flushPendingEventQueue() async {
    if (_pendingEventQueue.isEmpty) return;
    final remaining = <Map<String, dynamic>>[];
    for (final ev in _pendingEventQueue) {
      final ok = await SupabaseService.instance.insertBallEvent(
        matchId: (ev['matchId'] ?? '').toString(),
        innings: int.tryParse('${ev['innings'] ?? 1}') ?? 1,
        legalBalls: int.tryParse('${ev['legalBalls'] ?? 0}') ?? 0,
        runsBat: int.tryParse('${ev['runsBat'] ?? 0}') ?? 0,
        extraType: (ev['extraType'] ?? 'none').toString(),
        extraRuns: int.tryParse('${ev['extraRuns'] ?? 0}') ?? 0,
        isWicket: ev['isWicket'] == true,
        isLegal: ev['isLegal'] != false,
        strikerId: ev['strikerId']?.toString(),
        nonStrikerId: ev['nonStrikerId']?.toString(),
        bowlerId: ev['bowlerId']?.toString(),
        commentary: (ev['commentary'] ?? '').toString(),
        idempotencyKey: (ev['idempotencyKey'] ?? '').toString(),
      );
      if (!ok) remaining.add(ev);
    }
    _pendingEventQueue
      ..clear()
      ..addAll(remaining);
    await _persistLocalState();
  }

  Future<void> _openMatch(MatchModel m) async {
    if (!mounted) return;
    final user = AuthService.instance.user;
    if (!_isScorerAllowedForMatch(user, m)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('You can only score matches assigned to your account.')),
      );
      return;
    }
    if (_active?.id != m.id) {
      _manualTeamPlayers.clear();
      _quotaOverrideBowlers.clear();
    }
    _pendingEventQueue.clear();
    setState(() {
      _active = m;
      _runs = m.runs;
      _wickets = m.wickets;
      _balls = m.balls;
      _innings = 1;
      _target = null;
      _strikerRuns = 0;
      _strikerBalls = 0;
      _strikerFours = 0;
      _strikerSixes = 0;
      _nonStrikerRuns = 0;
      _nonStrikerBalls = 0;
      _nonStrikerFours = 0;
      _nonStrikerSixes = 0;
      _bowlerBalls = 0;
      _bowlerRuns = 0;
      _bowlerWickets = 0;
      _partnershipRuns = 0;
      _partnershipBalls = 0;
      _extrasTotal = 0;
      _lastWicketText = '';
      _isFreeHit = false;
      _dismissedBatters.clear();
      _bowlerStats.clear();
      _battingCard.clear();
      _innings1Card = null;
      _oversOverride = null;
      _maxOversPerBowlerOverride = null;
      _playingXI.clear();
      _recentBalls.clear();
      _history.clear();
      _pendingEventRetry = null;
      _hasOfflinePending = false;
      _isRecordingBall = false;
      _needsNewBowler = false;
      _needsNewBatter = false;
      _pendingBatterSlot = 'striker';
      _lastCompletedOverBowler = null;
      _motmCtrl.clear();
      _strikerCtrl.text = _sanitizePlayerName(m.strikerName);
      _nonStrikerCtrl.text = _sanitizePlayerName(m.nonStrikerName);
      _bowlerCtrl.text = _sanitizePlayerName(m.bowlerName);
    });
    await _restoreLocalQueueIfAny(m.id);
    await _hydrateFromServerSnapshot(m.id);
  }

  Future<void> _hydrateFromServerSnapshot(String matchId) async {
    try {
      final raw = await SupabaseService.instance.fetchRawScoreSnapshot(matchId);
      if (!mounted || raw == null || _active?.id != matchId) return;
      int pInt(dynamic v, [int fb = 0]) =>
          v is num ? v.toInt() : (int.tryParse(v?.toString() ?? '') ?? fb);
      final serverInn = pInt(raw['current_innings'] ?? raw['innings'], _innings);
      final serverRuns = pInt(raw['total_runs'] ?? raw['runs'], _runs);
      final serverWkts = pInt(raw['total_wickets'] ?? raw['wickets'], _wickets);
      final serverBalls = pInt(raw['legal_balls'] ?? raw['balls'], _balls);
      final serverTarget = pInt(raw['target_runs'] ?? raw['target'], 0);
      final serverInn1 = raw['innings_1_card'];
      final sObj = raw['current_striker'] is Map ? raw['current_striker'] as Map : null;
      final nsObj = raw['current_non_striker'] is Map ? raw['current_non_striker'] as Map : null;
      final bObj = raw['current_bowler'] is Map ? raw['current_bowler'] as Map : null;
      final pObj = raw['partnership'] is Map ? raw['partnership'] as Map : null;
      final rb = raw['recent_balls'];

      setState(() {
        // Always restore 1st innings card & target from server if missing locally
        if (_innings1Card == null && serverInn1 is Map) {
          _innings1Card = Map<String, dynamic>.from(serverInn1);
        }
        if ((_target == null || _target! <= 1) && serverTarget > 1) {
          _target = serverTarget;
        }
        // Only advance local live counters if local device has no newer data
        final serverIsAhead = serverInn > _innings ||
            (serverInn == _innings &&
                (serverBalls > _balls || serverRuns > _runs || serverWkts > _wickets));
        if (serverIsAhead) {
          _innings = serverInn >= 2 ? 2 : 1;
          _runs = serverRuns;
          _wickets = serverWkts;
          _balls = serverBalls;
          _extrasTotal = pInt(raw['extras_total'], _extrasTotal);
          if (raw['last_wicket'] != null && raw['last_wicket'].toString().isNotEmpty) {
            _lastWicketText = raw['last_wicket'].toString();
          }
          if (pObj != null) {
            _partnershipRuns = pInt(pObj['runs'], _partnershipRuns);
            _partnershipBalls = pInt(pObj['balls'], _partnershipBalls);
          }
          if (sObj != null) {
            final sn = _sanitizePlayerName(sObj['player_name']?.toString() ?? '');
            if (sn.isNotEmpty) _strikerCtrl.text = sn;
            _strikerRuns = pInt(sObj['runs'], _strikerRuns);
            _strikerBalls = pInt(sObj['balls'], _strikerBalls);
            _strikerFours = pInt(sObj['fours'], _strikerFours);
            _strikerSixes = pInt(sObj['sixes'], _strikerSixes);
          }
          if (nsObj != null) {
            final nsn = _sanitizePlayerName(nsObj['player_name']?.toString() ?? '');
            if (nsn.isNotEmpty) _nonStrikerCtrl.text = nsn;
            _nonStrikerRuns = pInt(nsObj['runs'], _nonStrikerRuns);
            _nonStrikerBalls = pInt(nsObj['balls'], _nonStrikerBalls);
            _nonStrikerFours = pInt(nsObj['fours'], _nonStrikerFours);
            _nonStrikerSixes = pInt(nsObj['sixes'], _nonStrikerSixes);
          }
          if (bObj != null) {
            final bn = _sanitizePlayerName(bObj['player_name']?.toString() ?? '');
            if (bn.isNotEmpty) _bowlerCtrl.text = bn;
            _bowlerRuns = pInt(bObj['runs_conceded'] ?? bObj['runs'], _bowlerRuns);
            _bowlerWickets = pInt(bObj['wickets'], _bowlerWickets);
            _bowlerBalls = pInt(bObj['legal_balls'], _bowlerBalls);
          }
          if (rb is List && rb.isNotEmpty) {
            final isAsc = raw['recent_balls_order']?.toString() == 'asc';
            final items = rb.map((e) => e.toString()).toList();
            _recentBalls
              ..clear()
              ..addAll(isAsc ? items.reversed : items);
          }
        }
      });
      await _persistLocalState();
    } catch (_) {
      // Non-fatal: keep local state if offline.
    }
  }

  void _swapStrike() {
    final tmpName = _strikerCtrl.text;
    _strikerCtrl.text = _nonStrikerCtrl.text;
    _nonStrikerCtrl.text = tmpName;
    final tmpR = _strikerRuns;
    final tmpB = _strikerBalls;
    final tmp4 = _strikerFours;
    final tmp6 = _strikerSixes;
    _strikerRuns = _nonStrikerRuns;
    _strikerBalls = _nonStrikerBalls;
    _strikerFours = _nonStrikerFours;
    _strikerSixes = _nonStrikerSixes;
    _nonStrikerRuns = tmpR;
    _nonStrikerBalls = tmpB;
    _nonStrikerFours = tmp4;
    _nonStrikerSixes = tmp6;
  }

  bool _ensurePlayersReadyForScoring() {
    if (_active == null) return false;
    if (_hasOfflinePending) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Previous ball was not saved to the server. Retry save before scoring again.')),
      );
      return false;
    }
    if (!_active!.hasRecordedToss) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Record the physical coin toss result before scoring the first ball.'),
        ),
      );
      _openManualTossDialog();
      return false;
    }
    if (_needsNewBatter) {
      final targetCtrl = _pendingBatterSlot == 'non_striker' ? _nonStrikerCtrl : _strikerCtrl;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select the new batter before scoring.')),
      );
      _showWicketNewBatterPrompt(targetCtrl: targetCtrl);
      return false;
    }
    if (_isPlaceholderPlayer(_strikerCtrl.text)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select Striker before scoring.')),
      );
      _pickSquadPlayer(_strikerCtrl, 'Striker');
      return false;
    }
    if (_isPlaceholderPlayer(_nonStrikerCtrl.text)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select Non-Striker before scoring.')),
      );
      _pickSquadPlayer(_nonStrikerCtrl, 'Non-Striker');
      return false;
    }
    if (_strikerCtrl.text.trim().toLowerCase() == _nonStrikerCtrl.text.trim().toLowerCase()) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Striker and Non-Striker cannot be the same player.')),
      );
      return false;
    }
    if (_needsNewBowler) {
      _showOverCompleteBowlerPrompt(lastBowlerOverride: _lastCompletedOverBowler);
      return false;
    }
    if (_isPlaceholderPlayer(_bowlerCtrl.text)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select Bowler before scoring.')),
      );
      _pickSquadPlayer(_bowlerCtrl, 'Bowler');
      return false;
    }
    if (_balls > 0 &&
        _balls % 6 == 0 &&
        _lastCompletedOverBowler != null &&
        _bowlerCtrl.text.trim().toLowerCase() == _lastCompletedOverBowler!.toLowerCase()) {
      _showOverCompleteBowlerPrompt(lastBowlerOverride: _bowlerCtrl.text.trim());
      return false;
    }
    final activeBowlerKey = _bowlerCtrl.text.trim().toLowerCase();
    if ((_bowlerBalls ~/ 6) >= _effectiveMaxOversPerBowler &&
        !_quotaOverrideBowlers.contains(activeBowlerKey)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${_bowlerCtrl.text.trim()} has reached the $_effectiveMaxOversPerBowler-over quota. Select bowler again to confirm override.'),
        ),
      );
      _pickSquadPlayer(_bowlerCtrl, 'Bowler');
      return false;
    }
    return true;
  }

  void _showWicketNewBatterPrompt({
    String? outName,
    String? wicketType,
    required TextEditingController targetCtrl,
  }) {
    final slotLabel = targetCtrl == _nonStrikerCtrl ? 'Non-Striker' : 'Striker';
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('Wicket! Select New Batter'),
        content: Text(
          outName != null && outName.isNotEmpty
              ? '$outName is OUT${wicketType != null ? ' ($wicketType)' : ''}.\nSelect the incoming $slotLabel before scoring continues.'
              : 'Select the incoming $slotLabel before scoring continues.',
        ),
        actions: [
          ElevatedButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              _pickSquadPlayer(targetCtrl, 'New Batter ($slotLabel)');
            },
            icon: const Icon(Icons.person_add_alt_1_outlined, size: 16),
            label: Text('Select $slotLabel'),
          ),
        ],
      ),
    );
  }

  Future<void> _recordBall({
    required int addRuns,
    bool isExtra = false,
    String extraType = 'none',
    int runsOffBatOverride = 0,
    bool noBallByes = false,
    bool isWicket = false,
    bool creditBowlerWicket = true,
    bool skipPlayerReadyCheck = false,
    bool deferEndPrompts = false,
    required String tag,
  }) async {
    if (_active == null || _isRecordingBall) return;
    final maxBalls = (_oversOverride ?? (_active!.overs > 0 ? _active!.overs : 10)) * 6;
    if (_innings >= 2 && _target != null && _runs >= _target!) {
      _showMatchFinishedPrompt(
        '${_active!.secondBattingTeamName} won by ${10 - _wickets} wickets!',
        winnerTeamName: _active!.secondBattingTeamName,
      );
      return;
    }
    if (_innings == 2 && (_balls >= maxBalls || _wickets >= 10)) {
      final margin = (_target ?? 0) - 1 - _runs;
      final msg = margin > 0
          ? '${_active!.firstBattingTeamName} won by $margin runs!'
          : (margin == 0 ? 'Match Tied!' : '${_active!.secondBattingTeamName} won!');
      _showMatchFinishedPrompt(
        msg,
        winnerTeamName: margin > 0
            ? _active!.firstBattingTeamName
            : (margin == 0 ? '' : _active!.secondBattingTeamName),
      );
      return;
    }
    if (_innings == 1 && (_balls >= maxBalls || _wickets >= 10)) {
      _showInningsOneCompletePrompt();
      return;
    }
    if (!skipPlayerReadyCheck && !_ensurePlayersReadyForScoring()) {
      return;
    }
    _isRecordingBall = true;
    _history.add({
      'runs': _runs,
      'wickets': _wickets,
      'balls': _balls,
      'sRuns': _strikerRuns,
      'sBalls': _strikerBalls,
      'sFours': _strikerFours,
      'sSixes': _strikerSixes,
      'nsRuns': _nonStrikerRuns,
      'nsBalls': _nonStrikerBalls,
      'nsFours': _nonStrikerFours,
      'nsSixes': _nonStrikerSixes,
      'bBalls': _bowlerBalls,
      'bRuns': _bowlerRuns,
      'bWkts': _bowlerWickets,
      'pRuns': _partnershipRuns,
      'pBalls': _partnershipBalls,
      'extrasTotal': _extrasTotal,
      'lastWicket': _lastWicketText,
      'strikerName': _strikerCtrl.text,
      'nonStrikerName': _nonStrikerCtrl.text,
      'bowlerName': _bowlerCtrl.text,
      'lastCompletedOverBowler': _lastCompletedOverBowler,
      'dismissedBatters': _dismissedBatters.toList(),
      'battingCard': _battingCard.map((e) => Map<String, dynamic>.from(e)).toList(),
      'freeHit': _isFreeHit,
      'recent': List<String>.from(_recentBalls),
    });

    final isWide = extraType == 'wide';
    final isNoBall = extraType == 'no_ball';
    final isPenalty = extraType == 'penalty';
    final isByeOrLb = extraType == 'bye' || extraType == 'leg_bye';
    final isLegal = !isExtra || isByeOrLb;
    final runsOffBat = isExtra ? (isNoBall ? runsOffBatOverride : 0) : addRuns;
    // Ball-event contract: wides and no-balls carry an automatic +1 penalty in
    // the scoring engine, so `extra_runs` holds only additional extra runs.
    // On a no-ball with bat runs, bat runs live in `runs_bat` and `extra_runs` is 0.
    // On a no-ball with bye/leg-bye runs, `runs_bat` is 0 and `extra_runs` holds the byes.
    final extraRuns = !isExtra
        ? 0
        : isWide
            ? (addRuns > 0 ? addRuns - 1 : 0)
            : isNoBall
                ? (noBallByes && addRuns > 1 ? addRuns - 1 : 0)
                : addRuns;
    final totalExtraForDisplay = !isExtra
        ? 0
        : isNoBall
            ? (1 + (noBallByes ? extraRuns : 0))
            : addRuns;
    final bowlerRunsDelta = (isByeOrLb || isPenalty)
        ? 0
        : (isNoBall && noBallByes ? 1 : addRuns);
    final ballsBefore = _balls;
    final sNameBefore = _strikerCtrl.text.trim();
    final nsNameBefore = _nonStrikerCtrl.text.trim();
    final activeBowlerBeforeOverEnd = _bowlerCtrl.text.trim();
    final commentary = '$activeBowlerBeforeOverEnd to $sNameBefore: $tag';

    setState(() {
      _runs += addRuns;
      if (!isPenalty) {
        _partnershipRuns += addRuns;
      }
      if (isExtra) {
        _extrasTotal += totalExtraForDisplay;
      }
      if (isLegal) {
        _balls += 1;
        _bowlerBalls += 1;
        _partnershipBalls += 1;
      }
      // ICC Laws: wide and penalty do not count as a ball faced; no-ball does.
      if (isLegal || isNoBall) {
        _strikerBalls += 1;
      }
      if (runsOffBat > 0) {
        final prevRuns = _strikerRuns;
        _strikerRuns += runsOffBat;
        if (runsOffBat == 4) _strikerFours += 1;
        if (runsOffBat == 6) _strikerSixes += 1;
        if ((runsOffBat == 4 || runsOffBat == 6) && mounted) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                duration: const Duration(seconds: 2),
                content: Text('${runsOffBat == 6 ? "SIX!" : "FOUR!"}${isNoBall ? " (Off No Ball)" : ""} Tag shot zone?'),
                action: SnackBarAction(
                  label: 'Off / Leg',
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(duration: const Duration(seconds: 1), content: Text('${_strikerCtrl.text} $runsOffBat • Shot recorded')),
                    );
                  },
                ),
              ),
            );
          });
        }
        if (prevRuns < 50 && _strikerRuns >= 50) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('🏏 FIFTY! ${_strikerCtrl.text} reached $_strikerRuns* runs!')),
              );
            }
          });
        } else if (prevRuns < 100 && _strikerRuns >= 100) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('💯 CENTURY! ${_strikerCtrl.text} reached $_strikerRuns* runs!')),
              );
            }
          });
        }
      }
      _bowlerRuns += bowlerRunsDelta;
      if (isWicket && _wickets < 10) {
        _wickets += 1;
        if (creditBowlerWicket) {
          _bowlerWickets += 1;
        }
        _lastWicketText = '$sNameBefore $_strikerRuns($_strikerBalls) • $_runs/$_wickets';
        _partnershipRuns = 0;
        _partnershipBalls = 0;
      }
      if (isNoBall) {
        _isFreeHit = true;
      } else if (isLegal) {
        _isFreeHit = false;
      }
      // Rotate strike based on actual runs crossed by batters (excluding the +1 penalty on WD/NB).
      final runsCrossed = isWide
          ? extraRuns
          : isNoBall
              ? (noBallByes ? extraRuns : runsOffBat)
              : isPenalty
                  ? 0
                  : addRuns;
      if (runsCrossed % 2 == 1) {
        _swapStrike();
      }
      if (isLegal && _balls % 6 == 0) {
        _swapStrike();
      }
      _saveCurrentBowlerStats();
      if (isLegal && _balls > 0 && _balls % 6 == 0) {
        _needsNewBowler = true;
        _lastCompletedOverBowler = activeBowlerBeforeOverEnd;
      }
      _recentBalls.insert(0, tag);
      if (_recentBalls.length > 12) _recentBalls.removeLast();
    });

    // Unique yet retry-stable identity for this delivery. If the request fails
    // after the server stored it, retrying with the same key is deduplicated.
    final eventKey = '${_active!.id}-$_innings-$_balls-${DateTime.now().microsecondsSinceEpoch}';
    if (_history.isNotEmpty) {
      _history.last['eventKey'] = eventKey;
    }
    final activeMatchId = _active!.id;
    final eventInnings = _innings;
    // Pass 0-indexed ballsBefore so server computes over_number = floor(ballsBefore/6)
    // and ball_number_in_over = (ballsBefore % 6) + 1 (ball 1 => 0.1, ball 6 => 0.6).
    final eventBalls = ballsBefore;
    final eventRunsBat = runsOffBat;
    final eventExtraType = extraType;
    final eventExtraRuns = extraRuns;
    final eventIsWicket = isWicket;
    final eventIsLegal = isLegal;
    final sId = _resolvePlayerId(sNameBefore);
    final nsId = _resolvePlayerId(nsNameBefore);
    final bId = _resolvePlayerId(activeBowlerBeforeOverEnd);
    Future<bool> postEvent() => SupabaseService.instance.insertBallEvent(
          matchId: activeMatchId,
          innings: eventInnings,
          legalBalls: eventBalls,
          runsBat: eventRunsBat,
          extraType: eventExtraType,
          extraRuns: eventExtraRuns,
          isWicket: eventIsWicket,
          isLegal: eventIsLegal,
          strikerId: sId.isNotEmpty ? sId : null,
          nonStrikerId: nsId.isNotEmpty ? nsId : null,
          bowlerId: bId.isNotEmpty ? bId : null,
          commentary: commentary,
          idempotencyKey: eventKey,
        );
    try {
      await _syncCurrent();
      final eventOk = await postEvent();
      if (!eventOk) {
        _pendingEventRetry = postEvent;
        _pendingEventQueue.add({
          'matchId': activeMatchId,
          'innings': eventInnings,
          'legalBalls': eventBalls,
          'runsBat': eventRunsBat,
          'extraType': eventExtraType,
          'extraRuns': eventExtraRuns,
          'isWicket': eventIsWicket,
          'isLegal': eventIsLegal,
          'strikerId': sId.isNotEmpty ? sId : null,
          'nonStrikerId': nsId.isNotEmpty ? nsId : null,
          'bowlerId': bId.isNotEmpty ? bId : null,
          'commentary': commentary,
          'idempotencyKey': eventKey,
        });
        await _persistLocalState();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Ball event queued locally for safe idempotent retry. Tap retry sync when online.')),
          );
        }
      } else {
        _pendingEventRetry = null;
        await _persistLocalState();
      }
    } finally {
      _isRecordingBall = false;
    }

    if (!mounted || deferEndPrompts) return;
    if (_innings == 2 && _target != null && _runs >= _target!) {
      _showMatchFinishedPrompt(
        '${_active!.secondBattingTeamName} won by ${10 - _wickets} wickets!',
        winnerTeamName: _active!.secondBattingTeamName,
      );
      return;
    }
    if (_innings == 2 && (_balls >= maxBalls || _wickets >= 10)) {
      final margin = (_target ?? 0) - 1 - _runs;
      final msg = margin > 0
          ? '${_active!.firstBattingTeamName} won by $margin runs!'
          : (margin == 0 ? 'Match Tied!' : '${_active!.secondBattingTeamName} won!');
      _showMatchFinishedPrompt(
        msg,
        winnerTeamName: margin > 0
            ? _active!.firstBattingTeamName
            : (margin == 0 ? '' : _active!.secondBattingTeamName),
      );
      return;
    }
    if (_innings == 1 && (_balls >= maxBalls || _wickets >= 10)) {
      _showInningsOneCompletePrompt();
      return;
    }
    if (isLegal && _balls > 0 && _balls % 6 == 0) {
      if (!isWicket) {
        _showOverCompleteBowlerPrompt(lastBowlerOverride: activeBowlerBeforeOverEnd);
      }
    }
  }

  void _showInningsOneCompletePrompt() {
    final target = _runs + 1;
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('1st Innings Complete!'),
        content: Text(
          '${_active?.firstBattingTeamName ?? "Team A"} scored $_runs/$_wickets.\nTarget for ${_active?.secondBattingTeamName ?? "Team B"}: $target runs.',
        ),
        actions: [
          ElevatedButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              setState(() {
                final fullBat = List<Map<String, dynamic>>.from(_battingCard);
                if (_strikerCtrl.text.trim().isNotEmpty) {
                  fullBat.add({
                    'player_name': _strikerCtrl.text.trim(),
                    'runs': _strikerRuns,
                    'balls': _strikerBalls,
                    'fours': _strikerFours,
                    'sixes': _strikerSixes,
                    'dismissal': 'Not Out',
                  });
                }
                if (_nonStrikerCtrl.text.trim().isNotEmpty) {
                  fullBat.add({
                    'player_name': _nonStrikerCtrl.text.trim(),
                    'runs': _nonStrikerRuns,
                    'balls': _nonStrikerBalls,
                    'fours': _nonStrikerFours,
                    'sixes': _nonStrikerSixes,
                    'dismissal': 'Not Out',
                  });
                }
                _innings1Card = {
                  'batting_team_name': _active?.firstBattingTeamName ?? 'Team A',
                  'bowling_team_name': _active?.secondBattingTeamName ?? 'Team B',
                  'total_runs': _runs,
                  'total_wickets': _wickets,
                  'legal_balls': _balls,
                  'overs_formatted': _formatOvers(_balls),
                  'batting_card': fullBat,
                  'bowling_card': _bowlerStats.entries
                      .map((e) => {
                            'player_name': e.key,
                            'balls': e.value['balls'] ?? 0,
                            'runs': e.value['runs'] ?? 0,
                            'wickets': e.value['wickets'] ?? 0,
                          })
                      .toList(),
                };
                _innings = 2;
                _target = target;
                _runs = 0;
                _wickets = 0;
                _balls = 0;
                _strikerRuns = 0;
                _strikerBalls = 0;
                _strikerFours = 0;
                _strikerSixes = 0;
                _nonStrikerRuns = 0;
                _nonStrikerBalls = 0;
                _nonStrikerFours = 0;
                _nonStrikerSixes = 0;
                _bowlerBalls = 0;
                _bowlerRuns = 0;
                _bowlerWickets = 0;
                _isFreeHit = false;
                _recentBalls.clear();
                _partnershipRuns = 0;
                _partnershipBalls = 0;
                _extrasTotal = 0;
                _lastWicketText = '';
                _dismissedBatters.clear();
                _bowlerStats.clear();
                _battingCard.clear();
                _strikerCtrl.text = '';
                _nonStrikerCtrl.text = '';
                _bowlerCtrl.text = '';
                _needsNewBatter = false;
                _needsNewBowler = false;
                _lastCompletedOverBowler = null;
              });
              _syncCurrent();
              _pickSquadPlayer(_strikerCtrl, '2nd Innings Striker');
            },
            icon: const Icon(Icons.play_arrow_rounded, size: 18),
            label: Text('Start 2nd Innings (Target $target)'),
          ),
        ],
      ),
    );
  }

  void _showMatchFinishedPrompt(String resultSummary, {String? winnerTeamName}) {
    final isTie = resultSummary.toLowerCase().contains('tied');
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('🏆 Match Complete!'),
        content: Text(
          '$resultSummary\n\nScore: $_runs/$_wickets (${_formatOvers(_balls)} ov)\nTap Finish & Publish to save career stats & official result.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Review Score'),
          ),
          if (isTie)
            OutlinedButton.icon(
              onPressed: () {
                Navigator.pop(ctx);
                setState(() {
                  _innings = 3;
                  _oversOverride = 1;
                  _target = null;
                  _runs = 0;
                  _wickets = 0;
                  _balls = 0;
                  _strikerRuns = 0;
                  _strikerBalls = 0;
                  _strikerFours = 0;
                  _strikerSixes = 0;
                  _nonStrikerRuns = 0;
                  _nonStrikerBalls = 0;
                  _nonStrikerFours = 0;
                  _nonStrikerSixes = 0;
                  _bowlerBalls = 0;
                  _bowlerRuns = 0;
                  _bowlerWickets = 0;
                  _recentBalls.clear();
                _partnershipRuns = 0;
                _partnershipBalls = 0;
                _extrasTotal = 0;
                _lastWicketText = '';
                  _dismissedBatters.clear();
                  _bowlerStats.clear();
                  _strikerCtrl.text = '';
                  _nonStrikerCtrl.text = '';
                  _bowlerCtrl.text = '';
                  _needsNewBatter = false;
                  _needsNewBowler = false;
                  _lastCompletedOverBowler = null;
                });
                _syncCurrent();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('⚡ Super Over (1 Over) Started!')),
                );
              },
              icon: const Icon(Icons.bolt_rounded, size: 16),
              label: const Text('Super Over'),
            ),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
            onPressed: () async {
              Navigator.pop(ctx);
              if (_active == null) return;
              await _syncCurrent();
              final m = _active!;
              final resolvedWinner = isTie
                  ? ''
                  : (winnerTeamName ??
                      (resultSummary.toLowerCase().startsWith(m.teamBName.toLowerCase())
                          ? m.teamBName
                          : m.teamAName));
              final totals = _computeCompletionTotals(resolvedWinner);
              final ok = await SupabaseService.instance.completeMatch(
                matchId: m.id,
                resultType: isTie ? 'tie' : 'win',
                winnerTeamName: resolvedWinner,
                winMargin: isTie ? 'Match Tied' : resultSummary,
                winnerRuns: totals['winnerRuns'] as int,
                loserRuns: totals['loserRuns'] as int,
                winnerOversDecimal: totals['winnerOversDecimal'] as double,
                loserOversDecimal: totals['loserOversDecimal'] as double,
                playerUpdates: _buildAllMatchPlayerUpdates(),
              );
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(ok ? 'Match completed on server: $resultSummary' : 'Could not publish match result. Please check connection and try End Match.')),
                );
                if (ok) {
                  await _clearLocalState(m.id);
                  await _openMotmShortlistDialog();
                  if (mounted &&
                      RegExp(r'grand final|final$', caseSensitive: false).hasMatch(m.roundName.trim()) &&
                      m.tournamentId.isNotEmpty) {
                    final seriesRes = await SupabaseService.instance.computeSeriesAwards(
                      matchId: m.id,
                      tournamentId: m.tournamentId,
                    );
                    if (mounted && seriesRes['ok'] == true) {
                      final cats = (seriesRes['data'] is Map && seriesRes['data']['categories'] is List)
                          ? (seriesRes['data']['categories'] as List)
                          : const [];
                      final mosCat = cats.whereType<Map>().where((c) => c['category'] == 'player_of_series').firstOrNull;
                      final topMos = (mosCat != null && mosCat['shortlist'] is List && (mosCat['shortlist'] as List).isNotEmpty)
                          ? (mosCat['shortlist'] as List).first as Map
                          : null;
                      if (topMos != null) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            duration: const Duration(seconds: 6),
                            content: Text(
                              'Tournament Complete! Top Man of the Series: ${topMos['playerName']} (${topMos['summary']}) — confirm in Series Awards.',
                            ),
                          ),
                        );
                      }
                    }
                  }
                  if (mounted) {
                    setState(() => _active = null);
                    _load();
                  }
                }
              }
            },
            icon: const Icon(Icons.emoji_events_rounded, size: 18),
            label: const Text('Finish & Publish'),
          ),
        ],
      ),
    );
  }

  void _showOverCompleteBowlerPrompt({String? lastBowlerOverride}) {
    final completedOver = _balls ~/ 6;
    final rawLast = lastBowlerOverride ?? _lastCompletedOverBowler ?? _bowlerCtrl.text.trim();
    final lastBowler = _isPlaceholderPlayer(rawLast) ? 'Previous Bowler' : rawLast;
    setState(() {
      _needsNewBowler = true;
      _quotaOverrideBowlers.clear();
      if (!_isPlaceholderPlayer(rawLast)) {
        _lastCompletedOverBowler = rawLast;
      }
      _bowlerCtrl.text = '';
      _bowlerBalls = 0;
      _bowlerRuns = 0;
      _bowlerWickets = 0;
    });
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: Text('Over $completedOver Complete!'),
        content: Text('Last Bowler: $lastBowler\nStrike swapped. Select the next bowler before scoring.'),
        actions: [
          ElevatedButton.icon(
            onPressed: () {
              Navigator.pop(ctx);
              _pickSquadPlayer(_bowlerCtrl, 'Next Bowler (Last: $lastBowler)');
            },
            icon: const Icon(Icons.sports_baseball_outlined, size: 16),
            label: const Text('Select Bowler'),
          ),
        ],
      ),
    );
  }

  Future<void> _undoLastBall() async {
    if (_history.isEmpty || _active == null) return;
    final prev = _history.removeLast();
    final prevEventKey = prev['eventKey']?.toString();
    _pendingEventRetry = null;
    final prevWkts = prev['wickets'] as int;
    setState(() {
      if (prev['dismissedBatters'] is List) {
        _dismissedBatters
          ..clear()
          ..addAll((prev['dismissedBatters'] as List).map((e) => e.toString()));
      } else if (prevWkts < _wickets && _battingCard.isNotEmpty) {
        final removed = _battingCard.removeLast();
        _dismissedBatters.remove((removed['player_name'] ?? '').toString());
      }
      if (prev['battingCard'] is List) {
        _battingCard
          ..clear()
          ..addAll((prev['battingCard'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)));
      }
      if (prev['strikerName'] != null) {
        _strikerCtrl.text = prev['strikerName'].toString();
      }
      if (prev['nonStrikerName'] != null) {
        _nonStrikerCtrl.text = prev['nonStrikerName'].toString();
      }
      if (prev['bowlerName'] != null) {
        _bowlerCtrl.text = prev['bowlerName'].toString();
      }
      _lastCompletedOverBowler = prev['lastCompletedOverBowler']?.toString();
      _runs = prev['runs'] as int;
      _wickets = prevWkts;
      _balls = prev['balls'] as int;
      _strikerRuns = (prev['sRuns'] as int?) ?? 0;
      _strikerBalls = (prev['sBalls'] as int?) ?? 0;
      _strikerFours = (prev['sFours'] as int?) ?? 0;
      _strikerSixes = (prev['sSixes'] as int?) ?? 0;
      _nonStrikerRuns = (prev['nsRuns'] as int?) ?? 0;
      _nonStrikerBalls = (prev['nsBalls'] as int?) ?? 0;
      _nonStrikerFours = (prev['nsFours'] as int?) ?? 0;
      _nonStrikerSixes = (prev['nsSixes'] as int?) ?? 0;
      _bowlerBalls = (prev['bBalls'] as int?) ?? 0;
      _bowlerRuns = (prev['bRuns'] as int?) ?? 0;
      _bowlerWickets = (prev['bWkts'] as int?) ?? 0;
      _partnershipRuns = (prev['pRuns'] as int?) ?? 0;
      _partnershipBalls = (prev['pBalls'] as int?) ?? 0;
      _extrasTotal = (prev['extrasTotal'] as int?) ?? 0;
      _lastWicketText = (prev['lastWicket'] as String?) ?? '';
      _isFreeHit = (prev['freeHit'] as bool?) ?? false;
      _needsNewBowler = false;
      _needsNewBatter = false;
      _recentBalls
        ..clear()
        ..addAll(prev['recent'] as List<String>);
      _saveCurrentBowlerStats();
    });
    final eventDeleted = await SupabaseService.instance.deleteLastBallEvent(
      _active!.id,
      idempotencyKey: prevEventKey,
    );
    await _syncCurrent();
    if (!eventDeleted && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Undo saved to score snapshot but the latest event log could not be removed.')),
      );
    }
  }

  Future<void> _syncCurrent() async {
    if (_active == null) return;
    final battingTeamName = _innings == 2 ? _active!.secondBattingTeamName : _active!.firstBattingTeamName;
    final bowlingTeamName = _innings == 2 ? _active!.firstBattingTeamName : _active!.secondBattingTeamName;
    final ok = await SupabaseService.instance.syncScoreSnapshot(
      matchId: _active!.id,
      runs: _runs,
      wickets: _wickets,
      balls: _balls,
      striker: _strikerCtrl.text.trim(),
      nonStriker: _nonStrikerCtrl.text.trim(),
      bowler: _bowlerCtrl.text.trim(),
      recentBalls: _recentBalls,
      battingTeam: battingTeamName,
      bowlingTeam: bowlingTeamName,
      battingTeamId: _teamIdForName(battingTeamName),
      bowlingTeamId: _teamIdForName(bowlingTeamName),
      strikerId: _resolvePlayerId(_strikerCtrl.text.trim()),
      nonStrikerId: _resolvePlayerId(_nonStrikerCtrl.text.trim()),
      bowlerId: _resolvePlayerId(_bowlerCtrl.text.trim()),
      maxOvers: _oversOverride ?? _active!.overs,
      innings: _innings,
      targetRuns: _target,
      strikerRuns: _strikerRuns,
      strikerBalls: _strikerBalls,
      strikerFours: _strikerFours,
      strikerSixes: _strikerSixes,
      nonStrikerRuns: _nonStrikerRuns,
      nonStrikerBalls: _nonStrikerBalls,
      nonStrikerFours: _nonStrikerFours,
      nonStrikerSixes: _nonStrikerSixes,
      bowlerRuns: _bowlerRuns,
      bowlerWickets: _bowlerWickets,
      bowlerBalls: _bowlerBalls,
      isFreeHit: _isFreeHit,
      partnershipRuns: _partnershipRuns,
      partnershipBalls: _partnershipBalls,
      extrasTotal: _extrasTotal,
      lastWicket: _lastWicketText,
      battingCard: _battingCard,
      bowlingCard: _bowlerStats.entries
          .map((e) => {
                'player_name': e.key,
                'balls': e.value['balls'] ?? 0,
                'runs': e.value['runs'] ?? 0,
                'wickets': e.value['wickets'] ?? 0,
              })
          .toList(),
      innings1Card: _innings1Card,
      yetToBat: _playingXI
          .where((n) =>
              !_dismissedBatters.contains(n) &&
              n != _strikerCtrl.text.trim() &&
              n != _nonStrikerCtrl.text.trim())
          .toList(),
    );
    if (!mounted) return;
    if (!ok) {
      setState(() => _hasOfflinePending = true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Score was NOT saved to the server. Check your connection and retry save.')),
      );
      return;
    }
    if (_pendingEventQueue.isNotEmpty) {
      await _flushPendingEventQueue();
    }
    if (_pendingEventRetry != null) {
      final retried = await _pendingEventRetry!();
      if (retried) {
        _pendingEventRetry = null;
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Score saved, but the queued ball-by-ball event still could not be confirmed. Retry sync again.')),
        );
      }
    }
    if (!mounted) return;
    if (_hasOfflinePending && _pendingEventQueue.isEmpty && _pendingEventRetry == null) {
      setState(() {
        _hasOfflinePending = false;
      });
    }
    await _persistLocalState();
  }

  Future<void> _openManualTossDialog() async {
    if (_active == null) return;
    final m = _active!;
    final scoringStarted = _balls > 0 || _runs > 0 || _wickets > 0 || _history.isNotEmpty;
    final user = AuthService.instance.user;
    final canOverride =
        user.role == UserRole.admin || user.role == UserRole.scorer;

    if (scoringStarted && m.hasRecordedToss && !canOverride) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Toss is locked after scoring begins. Only an authorized official can correct it.')),
      );
      return;
    }

    String? selectedTeamId = m.tossWinnerTeamId?.isNotEmpty == true ? m.tossWinnerTeamId : null;
    String? selectedDecision = (m.tossDecision == 'bat' || m.tossDecision == 'bowl') ? m.tossDecision : null;
    final reasonCtrl = TextEditingController();
    bool saving = false;

    await showDialog<void>(
      context: context,
      barrierDismissible: !saving,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setD) {
          final winnerName = selectedTeamId == m.teamBId ? m.teamBName : m.teamAName;
          return AlertDialog(
            title: const Text('Manual Coin Toss Result', style: TextStyle(fontWeight: FontWeight.w900)),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Record the actual physical coin toss outcome from the ground.',
                    style: TextStyle(fontSize: 12, color: AppColors.textMuted),
                  ),
                  if (scoringStarted && m.hasRecordedToss) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text(
                        'Scoring has started. Changes will be recorded in the Toss Audit Log.',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF92400E)),
                      ),
                    ),
                  ],
                  const SizedBox(height: 12),
                  const Text('1. Toss Winner *', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      ChoiceChip(
                        label: Text(m.teamAName),
                        selected: selectedTeamId == m.teamAId && m.teamAId.isNotEmpty,
                        onSelected: (_) => setD(() => selectedTeamId = m.teamAId),
                      ),
                      ChoiceChip(
                        label: Text(m.teamBName),
                        selected: selectedTeamId == m.teamBId && m.teamBId.isNotEmpty,
                        onSelected: (_) => setD(() => selectedTeamId = m.teamBId),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  const Text('2. Elected To *', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('Batting'),
                        selected: selectedDecision == 'bat',
                        onSelected: (_) => setD(() => selectedDecision = 'bat'),
                      ),
                      ChoiceChip(
                        label: const Text('Bowling'),
                        selected: selectedDecision == 'bowl',
                        onSelected: (_) => setD(() => selectedDecision = 'bowl'),
                      ),
                    ],
                  ),
                  if (m.hasRecordedToss) ...[
                    const SizedBox(height: 12),
                    TextField(
                      controller: reasonCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Correction Reason *',
                        hintText: 'Explain why toss is being corrected',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                      maxLines: 2,
                    ),
                  ],
                ],
              ),
            ),
            actions: [
              TextButton(onPressed: saving ? null : () => Navigator.pop(ctx), child: const Text('Cancel')),
              ElevatedButton(
                onPressed: saving
                    ? null
                    : () async {
                        if (selectedTeamId == null || selectedTeamId!.isEmpty || selectedDecision == null) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Please select both Toss Winner and Batting/Bowling decision.')),
                          );
                          return;
                        }
                        final tossChanged = m.hasRecordedToss &&
                            (selectedTeamId != m.tossWinnerTeamId || selectedDecision != m.tossDecision);
                        if (tossChanged && reasonCtrl.text.trim().isEmpty) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Please enter a reason for correcting the recorded toss.')),
                          );
                          return;
                        }
                        final decisionLabel = selectedDecision == 'bat' ? 'bat' : 'bowl';
                        final firstBat = ((selectedTeamId == m.teamBId && selectedDecision == 'bat') ||
                                (selectedTeamId == m.teamAId && selectedDecision == 'bowl'))
                            ? m.teamBName
                            : m.teamAName;
                        final confirmed = await showDialog<bool>(
                          context: ctx,
                          builder: (cCtx) => AlertDialog(
                            title: const Text('Confirm Toss Result'),
                            content: Text(
                              '$winnerName won the toss and elected to $decisionLabel.\n\n'
                              '1st Innings Batting: $firstBat\n\nSave and mark match ready for scoring?',
                            ),
                            actions: [
                              TextButton(onPressed: () => Navigator.pop(cCtx, false), child: const Text('Edit')),
                              ElevatedButton(onPressed: () => Navigator.pop(cCtx, true), child: const Text('Confirm & Save')),
                            ],
                          ),
                        );
                        if (confirmed != true) return;
                        setD(() => saving = true);
                        final recordedBy = user.id.isNotEmpty ? user.id : (user.username.isNotEmpty ? user.username : 'scorer');
                        final ok = await SupabaseService.instance.recordMatchToss(
                          matchId: m.id,
                          tossWinnerTeamId: selectedTeamId!,
                          tossDecision: selectedDecision!,
                          recordedBy: recordedBy,
                          previousWinnerTeamId: m.tossWinnerTeamId,
                          previousDecision: m.tossDecision,
                          correctionReason: tossChanged ? reasonCtrl.text.trim() : null,
                        );
                        if (!mounted) return;
                        if (!ok) {
                          setD(() => saving = false);
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Failed to save toss to Supabase. Check connection and try again.')),
                          );
                          return;
                        }
                        Navigator.pop(ctx);
                        _active = m.copyWith(
                          status: 'in_progress',
                          tossWinnerTeamId: selectedTeamId,
                          tossDecision: selectedDecision,
                          tossRecordedBy: recordedBy,
                          tossRecordedAt: DateTime.now().toUtc().toIso8601String(),
                        );
                        await _syncCurrent();
                        if (mounted) {
                          setState(() {});
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('$winnerName won toss & elected to $decisionLabel! Match ready.')),
                          );
                        }
                      },
                child: Text(saving ? 'Saving...' : 'Review & Save Toss'),
              ),
            ],
          );
        },
      ),
    );
    reasonCtrl.dispose();
  }

  Future<void> _openRainOversDialog() async {
    if (_active == null) return;
    HapticFeedback.selectionClick();
    final currentOvers = _oversOverride ?? (_active!.overs > 0 ? _active!.overs : 10);
    final oversCtrl = TextEditingController(text: '$currentOvers');
    const quickOvers = [4, 5, 6, 8, 10, 12, 15, 20];
    final selected = await showDialog<int>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Change Match Overs', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 17)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Current limit: $currentOvers overs (Played: ${_balls ~/ 6}.${_balls % 6})',
              style: const TextStyle(fontSize: 12, color: Colors.grey),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: quickOvers.map((ov) {
                return ActionChip(
                  label: Text('$ov Ov', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
                  onPressed: () {
                    HapticFeedback.selectionClick();
                    oversCtrl.text = '$ov';
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: oversCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'New Total Overs (1–50)',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
            onPressed: () {
              final n = int.tryParse(oversCtrl.text.trim());
              if (n == null || n < 1 || n > 50) return;
              if (n * 6 < _balls) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text('Cannot set overs below already bowled overs (${_formatOvers(_balls)}).')),
                );
                return;
              }
              Navigator.pop(ctx, n);
            },
            child: const Text('Update Overs'),
          ),
        ],
      ),
    );
    oversCtrl.dispose();
    if (selected == null || !mounted) return;
    HapticFeedback.mediumImpact();
    setState(() {
      _oversOverride = selected;
    });
    await SupabaseService.instance.updateMatch(_active!.id, {'overs': selected});
    await _syncCurrent();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Match overs updated to $selected Ov & synced live!')),
    );
  }

  Future<void> _openRestoreBatterDialog() async {
    if (_active == null) return;
    HapticFeedback.selectionClick();
    if (_dismissedBatters.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Abhi koi dismissed/out batter nahi hai.')),
      );
      return;
    }
    final picked = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Restore Out Batter', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 17)),
        content: SizedBox(
          width: 300,
          child: ListView(
            shrinkWrap: true,
            children: _dismissedBatters.map((name) {
              final row = _findBattingCardRow(name);
              final r = (row?['runs'] as num?)?.toInt() ?? 0;
              final b = (row?['balls'] as num?)?.toInt() ?? 0;
              final d = (row?['dismissal'] ?? 'Out').toString();
              return ListTile(
                dense: true,
                leading: const Icon(Icons.restore_rounded, color: AppColors.emerald),
                title: Text(name, style: const TextStyle(fontWeight: FontWeight.w800)),
                subtitle: Text('$r ($b) • $d — Tap to restore safely', style: const TextStyle(fontSize: 11)),
                onTap: () => Navigator.pop(ctx, name),
              );
            }).toList(),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
    if (picked == null || !mounted) return;
    final confirmed = await showConfirmDialog(
      context,
      title: 'Restore "$picked"?',
      message: 'Isse "$picked" ko out list se hata kar unke purane record ke saath dobara batting par laya ja sakta hai. Match ka baaki record safe rahega.',
      confirmLabel: 'Yes, Restore',
    );
    if (!confirmed || !mounted) return;
    HapticFeedback.heavyImpact();
    setState(() {
      _saveOutgoingBatterToCardIfNeeded(_strikerCtrl, replacingWith: picked);
      _dismissedBatters.removeWhere((e) => e.toLowerCase() == picked.toLowerCase());
      final idx = _battingCard.lastIndexWhere((e) => (e['player_name'] ?? '').toString().toLowerCase() == picked.toLowerCase());
      int restoredRuns = 0;
      int restoredBalls = 0;
      int restoredFours = 0;
      int restoredSixes = 0;
      if (idx >= 0) {
        final row = _battingCard.removeAt(idx);
        restoredRuns = (row['runs'] as num?)?.toInt() ?? 0;
        restoredBalls = (row['balls'] as num?)?.toInt() ?? 0;
        restoredFours = (row['fours'] as num?)?.toInt() ?? 0;
        restoredSixes = (row['sixes'] as num?)?.toInt() ?? 0;
      }
      if (_wickets > 0) _wickets--;
      _strikerCtrl.text = picked;
      _strikerRuns = restoredRuns;
      _strikerBalls = restoredBalls;
      _strikerFours = restoredFours;
      _strikerSixes = restoredSixes;
      _needsNewBatter = false;
    });
    await _syncCurrent();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('"$picked" restored to crease safely!')),
    );
  }

  Future<void> _openPlayingXIDialog() async {
    if (_active == null) return;
    final battingTeam = _innings == 2 ? _active!.secondBattingTeamName : _active!.firstBattingTeamName;
    final squad = _teamSquadNames(battingTeam);
    if (squad.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No squad players found for this team yet.')),
      );
      return;
    }
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setD) => AlertDialog(
          title: Text('Playing XI ($battingTeam • ${_playingXI.length}/11)'),
          content: SizedBox(
            width: 320,
            height: 300,
            child: ListView(
              children: squad.map((name) {
                final picked = _playingXI.contains(name);
                return CheckboxListTile(
                  dense: true,
                  value: picked,
                  title: Text(name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  onChanged: (v) {
                    setD(() {
                      if (v == true && _playingXI.length < 11) {
                        _playingXI.add(name);
                      } else {
                        _playingXI.remove(name);
                      }
                    });
                  },
                );
              }).toList(),
            ),
          ),
          actions: [
            TextButton.icon(
              onPressed: () {
                final list = _playingXI.toList();
                Share.share(
                  '🏏 *Playing XI — $battingTeam*\n${_active!.teamAName} vs ${_active!.teamBName}\n\n'
                  '${list.asMap().entries.map((e) => '${e.key + 1}. ${e.value}').join('\n')}',
                );
              },
              icon: const Icon(Icons.share_rounded, size: 16),
              label: const Text('Share XI'),
            ),
            ElevatedButton(
              onPressed: () {
                Navigator.pop(ctx);
                _syncCurrent();
              },
              child: const Text('Save Playing XI'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openWalkoverAbandonDialog() async {
    if (_active == null) return;
    final m = _active!;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Record Walkover'),
        content: const Text('A walkover is recorded on the server with audit and updates tournament standings. Abandoned/no-result point splits are not supported by this build.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(
            onPressed: () async {
              Navigator.pop(ctx);
              final ok = await SupabaseService.instance.recordWalkover(
                matchId: m.id,
                winnerTeamName: m.teamAName,
              );
              if (!mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text(ok ? '${m.teamAName} walkover saved.' : 'Walkover could not be saved.')),
              );
            },
            child: Text('${m.teamAName} Walkover'),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.pop(ctx);
              final ok = await SupabaseService.instance.recordWalkover(
                matchId: m.id,
                winnerTeamName: m.teamBName,
              );
              if (!mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text(ok ? '${m.teamBName} walkover saved.' : 'Walkover could not be saved.')),
              );
            },
            child: Text('${m.teamBName} Walkover'),
          ),
        ],
      ),
    );
  }

  Future<void> _openWideSheet() async {
    if (!_ensurePlayersReadyForScoring()) return;
    await showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.swap_horiz_rounded, color: AppColors.warning, size: 20),
                  const SizedBox(width: 8),
                  Text('Wide Ball (Ball Count Nahi Hota)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                ],
              ),
              const SizedBox(height: 4),
              const Text(
                '+1 wide extra automatic milta hai. Running / boundary runs alag se select karein.',
                style: TextStyle(fontSize: 11.5, color: AppColors.textMuted),
              ),
              const SizedBox(height: 12),
              GridView.count(
                crossAxisCount: 3,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 2.1,
                children: [
                  for (final extra in [0, 1, 2, 3, 4, 6])
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: extra == 4
                            ? const Color(0xFF2563EB)
                            : extra == 6
                                ? const Color(0xFF7E22CE)
                                : AppColors.warning,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      ),
                      onPressed: () {
                        Navigator.pop(ctx);
                        _recordBall(
                          addRuns: 1 + extra,
                          isExtra: true,
                          extraType: 'wide',
                          tag: extra == 0 ? 'WD' : 'WD+$extra',
                        );
                      },
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(extra == 0 ? 'WD' : 'WD+$extra', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                          Text('${1 + extra} run', style: const TextStyle(fontSize: 9.5, color: Colors.white70)),
                        ],
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.danger,
                    side: const BorderSide(color: AppColors.danger),
                  ),
                  onPressed: () {
                    Navigator.pop(ctx);
                    _openWicketSheet(initialExtraType: 'wide', initialWicketType: 'Stumped');
                  },
                  icon: const Icon(Icons.sports_cricket_rounded, size: 16),
                  label: const Text('WD + OUT (Stumped / Run Out)', style: TextStyle(fontWeight: FontWeight.w900)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openNoBallSheet() async {
    if (!_ensurePlayersReadyForScoring()) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.bolt_rounded, color: AppColors.info, size: 20),
                    const SizedBox(width: 8),
                    Text('No Ball (Ball Count Nahi • Next Free Hit)', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                  ],
                ),
                const SizedBox(height: 10),
                const Text('Bat Se Runs (Batter ke khate mein + 1 NB Extra)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                const SizedBox(height: 6),
                GridView.count(
                  crossAxisCount: 3,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                  childAspectRatio: 2.15,
                  children: [
                    for (final bat in [0, 1, 2, 3, 4, 6])
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: bat == 4
                              ? const Color(0xFF2563EB)
                              : bat == 6
                                  ? const Color(0xFF7E22CE)
                                  : AppColors.info,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        onPressed: () {
                          Navigator.pop(ctx);
                          _recordBall(
                            addRuns: 1 + bat,
                            isExtra: true,
                            extraType: 'no_ball',
                            runsOffBatOverride: bat,
                            tag: bat == 0 ? 'NB' : 'NB+$bat',
                          );
                        },
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(bat == 0 ? 'NB' : 'NB+$bat', style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900)),
                            Text('${1 + bat} tot', style: const TextStyle(fontSize: 9.5, color: Colors.white70)),
                          ],
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                const Text('Bye / Leg-Bye On No Ball (Sab Extra • Bowler sirf +1 NB)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                const SizedBox(height: 6),
                GridView.count(
                  crossAxisCount: 4,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                  childAspectRatio: 1.9,
                  children: [
                    for (final b in [1, 2, 3, 4])
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF475569),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        onPressed: () {
                          Navigator.pop(ctx);
                          _recordBall(
                            addRuns: 1 + b,
                            isExtra: true,
                            extraType: 'no_ball',
                            noBallByes: true,
                            tag: 'NB+${b}B',
                          );
                        },
                        child: Text('NB+${b}B', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900)),
                      ),
                    for (final lb in [1, 2, 3, 4])
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF334155),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        onPressed: () {
                          Navigator.pop(ctx);
                          _recordBall(
                            addRuns: 1 + lb,
                            isExtra: true,
                            extraType: 'no_ball',
                            noBallByes: true,
                            tag: 'NB+${lb}LB',
                          );
                        },
                        child: Text('NB+${lb}LB', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900)),
                      ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.danger,
                      side: const BorderSide(color: AppColors.danger),
                    ),
                    onPressed: () {
                      Navigator.pop(ctx);
                      _openWicketSheet(initialExtraType: 'no_ball', initialWicketType: 'Run Out');
                    },
                    icon: const Icon(Icons.directions_run_rounded, size: 16),
                    label: const Text('NB + Run Out', style: TextStyle(fontWeight: FontWeight.w900)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openByeSheet({required bool isLegBye}) async {
    if (!_ensurePlayersReadyForScoring()) return;
    final prefix = isLegBye ? 'LB' : 'B';
    final title = isLegBye ? 'Leg-Bye Runs (Legal Ball)' : 'Bye Runs (Legal Ball)';
    final color = isLegBye ? const Color(0xFF334155) : const Color(0xFF475569);
    await showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
              const SizedBox(height: 4),
              const Text(
                'Legal ball count hoga • Bowler ke runs mein nahi judega.',
                style: TextStyle(fontSize: 11.5, color: AppColors.textMuted),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  for (final r in [1, 2, 3, 4, 5])
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.only(right: r == 5 ? 0 : 6),
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: r == 4 ? const Color(0xFF2563EB) : color,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          onPressed: () {
                            Navigator.pop(ctx);
                            _recordBall(
                              addRuns: r,
                              isExtra: true,
                              extraType: isLegBye ? 'leg_bye' : 'bye',
                              tag: '$prefix$r',
                            );
                          },
                          child: Text('$prefix$r', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openWicketSheet({
    String initialExtraType = 'none',
    String? initialWicketType,
  }) async {
    if (!_ensurePlayersReadyForScoring()) return;
    final maxBalls = (_oversOverride ?? (_active!.overs > 0 ? _active!.overs : 10)) * 6;
    if (_innings >= 2 && _target != null && _runs >= _target!) {
      _showMatchFinishedPrompt('${_active!.secondBattingTeamName} won by ${10 - _wickets} wickets!');
      return;
    }
    if (_innings == 2 && (_balls >= maxBalls || _wickets >= 10)) {
      final margin = (_target ?? 0) - 1 - _runs;
      final msg = margin > 0
          ? '${_active!.firstBattingTeamName} won by $margin runs!'
          : (margin == 0 ? 'Match Tied!' : '${_active!.secondBattingTeamName} won!');
      _showMatchFinishedPrompt(msg);
      return;
    }
    if (_innings == 1 && (_balls >= maxBalls || _wickets >= 10)) {
      _showInningsOneCompletePrompt();
      return;
    }
    String outTarget = 'striker';
    String extraOnBall = initialExtraType;
    int completedRuns = 0;
    String wicketType = _isFreeHit || extraOnBall == 'no_ball'
        ? 'Run Out'
        : (initialWicketType ?? (extraOnBall == 'wide' ? 'Stumped' : 'Bowled'));
    String fielderName = '';
    final nextCtrl = TextEditingController();
    final battingTeam = _active == null ? '' : (_innings == 2 ? _active!.secondBattingTeamName : _active!.firstBattingTeamName);
    final bowlingTeam = _active == null ? '' : (_innings == 2 ? _active!.firstBattingTeamName : _active!.secondBattingTeamName);
    final squadNames = _teamSquadNames(battingTeam)
        .where((n) => !_dismissedBatters.contains(n) && n != _strikerCtrl.text.trim() && n != _nonStrikerCtrl.text.trim())
        .toList();
    final bowlingSquad = _teamSquadNames(bowlingTeam);
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) {
          final onlyRunOut = _isFreeHit || extraOnBall == 'no_ball' || outTarget == 'non_striker';
          final allowedTypes = onlyRunOut
              ? const ['Run Out']
              : extraOnBall == 'wide'
                  ? const ['Stumped', 'Run Out']
                  : const ['Bowled', 'Caught', 'Run Out', 'Stumped', 'LBW', 'Hit Wicket'];
          if (!allowedTypes.contains(wicketType)) {
            wicketType = allowedTypes.first;
          }
          return Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              16,
              16,
              MediaQuery.of(ctx).viewInsets.bottom + 20,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Record Wicket', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                  if (_isFreeHit) ...[
                    const SizedBox(height: 8),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: AppColors.gold.withValues(alpha: 0.25),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AppColors.gold),
                      ),
                      child: const Text(
                        '⚡ FREE HIT: Sirf Run Out maanya hai (Bowled/Caught/Stumped nahi).',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  const Text('Delivery Type', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    children: [
                      ChoiceChip(
                        label: const Text('Legal', style: TextStyle(fontSize: 11)),
                        selected: extraOnBall == 'none',
                        onSelected: (_) => setModal(() => extraOnBall = 'none'),
                      ),
                      ChoiceChip(
                        label: const Text('Wide (WD)', style: TextStyle(fontSize: 11)),
                        selected: extraOnBall == 'wide',
                        onSelected: (_) => setModal(() {
                          extraOnBall = 'wide';
                          if (wicketType != 'Stumped' && wicketType != 'Run Out' && wicketType != 'Hit Wicket') {
                            wicketType = 'Stumped';
                          }
                        }),
                      ),
                      ChoiceChip(
                        label: const Text('No Ball (NB)', style: TextStyle(fontSize: 11)),
                        selected: extraOnBall == 'no_ball',
                        onSelected: (_) => setModal(() {
                          extraOnBall = 'no_ball';
                          wicketType = 'Run Out';
                        }),
                      ),
                      ChoiceChip(
                        label: const Text('Bye (B)', style: TextStyle(fontSize: 11)),
                        selected: extraOnBall == 'bye',
                        onSelected: (_) => setModal(() {
                          extraOnBall = 'bye';
                          wicketType = 'Run Out';
                        }),
                      ),
                      ChoiceChip(
                        label: const Text('Leg Bye (LB)', style: TextStyle(fontSize: 11)),
                        selected: extraOnBall == 'leg_bye',
                        onSelected: (_) => setModal(() {
                          extraOnBall = 'leg_bye';
                          wicketType = 'Run Out';
                        }),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const Text('Out Batter', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: Text('Striker (${_strikerCtrl.text})'),
                        selected: outTarget == 'striker',
                        onSelected: (_) => setModal(() => outTarget = 'striker'),
                      ),
                      ChoiceChip(
                        label: Text('Non-Striker (${_nonStrikerCtrl.text})'),
                        selected: outTarget == 'non_striker',
                        onSelected: (_) => setModal(() => outTarget = 'non_striker'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const Text('Dismissal Type', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: allowedTypes
                        .map((t) => ChoiceChip(
                              label: Text(t, style: const TextStyle(fontSize: 11)),
                              selected: wicketType == t,
                              onSelected: (_) => setModal(() => wicketType = t),
                            ))
                        .toList(),
                  ),
                  if (wicketType == 'Run Out') ...[
                    const SizedBox(height: 10),
                    const Text('Completed Runs Before Run Out', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      children: [0, 1, 2, 3].map((cr) => ChoiceChip(
                        label: Text('$cr', style: const TextStyle(fontSize: 11)),
                        selected: completedRuns == cr,
                        onSelected: (_) => setModal(() => completedRuns = cr),
                      )).toList(),
                    ),
                  ],
                  if ((wicketType == 'Caught' || wicketType == 'Run Out' || wicketType == 'Stumped') && bowlingSquad.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    const Text('Fielder (Optional)', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: bowlingSquad.take(8).map((fn) {
                        return ChoiceChip(
                          label: Text(fn, style: const TextStyle(fontSize: 11)),
                          selected: fielderName == fn,
                          onSelected: (_) => setModal(() => fielderName = fielderName == fn ? '' : fn),
                        );
                      }).toList(),
                    ),
                  ],
                  const SizedBox(height: 10),
                  TextField(
                    controller: nextCtrl,
                    readOnly: true,
                    enableInteractiveSelection: false,
                    onTap: () => _promptManualPlayerName(
                      nextCtrl,
                      'New Batter',
                      isBowler: false,
                      teamName: battingTeam,
                      updateCreaseStats: false,
                      onSelected: (name) => setModal(() => nextCtrl.text = name),
                    ),
                    decoration: InputDecoration(
                      labelText: 'New Batter (Optional — tap chip or Add New)',
                      hintText: 'Select from list below or Add New',
                      suffixIcon: nextCtrl.text.isNotEmpty
                          ? IconButton(
                              tooltip: 'Clear selected batter',
                              icon: const Icon(Icons.clear, size: 18),
                              onPressed: () => setModal(() => nextCtrl.clear()),
                            )
                          : const Icon(Icons.person_add_alt_1_outlined, size: 18),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      ...squadNames.take(8).map((n) {
                        return ChoiceChip(
                          label: Text(n, style: const TextStyle(fontSize: 11)),
                          selected: nextCtrl.text.trim() == n,
                          onSelected: (_) => setModal(() => nextCtrl.text = nextCtrl.text.trim() == n ? '' : n),
                        );
                      }),
                      ActionChip(
                        avatar: const Icon(Icons.add, size: 14, color: AppColors.emerald),
                        label: const Text('Add New Batter', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.emerald)),
                        onPressed: () => _promptManualPlayerName(
                          nextCtrl,
                          'New Batter',
                          isBowler: false,
                          teamName: battingTeam,
                          updateCreaseStats: false,
                          onSelected: (name) => setModal(() => nextCtrl.text = name),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
                      onPressed: () async {
                        final newName = nextCtrl.text.trim();
                        final otherBatter = outTarget == 'striker' ? _nonStrikerCtrl.text.trim() : _strikerCtrl.text.trim();
                        if (newName.isNotEmpty) {
                          if (_isPlaceholderPlayer(newName)) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Please enter a valid player name or leave empty to pick after.')),
                            );
                            return;
                          }
                          if (newName.toLowerCase() == otherBatter.toLowerCase()) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('New batter cannot be the same as the batter at the other end.')),
                            );
                            return;
                          }
                        }
                        final outName = outTarget == 'striker' ? _strikerCtrl.text.trim() : _nonStrikerCtrl.text.trim();
                        final isExtraBall = extraOnBall != 'none';
                        final isWideOrNoBall = extraOnBall == 'wide' || extraOnBall == 'no_ball';
                        final totalRuns = (isWideOrNoBall ? 1 : 0) + (wicketType == 'Run Out' ? completedRuns : 0);
                        final runsOffBatForOut =
                            (extraOnBall == 'none' || extraOnBall == 'no_ball') && wicketType == 'Run Out'
                                ? completedRuns
                                : 0;
                        final outIsStriker = outTarget == 'striker';
                        final outRunsBefore = (outIsStriker ? _strikerRuns : _nonStrikerRuns) + (outIsStriker ? runsOffBatForOut : 0);
                        final outBallsBefore = (outIsStriker ? _strikerBalls : _nonStrikerBalls) + (outIsStriker && extraOnBall != 'wide' ? 1 : 0);
                        final outFoursBefore = outIsStriker ? _strikerFours : _nonStrikerFours;
                        final outSixesBefore = outIsStriker ? _strikerSixes : _nonStrikerSixes;
                        final tagPrefix = extraOnBall == 'wide'
                            ? 'WD+W'
                            : extraOnBall == 'no_ball'
                                ? 'NB+W'
                                : extraOnBall == 'bye'
                                    ? 'B+W'
                                    : extraOnBall == 'leg_bye'
                                        ? 'LB+W'
                                        : 'W';
                        final tag = completedRuns > 0 && wicketType == 'Run Out'
                            ? '$tagPrefix+$completedRuns ($wicketType)'
                            : '$tagPrefix ($wicketType)';
                        HapticFeedback.heavyImpact();
                        final confirmOut = await showConfirmDialog(
                          ctx,
                          title: '⚠️ Confirm Wicket (2/2)',
                          message:
                              'Kya aap sure hain ki "$outName" ($outRunsBefore runs, $outBallsBefore balls) ko "$wicketType" OUT dena hai?',
                          confirmLabel: 'YES, OUT!',
                        );
                        if (!confirmOut || !ctx.mounted) return;
                        HapticFeedback.heavyImpact();
                        Navigator.pop(ctx);
                        await _recordBall(
                          addRuns: totalRuns,
                          isExtra: isExtraBall,
                          extraType: extraOnBall,
                          runsOffBatOverride: runsOffBatForOut,
                          isWicket: true,
                          creditBowlerWicket: wicketType != 'Run Out',
                          skipPlayerReadyCheck: true,
                          deferEndPrompts: true,
                          tag: tag,
                        );
                      if (!mounted) return;
                      final inningsEnded = (_innings == 1 && (_balls >= maxBalls || _wickets >= 10)) ||
                          (_innings >= 2 && (_balls >= maxBalls || _wickets >= 10 || (_target != null && _runs >= _target!)));
                      setState(() {
                        if (outName.isNotEmpty && !_isPlaceholderPlayer(outName)) {
                          _dismissedBatters.add(outName);
                          final outRow = {
                            'player_name': outName,
                            'runs': outRunsBefore,
                            'balls': outBallsBefore,
                            'fours': outFoursBefore,
                            'sixes': outSixesBefore,
                            'dismissal': wicketType,
                          };
                          final existingOutIdx = _battingCard.lastIndexWhere(
                            (e) => (e['player_name'] ?? '').toString().trim().toLowerCase() == outName.toLowerCase(),
                          );
                          if (existingOutIdx >= 0) {
                            _battingCard[existingOutIdx] = outRow;
                          } else {
                            _battingCard.add(outRow);
                          }
                        }
                        int nextRuns = 0;
                        int nextBalls = 0;
                        int nextFours = 0;
                        int nextSixes = 0;
                        if (newName.isNotEmpty) {
                          final retIdx = _battingCard.lastIndexWhere(
                            (e) => (e['player_name'] ?? '').toString().trim().toLowerCase() == newName.toLowerCase(),
                          );
                          if (retIdx >= 0) {
                            final prev = _battingCard.removeAt(retIdx);
                            nextRuns = (prev['runs'] as num?)?.toInt() ?? 0;
                            nextBalls = (prev['balls'] as num?)?.toInt() ?? 0;
                            nextFours = (prev['fours'] as num?)?.toInt() ?? 0;
                            nextSixes = (prev['sixes'] as num?)?.toInt() ?? 0;
                          }
                        }
                        // CRITICAL FIX: _recordBall() may have rotated strike (e.g., last ball of over
                        // or odd runs on a Run Out). Match by outName so ONLY the dismissed batter is
                        // replaced and the NOT-OUT batter is NEVER overwritten!
                        final outLower = outName.trim().toLowerCase();
                        final sMatchesOut = outLower.isNotEmpty &&
                            _strikerCtrl.text.trim().toLowerCase() == outLower;
                        final nsMatchesOut = outLower.isNotEmpty &&
                            _nonStrikerCtrl.text.trim().toLowerCase() == outLower;
                        final replaceStrikerNow = sMatchesOut
                            ? true
                            : (nsMatchesOut ? false : outTarget == 'striker');
                        final postSwapSlot = replaceStrikerNow ? 'striker' : 'nonStriker';
                        if (replaceStrikerNow) {
                          _strikerCtrl.text = newName;
                          _strikerRuns = nextRuns;
                          _strikerBalls = nextBalls;
                          _strikerFours = nextFours;
                          _strikerSixes = nextSixes;
                        } else {
                          _nonStrikerCtrl.text = newName;
                          _nonStrikerRuns = nextRuns;
                          _nonStrikerBalls = nextBalls;
                          _nonStrikerFours = nextFours;
                          _nonStrikerSixes = nextSixes;
                        }
                        if (newName.isEmpty && !inningsEnded) {
                          _needsNewBatter = true;
                          _pendingBatterSlot = postSwapSlot;
                        } else {
                          _needsNewBatter = false;
                        }
                        // Also keep _lastWicketText accurate for the dismissed player
                        if (outName.isNotEmpty) {
                          _lastWicketText = '$outName $outRunsBefore($outBallsBefore) • $_runs/$_wickets';
                        }
                      });
                      await _syncCurrent();
                      if (!mounted) return;
                      if (_innings == 2 && _target != null && _runs >= _target!) {
                        _showMatchFinishedPrompt(
                          '${_active!.secondBattingTeamName} won by ${10 - _wickets} wickets!',
                          winnerTeamName: _active!.secondBattingTeamName,
                        );
                      } else if (_innings == 2 && (_balls >= maxBalls || _wickets >= 10)) {
                        final margin = (_target ?? 0) - 1 - _runs;
                        final msg = margin > 0
                            ? '${_active!.firstBattingTeamName} won by $margin runs!'
                            : (margin == 0 ? 'Match Tied!' : '${_active!.secondBattingTeamName} won!');
                        _showMatchFinishedPrompt(
                          msg,
                          winnerTeamName: margin > 0
                              ? _active!.firstBattingTeamName
                              : (margin == 0 ? '' : _active!.secondBattingTeamName),
                        );
                      } else if (_innings == 1 && (_balls >= maxBalls || _wickets >= 10)) {
                        _showInningsOneCompletePrompt();
                      } else if (newName.isEmpty && !inningsEnded) {
                        final finalCtrl = _pendingBatterSlot == 'striker' ? _strikerCtrl : _nonStrikerCtrl;
                        _showWicketNewBatterPrompt(
                          outName: outName,
                          wicketType: wicketType,
                          targetCtrl: finalCtrl,
                        );
                      } else if (_needsNewBowler && !inningsEnded) {
                        _showOverCompleteBowlerPrompt();
                      }
                    },
                    icon: const Icon(Icons.sports_cricket, size: 16),
                    label: Text('Confirm OUT ($wicketType)'),
                  ),
                ),
              ],
            ),
            ),
          );
      },
      ),
    );
  }

  Future<void> _openEndMatchSheet() async {
    if (_active == null) return;
    final m = _active!;
    String winner = m.teamAName;
    final marginCtrl = TextEditingController(
      text: _target != null
          ? (_runs >= _target! ? 'won by ${(10 - _wickets).clamp(1, 10)} wickets' : 'won by ${(_target! - 1 - _runs).clamp(1, 999)} runs')
          : 'won the match',
    );
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => Padding(
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Complete & Publish Match Result', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
              const SizedBox(height: 10),
              const Text('Winning Team', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.textMuted)),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [m.teamAName, m.teamBName, 'Match Tied'].map((opt) {
                  return ChoiceChip(
                    label: Text(opt, style: const TextStyle(fontSize: 12)),
                    selected: winner == opt,
                    onSelected: (_) => setModal(() => winner = opt),
                  );
                }).toList(),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: marginCtrl,
                decoration: const InputDecoration(
                  labelText: 'Result Summary / Margin',
                  hintText: 'e.g. won by 15 runs',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _motmCtrl,
                readOnly: true,
                enableInteractiveSelection: false,
                onTap: () => _pickSquadPlayer(_motmCtrl, 'Man of the Match'),
                decoration: InputDecoration(
                  labelText: 'Man of the Match (Optional)',
                  hintText: 'Tap to pick MOTM player',
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.groups_outlined, size: 18),
                    onPressed: () => _pickSquadPlayer(_motmCtrl, 'Man of the Match'),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.emeraldDark),
                  onPressed: () async {
                    final motm = _motmCtrl.text.trim();
                    final fullResult = (winner == 'Match Tied'
                        ? 'Match Tied'
                        : '$winner ${marginCtrl.text.trim()}'.trim()) +
                        (motm.isNotEmpty ? ' • MOTM: $motm' : '');
                    Navigator.pop(ctx);
                    await _syncCurrent();
                    if (_hasOfflinePending) return;
                    final isTieSelected = winner == 'Match Tied';
                    final totals = _computeCompletionTotals(isTieSelected ? '' : winner);
                    final ok = await SupabaseService.instance.completeMatch(
                      matchId: m.id,
                      resultType: isTieSelected ? 'tie' : 'win',
                      winnerTeamName: isTieSelected ? '' : winner,
                      winMargin: isTieSelected
                          ? 'Match tied'
                          : (marginCtrl.text.trim().isEmpty ? 'won the match' : marginCtrl.text.trim()),
                      winnerRuns: totals['winnerRuns'] as int,
                      loserRuns: totals['loserRuns'] as int,
                      winnerOversDecimal: totals['winnerOversDecimal'] as double,
                      loserOversDecimal: totals['loserOversDecimal'] as double,
                      playerUpdates: _buildAllMatchPlayerUpdates(),
                    );
                    if (!mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(ok ? 'Match Result Saved: $fullResult' : 'Could not update match'),
                        action: ok
                            ? SnackBarAction(
                                label: 'Share',
                                onPressed: () {
                                  final mom = _motmCtrl.text.trim();
                                  Share.share(
                                    '🏆 *MATCH RESULT — ${m.teamAName} vs ${m.teamBName}*\n'
                                    '✅ $fullResult\n'
                                    '${mom.isNotEmpty ? "⭐ Man of the Match: $mom\n" : ""}'
                                    '📊 Scorecard: ${SupabaseConfig.webBaseUrl}/match/${m.id}',
                                  );
                                },
                              )
                            : null,
                      ),
                    );
                    if (ok) {
                      http.post(
                        Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/stop'),
                        headers: SupabaseService.instance.apiHeaders,
                        body: jsonEncode({
                          'matchId': m.id,
                          'stoppedBy': AuthService.instance.user.username,
                        }),
                      ).catchError((_) => http.Response('', 500));
                      setState(() => _active = null);
                      _load();
                    }
                  },
                  icon: const Icon(Icons.emoji_events_outlined, size: 16),
                  label: const Text('Save Result & End Match'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openYouTubeLiveSheet() async {
    if (_active == null) return;
    final m = _active!;
    final st = m.status.toLowerCase();
    if (st == 'completed' || st == 'abandoned' || st == 'no_result' || st == 'cancelled') {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Match complete ho chuka hai — YouTube Go Live unavailable hai.')),
      );
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Connecting to YouTube Live Broadcast API...')),
    );
    try {
      final user = AuthService.instance.user;
      final isAdmin = user.role == UserRole.admin;
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/broadcast'),
        headers: SupabaseService.instance.apiHeaders,
        body: jsonEncode({
          'matchId': m.id,
          'title': '${m.teamAName} vs ${m.teamBName} • Live Cricket',
          'startedByEmail': user.username,
          'startedByRole': user.role.name,
        }),
      );
      final data = jsonDecode(res.body);
      if (!mounted) return;
      if (data['needsConnect'] == true && data['connectUrl'] != null) {
        if (isAdmin) {
          launchUrl(Uri.parse(data['connectUrl'].toString()), mode: LaunchMode.externalApplication);
        } else {
          showDialog<void>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('YouTube Channel Not Connected'),
              content: const Text(
                'Only Admin can connect or manage the official YouTube channel. Please ask Admin to connect it from Admin Dashboard, then you can Go Live directly.',
              ),
              actions: [
                ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('OK')),
              ],
            ),
          );
        }
        return;
      }
      if (data['alreadyLive'] == true) {
        final watchUrl = data['watchUrl']?.toString() ?? '';
        await showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Match Pehle Se LIVE Hai!'),
            content: Text(
              data['error']?.toString() ??
                  'Ye match pehle se YouTube par LIVE chal raha hai. Dusre mobile se naya live start nahi ho sakta.',
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('OK')),
              if (watchUrl.isNotEmpty)
                ElevatedButton(
                  onPressed: () {
                    Navigator.pop(ctx);
                    launchUrl(Uri.parse(watchUrl), mode: LaunchMode.externalApplication);
                  },
                  child: const Text('Watch Live'),
                ),
            ],
          ),
        );
        return;
      }
      if (data['alreadyEnded'] == true) {
        final watchUrl = data['watchUrl']?.toString() ?? '';
        await showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Pichhla Live End Ho Chuka Hai'),
            content: Text(
              data['error']?.toString() ??
                  'Is match ka pichhla live video YouTube par end ho chuka hai. YouTube usi video ko dobara live nahi karne deta.',
            ),
            actions: [
              if (watchUrl.isNotEmpty)
                TextButton(
                  onPressed: () {
                    Navigator.pop(ctx);
                    launchUrl(Uri.parse(watchUrl), mode: LaunchMode.externalApplication);
                  },
                  child: const Text('Watch Video'),
                ),
              ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('OK')),
            ],
          ),
        );
        return;
      }
      if (res.statusCode < 300 && data['success'] == true) {
        if (data['reused'] == true) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Existing match broadcast reused — same YouTube link!')),
          );
        }
        showModalBottomSheet<void>(
          context: context,
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
          builder: (ctx) => Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('YouTube Live Stream Ready!', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                const SizedBox(height: 8),
                SelectableText('Watch URL: ${data['watchUrl'] ?? ''}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                if (isAdmin) ...[
                  const SizedBox(height: 6),
                  SelectableText('RTMP URL: ${data['rtmpUrl'] ?? ''}', style: const TextStyle(fontSize: 11)),
                  const SizedBox(height: 6),
                  SelectableText('Stream Key: ${data['streamKey'] ?? ''}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                ],
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
                    onPressed: () async {
                      Navigator.pop(ctx);
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => YouTubeLiveCameraScreen(
                            match: m,
                            broadcastId: data['broadcastId']?.toString() ?? '',
                            rtmpUrl: data['rtmpUrl']?.toString() ?? 'rtmp://a.rtmp.youtube.com/live2',
                            streamKey: data['streamKey']?.toString() ?? '',
                            watchUrl: data['watchUrl']?.toString() ?? '',
                          ),
                        ),
                      );
                    },
                    icon: const Icon(Icons.videocam_rounded, size: 18),
                    label: const Text('Open In-App Live Camera'),
                  ),
                ),
                if (isAdmin) ...[
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () {
                      Clipboard.setData(ClipboardData(text: data['streamKey']?.toString() ?? ''));
                      Navigator.pop(ctx);
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Stream Key copied!')));
                    },
                    icon: const Icon(Icons.copy, size: 16),
                    label: const Text('Copy Stream Key'),
                  ),
                ],
              ],
            ),
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(data['error']?.toString() ?? 'YouTube setup required on server')),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    }
  }

  Future<void> _openScorecardViewer(MatchModel m) async {
    final snap = await SupabaseService.instance.fetchRawScoreSnapshot(m.id);
    if (!mounted) return;
    final batCard = (snap?['batting_card'] is List) ? (snap!['batting_card'] as List) : const [];
    final bowlCard = (snap?['bowling_card'] is List) ? (snap!['bowling_card'] as List) : const [];
    final runs = snap?['total_runs'] ?? m.runs;
    final wickets = snap?['total_wickets'] ?? m.wickets;
    final overs = snap?['overs_formatted']?.toString() ?? '${m.balls ~/ 6}.${m.balls % 6}';
    final batTeam = snap?['batting_team_name']?.toString() ?? m.teamAName;
    final bowlTeam = snap?['bowling_team_name']?.toString() ?? m.teamBName;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.72,
        maxChildSize: 0.92,
        builder: (_, ctrl) => ListView(
          controller: ctrl,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
            const SizedBox(height: 4),
            Text(
              '$batTeam: $runs/$wickets ($overs/${m.overs} Ov)${m.winMargin.isNotEmpty ? ' • ${m.winMargin}' : ''}',
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.emerald),
            ),
            const Divider(height: 20),
            Text('Batting — $batTeam', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
            const SizedBox(height: 6),
            if (batCard.isEmpty)
              const Text('No batting scorecard data recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))
            else
              ...batCard.whereType<Map>().map((b) => ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: Text(b['player_name']?.toString() ?? 'Batter', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    subtitle: Text(b['dismissal']?.toString() ?? 'not out', style: const TextStyle(fontSize: 11)),
                    trailing: Text(
                      '${b['runs'] ?? 0} (${b['balls'] ?? 0}) • 4s:${b['fours'] ?? 0} 6s:${b['sixes'] ?? 0}',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                    ),
                  )),
            const Divider(height: 20),
            Text('Bowling — $bowlTeam', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
            const SizedBox(height: 6),
            if (bowlCard.isEmpty)
              const Text('No bowling scorecard data recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))
            else
              ...bowlCard.whereType<Map>().map((bw) => ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: Text(bw['player_name']?.toString() ?? 'Bowler', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    trailing: Text(
                      '${bw['overs_formatted'] ?? '0.0'} Ov • ${bw['runs_conceded'] ?? 0}R • ${bw['wickets'] ?? 0}W',
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                    ),
                  )),
          ],
        ),
      ),
    );
  }

  Future<void> _openBallLogViewer(MatchModel m) async {
    final snap = await SupabaseService.instance.fetchRawScoreSnapshot(m.id);
    if (!mounted) return;
    final recent = (snap?['recent_balls'] is List) ? (snap!['recent_balls'] as List) : const [];
    final runs = snap?['total_runs'] ?? m.runs;
    final wickets = snap?['total_wickets'] ?? m.wickets;
    final overs = snap?['overs_formatted']?.toString() ?? '${m.balls ~/ 6}.${m.balls % 6}';
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Ball Log — ${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
            const SizedBox(height: 4),
            Text('Score: $runs/$wickets ($overs/${m.overs} Ov)', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.emerald)),
            const SizedBox(height: 12),
            if (recent.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: Text('No balls recorded yet for this match.', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: recent.map((b) {
                  final label = b.toString();
                  final isW = _isWicketBallSymbol(label);
                  final isFourSix = label == '4' || label == '6';
                  return Chip(
                    backgroundColor: isW
                        ? const Color(0xFFFEE2E2)
                        : isFourSix
                            ? AppColors.emeraldLight
                            : const Color(0xFFF1F5F9),
                    label: Text(
                      label,
                      style: TextStyle(
                        fontWeight: FontWeight.w900,
                        color: isW
                            ? AppColors.danger
                            : isFourSix
                                ? AppColors.emerald
                                : AppColors.textPrimary,
                      ),
                    ),
                  );
                }).toList(),
              ),
          ],
        ),
      ),
    );
  }

  ({IconData icon, String banner, String buttonLabel}) _sectionMeta() {
    switch (widget.initialSection) {
      case 'upcoming':
        return (
          icon: Icons.schedule_outlined,
          banner: 'Upcoming assigned matches. Tap Start / Toss to record the physical coin toss and begin.',
          buttonLabel: 'Start / Toss',
        );
      case 'live':
        return (
          icon: Icons.sensors_outlined,
          banner: 'Live assigned matches currently in progress. Tap Live Score to continue scoring.',
          buttonLabel: 'Live Score',
        );
      case 'scorecard':
        return (
          icon: Icons.receipt_long_outlined,
          banner: 'Select a match to view its live batting & bowling scorecard.',
          buttonLabel: 'Scorecard',
        );
      case 'toss':
        return (
          icon: Icons.toll_outlined,
          banner: 'Select a match to record or verify the manual coin toss.',
          buttonLabel: 'Record Toss',
        );
      case 'playingXi':
        return (
          icon: Icons.groups_outlined,
          banner: 'Select a match to review or set the Playing XI for both teams.',
          buttonLabel: 'Playing XI',
        );
      case 'ballLog':
        return (
          icon: Icons.format_list_numbered_outlined,
          banner: 'Select a match to inspect its ball-by-ball event log.',
          buttonLabel: 'Ball Log',
        );
      case 'results':
        return (
          icon: Icons.emoji_events_outlined,
          banner: 'Completed assigned matches. Tap Result to view the final scorecard.',
          buttonLabel: 'Result',
        );
      default:
        return (
          icon: Icons.scoreboard_outlined,
          banner: 'Scheduled & live matches. Tap a match to start scoring (toss is asked first if pending).',
          buttonLabel: 'Score',
        );
    }
  }

  Future<void> _handleSectionMatchAction(MatchModel m) async {
    switch (widget.initialSection) {
      case 'scorecard':
      case 'results':
        await _openScorecardViewer(m);
        return;
      case 'ballLog':
        await _openBallLogViewer(m);
        return;
      case 'toss':
        await _openMatch(m);
        if (mounted && _active?.id == m.id) _openManualTossDialog();
        return;
      case 'playingXi':
        await _openMatch(m);
        if (mounted && _active?.id == m.id) _openPlayingXIDialog();
        return;
      case 'upcoming':
        await _openMatch(m);
        if (mounted && _active?.id == m.id && !m.hasRecordedToss) _openManualTossDialog();
        return;
      default:
        if (m.status.toLowerCase() == 'completed') {
          await _openScorecardViewer(m);
        } else {
          await _openMatch(m);
          if (mounted && _active?.id == m.id && !(_active?.hasRecordedToss ?? false)) {
            _openManualTossDialog();
          }
        }
        return;
    }
  }

  Future<void> _openDisciplineNotesDialog() async {
    final m = _active;
    if (m == null) return;
    final prefs = await SharedPreferences.getInstance();
    final key = 'cm_discipline_${m.id}';
    final noteCtrl = TextEditingController(text: prefs.getString(key) ?? '');
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'Fair-Play / Discipline Notes',
          style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
        ),
        content: TextField(
          controller: noteCtrl,
          maxLines: 4,
          decoration: const InputDecoration(
            labelText: 'Umpire / Over-Rate / Warning Notes',
            hintText: 'e.g. Team A slow over-rate warning in over 8',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              await prefs.setString(key, noteCtrl.text.trim());
              if (ctx.mounted) Navigator.pop(ctx);
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Fair-play / discipline note saved.')),
                );
              }
            },
            child: const Text('Save Note'),
          ),
        ],
      ),
    );
  }

  Future<void> _openScorerCreateMatchDialog() async {
    final user = AuthService.instance.user;
    final candidateTids = <String>{
      ..._assignedTournamentIds,
      ..._matches.map((m) => m.tournamentId).where((id) => id.isNotEmpty),
      ..._regs.map((r) => r.tournamentId).where((id) => id.isNotEmpty),
    }.toList();
    if (candidateTids.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No assigned tournament found for creating a match.')),
      );
      return;
    }
    String selectedTid = _assignedTournamentIds.isNotEmpty
        ? _assignedTournamentIds.first
        : candidateTids.first;
    final allTeamsForTid = () {
      final approved = _regs
          .where((r) => r.tournamentId == selectedTid && r.status == 'approved')
          .map((r) => r.teamName.trim().toUpperCase())
          .where((n) => n.isNotEmpty)
          .toSet()
          .toList()
        ..sort();
      if (approved.length >= 2) return approved;
      return _regs
          .where((r) => r.tournamentId == selectedTid)
          .map((r) => r.teamName.trim().toUpperCase())
          .where((n) => n.isNotEmpty)
          .toSet()
          .toList()
        ..sort();
    }();
    // Strictly hide any team that already lost a completed match in this tournament (knocked out)
    final eliminatedNames = <String>{};
    for (final m in _matches) {
      if (m.tournamentId != selectedTid || m.status.toLowerCase() != 'completed') continue;
      final aName = m.teamAName.trim().toUpperCase();
      final bName = m.teamBName.trim().toUpperCase();
      final wId = (m.winnerTeamId ?? '').trim();
      if (wId.isNotEmpty) {
        if (wId == m.teamAId && bName.isNotEmpty) {
          eliminatedNames.add(bName);
        } else if (wId == m.teamBId && aName.isNotEmpty) {
          eliminatedNames.add(aName);
        }
      } else {
        final wm = m.winMargin.toUpperCase();
        if (wm.isNotEmpty && !wm.contains('TIED') && !wm.contains('NO RESULT') && !wm.contains('ABANDONED')) {
          final aWin = aName.isNotEmpty && wm.contains(aName);
          final bWin = bName.isNotEmpty && wm.contains(bName);
          if (aWin && !bWin && bName.isNotEmpty) eliminatedNames.add(bName);
          if (bWin && !aWin && aName.isNotEmpty) eliminatedNames.add(aName);
        }
      }
    }
    final teamsForTid = allTeamsForTid.where((t) => !eliminatedNames.contains(t)).toList();
    final hiddenCount = allTeamsForTid.length - teamsForTid.length;
    if (teamsForTid.length < 2) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'At least 2 eligible teams are needed (${hiddenCount > 0 ? "$hiddenCount knocked-out hidden" : "check registrations"}).',
          ),
        ),
      );
      return;
    }

    String stage = teamsForTid.length <= 2 ? 'FINAL' : (teamsForTid.length <= 4 ? 'SEMI FINAL' : 'LEAGUE');
    String teamA = teamsForTid[0];
    String teamB = teamsForTid[1];
    final oversCtrl = TextEditingController(text: '10');
    bool saving = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setD) => AlertDialog(
          title: const Text('Create New Match', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (hiddenCount > 0)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      'Only eligible teams shown (${teamsForTid.length} active • $hiddenCount knocked-out hidden)',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.emerald),
                    ),
                  ),
                DropdownButtonFormField<String>(
                  value: stage,
                  decoration: const InputDecoration(labelText: 'Match Stage *'),
                  items: const ['LEAGUE', 'QUARTER FINAL', 'SEMI FINAL', 'FINAL']
                      .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setD(() => stage = v);
                  },
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: teamA,
                  decoration: const InputDecoration(labelText: 'Team A * (Select Only)'),
                  isExpanded: true,
                  items: teamsForTid
                      .map((t) => DropdownMenuItem(value: t, child: Text(t, overflow: TextOverflow.ellipsis)))
                      .toList(),
                  onChanged: (v) {
                    if (v == null) return;
                    setD(() {
                      teamA = v;
                      if (teamB == teamA) {
                        teamB = teamsForTid.firstWhere((x) => x != teamA, orElse: () => teamB);
                      }
                    });
                  },
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: teamB,
                  decoration: const InputDecoration(labelText: 'Team B * (Select Only)'),
                  isExpanded: true,
                  items: teamsForTid
                      .where((t) => t != teamA)
                      .map((t) => DropdownMenuItem(value: t, child: Text(t, overflow: TextOverflow.ellipsis)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setD(() => teamB = v);
                  },
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: oversCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Overs *'),
                ),
                const SizedBox(height: 6),
                Text(
                  'Same match dobara create nahi hoga jab tak purana match delete na ho.',
                  style: TextStyle(fontSize: 11, color: adaptiveMuted(ctx2)),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: saving ? null : () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      final overs = int.tryParse(oversCtrl.text.trim()) ?? 10;
                      if (teamA == teamB || overs <= 0) return;
                      setD(() => saving = true);
                      final res = await SupabaseService.instance.createMatch(
                        tournamentId: selectedTid,
                        teamA: teamA,
                        teamB: teamB,
                        venue: _matches.isNotEmpty ? _matches.first.venue : 'Main Ground',
                        overs: overs,
                        roundName: stage,
                        scorerId: user.role == UserRole.scorer ? user.id : null,
                      );
                      if (!ctx.mounted) return;
                      setD(() => saving = false);
                      if (res.ok) {
                        Navigator.pop(ctx);
                        if (!mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Match created: $teamA vs $teamB ($stage)')),
                        );
                        _load();
                      } else {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          SnackBar(content: Text(res.error ?? 'Could not create match.')),
                        );
                      }
                    },
              child: Text(saving ? 'Creating...' : 'Create Match'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_active != null) {
      final hc = _highContrastMode;
      final fg = (hc || Theme.of(context).brightness == Brightness.dark) ? Colors.white : AppColors.textPrimary;
      final shouldConfirmExit =
          _active!.status == 'in_progress' || _hasOfflinePending || _pendingEventQueue.isNotEmpty;
      Future<void> confirmAndExit() async {
        if (!shouldConfirmExit) {
          setState(() => _active = null);
          return;
        }
        final ok = await showConfirmDialog(
          context,
          title: 'Exit Live Scoring?',
          message: _pendingEventQueue.isNotEmpty || _hasOfflinePending
              ? 'You have unsynced ball updates saved locally. Exiting will keep them queued until you reopen this match.'
              : 'Match is currently live. Current over progress is saved — exit to match list?',
          confirmLabel: 'Exit',
        );
        if (ok && mounted) setState(() => _active = null);
      }

      return PopScope(
        canPop: !shouldConfirmExit,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) confirmAndExit();
        },
        child: Container(
        color: hc ? const Color(0xFF07140F) : Colors.transparent,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: hc ? AppColors.gold : null,
                    side: hc ? const BorderSide(color: AppColors.gold) : null,
                  ),
                  onPressed: confirmAndExit,
                  icon: const Icon(Icons.arrow_back, size: 16),
                  label: const Text('Matches'),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${_active!.teamAName} vs ${_active!.teamBName}',
                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14, color: fg),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                ActionChip(
                  backgroundColor: hc
                      ? AppColors.gold
                      : (Theme.of(context).brightness == Brightness.dark
                          ? const Color(0xFF132D23)
                          : const Color(0xFFF1F5F9)),
                  avatar: Icon(
                    hc ? Icons.wb_sunny : Icons.contrast,
                    size: 14,
                    color: hc
                        ? AppColors.emeraldDark
                        : (Theme.of(context).brightness == Brightness.dark ? Colors.white : AppColors.textPrimary),
                  ),
                  label: Text(
                    hc ? 'Sun Mode ON' : 'Sun Mode',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w900,
                      color: hc
                          ? AppColors.emeraldDark
                          : (Theme.of(context).brightness == Brightness.dark ? Colors.white : AppColors.textPrimary),
                    ),
                  ),
                  onPressed: () => setState(() => _highContrastMode = !_highContrastMode),
                ),
                IconButton(
                  tooltip: 'Share Live Score Summary',
                  onPressed: () {
                    final m = _active!;
                    Share.share(
                      '🏏 *${m.teamAName} vs ${m.teamBName}*\n'
                      'Score: $_runs/$_wickets (${_balls ~/ 6}.${_balls % 6}/${m.overs} Ov)\n'
                      'Batting: ${_strikerCtrl.text} $_strikerRuns* • ${_nonStrikerCtrl.text} $_nonStrikerRuns\n'
                      'Bowling: ${_bowlerCtrl.text} $_bowlerWickets/$_bowlerRuns\n'
                      'Live Scorecard: ${SupabaseConfig.webBaseUrl}/match/${m.id}',
                    );
                  },
                  icon: Icon(Icons.share_rounded, size: 18, color: hc ? AppColors.gold : adaptiveHeading(context)),
                ),
                if ((AuthService.instance.user.role == UserRole.admin ||
                        AuthService.instance.user.role == UserRole.organizer) &&
                    !['completed', 'abandoned', 'no_result', 'cancelled']
                        .contains((_active?.status ?? '').toLowerCase()))
                  IconButton(
                    tooltip: 'Go Live on YouTube',
                    onPressed: _openYouTubeLiveSheet,
                    icon: const Icon(Icons.live_tv_rounded, color: AppColors.danger),
                  ),
                IconButton(
                  tooltip: 'Copy Live Overlay URL (OBS / Prism)',
                  onPressed: () {
                    final url = '${SupabaseConfig.webBaseUrl}/match/${_active!.id}/overlay?transparent=1';
                    Clipboard.setData(ClipboardData(text: url));
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('TV Broadcast Overlay URL copied! Paste in OBS / Prism Live.')),
                    );
                  },
                  icon: Icon(Icons.tv_rounded, color: hc ? AppColors.gold : adaptiveHeading(context)),
                ),
                IconButton(
                  tooltip: 'Preview Live Overlay',
                  onPressed: () {
                    final url = '${SupabaseConfig.webBaseUrl}/match/${_active!.id}/overlay?transparent=1';
                    launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
                  },
                  icon: Icon(Icons.open_in_new, size: 18, color: hc ? AppColors.gold : adaptiveHeading(context)),
                ),
                PopupMenuButton<String>(
                  tooltip: 'Match Options',
                  onSelected: (v) {
                    HapticFeedback.selectionClick();
                    if (v == 'toss') _openManualTossDialog();
                    if (v == 'xi') _openPlayingXIDialog();
                    if (v == 'bowler_rule') _openBowlerRuleDialog();
                    if (v == 'motm') _openMotmShortlistDialog();
                    if (v == 'rain') _openRainOversDialog();
                    if (v == 'restore_batter') _openRestoreBatterDialog();
                    if (v == 'walkover') _openWalkoverAbandonDialog();
                    if (v == 'discipline') _openDisciplineNotesDialog();
                    if (v == 'youtube_live') _openYouTubeLiveSheet();
                  },
                  itemBuilder: (_) => const [
                    PopupMenuItem(value: 'rain', child: Text('Change Match Overs (10 → 8 Ov)')),
                    PopupMenuItem(value: 'restore_batter', child: Text('Restore Out Batter (No Reset)')),
                    PopupMenuItem(value: 'youtube_live', child: Text('YouTube Live (Pause / End Stream)')),
                    PopupMenuItem(value: 'toss', child: Text('Toss Winner & Decision')),
                    PopupMenuItem(value: 'xi', child: Text('Select Playing XI (11)')),
                    PopupMenuItem(value: 'bowler_rule', child: Text('Bowler Over Limit Rule')),
                    PopupMenuItem(value: 'motm', child: Text('Man of the Match (MOTM)')),
                    PopupMenuItem(value: 'discipline', child: Text('Fair-Play / Discipline Notes')),
                    PopupMenuItem(value: 'walkover', child: Text('Walkover / Abandon Match')),
                  ],
                ),
              ],
            ),
            Builder(builder: (_) {
              final totalOv = _oversOverride ?? _active!.overs;
              final ppOvers = totalOv >= 20 ? 6 : (totalOv >= 11 ? 3 : (totalOv >= 6 ? 2 : 1));
              final curOver = _balls ~/ 6;
              if (_innings > 2 || curOver >= ppOvers) return const SizedBox.shrink();
              return Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.emeraldDark,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      'P1 • POWERPLAY (Overs 1–$ppOvers)',
                      style: const TextStyle(
                        color: AppColors.gold,
                        fontSize: 10,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.6,
                      ),
                    ),
                  ),
                ),
              );
            }),
            if (_hasOfflinePending || _pendingEventQueue.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: ActionChip(
                  avatar: const Icon(Icons.cloud_off_rounded, size: 14, color: AppColors.danger),
                  label: Text(
                    _pendingEventQueue.isNotEmpty
                        ? 'Pending sync: ${_pendingEventQueue.length} ball(s) • Tap to retry'
                        : 'Score not saved • Tap to retry server save',
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
                  ),
                  onPressed: () async {
                    await _flushPendingEventQueue();
                    await _syncCurrent();
                  },
                ),
              ),
            if (!_active!.hasRecordedToss)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: ActionChip(
                  avatar: const Icon(Icons.checklist_rounded, size: 14, color: AppColors.emeraldDark),
                  label: const Text('Pre-Match Checklist', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                  onPressed: () {
                    final checks = [false, false, false, false];
                    const items = [
                      'Both teams Playing XI selected?',
                      'Toss winner & decision ready?',
                      'Phone battery & mobile data OK?',
                      'Match overs limit verified?',
                    ];
                    showDialog<void>(
                      context: context,
                      builder: (ctx) => StatefulBuilder(
                        builder: (ctx2, setD) => AlertDialog(
                          title: const Text('Pre-Match Checklist', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                          content: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: List.generate(
                              items.length,
                              (i) => CheckboxListTile(
                                dense: true,
                                contentPadding: EdgeInsets.zero,
                                value: checks[i],
                                title: Text(items[i], style: const TextStyle(fontSize: 13)),
                                onChanged: (v) => setD(() => checks[i] = v ?? false),
                              ),
                            ),
                          ),
                          actions: [
                            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
                            ElevatedButton(
                              onPressed: checks.every((c) => c) ? () => Navigator.pop(ctx) : null,
                              child: const Text('All Ready'),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: _active!.hasRecordedToss
                    ? const Color(0xFFECFDF5)
                    : const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: _active!.hasRecordedToss
                      ? const Color(0xFFA7F3D0)
                      : const Color(0xFFF59E0B),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    _active!.hasRecordedToss ? Icons.verified_rounded : Icons.toll_rounded,
                    size: 18,
                    color: _active!.hasRecordedToss ? AppColors.emerald : const Color(0xFFB45309),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _active!.hasRecordedToss
                          ? 'TOSS: ${_active!.tossSummary} (1st Bat: ${_active!.firstBattingTeamName})'
                          : 'Toss Pending: Record the physical coin toss result before scoring.',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: _active!.hasRecordedToss
                            ? AppColors.emeraldDark
                            : const Color(0xFF92400E),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  TextButton(
                    onPressed: _openManualTossDialog,
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      backgroundColor: _active!.hasRecordedToss
                          ? AppColors.emeraldDark
                          : const Color(0xFFD97706),
                      foregroundColor: Colors.white,
                    ),
                    child: Text(
                      _active!.hasRecordedToss
                          ? ((_balls > 0 || _runs > 0 || _wickets > 0) ? 'Correct' : 'Edit')
                          : 'Record Toss',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppColors.emeraldDark,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: hc ? AppColors.gold : AppColors.emerald, width: hc ? 2 : 1),
              ),
              child: Column(
                children: [
                  Text(
                    '$_runs/$_wickets',
                    style: const TextStyle(color: Colors.white, fontSize: 44, fontWeight: FontWeight.w900),
                  ),
                  Text(
                    'Innings $_innings • Overs: ${_balls ~/ 6}.${_balls % 6} / ${_oversOverride ?? _active!.overs}${_balls < ((_oversOverride ?? _active!.overs) <= 10 ? 18 : 36) ? ' • P1' : ''}',
                    style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w800, fontSize: 14),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '★ ${_strikerCtrl.text.trim().isEmpty ? "Select Striker" : _strikerCtrl.text.trim()}: $_strikerRuns($_strikerBalls) • ${_nonStrikerCtrl.text.trim().isEmpty ? "Select Non-Striker" : _nonStrikerCtrl.text.trim()}: $_nonStrikerRuns($_nonStrikerBalls) • 🎯 ${_bowlerCtrl.text.trim().isEmpty ? "Select Bowler" : _bowlerCtrl.text.trim()}: $_bowlerWickets/$_bowlerRuns',
                    style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700),
                    textAlign: TextAlign.center,
                  ),
                  if (_isFreeHit) ...[
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                      decoration: BoxDecoration(color: AppColors.gold, borderRadius: BorderRadius.circular(6)),
                      child: const Text('⚡ FREE HIT BALL', style: TextStyle(color: AppColors.emeraldDark, fontSize: 11, fontWeight: FontWeight.w900)),
                    ),
                  ],
                  if (_target != null) ...[
                    const SizedBox(height: 6),
                    Text(
                      'Target: $_target • Need ${(_target! - _runs).clamp(0, 999)} in ${(((_oversOverride ?? _active!.overs) * 6) - _balls).clamp(0, 999)} balls',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12),
                    ),
                  ],
                  if (_recentBalls.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      alignment: WrapAlignment.center,
                      children: _recentBalls.take(6).toList().reversed.map((b) {
                        final isW = _isWicketBallSymbol(b);
                        final isSix = b == '6';
                        final isFour = b == '4';
                        return Container(
                          width: 30,
                          height: 30,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: isW
                                ? AppColors.danger
                                : isSix
                                    ? const Color(0xFF7E22CE)
                                    : isFour
                                        ? const Color(0xFF2563EB)
                                        : Colors.white12,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(color: Colors.white24),
                          ),
                          child: Text(
                            b == '0' ? '•' : b,
                            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 11),
                          ),
                        );
                      }).toList(),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: hc ? const Color(0xFF102D24) : Theme.of(context).cardTheme.color,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: hc ? AppColors.gold : AppColors.emerald.withValues(alpha: 0.3)),
              ),
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _strikerCtrl,
                          readOnly: true,
                          enableInteractiveSelection: false,
                          onTap: () => _pickSquadPlayer(_strikerCtrl, 'Striker'),
                          style: TextStyle(color: fg, fontWeight: FontWeight.w800, fontSize: 13),
                          decoration: InputDecoration(
                            labelText: '★ Striker ($_strikerRuns* / $_strikerBalls)',
                            hintText: 'Select Striker',
                            labelStyle: TextStyle(color: hc ? AppColors.gold : adaptiveHeading(context), fontWeight: FontWeight.w800, fontSize: 12),
                            suffixIcon: IconButton(
                              tooltip: 'Select Striker from Squad',
                              icon: Icon(Icons.arrow_drop_down_circle_outlined, size: 19, color: hc ? AppColors.gold : adaptiveHeading(context)),
                              onPressed: () => _pickSquadPlayer(_strikerCtrl, 'Striker'),
                            ),
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        child: IconButton(
                          tooltip: 'Swap Striker & Non-Striker',
                          style: IconButton.styleFrom(
                            backgroundColor: AppColors.emerald,
                            foregroundColor: Colors.white,
                          ),
                          onPressed: () {
                            setState(_swapStrike);
                            _syncCurrent();
                          },
                          icon: const Icon(Icons.swap_horiz_rounded, size: 22),
                        ),
                      ),
                      Expanded(
                        child: TextField(
                          controller: _nonStrikerCtrl,
                          readOnly: true,
                          enableInteractiveSelection: false,
                          onTap: () => _pickSquadPlayer(_nonStrikerCtrl, 'Non-Striker'),
                          style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: 13),
                          decoration: InputDecoration(
                            labelText: 'Non-Striker ($_nonStrikerRuns / $_nonStrikerBalls)',
                            hintText: 'Select Non-Striker',
                            labelStyle: TextStyle(color: hc ? AppColors.gold : null, fontSize: 12),
                            suffixIcon: IconButton(
                              tooltip: 'Select Non-Striker from Squad',
                              icon: Icon(Icons.arrow_drop_down_circle_outlined, size: 19, color: hc ? AppColors.gold : adaptiveHeading(context)),
                              onPressed: () => _pickSquadPlayer(_nonStrikerCtrl, 'Non-Striker'),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _bowlerCtrl,
                    readOnly: true,
                    enableInteractiveSelection: false,
                    onTap: () => _pickSquadPlayer(_bowlerCtrl, 'Bowler'),
                    style: TextStyle(color: fg, fontWeight: FontWeight.w700),
                    decoration: InputDecoration(
                      labelText: 'Bowler (${_formatOvers(_bowlerBalls)} Ov • $_bowlerRuns R • $_bowlerWickets W)',
                      hintText: 'Select Bowler',
                      labelStyle: TextStyle(color: hc ? AppColors.gold : null),
                      filled: hc,
                      fillColor: hc ? const Color(0xFF102D24) : null,
                      suffixIcon: IconButton(
                        tooltip: 'Select Bowler & Overs',
                        icon: Icon(Icons.arrow_drop_down_circle_outlined, size: 19, color: hc ? AppColors.gold : null),
                        onPressed: () => _pickSquadPlayer(_bowlerCtrl, 'Bowler'),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ActionChip(
                  avatar: Icon(Icons.tune_rounded, size: 15, color: hc ? AppColors.emeraldDark : AppColors.emerald),
                  backgroundColor: hc ? AppColors.gold : null,
                  label: Text(
                    'Max $_effectiveMaxOversPerBowler Ov',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      color: hc ? AppColors.emeraldDark : adaptiveHeading(context),
                    ),
                  ),
                  onPressed: _openBowlerRuleDialog,
                ),
              ],
            ),
            if (_bowlerStats.isNotEmpty) ...[
              const SizedBox(height: 6),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: _bowlerStats.entries.map((e) {
                    final active = e.key == _bowlerCtrl.text.trim();
                    final ov = _formatOvers(e.value['balls'] ?? 0);
                    final r = e.value['runs'] ?? 0;
                    final w = e.value['wickets'] ?? 0;
                    return Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: ActionChip(
                        backgroundColor: active ? AppColors.emerald : null,
                        label: Text(
                          '${e.key}: $ov-$r-$w',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                            color: active ? Colors.white : null,
                          ),
                        ),
                        onPressed: () => _selectBowler(e.key),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
            const SizedBox(height: 14),
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: hc ? 1.85 : 2.15,
              children: [
                for (final r in [0, 1, 2, 3, 4, 6])
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: r == 4
                          ? const Color(0xFF2563EB)
                          : r == 6
                              ? const Color(0xFF7E22CE)
                              : (hc ? const Color(0xFF102D24) : AppColors.emeraldDark),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                        side: BorderSide(color: hc ? AppColors.gold : Colors.transparent, width: hc ? 1.5 : 0),
                      ),
                    ),
                    onPressed: () {
                      if (r == 4 || r == 6) {
                        HapticFeedback.mediumImpact();
                      } else {
                        HapticFeedback.lightImpact();
                      }
                      _recordBall(addRuns: r, tag: '$r');
                    },
                    child: Text('$r', style: TextStyle(fontSize: hc ? 20 : 17, fontWeight: FontWeight.w900)),
                  ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.warning,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: () {
                    HapticFeedback.mediumImpact();
                    _openWideSheet();
                  },
                  child: Text('WD', style: TextStyle(fontSize: hc ? 17 : 15, fontWeight: FontWeight.w900)),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.info,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: () {
                    HapticFeedback.mediumImpact();
                    _openNoBallSheet();
                  },
                  child: Text('NB', style: TextStyle(fontSize: hc ? 17 : 15, fontWeight: FontWeight.w900)),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.danger,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: () {
                    HapticFeedback.heavyImpact();
                    _openWicketSheet();
                  },
                  child: Text('OUT', style: TextStyle(fontSize: hc ? 17 : 15, fontWeight: FontWeight.w900)),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF475569),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: () {
                    HapticFeedback.lightImpact();
                    _openByeSheet(isLegBye: false);
                  },
                  child: Text('BYE', style: TextStyle(fontSize: hc ? 16 : 14, fontWeight: FontWeight.w900)),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF334155),
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: () {
                    HapticFeedback.lightImpact();
                    _openByeSheet(isLegBye: true);
                  },
                  child: Text('LB', style: TextStyle(fontSize: hc ? 16 : 14, fontWeight: FontWeight.w900)),
                ),
                OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    foregroundColor: _history.isEmpty
                        ? ((hc || Theme.of(context).brightness == Brightness.dark) ? Colors.white38 : Colors.black38)
                        : AppColors.warning,
                    side: BorderSide(
                      color: _history.isEmpty
                          ? ((hc || Theme.of(context).brightness == Brightness.dark) ? Colors.white24 : Colors.black26)
                          : AppColors.warning,
                      width: _history.isEmpty ? 1 : 1.5,
                    ),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    padding: EdgeInsets.zero,
                  ),
                  onPressed: _history.isEmpty
                      ? null
                      : () {
                          HapticFeedback.mediumImpact();
                          _undoLastBall();
                        },
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.undo_rounded, size: 15),
                      SizedBox(width: 3),
                      Text('UNDO', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                    ],
                  ),
                ),
              ],
            ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (_active!.status.toLowerCase() == 'scheduled')
                ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                  onPressed: () async {
                    HapticFeedback.mediumImpact();
                    await _syncCurrent();
                    if (!context.mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Match Started & Live on Scoreboard!')),
                    );
                  },
                  icon: const Icon(Icons.play_arrow_rounded, size: 16),
                  label: const Text('Start Match'),
                ),
              OutlinedButton.icon(
                onPressed: () async {
                  final ok = await showConfirmDialog(
                    context,
                    title: 'Award 5 Penalty Runs?',
                    message: 'Adds +5 penalty runs to the batting team without counting a legal ball or charging the bowler.',
                    confirmLabel: 'Add +5 PEN',
                  );
                  if (!ok) return;
                  await _recordBall(addRuns: 5, isExtra: true, extraType: 'penalty', tag: 'PEN+5');
                },
                icon: const Icon(Icons.gavel_rounded, size: 15),
                label: const Text('PEN +5'),
              ),
              OutlinedButton.icon(
                onPressed: () async {
                  final nextLabel = _innings == 1 ? 'Start 2nd Innings' : 'Start Super Over';
                  final confirmed = await showConfirmDialog(
                    context,
                    title: '$nextLabel?',
                    message: _innings == 1
                        ? 'This will close the 1st innings at $_runs/$_wickets and set target ${_runs + 1}.'
                        : 'This will start a Super Over for this match.',
                    confirmLabel: nextLabel,
                  );
                  if (!confirmed || !mounted) return;
                  setState(() {
                    if (_innings == 1) {
                      final fullBat = List<Map<String, dynamic>>.from(_battingCard);
                      if (_strikerCtrl.text.trim().isNotEmpty) {
                        fullBat.add({
                          'player_name': _strikerCtrl.text.trim(),
                          'runs': _strikerRuns,
                          'balls': _strikerBalls,
                          'fours': _strikerFours,
                          'sixes': _strikerSixes,
                          'dismissal': 'Not Out',
                        });
                      }
                      if (_nonStrikerCtrl.text.trim().isNotEmpty) {
                        fullBat.add({
                          'player_name': _nonStrikerCtrl.text.trim(),
                          'runs': _nonStrikerRuns,
                          'balls': _nonStrikerBalls,
                          'fours': _nonStrikerFours,
                          'sixes': _nonStrikerSixes,
                          'dismissal': 'Not Out',
                        });
                      }
                      _innings1Card = {
                        'batting_team_name': _active?.firstBattingTeamName ?? 'Team A',
                        'bowling_team_name': _active?.secondBattingTeamName ?? 'Team B',
                        'total_runs': _runs,
                        'total_wickets': _wickets,
                        'legal_balls': _balls,
                        'overs_formatted': _formatOvers(_balls),
                        'batting_card': fullBat,
                        'bowling_card': _bowlerStats.entries
                            .map((e) => {
                                  'player_name': e.key,
                                  'balls': e.value['balls'] ?? 0,
                                  'runs': e.value['runs'] ?? 0,
                                  'wickets': e.value['wickets'] ?? 0,
                                })
                            .toList(),
                      };
                      _target = _runs + 1;
                      _innings = 2;
                    } else {
                      _innings += 1;
                      _oversOverride = 1;
                    }
                    _runs = 0;
                    _wickets = 0;
                    _balls = 0;
                    _strikerRuns = 0;
                    _strikerBalls = 0;
                    _strikerFours = 0;
                    _strikerSixes = 0;
                    _nonStrikerRuns = 0;
                    _nonStrikerBalls = 0;
                    _nonStrikerFours = 0;
                    _nonStrikerSixes = 0;
                    _bowlerBalls = 0;
                    _bowlerRuns = 0;
                    _bowlerWickets = 0;
                    _isFreeHit = false;
                    _recentBalls.clear();
                    _partnershipRuns = 0;
                    _partnershipBalls = 0;
                    _extrasTotal = 0;
                    _lastWicketText = '';
                    _history.clear();
                    _dismissedBatters.clear();
                    _bowlerStats.clear();
                    _battingCard.clear();
                    _quotaOverrideBowlers.clear();
                    _strikerCtrl.text = '';
                    _nonStrikerCtrl.text = '';
                    _bowlerCtrl.text = '';
                    _needsNewBatter = false;
                    _needsNewBowler = false;
                    _lastCompletedOverBowler = null;
                  });
                  _syncCurrent();
                },
                icon: const Icon(Icons.swap_horiz_rounded, size: 16),
                label: Text(_innings == 1 ? '2nd Innings' : 'Super Over'),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.info,
                  side: const BorderSide(color: AppColors.info),
                ),
                onPressed: _openRainOversDialog,
                icon: const Icon(Icons.cloud_outlined, size: 16),
                label: const Text('Adjust Overs'),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  foregroundColor: adaptiveHeading(context),
                  side: BorderSide(color: adaptiveHeading(context)),
                ),
                onPressed: () async {
                  final isScoreTied =
                      _innings == 2 && _target != null && _runs == (_target! - 1);
                  if (isScoreTied) {
                    final startSuperOver = await showDialog<bool>(
                      context: context,
                      builder: (ctx) => AlertDialog(
                        title: const Text(
                          '⚡ Match Tied!',
                          style: TextStyle(fontWeight: FontWeight.w900, fontSize: 17),
                        ),
                        content: Text(
                          'Scores are level at $_runs runs each.\n\nWould you like to start a Super Over (1 over), or record the match as a Tie?',
                          style: const TextStyle(fontSize: 13),
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(ctx, false),
                            child: const Text('Record as Tie'),
                          ),
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                            onPressed: () => Navigator.pop(ctx, true),
                            icon: const Icon(Icons.bolt_rounded, size: 16),
                            label: const Text('Start Super Over'),
                          ),
                        ],
                      ),
                    );
                    if (startSuperOver == true) {
                      setState(() {
                        _innings = 3;
                        _oversOverride = 1;
                        _target = null;
                        _runs = 0;
                        _wickets = 0;
                        _balls = 0;
                        _strikerRuns = 0;
                        _strikerBalls = 0;
                        _strikerFours = 0;
                        _strikerSixes = 0;
                        _nonStrikerRuns = 0;
                        _nonStrikerBalls = 0;
                        _nonStrikerFours = 0;
                        _nonStrikerSixes = 0;
                        _bowlerBalls = 0;
                        _bowlerRuns = 0;
                        _bowlerWickets = 0;
                        _isFreeHit = false;
                        _recentBalls.clear();
                _partnershipRuns = 0;
                _partnershipBalls = 0;
                _extrasTotal = 0;
                _lastWicketText = '';
                        _dismissedBatters.clear();
                        _bowlerStats.clear();
                        _strikerCtrl.text = '';
                        _nonStrikerCtrl.text = '';
                        _bowlerCtrl.text = '';
                        _needsNewBatter = false;
                        _needsNewBowler = false;
                        _lastCompletedOverBowler = null;
                      });
                      _syncCurrent();
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('⚡ Super Over (1 Over) Started!')),
                        );
                      }
                      return;
                    }
                  }
                  if (mounted) _openEndMatchSheet();
                },
                icon: const Icon(Icons.flag_outlined, size: 16),
                label: const Text('End Match'),
              ),
            ],
          ),
        ],
      ),
      ),
      );
    }

    final visibleMatches = _visibleMatches();
    final meta = _sectionMeta();
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading && _matches.isEmpty
          ? const BoxySkeletonList()
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Icon(meta.icon, size: 18, color: AppColors.emerald),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            meta.banner,
                            style: TextStyle(fontSize: 11, color: adaptiveMuted(context)),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                if (AuthService.instance.user.role == UserRole.scorer ||
                    AuthService.instance.user.role == UserRole.organizer ||
                    AuthService.instance.user.role == UserRole.admin) ...[
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _openScorerCreateMatchDialog,
                      icon: const Icon(Icons.add_circle_outline_rounded, size: 18),
                      label: const Text('Create New Match', style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                if (visibleMatches.isEmpty)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(18),
                      child: Text(_emptyListLabel(), style: TextStyle(color: adaptiveMuted(context))),
                    ),
                  )
                else
                  ...visibleMatches.map(
                    (m) {
                      final isDone = m.status.toLowerCase() == 'completed';
                      final btnText = (widget.initialSection == 'assigned' && isDone)
                          ? 'Result'
                          : meta.buttonLabel;
                      return Card(
                        margin: const EdgeInsets.only(bottom: 10),
                        child: ListTile(
                          title: Text(
                            '${m.teamAName} vs ${m.teamBName}',
                            style: TextStyle(fontWeight: FontWeight.w800, color: adaptiveBodyText(context)),
                          ),
                          subtitle: Text(
                            '${m.venue} • ${m.overs} Ov • ${m.status.replaceAll('_', ' ').toUpperCase()}${m.winMargin.isNotEmpty ? ' • ${m.winMargin}' : ''}',
                            style: TextStyle(fontSize: 11, color: adaptiveMuted(context)),
                          ),
                          trailing: ElevatedButton(
                            onPressed: () => _handleSectionMatchAction(m),
                            child: Text(btnText),
                          ),
                        ),
                      );
                    },
                  ),
              ],
            ),
    );
  }
}
