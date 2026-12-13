import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';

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
                        color: _tab == t.$1 ? AppColors.gold : AppColors.textPrimary,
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
                ? const Center(child: CircularProgressIndicator(color: AppColors.emerald))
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
                                  leading: CircleAvatar(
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
                                  subtitle: Text('${p.playingRole} • ${p.matches} Matches', style: const TextStyle(fontSize: 11)),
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
