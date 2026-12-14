import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';

class ScorerConsoleScreen extends StatefulWidget {
  final MatchModel? initialMatch;

  const ScorerConsoleScreen({super.key, this.initialMatch});

  @override
  State<ScorerConsoleScreen> createState() => _ScorerConsoleScreenState();
}

class _ScorerConsoleScreenState extends State<ScorerConsoleScreen> {
  bool _loading = true;
  bool _hasPendingSync = false;
  List<MatchModel> _matches = [];
  MatchModel? _active;
  int _runs = 0;
  int _wickets = 0;
  int _balls = 0;
  int _innings = 1;
  int? _target;
  final List<String> _recentBalls = [];
  final List<Map<String, dynamic>> _history = [];
  final _strikerCtrl = TextEditingController(text: 'Batter 1');
  final _nonStrikerCtrl = TextEditingController(text: 'Batter 2');
  final _bowlerCtrl = TextEditingController(text: 'Bowler 1');

  @override
  void initState() {
    super.initState();
    if (widget.initialMatch != null) {
      _openMatch(widget.initialMatch!);
    }
    _load();
  }

  @override
  void dispose() {
    _strikerCtrl.dispose();
    _nonStrikerCtrl.dispose();
    _bowlerCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final rows = await SupabaseService.instance.fetchMatches();
    if (!mounted) return;
    setState(() {
      _matches = rows;
      _loading = false;
    });
  }

  void _openMatch(MatchModel m) {
    setState(() {
      _active = m;
      _runs = m.runs;
      _wickets = m.wickets;
      _balls = m.balls;
      _strikerCtrl.text = m.strikerName;
      _nonStrikerCtrl.text = m.nonStrikerName;
      _bowlerCtrl.text = m.bowlerName;
    });
  }

  Future<void> _recordBall({required int addRuns, bool isExtra = false, bool isWicket = false, required String tag}) async {
    if (_active == null) return;
    _history.add({
      'runs': _runs,
      'wickets': _wickets,
      'balls': _balls,
      'recent': List<String>.from(_recentBalls),
    });
    setState(() {
      _runs += addRuns;
      if (!isExtra) _balls += 1;
      if (isWicket && _wickets < 10) _wickets += 1;
      _recentBalls.insert(0, tag);
      if (_recentBalls.length > 12) _recentBalls.removeLast();
    });
    await _syncCurrent();
  }

  Future<void> _undoLastBall() async {
    if (_history.isEmpty || _active == null) return;
    final prev = _history.removeLast();
    setState(() {
      _runs = prev['runs'] as int;
      _wickets = prev['wickets'] as int;
      _balls = prev['balls'] as int;
      _recentBalls
        ..clear()
        ..addAll(prev['recent'] as List<String>);
    });
    await _syncCurrent();
  }

  Future<void> _syncCurrent() async {
    if (_active == null) return;
    final ok = await SupabaseService.instance.syncScoreSnapshot(
      matchId: _active!.id,
      runs: _runs,
      wickets: _wickets,
      balls: _balls,
      striker: _strikerCtrl.text.trim(),
      nonStriker: _nonStrikerCtrl.text.trim(),
      bowler: _bowlerCtrl.text.trim(),
      recentBalls: _recentBalls,
      battingTeam: _active!.teamAName,
      bowlingTeam: _active!.teamBName,
      maxOvers: _active!.overs,
      innings: _innings,
      targetRuns: _target,
    );
    final prefs = await SharedPreferences.getInstance();
    if (!ok) {
      await prefs.setString(
        'pending_score_${_active!.id}',
        jsonEncode({
          'runs': _runs,
          'wickets': _wickets,
          'balls': _balls,
          'striker': _strikerCtrl.text.trim(),
          'nonStriker': _nonStrikerCtrl.text.trim(),
          'bowler': _bowlerCtrl.text.trim(),
          'recentBalls': _recentBalls,
        }),
      );
      if (mounted) setState(() => _hasPendingSync = true);
    } else {
      await prefs.remove('pending_score_${_active!.id}');
      if (mounted && _hasPendingSync) setState(() => _hasPendingSync = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_active != null) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _active = null),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Matches'),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  '${_active!.teamAName} vs ${_active!.teamBName}',
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              if (_hasPendingSync)
                ActionChip(
                  backgroundColor: const Color(0xFFFEF3C7),
                  label: const Text('Offline • Sync', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.warning)),
                  onPressed: () => _recordBall(addRuns: 0, isExtra: true, tag: 'SYNC'),
                ),
              IconButton(
                tooltip: 'Copy Live TV Overlay URL (OBS / Prism)',
                onPressed: () {
                  final url = '${SupabaseConfig.webBaseUrl}/match/${_active!.id}/overlay?transparent=1';
                  Clipboard.setData(ClipboardData(text: url));
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('TV Broadcast Overlay URL copied! Paste in OBS / Prism Live.')),
                  );
                },
                icon: const Icon(Icons.tv_rounded, color: AppColors.emeraldDark),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: AppColors.emeraldDark,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              children: [
                Text(
                  '$_runs/$_wickets',
                  style: const TextStyle(color: Colors.white, fontSize: 40, fontWeight: FontWeight.w900),
                ),
                Text(
                  'Innings $_innings • Overs: ${_balls ~/ 6}.${_balls % 6} / ${_active!.overs}',
                  style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w800, fontSize: 14),
                ),
                if (_target != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    'Target: $_target • Need ${(_target! - _runs).clamp(0, 999)} in ${((_active!.overs * 6) - _balls).clamp(0, 999)} balls',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: TextField(controller: _strikerCtrl, decoration: const InputDecoration(labelText: 'Striker'))),
              const SizedBox(width: 8),
              Expanded(child: TextField(controller: _nonStrikerCtrl, decoration: const InputDecoration(labelText: 'Non-Striker'))),
            ],
          ),
          const SizedBox(height: 8),
          TextField(controller: _bowlerCtrl, decoration: const InputDecoration(labelText: 'Bowler')),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final r in [0, 1, 2, 3, 4, 6])
                ElevatedButton(
                  onPressed: () => _recordBall(addRuns: r, tag: '$r'),
                  child: Text('$r'),
                ),
              ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.warning),
                onPressed: () => _recordBall(addRuns: 1, isExtra: true, tag: 'WD'),
                child: const Text('WD'),
              ),
              ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.info),
                onPressed: () => _recordBall(addRuns: 1, isExtra: true, tag: 'NB'),
                child: const Text('NB'),
              ),
              ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
                onPressed: () => _recordBall(addRuns: 0, isWicket: true, tag: 'W'),
                child: const Text('WICKET'),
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
                onPressed: _history.isEmpty ? null : _undoLastBall,
                icon: const Icon(Icons.undo_rounded, size: 16),
                label: const Text('Undo Ball'),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  setState(() {
                    if (_innings == 1) {
                      _target = _runs + 1;
                      _innings = 2;
                      _runs = 0;
                      _wickets = 0;
                      _balls = 0;
                      _recentBalls.clear();
                      _history.clear();
                    }
                  });
                  _syncCurrent();
                },
                icon: const Icon(Icons.swap_horiz_rounded, size: 16),
                label: const Text('2nd Innings'),
              ),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(foregroundColor: AppColors.emeraldDark),
                onPressed: () async {
                  final ok = await SupabaseService.instance.updateMatch(_active!.id, {'status': 'completed'});
                  if (!context.mounted) return;
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(ok ? 'Match marked Completed!' : 'Could not update match')),
                  );
                  if (ok) {
                    setState(() => _active = null);
                    _load();
                  }
                },
                icon: const Icon(Icons.flag_outlined, size: 16),
                label: const Text('End Match'),
              ),
            ],
          ),
        ],
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: _loading && _matches.isEmpty
          ? const Center(child: CircularProgressIndicator(color: AppColors.emerald))
          : ListView(
              padding: const EdgeInsets.all(16),
              children: _matches.isEmpty
                  ? [
                      const Card(
                        child: Padding(
                          padding: EdgeInsets.all(18),
                          child: Text('No assigned matches yet.', style: TextStyle(color: AppColors.textMuted)),
                        ),
                      ),
                    ]
                  : _matches
                      .map(
                        (m) => Card(
                          margin: const EdgeInsets.only(bottom: 10),
                          child: ListTile(
                            title: Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontWeight: FontWeight.w800)),
                            subtitle: Text('${m.venue} • ${m.overs} Ov', style: const TextStyle(fontSize: 11)),
                            trailing: ElevatedButton(
                              onPressed: () => _openMatch(m),
                              child: const Text('Score'),
                            ),
                          ),
                        ),
                      )
                      .toList(),
            ),
    );
  }
}
