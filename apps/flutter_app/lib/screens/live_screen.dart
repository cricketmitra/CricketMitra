import 'dart:async';
import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';
import '../widgets/match_vs_card.dart';
import '../widgets/skeleton_loader.dart';

class LiveScreen extends StatefulWidget {
  final MatchModel? initialMatch;

  const LiveScreen({super.key, this.initialMatch});

  @override
  State<LiveScreen> createState() => _LiveScreenState();
}

class _LiveScreenState extends State<LiveScreen> {
  bool _loading = true;
  List<MatchModel> _matches = [];
  MatchModel? _selectedMatch;
  String _filter = 'all';
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _selectedMatch = widget.initialMatch;
    _load();
    _timer = Timer.periodic(const Duration(seconds: 20), (_) => _load(silent: true));
  }

  @override
  void didUpdateWidget(covariant LiveScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialMatch != null && widget.initialMatch?.id != oldWidget.initialMatch?.id) {
      _selectedMatch = widget.initialMatch;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    final rows = await SupabaseService.instance.fetchMatches();
    if (!mounted) return;
    setState(() {
      _matches = rows;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_selectedMatch != null) {
      final m = _matches.firstWhere(
        (x) => x.id == _selectedMatch!.id,
        orElse: () => _selectedMatch!,
      );
      final oversDec = m.balls / 6.0;
      final crr = oversDec > 0 ? (m.runs / oversDec).toStringAsFixed(2) : '0.00';
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: () => setState(() => _selectedMatch = null),
                  icon: const Icon(Icons.arrow_back, size: 16),
                  label: const Text('All Matches'),
                ),
                const Spacer(),
                IconButton(
                  onPressed: () => Share.share(
                    '${m.teamAName} vs ${m.teamBName}\nScore: ${m.runs}/${m.wickets} (${m.oversFormatted} ov)\nVenue: ${m.venue}\nLive on CricketMitra: https://cricketmitra.vercel.app/live',
                  ),
                  icon: const Icon(Icons.share_outlined, color: AppColors.emeraldDark),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AppColors.emeraldDark,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 4),
                  Text('${m.venue} • ${m.overs} Overs • ${m.status.toUpperCase()}', style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12)),
                  const SizedBox(height: 14),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('${m.runs}/${m.wickets}', style: const TextStyle(color: AppColors.gold, fontSize: 34, fontWeight: FontWeight.w900)),
                      const SizedBox(width: 10),
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: Text('(${m.oversFormatted} / ${m.overs} ov) • CRR: $crr', style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w700)),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            if (m.status.toLowerCase() == 'completed') ...[
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.emeraldDark,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.gold, width: 1.5),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('🏆 MATCH RESULT', style: TextStyle(color: AppColors.gold, fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 0.8)),
                    const SizedBox(height: 4),
                    Text(
                      m.winMargin.isNotEmpty ? m.winMargin : '${m.teamAName} vs ${m.teamBName} • Completed',
                      style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w900),
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                        onPressed: () {
                          final msg = '🏆 *Match Result — CricketMitra*\n'
                              '${m.teamAName} vs ${m.teamBName}\n'
                              '${m.winMargin.isNotEmpty ? m.winMargin : 'Score: ${m.runs}/${m.wickets} (${m.oversFormatted} ov)'}\n'
                              'View Scorecard: https://cricketmitra.vercel.app/match/${m.id}';
                          launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                        },
                        icon: const Icon(Icons.chat_outlined, size: 16),
                        label: const Text('Share Result on WhatsApp'),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
            ],
            if (m.status == 'completed') ...[
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      const Icon(Icons.military_tech_rounded, color: AppColors.gold, size: 28),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'MAN OF THE MATCH (MVP)',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: AppColors.gold),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              m.strikerName.isNotEmpty ? m.strikerName : m.bowlerName,
                              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            if (m.status != 'completed')
              Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Live Crease', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                    const SizedBox(height: 8),
                    Text('Striker: ${m.strikerName}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    Text('Non-Striker: ${m.nonStrikerName}', style: const TextStyle(fontSize: 13)),
                    const Divider(height: 16),
                    Text('Bowler: ${m.bowlerName}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            ),
            if (m.youtubeLiveUrl != null && m.youtubeLiveUrl!.isNotEmpty) ...[
              const SizedBox(height: 12),
              ElevatedButton.icon(
                onPressed: () => launchUrl(
                  Uri.parse(m.youtubeLiveUrl!),
                  mode: LaunchMode.externalApplication,
                ),
                icon: const Icon(Icons.play_circle_fill),
                label: const Text('Watch YouTube Live Stream'),
              ),
            ],
            const SizedBox(height: 12),
            if (m.status == 'completed') ...[
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      const Icon(Icons.military_tech_rounded, color: AppColors.gold, size: 28),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'MAN OF THE MATCH (MVP)',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: AppColors.gold),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              m.strikerName.isNotEmpty ? m.strikerName : m.bowlerName,
                              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            if (m.status != 'completed')
              Card(
                child: Padding(
                padding: const EdgeInsets.all(12),
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  alignment: WrapAlignment.center,
                  children: [
                    for (final rx in const ['👏 Clap!', '🔥 Six!', '⚡ Wicket!', '🏆 Great Match'])
                      ActionChip(
                        label: Text(rx, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                        onPressed: () {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(duration: const Duration(seconds: 1), content: Text('Sent reaction: $rx')),
                          );
                        },
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    }

    final filtered = _matches.where((m) {
      if (_filter == 'all') return true;
      final s = m.status.toLowerCase();
      if (_filter == 'in_progress') return s == 'in_progress' || s == 'live';
      if (_filter == 'upcoming') return s == 'upcoming' || s == 'scheduled';
      return s == _filter;
    }).toList();

    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: [
              for (final f in const [
                ('all', 'All Matches'),
                ('in_progress', 'Live'),
                ('upcoming', 'Upcoming'),
                ('completed', 'Completed'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(f.$2),
                    selected: _filter == f.$1,
                    selectedColor: AppColors.emeraldDark,
                    labelStyle: TextStyle(
                      color: _filter == f.$1 ? Colors.white : Theme.of(context).colorScheme.onSurface,
                      fontWeight: FontWeight.w700,
                      fontSize: 12,
                    ),
                    onSelected: (_) => setState(() => _filter = f.$1),
                  ),
                ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _loading && _matches.isEmpty
                ? const BoxySkeletonList()
                : filtered.isEmpty
                    ? ListView(
                        children: const [
                          Padding(
                            padding: EdgeInsets.all(32),
                            child: Center(
                              child: Text(
                                'No matches found for this filter.',
                                style: TextStyle(color: AppColors.textMuted),
                              ),
                            ),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final m = filtered[i];
                          final s = m.status.toLowerCase();
                          final isLive = s == 'in_progress' || s == 'live';
                          return Card(
                            margin: const EdgeInsets.only(bottom: 12),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: () => setState(() => _selectedMatch = m),
                              child: Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: isLive ? const Color(0xFFFEE2E2) : AppColors.emeraldLight,
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Text(
                                          isLive ? '● LIVE' : m.status.toUpperCase(),
                                          style: TextStyle(
                                            fontSize: 10,
                                            fontWeight: FontWeight.w900,
                                            color: isLive ? AppColors.danger : AppColors.emeraldDark,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          '${m.venue} • ${m.overs} Ov',
                                          style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 10),
                                  MatchVsHeader(match: m),
                                  MatchCountdownBadge(match: m),
                                  const SizedBox(height: 8),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        'Score: ${m.runs}/${m.wickets} (${m.oversFormatted})',
                                        style: const TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w900,
                                          color: AppColors.emerald,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    'Batting: ${m.strikerName} • ${m.nonStrikerName}  |  Bowling: ${m.bowlerName}',
                                    style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                                  ),
                                  if (m.youtubeLiveUrl != null && m.youtubeLiveUrl!.isNotEmpty) ...[
                                    const SizedBox(height: 10),
                                    OutlinedButton.icon(
                                      onPressed: () => launchUrl(
                                        Uri.parse(m.youtubeLiveUrl!),
                                        mode: LaunchMode.externalApplication,
                                      ),
                                      icon: const Icon(Icons.play_circle_outline, color: AppColors.danger, size: 18),
                                      label: const Text('Watch YouTube Live'),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                            ),
                          );
                        },
                      ),
          ),
        ),
      ],
    );
  }
}
