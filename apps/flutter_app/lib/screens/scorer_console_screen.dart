import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';

class ScorerConsoleScreen extends StatefulWidget {
  const ScorerConsoleScreen({super.key});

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
  final List<String> _recentBalls = [];
  final _strikerCtrl = TextEditingController(text: 'Batter 1');
  final _nonStrikerCtrl = TextEditingController(text: 'Batter 2');
  final _bowlerCtrl = TextEditingController(text: 'Bowler 1');

  @override
  void initState() {
    super.initState();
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
    setState(() {
      _runs += addRuns;
      if (!isExtra) _balls += 1;
      if (isWicket && _wickets < 10) _wickets += 1;
      _recentBalls.insert(0, tag);
      if (_recentBalls.length > 12) _recentBalls.removeLast();
    });
    final ok = await SupabaseService.instance.syncScoreSnapshot(
      matchId: _active!.id,
      runs: _runs,
      wickets: _wickets,
      balls: _balls,
      striker: _strikerCtrl.text.trim(),
      nonStriker: _nonStrikerCtrl.text.trim(),
      bowler: _bowlerCtrl.text.trim(),
      recentBalls: _recentBalls,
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
                  'Overs: ${_balls ~/ 6}.${_balls % 6} / ${_active!.overs}',
                  style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w800, fontSize: 14),
                ),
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
