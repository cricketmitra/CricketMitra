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

  void _openAdminEditTournament(TournamentModel t) {
    final nameCtrl = TextEditingController(text: t.name);
    final venueCtrl = TextEditingController(text: t.venueName);
    final oversCtrl = TextEditingController(text: '${t.overs}');
    final feeCtrl = TextEditingController(text: '${t.entryFee}');
    final p1Ctrl = TextEditingController(text: '${t.prizeFirst}');
    final p2Ctrl = TextEditingController(text: '${t.prizeSecond}');
    final trophyCtrl = TextEditingController(text: t.trophySummary);
    String statusVal = t.status;

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Admin Edit Tournament', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Tournament Name')),
                const SizedBox(height: 8),
                TextField(controller: venueCtrl, decoration: const InputDecoration(labelText: 'Venue')),
                const SizedBox(height: 8),
                TextField(controller: oversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs')),
                const SizedBox(height: 8),
                TextField(controller: feeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Entry Fee (₹)')),
                const SizedBox(height: 8),
                TextField(controller: p1Ctrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '1st Prize (₹)')),
                const SizedBox(height: 8),
                TextField(controller: p2Ctrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '2nd Prize (₹)')),
                const SizedBox(height: 8),
                TextField(controller: trophyCtrl, decoration: const InputDecoration(labelText: 'Trophy & Awards Details')),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  value: ['draft', 'registration_open', 'published', 'ongoing', 'completed', 'cancelled'].contains(statusVal) ? statusVal : 'registration_open',
                  decoration: const InputDecoration(labelText: 'Status'),
                  items: const [
                    DropdownMenuItem(value: 'draft', child: Text('Pending Approval')),
                    DropdownMenuItem(value: 'registration_open', child: Text('Approved / Registration Open')),
                    DropdownMenuItem(value: 'published', child: Text('Approved / Published')),
                    DropdownMenuItem(value: 'ongoing', child: Text('Ongoing (Live)')),
                    DropdownMenuItem(value: 'completed', child: Text('Completed')),
                    DropdownMenuItem(value: 'cancelled', child: Text('Rejected / Cancelled')),
                  ],
                  onChanged: (v) {
                    if (v != null) setDlg(() => statusVal = v);
                  },
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: () async {
                final p1 = int.tryParse(p1Ctrl.text.trim()) ?? t.prizeFirst;
                final p2 = int.tryParse(p2Ctrl.text.trim()) ?? t.prizeSecond;
                final nextDetails = Map<String, dynamic>.from(t.prizeDetails);
                nextDetails['first_prize'] = p1;
                nextDetails['second_prize'] = p2;
                nextDetails['trophy_details'] = trophyCtrl.text.trim();
                nextDetails['winner_trophy'] = trophyCtrl.text.trim();
                nextDetails['approval_state'] = statusVal == 'draft' ? 'pending_approval' : statusVal == 'cancelled' ? 'rejected' : 'approved';
                final oversVal = int.tryParse(oversCtrl.text.trim()) ?? t.overs;
                await SupabaseService.instance.updateTournament(t.id, {
                  'name': nameCtrl.text.trim(),
                  'venue_name': venueCtrl.text.trim(),
                  'overs': oversVal,
                  'match_type': oversVal == 10 ? 'T10' : (oversVal == 20 ? 'T20' : 'CUSTOM'),
                  'entry_fee': int.tryParse(feeCtrl.text.trim()) ?? t.entryFee,
                  'prize_first': p1,
                  'prize_second': p2,
                  'status': statusVal,
                  'prize_details': nextDetails,
                });
                if (!ctx.mounted) return;
                Navigator.pop(ctx);
                _load();
              },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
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
                        if (t.isApprovedPublic)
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
                              final nextDetails = Map<String, dynamic>.from(t.prizeDetails)..['approval_state'] = 'approved';
                              await SupabaseService.instance.updateTournament(t.id, {'status': 'registration_open', 'prize_details': nextDetails});
                              _load();
                            },
                            child: const Text('Approve'),
                          ),
                        if (!t.isRejected)
                          OutlinedButton(
                            onPressed: () async {
                              final nextDetails = Map<String, dynamic>.from(t.prizeDetails)..['approval_state'] = 'rejected';
                              await SupabaseService.instance.updateTournament(t.id, {'status': 'cancelled', 'prize_details': nextDetails});
                              _load();
                            },
                            child: const Text('Reject'),
                          ),
                        OutlinedButton(
                          onPressed: () => _openAdminEditTournament(t),
                          child: const Text('Edit'),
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
