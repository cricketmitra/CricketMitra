import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';
import '../widgets/skeleton_loader.dart';

class RankingsScreen extends StatefulWidget {
  const RankingsScreen({super.key});

  @override
  State<RankingsScreen> createState() => _RankingsScreenState();
}

class _RankingsScreenState extends State<RankingsScreen> {
  bool _loading = true;
  int _tab = 0; // 0 = Batsmen, 1 = Bowlers, 2 = Teams
  List<PlayerModel> _players = [];
  List<TeamModel> _teams = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _openPlayerDigitalCard(PlayerModel p) {
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                gradient: const LinearGradient(colors: [AppColors.emeraldDark, Color(0xFF163F33)]),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.gold, width: 1.5),
              ),
              child: Column(
                children: [
                  Row(
                    children: [
                      (p.profilePhotoUrl != null && p.profilePhotoUrl!.startsWith('http'))
                          ? ClipRRect(
                              borderRadius: BorderRadius.circular(14),
                              child: Image.network(p.profilePhotoUrl!, width: 60, height: 60, fit: BoxFit.cover),
                            )
                          : CircleAvatar(
                              radius: 30,
                              backgroundColor: AppColors.gold,
                              child: Text(
                                p.fullName.isNotEmpty ? p.fullName[0].toUpperCase() : 'P',
                                style: const TextStyle(color: AppColors.emeraldDark, fontSize: 22, fontWeight: FontWeight.w900),
                              ),
                            ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(p.fullName, style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)),
                            Text('${p.playingRole} • ${p.city.isEmpty ? 'CricketMitra' : p.city}', style: const TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w700)),
                            Text(
                              '${p.battingStyle}${p.bowlingStyle != 'None' && p.bowlingStyle.isNotEmpty ? ' • ${p.bowlingStyle}' : ''}',
                              style: const TextStyle(color: Colors.white70, fontSize: 11),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceAround,
                    children: [
                      Column(children: [Text('${p.matches}', style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)), const Text('MATCHES', style: TextStyle(color: Colors.white60, fontSize: 9))]),
                      Column(children: [Text('${p.runs}', style: const TextStyle(color: AppColors.gold, fontSize: 18, fontWeight: FontWeight.w900)), const Text('RUNS', style: TextStyle(color: Colors.white60, fontSize: 9))]),
                      Column(children: [Text('${p.wickets}', style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900)), const Text('WICKETS', style: TextStyle(color: Colors.white60, fontSize: 9))]),
                      Column(children: [Text('${p.mvpPoints}', style: const TextStyle(color: AppColors.gold, fontSize: 18, fontWeight: FontWeight.w900)), const Text('MVP PTS', style: TextStyle(color: Colors.white60, fontSize: 9))]),
                    ],
                  ),
                  if (p.runs >= 200 || p.wickets >= 3 || p.mvpPoints >= 50) ...[
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      alignment: WrapAlignment.center,
                      children: [
                        if (p.runs >= 200)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(color: Colors.white12, borderRadius: BorderRadius.circular(6), border: Border.all(color: AppColors.gold)),
                            child: Text(p.runs >= 500 ? '🏏 500+ Runs' : '🏏 200+ Runs', style: const TextStyle(color: AppColors.gold, fontSize: 10, fontWeight: FontWeight.w800)),
                          ),
                        if (p.wickets >= 3)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(color: Colors.white12, borderRadius: BorderRadius.circular(6), border: Border.all(color: Colors.white30)),
                            child: Text(p.wickets >= 10 ? '🎯 10+ Wkts' : '🎯 3+ Wkts', style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800)),
                          ),
                        if (p.mvpPoints >= 50)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(color: AppColors.gold, borderRadius: BorderRadius.circular(6)),
                            child: const Text('👑 MVP Star', style: TextStyle(color: AppColors.emeraldDark, fontSize: 10, fontWeight: FontWeight.w900)),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () {
                  final msg = '🏏 *CricketMitra Player Card*\n\n'
                      '*${p.fullName}* (${p.playingRole})\n'
                      'Batting: ${p.battingStyle}${p.bowlingStyle != 'None' && p.bowlingStyle.isNotEmpty ? ' | Bowling: ${p.bowlingStyle}' : ''}\n'
                      'Matches: ${p.matches} • Runs: ${p.runs} • Wickets: ${p.wickets} • MVP: ${p.mvpPoints}\n'
                      'View on CricketMitra: https://cricketmitra.vercel.app/players';
                  launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                },
                icon: const Icon(Icons.chat_outlined, size: 16),
                label: const Text('Share Player Card on WhatsApp'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final res = await Future.wait([
      SupabaseService.instance.fetchPlayers(),
      SupabaseService.instance.fetchTeams(),
    ]);
    if (!mounted) return;
    setState(() {
      _players = res[0] as List<PlayerModel>;
      _teams = res[1] as List<TeamModel>;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final batsmen = [..._players]..sort((a, b) => b.runs.compareTo(a.runs));
    final bowlers = [..._players]..sort((a, b) => b.wickets.compareTo(a.wickets));

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: [
              for (final t in const [(0, 'Orange Cap'), (1, 'Purple Cap'), (2, 'Top Teams')])
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: ChoiceChip(
                      label: Center(child: Text(t.$2)),
                      selected: _tab == t.$1,
                      selectedColor: AppColors.emeraldDark,
                      labelStyle: TextStyle(
                        color: _tab == t.$1 ? AppColors.gold : Theme.of(context).colorScheme.onSurface,
                        fontWeight: FontWeight.w800,
                        fontSize: 11,
                      ),
                      onSelected: (_) => setState(() => _tab = t.$1),
                    ),
                  ),
                ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _loading && _players.isEmpty && _teams.isEmpty
                ? const BoxySkeletonList()
                : _tab == 2
                    ? _teams.isEmpty
                        ? ListView(
                            children: const [
                              Padding(
                                padding: EdgeInsets.all(32),
                                child: Center(child: Text('No registered teams yet.', style: TextStyle(color: AppColors.textMuted))),
                              ),
                            ],
                          )
                        : ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: _teams.length,
                            itemBuilder: (_, i) {
                              final tm = _teams[i];
                              return Card(
                                margin: const EdgeInsets.only(bottom: 10),
                                child: ListTile(
                                  leading: CircleAvatar(
                                    backgroundColor: AppColors.emeraldDark,
                                    child: Text('#${i + 1}', style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w900, fontSize: 12)),
                                  ),
                                  title: Text(tm.name, style: const TextStyle(fontWeight: FontWeight.w800)),
                                  subtitle: Text(tm.city.isEmpty ? 'Verified Club' : tm.city, style: const TextStyle(fontSize: 11)),
                                  trailing: Text('${tm.matchesWon} Wins', style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.emerald)),
                                ),
                              );
                            },
                          )
                    : (batsmen.isEmpty)
                        ? ListView(
                            children: const [
                              Padding(
                                padding: EdgeInsets.all(32),
                                child: Center(child: Text('No player statistics recorded yet.', style: TextStyle(color: AppColors.textMuted))),
                              ),
                            ],
                          )
                        : ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: (_tab == 0 ? batsmen : bowlers).length,
                            itemBuilder: (_, i) {
                              final p = (_tab == 0 ? batsmen : bowlers)[i];
                              return Card(
                                margin: const EdgeInsets.only(bottom: 10),
                                child: ListTile(
                                  onTap: () => _openPlayerDigitalCard(p),
                                  leading: (p.profilePhotoUrl != null && p.profilePhotoUrl!.startsWith('http'))
                                      ? ClipRRect(
                                          borderRadius: BorderRadius.circular(10),
                                          child: Image.network(p.profilePhotoUrl!, width: 42, height: 42, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.person)),
                                        )
                                      : CircleAvatar(
                                          backgroundColor: i == 0 ? AppColors.gold : AppColors.emeraldLight,
                                          child: Text(
                                            '#${i + 1}',
                                            style: TextStyle(
                                              color: i == 0 ? AppColors.emeraldDark : AppColors.emerald,
                                              fontWeight: FontWeight.w900,
                                              fontSize: 12,
                                            ),
                                          ),
                                        ),
                                  title: Text(p.fullName, style: const TextStyle(fontWeight: FontWeight.w800)),
                                  subtitle: Text(
                                    '${p.playingRole} • ${p.battingStyle}${p.bowlingStyle != 'None' && p.bowlingStyle.isNotEmpty ? ' • ${p.bowlingStyle}' : ''}',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                                  trailing: Text(
                                    _tab == 0 ? '${p.runs} Runs' : '${p.wickets} Wkts',
                                    style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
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
