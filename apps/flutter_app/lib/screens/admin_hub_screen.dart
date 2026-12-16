import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../widgets/skeleton_loader.dart';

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
  List<RegistrationModel> _registrations = [];
  List<TeamModel> _teams = [];
  List<PlayerModel> _players = [];
  List<Map<String, dynamic>> _ledger = [];
  List<Map<String, dynamic>> _emailLogs = [];
  List<Map<String, dynamic>> _auditLogs = [];
  bool _ytLoading = false;
  bool _ytConnected = false;
  String _ytChannelTitle = '';
  Set<String> _ytBlockedUsers = {};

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
      SupabaseService.instance.fetchEmailLogs(),
      SupabaseService.instance.fetchAuditLogs(),
      SupabaseService.instance.fetchRegistrations(),
      SupabaseService.instance.fetchTeams(),
      SupabaseService.instance.fetchPlayers(),
      SupabaseService.instance.fetchLedgerEntries(),
    ]);
    if (!mounted) return;
    setState(() {
      _tournaments = res[0] as List<TournamentModel>;
      _accounts = res[1] as List<ManagedAccountModel>;
      _matches = res[2] as List<MatchModel>;
      _emailLogs = res[3] as List<Map<String, dynamic>>;
      _auditLogs = res[4] as List<Map<String, dynamic>>;
      _registrations = res[5] as List<RegistrationModel>;
      _teams = res[6] as List<TeamModel>;
      _players = res[7] as List<PlayerModel>;
      _ledger = res[8] as List<Map<String, dynamic>>;
      _loading = false;
    });
    _loadYouTubeStatus();
  }

  Future<void> _loadYouTubeStatus() async {
    if (mounted) setState(() => _ytLoading = true);
    try {
      final results = await Future.wait([
        http.get(Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/status'), headers: SupabaseService.instance.apiHeaders),
        http.get(Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/permissions'), headers: SupabaseService.instance.apiHeaders),
      ]);
      if (results[0].statusCode < 300) {
        final data = jsonDecode(results[0].body);
        if (mounted) {
          setState(() {
            _ytConnected = data['connected'] == true;
            _ytChannelTitle = data['channelTitle']?.toString() ?? '';
          });
        }
      }
      if (results[1].statusCode < 300) {
        final pData = jsonDecode(results[1].body);
        final list = pData['blocked'];
        if (mounted && list is List) {
          setState(() {
            _ytBlockedUsers = list.map((e) => e.toString().toLowerCase()).toSet();
          });
        }
      }
    } catch (_) {}
    if (mounted) setState(() => _ytLoading = false);
  }

  Future<void> _disconnectYouTube() async {
    setState(() => _ytLoading = true);
    try {
      await http.delete(Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/status'), headers: SupabaseService.instance.apiHeaders);
      if (mounted) {
        setState(() {
          _ytConnected = false;
          _ytChannelTitle = '';
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('YouTube channel disconnected.')),
        );
      }
    } catch (_) {}
    if (mounted) setState(() => _ytLoading = false);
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

  int _registrationPaidCount() {
    return _registrations.where((r) => r.status == 'approved' || r.amountPaid > 0).length;
  }

  Widget _sectionShell(String title, String subtitle, List<Widget> children) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(title, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
          const SizedBox(height: 4),
          Text(subtitle, style: TextStyle(fontSize: 12, color: adaptiveMuted(context))),
          const SizedBox(height: 12),
          ...children,
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading && _tournaments.isEmpty && _accounts.isEmpty) {
      return const BoxySkeletonList();
    }

    final visibleAccounts = _accounts
        .where((a) => a.role != 'admin' && a.username.toLowerCase() != AuthService.instance.user.username)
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
                              final okConfirm = await showConfirmDialog(
                                context,
                                title: 'Reject Tournament?',
                                message: 'Mark "${t.name}" as Rejected / Cancelled?',
                                confirmLabel: 'Reject',
                                isDanger: true,
                              );
                              if (!okConfirm) return;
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
                            final okConfirm = await showConfirmDialog(
                              context,
                              title: 'Archive Tournament?',
                              message: 'Archive "${t.name}"? It will be hidden from public discovery but retained for audit.',
                              confirmLabel: 'Archive',
                              isDanger: true,
                            );
                            if (!okConfirm) return;
                            await SupabaseService.instance.deleteTournament(t.id);
                            _load();
                          },
                          child: const Text('Archive', style: TextStyle(color: AppColors.danger)),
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
                        if (['organizer', 'scorer'].contains(acc.role))
                          OutlinedButton.icon(
                            onPressed: () async {
                              final uname = acc.username.toLowerCase();
                              final currentlyBlocked = _ytBlockedUsers.contains(uname);
                              final nextAllowed = currentlyBlocked;
                              await http.post(
                                Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/permissions'),
                                headers: SupabaseService.instance.apiHeaders,
                                body: jsonEncode({'username': uname, 'allowed': nextAllowed}),
                              );
                              if (!mounted) return;
                              setState(() {
                                if (nextAllowed) {
                                  _ytBlockedUsers.remove(uname);
                                } else {
                                  _ytBlockedUsers.add(uname);
                                }
                              });
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text('${acc.name}: YouTube Live ${nextAllowed ? "Allowed" : "Blocked"}')),
                              );
                            },
                            icon: Icon(
                              _ytBlockedUsers.contains(acc.username.toLowerCase()) ? Icons.videocam_off_outlined : Icons.live_tv_rounded,
                              size: 14,
                              color: _ytBlockedUsers.contains(acc.username.toLowerCase()) ? AppColors.danger : AppColors.emerald,
                            ),
                            label: Text(
                              _ytBlockedUsers.contains(acc.username.toLowerCase()) ? 'YT: Blocked' : 'YT: Allowed',
                              style: TextStyle(
                                fontSize: 11,
                                color: _ytBlockedUsers.contains(acc.username.toLowerCase()) ? AppColors.danger : adaptiveHeading(context),
                              ),
                            ),
                          ),
                        OutlinedButton(
                          onPressed: () async {
                            final okConfirm = await showConfirmDialog(
                              context,
                              title: 'Archive Account?',
                              message: 'Archive "${acc.name}" (${acc.username})? Their login stops working immediately and the record is retained for audit.',
                              confirmLabel: 'Archive',
                              isDanger: true,
                            );
                            if (!okConfirm) return;
                            await SupabaseService.instance.deleteAccount(acc.id);
                            _load();
                          },
                          child: const Text('Archive', style: TextStyle(color: AppColors.danger)),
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

    if (widget.section == 'admin_matches') {
      return _sectionShell(
        'Matches',
        '${_matches.length} matches across all tournaments. Archive hides a fixture while retaining history.',
        _matches.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No matches scheduled yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : _matches
                .map((m) => Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                                  const SizedBox(height: 2),
                                  Text('${m.venue} • ${m.overs} Ov • ${m.status.replaceAll('_', ' ').toUpperCase()}', style: TextStyle(fontSize: 11, color: adaptiveMuted(context))),
                                ],
                              ),
                            ),
                            IconButton(
                              tooltip: 'Archive Match',
                              icon: const Icon(Icons.archive_outlined, size: 18, color: AppColors.danger),
                              onPressed: () async {
                                final okConfirm = await showConfirmDialog(
                                  context,
                                  title: 'Archive Match?',
                                  message: 'Archive "${m.teamAName} vs ${m.teamBName}"? It will be hidden from schedules but retained for audit.',
                                  confirmLabel: 'Archive',
                                  isDanger: true,
                                );
                                if (!okConfirm) return;
                                await SupabaseService.instance.deleteMatch(m.id);
                                _load();
                              },
                            ),
                          ],
                        ),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_organizers') {
      final organizers = visibleAccounts.where((a) => a.role == 'organizer').toList();
      return _sectionShell(
        'Organizers',
        '${organizers.length} organizer accounts. Ownership checks are enforced server-side.',
        organizers.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No organizer accounts yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : organizers
                .map((a) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.campaign_outlined, color: AppColors.emerald),
                        title: Text(a.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('${a.username} • ${a.status.toUpperCase()}', style: const TextStyle(fontSize: 11)),
                        trailing: IconButton(
                          tooltip: 'Archive Organizer',
                          icon: const Icon(Icons.archive_outlined, size: 18, color: AppColors.danger),
                          onPressed: () async {
                            final okConfirm = await showConfirmDialog(
                              context,
                              title: 'Archive Organizer?',
                              message: 'Archive "${a.name}" (${a.username})? Their login stops working immediately and the record is retained for audit.',
                              confirmLabel: 'Archive',
                              isDanger: true,
                            );
                            if (!okConfirm) return;
                            await SupabaseService.instance.deleteAccount(a.id);
                            _load();
                          },
                        ),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_teams') {
      return _sectionShell(
        'Teams',
        '${_teams.length} teams. Archived teams are excluded.',
        _teams.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No teams yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : _teams
                .map((t) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.groups_outlined, color: AppColors.emerald),
                        title: Text(t.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('${t.shortName} • ${t.city.isEmpty ? '—' : t.city} • ${t.matchesWon} wins', style: const TextStyle(fontSize: 11)),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_players') {
      return _sectionShell(
        'Players',
        '${_players.length} players. Archived players are excluded.',
        _players.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No players yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : _players
                .map((p) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.person_outline_rounded, color: AppColors.emerald),
                        title: Text(p.fullName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('${p.playingRole} • ${p.runs} runs • ${p.wickets} wickets', style: const TextStyle(fontSize: 11)),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_registrations') {
      return _sectionShell(
        'Registrations',
        '${_registrations.length} active registrations across tournaments.',
        _registrations.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No registrations yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : _registrations
                .map((r) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.assignment_outlined, color: AppColors.emerald),
                        title: Text(r.teamName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('${r.captainName} • ${r.status.toUpperCase()} • Paid ₹${r.amountPaid}', style: const TextStyle(fontSize: 11)),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_finance') {
      return _sectionShell(
        'Finance',
        '${_ledger.length} ledger entries and ${_registrationPaidCount()} paid registrations.',
        _ledger.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No ledger entries recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : _ledger
                .map((e) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.account_balance_wallet_outlined, color: AppColors.emerald),
                        title: Text('${e['title'] ?? e['description'] ?? e['label'] ?? 'Ledger Entry'}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('₹${e['amount'] ?? e['value'] ?? '0'}', style: const TextStyle(fontSize: 11)),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_reports') {
      return _sectionShell(
        'Reports',
        'Platform summary from live data.',
        [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Text(
                'Tournaments: ${_tournaments.length}\nMatches: ${_matches.length}\nTeams: ${_teams.length}\nPlayers: ${_players.length}\nRegistrations: ${_registrations.length}\nAccounts: ${visibleAccounts.length}\nAudit events loaded: ${_auditLogs.length}',
                style: const TextStyle(fontSize: 12, height: 1.6),
              ),
            ),
          ),
        ],
      );
    }

    if (widget.section == 'admin_alerts') {
      return _sectionShell(
        'Alerts',
        'Low-noise notifications: live scores use Supabase Realtime; no per-ball emails.',
        [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Text(
                'Email logs loaded: ${_emailLogs.length}\nRecent audit events: ${_auditLogs.length}\nDigest and quiet hours are user-controlled in Notification Preferences.',
                style: const TextStyle(fontSize: 12, height: 1.5),
              ),
            ),
          ),
        ],
      );
    }

    if (widget.section == 'admin_audit') {
      return _sectionShell(
        'Audit Log',
        '${_auditLogs.length} recent privileged actions audited.',
        _auditLogs.isEmpty
            ? const [Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No audit activity recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))]
            : _auditLogs
                .map((a) => Card(
                      margin: const EdgeInsets.only(bottom: 6),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.history_rounded, size: 18, color: AppColors.emerald),
                        title: Text(a['action']?.toString() ?? 'ACTION', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
                        subtitle: Text('${a['entity_type'] ?? ''} • ${a['entity_id'] ?? ''} • ${a['created_at'] ?? ''}', style: const TextStyle(fontSize: 10), maxLines: 1, overflow: TextOverflow.ellipsis),
                      ),
                    ))
                .toList(),
      );
    }

    if (widget.section == 'admin_settings') {
      return _sectionShell(
        'Platform Settings',
        'Shared configuration and broadcast connections.',
        [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('YouTube Broadcast Channel', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                  const SizedBox(height: 6),
                  Text(
                    _ytLoading
                        ? 'Checking connected YouTube channel...'
                        : _ytConnected
                            ? 'Connected: ${_ytChannelTitle.isNotEmpty ? _ytChannelTitle : 'Official YouTube Channel'}'
                            : 'Not connected. Connect the official channel so organizers and admins can go live.',
                    style: TextStyle(fontSize: 12, color: adaptiveMuted(context)),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ElevatedButton.icon(
                        onPressed: () => launchUrl(
                          Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/auth'),
                          mode: LaunchMode.externalApplication,
                        ),
                        icon: const Icon(Icons.link_rounded, size: 16),
                        label: Text(_ytConnected ? 'Switch YouTube Channel' : 'Connect YouTube Channel'),
                      ),
                      if (_ytConnected)
                        OutlinedButton(
                          onPressed: _ytLoading ? null : _disconnectYouTube,
                          child: const Text('Disconnect', style: TextStyle(color: AppColors.danger)),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Text(
                'Support email: ${SupabaseConfig.supportEmail}\nPublic site: ${SupabaseConfig.webBaseUrl}',
                style: const TextStyle(fontSize: 12, height: 1.5),
              ),
            ),
          ),
        ],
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
              trailing: Text('${visibleAccounts.length}', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: ListTile(
              title: const Text('Matches', style: TextStyle(fontWeight: FontWeight.w800)),
              trailing: Text('${_matches.length}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppColors.info)),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.live_tv_rounded, color: AppColors.danger, size: 20),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'YouTube Broadcast Channel (Admin)',
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Refresh Channel Status',
                        onPressed: _ytLoading ? null : _loadYouTubeStatus,
                        icon: const Icon(Icons.refresh_rounded, size: 18),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _ytLoading
                        ? 'Checking connected YouTube channel...'
                        : _ytConnected
                            ? 'Connected: ${_ytChannelTitle.isNotEmpty ? _ytChannelTitle : "Official YouTube Channel"}'
                            : 'Not connected. Connect your YouTube channel so Organizers & Admins can go live.',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: _ytConnected
                          ? (Theme.of(context).brightness == Brightness.dark ? const Color(0xFF6EE7B7) : AppColors.emeraldDark)
                          : Theme.of(context).textTheme.bodySmall?.color,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(backgroundColor: AppColors.emerald),
                        onPressed: () => launchUrl(
                          Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/auth'),
                          mode: LaunchMode.externalApplication,
                        ),
                        icon: const Icon(Icons.link_rounded, size: 16),
                        label: Text(_ytConnected ? 'Switch YouTube Channel' : 'Connect YouTube Channel'),
                      ),
                      if (_ytConnected)
                        OutlinedButton.icon(
                          onPressed: _ytLoading
                              ? null
                              : () async {
                                  final okConfirm = await showConfirmDialog(
                                    context,
                                    title: 'Disconnect YouTube Channel?',
                                    message: 'Organizers & Admins will not be able to Go Live until you reconnect a YouTube channel.',
                                    confirmLabel: 'Disconnect',
                                    isDanger: true,
                                  );
                                  if (okConfirm) _disconnectYouTube();
                                },
                          icon: const Icon(Icons.link_off_rounded, size: 16, color: AppColors.danger),
                          label: const Text('Disconnect', style: TextStyle(color: AppColors.danger)),
                        ),
                    ],
                  ),
                  if (_matches.any((m) => m.status == 'live' && (m.youtubeLiveUrl ?? '').isNotEmpty)) ...[
                    const SizedBox(height: 10),
                    const Divider(),
                    const Text('Active YouTube Live Streams', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    ..._matches
                        .where((m) => m.status == 'live' && (m.youtubeLiveUrl ?? '').isNotEmpty)
                        .map((m) => Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${m.teamAName} vs ${m.teamBName}',
                                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  OutlinedButton.icon(
                                    onPressed: () async {
                                      final okConfirm = await showConfirmDialog(
                                        context,
                                        title: 'Force Stop Live Stream?',
                                        message: 'Immediately end the YouTube Live broadcast for "${m.teamAName} vs ${m.teamBName}"?',
                                        confirmLabel: 'Force Stop',
                                        isDanger: true,
                                      );
                                      if (!okConfirm) return;
                                      await http.post(
                                        Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/stop'),
                                        headers: SupabaseService.instance.apiHeaders,
                                        body: jsonEncode({'matchId': m.id, 'stoppedBy': 'admin'}),
                                      );
                                      if (!context.mounted) return;
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(content: Text('Force stopped YouTube Live for ${m.teamAName} vs ${m.teamBName}')),
                                      );
                                      _load();
                                    },
                                    icon: const Icon(Icons.stop_circle_outlined, size: 14, color: AppColors.danger),
                                    label: const Text('Force Stop', style: TextStyle(fontSize: 11, color: AppColors.danger)),
                                  ),
                                ],
                              ),
                            )),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Email Delivery Logs',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
                ),
              ),
              OutlinedButton.icon(
                onPressed: () async {
                  final res = await SupabaseService.instance.sendTestEmail(AuthService.instance.user.username);
                  if (!context.mounted) return;
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(res.ok ? 'Test email sent to ${AuthService.instance.user.username}!' : (res.error ?? 'Failed')),
                    ),
                  );
                  _load();
                },
                icon: const Icon(Icons.mark_email_read_outlined, size: 15),
                label: const Text('Test Email', style: TextStyle(fontSize: 11)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (_emailLogs.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(14),
                child: Text('No email logs recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
              ),
            )
          else
            ..._emailLogs.take(10).map((log) {
              final ok = log['status']?.toString() == 'sent';
              return Card(
                margin: const EdgeInsets.only(bottom: 6),
                child: ListTile(
                  dense: true,
                  title: Text(log['subject']?.toString() ?? 'Email', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12), maxLines: 1, overflow: TextOverflow.ellipsis),
                  subtitle: Text('${log['recipient_email'] ?? ''} • ${log['provider_message_id'] ?? ''}', style: const TextStyle(fontSize: 10), maxLines: 1, overflow: TextOverflow.ellipsis),
                  trailing: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: ok ? AppColors.emeraldLight : const Color(0xFFFEE2E2),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      (log['status']?.toString() ?? 'sent').toUpperCase(),
                      style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: ok ? AppColors.emeraldDark : AppColors.danger),
                    ),
                  ),
                ),
              );
            }),
          const SizedBox(height: 16),
          Text(
            'Recent Platform Audit Logs',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
          ),
          const SizedBox(height: 8),
          if (_auditLogs.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(14),
                child: Text('No audit activity recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
              ),
            )
          else
            ..._auditLogs.take(8).map((a) => Card(
                  margin: const EdgeInsets.only(bottom: 6),
                  child: ListTile(
                    dense: true,
                    leading: const Icon(Icons.history_rounded, size: 18, color: AppColors.emerald),
                    title: Text(a['action']?.toString() ?? 'ACTION', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
                    subtitle: Text('${a['entity_type'] ?? ''} • ${a['entity_id'] ?? ''}', style: const TextStyle(fontSize: 10), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ),
                )),
        ],
      ),
    );
  }
}
