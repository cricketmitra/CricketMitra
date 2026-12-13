import 'package:flutter/material.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';

class AdminHubScreen extends StatefulWidget {
  final String section; // admin_overview | admin_tournaments | admin_users | admin_matches

  const AdminHubScreen({super.key, required this.section});

  @override
  State<AdminHubScreen> createState() => _AdminHubScreenState();
}

class _AdminHubScreenState extends State<AdminHubScreen> {
  bool _loading = true;
  List<TournamentModel> _tournaments = [];
  List<ManagedAccountModel> _accounts = [];
  List<MatchModel> _matches = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final res = await Future.wait([
      SupabaseService.instance.fetchTournaments(includeDrafts: true),
      SupabaseService.instance.fetchManagedAccounts(),
      SupabaseService.instance.fetchMatches(),
    ]);
    if (!mounted) return;
    setState(() {
      _tournaments = res[0] as List<TournamentModel>;
      _accounts = res[1] as List<ManagedAccountModel>;
      _matches = res[2] as List<MatchModel>;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_loading && _tournaments.isEmpty && _accounts.isEmpty) {
      return const Center(child: CircularProgressIndicator(color: AppColors.emerald));
    }

    final visibleAccounts = _accounts
        .where((a) => a.role != 'admin' && a.username.toLowerCase() != SupabaseConfig.adminEmail)
        .toList();

    if (widget.section == 'admin_tournaments') {
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: _tournaments.length,
          itemBuilder: (_, i) {
            final t = _tournaments[i];
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(t.name, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                    Text('${t.venueName} • ${t.status.toUpperCase()}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (t.status == 'upcoming' ||
                            t.status == 'registration_open' ||
                            t.status == 'published' ||
                            t.status == 'ongoing')
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: AppColors.emeraldLight,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(color: AppColors.emerald),
                            ),
                            child: const Text(
                              '✓ Approved',
                              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.emeraldDark),
                            ),
                          )
                        else
                          ElevatedButton(
                            onPressed: () async {
                              await SupabaseService.instance.updateTournament(t.id, {'status': 'upcoming'});
                              _load();
                            },
                            child: const Text('Approve'),
                          ),
                        if (t.status != 'rejected')
                          OutlinedButton(
                            onPressed: () async {
                              await SupabaseService.instance.updateTournament(t.id, {'status': 'rejected'});
                              _load();
                            },
                            child: const Text('Reject'),
                          ),
                        OutlinedButton(
                          onPressed: () async {
                            await SupabaseService.instance.deleteTournament(t.id);
                            _load();
                          },
                          child: const Text('Delete', style: TextStyle(color: AppColors.danger)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      );
    }

    if (widget.section == 'admin_users') {
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: visibleAccounts.length,
          itemBuilder: (_, i) {
            final acc = visibleAccounts[i];
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(acc.name, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                    Text('${acc.username} • ${acc.role.toUpperCase()} • ${acc.status.toUpperCase()}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        DropdownButton<String>(
                          value: ['organizer', 'team_manager', 'scorer', 'player'].contains(acc.role)
                              ? acc.role
                              : 'player',
                          underline: const SizedBox.shrink(),
                          items: const [
                            DropdownMenuItem(value: 'organizer', child: Text('Organizer', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'team_manager', child: Text('Captain', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'scorer', child: Text('Scorer', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'player', child: Text('Player', style: TextStyle(fontSize: 12))),
                          ],
                          onChanged: (newRole) async {
                            if (newRole == null || newRole == acc.role) return;
                            await SupabaseService.instance.updateAccount(acc.id, {'role': newRole});
                            _load();
                          },
                        ),
                        OutlinedButton(
                          onPressed: () async {
                            await SupabaseService.instance.updateAccount(acc.id, {
                              'status': acc.status == 'active' ? 'disabled' : 'active',
                            });
                            _load();
                          },
                          child: Text(acc.status == 'active' ? 'Deactivate' : 'Activate'),
                        ),
                        OutlinedButton(
                          onPressed: () async {
                            await SupabaseService.instance.deleteAccount(acc.id);
                            _load();
                          },
                          child: const Text('Delete', style: TextStyle(color: AppColors.danger)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: ListTile(
              title: const Text('Tournaments', style: TextStyle(fontWeight: FontWeight.w800)),
              trailing: Text('${_tournaments.length}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.emerald)),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: ListTile(
              title: const Text('Registered Users & Officials', style: TextStyle(fontWeight: FontWeight.w800)),
              trailing: Text('${visibleAccounts.length}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.emeraldDark)),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: ListTile(
              title: const Text('Matches', style: TextStyle(fontWeight: FontWeight.w800)),
              trailing: Text('${_matches.length}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.info)),
            ),
          ),
        ],
      ),
    );
  }
}
