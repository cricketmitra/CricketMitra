import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/permissions.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import 'email_templates_screen.dart';
import 'notification_preferences_screen.dart';
import '../widgets/skeleton_loader.dart';

class AdminHubScreen extends StatefulWidget {
  final String section; // admin_overview | admin_tournaments | admin_users | admin_matches
  final void Function(MatchModel match)? onOpenScorerMatch;
  final void Function(String route, {AppSection? section})? onOpenRoute;

  const AdminHubScreen({super.key, required this.section, this.onOpenScorerMatch, this.onOpenRoute});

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
  Set<String> _ytAllowedUsers = {};
  String _playerSearch = '';
  String _userRoleFilter = 'all';
  bool _includeArchivedTournaments = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant AdminHubScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.section != widget.section) {
      _load();
    }
  }

  Future<void> _load() async {
    setState(() => _loading = _tournaments.isEmpty && _matches.isEmpty);
    final res = await Future.wait([
      SupabaseService.instance.fetchTournaments(includeDrafts: true, includeArchived: _includeArchivedTournaments),
      SupabaseService.instance.fetchManagedAccounts(),
      SupabaseService.instance.fetchMatches(),
      SupabaseService.instance.fetchEmailLogs(),
      SupabaseService.instance.fetchAuditLogs(),
      SupabaseService.instance.fetchRegistrations(),
      SupabaseService.instance.fetchTeams(),
      SupabaseService.instance.fetchPlayers(includeArchived: true),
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
    if (widget.section == 'admin_settings' ||
        widget.section == 'admin_overview' ||
        widget.section == 'admin_users' ||
        widget.section == 'admin_organizers') {
      _loadYouTubeStatus();
    }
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
        final list = pData['allowed'];
        if (mounted && list is List) {
          setState(() {
            _ytAllowedUsers = list.map((e) => e.toString().toLowerCase()).toSet();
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

  Future<void> _openAdminSeriesAwardsDialog(TournamentModel t) async {
    final tMatches = _matches.where((m) => m.tournamentId == t.id).toList();
    if (tMatches.isEmpty) {
      _snack('No matches found in ${t.name} to compute series awards.');
      return;
    }
    final res = await SupabaseService.instance.computeSeriesAwards(
      matchId: tMatches.first.id,
      tournamentId: t.id,
    );
    if (!mounted) return;
    if (res['ok'] != true) {
      _snack(res['error']?.toString() ?? 'Could not compute series awards.');
      return;
    }
    final data = res['data'] is Map ? res['data'] as Map : const {};
    final shortlist = (data['shortlist'] is List ? data['shortlist'] as List : const [])
        .whereType<Map>()
        .toList();
    final catsMap = data['categories'] is Map ? Map<String, dynamic>.from(data['categories'] as Map) : <String, dynamic>{};
    String category = 'player_of_series';
    List<Map<String, dynamic>> shortlistFor(String cat) {
      final rawCat = catsMap[cat];
      final list = rawCat is List
          ? rawCat
          : (rawCat is Map && rawCat['shortlist'] is List ? rawCat['shortlist'] as List : (data['shortlist'] is List ? data['shortlist'] as List : const []));
      return list.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }
    var activeShortlist = shortlistFor(category);
    if (activeShortlist.isEmpty) activeShortlist = shortlist.map((e) => Map<String, dynamic>.from(e)).toList();
    String selectedId = activeShortlist.isNotEmpty
        ? (activeShortlist.first['playerId'] ?? activeShortlist.first['player_id'] ?? '').toString()
        : '';
    final reasonCtrl = TextEditingController();
    bool busy = false;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setD) => AlertDialog(
          title: Text('Confirm Series Award • ${t.name}', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: SizedBox(
            width: 360,
            child: activeShortlist.isEmpty
                ? const Text('No player statistics recorded yet.')
                : SingleChildScrollView(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        DropdownButtonFormField<String>(
                          value: category,
                          decoration: const InputDecoration(labelText: 'Award Category', border: OutlineInputBorder(), isDense: true),
                          items: const [
                            DropdownMenuItem(value: 'player_of_series', child: Text('Man of the Series')),
                            DropdownMenuItem(value: 'best_batter', child: Text('Best Batter (Orange Cap)')),
                            DropdownMenuItem(value: 'best_bowler', child: Text('Best Bowler (Purple Cap)')),
                            DropdownMenuItem(value: 'best_allrounder', child: Text('Best All-Rounder')),
                          ],
                          onChanged: (v) => setD(() {
                            category = v ?? 'player_of_series';
                            final nextList = shortlistFor(category);
                            activeShortlist = nextList.isNotEmpty ? nextList : shortlist.map((e) => Map<String, dynamic>.from(e)).toList();
                            selectedId = activeShortlist.isNotEmpty
                                ? (activeShortlist.first['playerId'] ?? activeShortlist.first['player_id'] ?? '').toString()
                                : '';
                          }),
                        ),
                        const SizedBox(height: 10),
                        ...activeShortlist.take(5).map((entry) {
                          final pid = (entry['playerId'] ?? entry['player_id'] ?? '').toString();
                          final name = (entry['playerName'] ?? entry['player_name'] ?? 'Player').toString();
                          final pts = entry['score'] ?? entry['points'] ?? 0;
                          final summary = (entry['summary'] ?? '').toString();
                          return RadioListTile<String>(
                            dense: true,
                            value: pid,
                            groupValue: selectedId,
                            onChanged: pid.isNotEmpty ? (v) => setD(() => selectedId = v ?? '') : null,
                            title: Text('$name ($pts pts)', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                            subtitle: Text(summary, style: const TextStyle(fontSize: 11)),
                          );
                        }),
                        const SizedBox(height: 8),
                        TextField(
                          controller: reasonCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Confirmation Note',
                            border: OutlineInputBorder(),
                            isDense: true,
                          ),
                        ),
                      ],
                    ),
                  ),
          ),
          actions: [
            TextButton(onPressed: busy ? null : () => Navigator.pop(ctx), child: const Text('Close')),
            if (activeShortlist.isNotEmpty && selectedId.isNotEmpty)
              ElevatedButton(
                onPressed: busy
                    ? null
                    : () async {
                        setD(() => busy = true);
                        final picked = activeShortlist.firstWhere(
                          (e) => (e['playerId'] ?? e['player_id'] ?? '').toString() == selectedId,
                          orElse: () => activeShortlist.first,
                        );
                        final saveRes = await SupabaseService.instance.confirmSeriesAward(
                          matchId: tMatches.first.id,
                          category: category,
                          playerId: selectedId,
                          summary: '${picked['playerName'] ?? picked['player_name'] ?? ''} • ${picked['summary'] ?? ''}',
                          stats: Map<String, dynamic>.from(picked),
                          shortlist: activeShortlist.map((e) => Map<String, dynamic>.from(e)).toList(),
                          reason: reasonCtrl.text.trim().isNotEmpty ? reasonCtrl.text.trim() : 'Confirmed from tournament rankings',
                        );
                        if (!mounted) return;
                        Navigator.pop(ctx);
                        _snack(saveRes['ok'] == true
                            ? 'Series award confirmed & published!'
                            : (saveRes['error']?.toString() ?? 'Confirmation failed (tournament must be completed).'));
                      },
                child: const Text('Confirm Award'),
              ),
          ],
        ),
      ),
    );
    reasonCtrl.dispose();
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
    String? bannerUrl = t.bannerUrl;
    bool uploadingBanner = false;

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Admin Edit Tournament', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (bannerUrl != null && bannerUrl!.isNotEmpty)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: Image.network(bannerUrl!, height: 96, width: double.infinity, fit: BoxFit.cover),
                  ),
                const SizedBox(height: 6),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: uploadingBanner
                        ? null
                        : () async {
                            final picked = await ImagePicker().pickImage(
                              source: ImageSource.gallery,
                              imageQuality: 80,
                              maxWidth: 1600,
                            );
                            if (picked == null) return;
                            setDlg(() => uploadingBanner = true);
                            final bytes = await picked.readAsBytes();
                            final up = await SupabaseService.instance.uploadImage(
                              fileName: 'banner_${DateTime.now().millisecondsSinceEpoch}.jpg',
                              base64Data: base64Encode(bytes),
                              folder: 'tournaments',
                            );
                            if (!ctx.mounted) return;
                            setDlg(() {
                              uploadingBanner = false;
                              if (up.ok && up.data != null) bannerUrl = up.data;
                            });
                            if (!up.ok) _snack(up.error ?? 'Banner upload failed');
                          },
                    icon: Icon(uploadingBanner ? Icons.hourglass_top : Icons.add_photo_alternate_outlined, size: 16),
                    label: Text(uploadingBanner
                        ? 'Uploading Banner...'
                        : (bannerUrl != null && bannerUrl!.isNotEmpty ? 'Change Tournament Banner' : 'Add Tournament Banner')),
                  ),
                ),
                const SizedBox(height: 8),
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
                  if (bannerUrl != null && bannerUrl!.isNotEmpty) 'banner_url': bannerUrl,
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

  void _snack(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _adminSetTournamentStatus(
    TournamentModel t,
    String status,
    String label,
  ) async {
    if (status == 'suspended') {
      final ok = await showConfirmDialog(
        context,
        title: 'Pause Tournament?',
        message: 'Pause "${t.name}"? It will be hidden from public discovery until resumed.',
        confirmLabel: 'Pause',
      );
      if (!ok || !mounted) return;
    }
    final res = await SupabaseService.instance.setTournamentStatus(t.id, status);
    if (!mounted) return;
    _snack(res.ok ? '$label applied' : (res.error ?? '$label failed'));
    if (res.ok) _load();
  }

  Future<void> _restoreTournament(TournamentModel t) async {
    final done = await SupabaseService.instance.restoreTournament(t.id);
    if (!mounted) return;
    _snack(done ? 'Tournament restored' : 'Restore failed');
    if (done) _load();
  }

  Future<void> _assignOwnerDialog(TournamentModel t) async {
    final available = _accounts
        .where((a) =>
            ['organizer', 'admin'].contains(a.role.toLowerCase()) &&
            a.status == 'active' &&
            a.id != t.ownerAccountId)
        .toList();
    if (available.isEmpty) {
      _snack('No other active organizer account is available.');
      return;
    }
    String selectedId = available.first.id;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Assign Tournament Owner', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Transfer "${t.name}" to a verified active account. This action is audited.', style: const TextStyle(fontSize: 12)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: selectedId,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'New owner account'),
                items: available
                    .map((a) => DropdownMenuItem(
                          value: a.id,
                          child: Text('${a.name} (${a.role}) • ${a.username}', overflow: TextOverflow.ellipsis),
                        ))
                    .toList(),
                onChanged: (v) {
                  if (v != null) setDlg(() => selectedId = v);
                },
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Assign Owner')),
          ],
        ),
      ),
    );
    if (confirmed != true || !mounted) return;
    final res = await SupabaseService.instance.assignTournamentOwner(t.id, selectedId);
    if (!mounted) return;
    _snack(res.ok ? 'Tournament ownership transferred' : (res.error ?? 'Assignment failed'));
    if (res.ok) _load();
  }

  Future<void> _openAccountDialog({
    ManagedAccountModel? existing,
    String defaultRole = 'organizer',
  }) async {
    final nameCtrl = TextEditingController(text: existing?.name ?? '');
    final usernameCtrl = TextEditingController(text: existing?.username ?? '');
    final phoneCtrl = TextEditingController(text: existing?.phone ?? '');
    final tournamentCtrl = TextEditingController(text: existing?.tournamentName ?? 'CricketMitra');
    final assignedMatchCtrl = TextEditingController(text: existing?.assignedMatch ?? '');
    final passwordCtrl = TextEditingController();
    const roles = ['organizer', 'team_manager', 'scorer', 'player'];
    const statuses = ['active', 'disabled', 'suspended'];
    String selectedRole = existing != null && roles.contains(existing.role) ? existing.role : defaultRole;
    String selectedStatus = existing != null && statuses.contains(existing.status) ? existing.status : 'active';
    bool saving = false;

    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (ctx) => StatefulBuilder(
          builder: (ctx2, setD) => Scaffold(
            appBar: AppBar(
              title: Text(
                existing == null ? 'Add User Account' : 'Edit User Account',
                style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
              ),
            ),
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextField(
                          controller: nameCtrl,
                          decoration: const InputDecoration(labelText: 'Full Name *', hintText: 'Enter full name'),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: usernameCtrl,
                          keyboardType: TextInputType.emailAddress,
                          decoration: const InputDecoration(
                            labelText: 'Email / Username *',
                            hintText: 'user@example.com',
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: phoneCtrl,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(labelText: 'Phone Number', hintText: '10-digit mobile number'),
                        ),
                        const SizedBox(height: 10),
                        DropdownButtonFormField<String>(
                          value: selectedRole,
                          decoration: const InputDecoration(labelText: 'Role *'),
                          items: const [
                            DropdownMenuItem(value: 'organizer', child: Text('Organizer')),
                            DropdownMenuItem(value: 'team_manager', child: Text('Captain / Team Manager')),
                            DropdownMenuItem(value: 'scorer', child: Text('Scorer')),
                            DropdownMenuItem(value: 'player', child: Text('Player')),
                          ],
                          onChanged: (v) {
                            if (v != null) setD(() => selectedRole = v);
                          },
                        ),
                        if (existing != null) ...[
                          const SizedBox(height: 10),
                          DropdownButtonFormField<String>(
                            value: selectedStatus,
                            decoration: const InputDecoration(labelText: 'Status'),
                            items: const [
                              DropdownMenuItem(value: 'active', child: Text('Active')),
                              DropdownMenuItem(value: 'disabled', child: Text('Disabled')),
                              DropdownMenuItem(value: 'suspended', child: Text('Suspended')),
                            ],
                            onChanged: (v) {
                              if (v != null) setD(() => selectedStatus = v);
                            },
                          ),
                        ],
                        const SizedBox(height: 10),
                        TextField(
                          controller: tournamentCtrl,
                          decoration: const InputDecoration(labelText: 'Tournament Name (Optional)'),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: assignedMatchCtrl,
                          decoration: const InputDecoration(labelText: 'Assigned Match / Label (Optional)'),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: passwordCtrl,
                          obscureText: true,
                          decoration: InputDecoration(
                            labelText: existing == null ? 'Password * (min 8 chars)' : 'New Password (optional)',
                            hintText: 'Min 8 characters',
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: saving
                              ? null
                              : () async {
                                  final name = nameCtrl.text.trim();
                                  final username = usernameCtrl.text.trim().toLowerCase();
                                  final pass = passwordCtrl.text;
                                  if (name.isEmpty || username.isEmpty) {
                                    _snack('Name and Email/Username are required.');
                                    return;
                                  }
                                  if (existing == null && pass.length < 8) {
                                    _snack('Password must be at least 8 characters.');
                                    return;
                                  }
                                  if (existing != null && pass.isNotEmpty && pass.length < 8) {
                                    _snack('New password must be at least 8 characters.');
                                    return;
                                  }
                                  setD(() => saving = true);
                                  final res = existing == null
                                      ? await SupabaseService.instance.createManagedAccount(
                                          name: name,
                                          username: username,
                                          password: pass,
                                          role: selectedRole,
                                          phone: phoneCtrl.text.trim(),
                                          tournamentName: tournamentCtrl.text.trim(),
                                          assignedMatch: assignedMatchCtrl.text.trim(),
                                        )
                                      : await SupabaseService.instance.updateAccountDetails(existing.id, {
                                          'name': name,
                                          'username': username,
                                          'phone': phoneCtrl.text.trim(),
                                          'role': selectedRole,
                                          'status': selectedStatus,
                                          'tournamentName': tournamentCtrl.text.trim(),
                                          'assignedMatch': assignedMatchCtrl.text.trim(),
                                          if (pass.isNotEmpty) 'newPassword': pass,
                                        });
                                  if (!ctx.mounted) return;
                                  if (res.ok) {
                                    Navigator.pop(ctx);
                                    _snack(existing == null ? 'User account created.' : 'User account updated.');
                                    _load();
                                  } else {
                                    setD(() => saving = false);
                                    _snack(res.error ?? 'Could not save user account.');
                                  }
                                },
                          child: Text(saving ? 'Saving...' : (existing == null ? 'Create Account' : 'Save Changes')),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openPlayerDialog({PlayerModel? existing}) async {
    final nameCtrl = TextEditingController(text: existing?.fullName ?? '');
    final cityCtrl = TextEditingController(text: existing?.city ?? '');
    final phoneCtrl = TextEditingController(text: existing?.phone ?? '');
    final String role = existing?.playingRole.isNotEmpty == true ? existing!.playingRole : 'Player';
    final String batStyle = existing?.battingStyle.isNotEmpty == true ? existing!.battingStyle : 'Right-Handed';
    final String bowlStyle = existing?.bowlingStyle.isNotEmpty == true ? existing!.bowlingStyle : 'None';
    String status = existing != null && ['active', 'inactive'].contains(existing.status) ? existing.status : 'active';
    bool saving = false;

    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (ctx) => StatefulBuilder(
          builder: (ctx2, setD) => Scaffold(
            appBar: AppBar(
              title: Text(
                existing == null ? 'Add Player' : 'Edit Player',
                style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
              ),
            ),
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        TextField(
                          controller: nameCtrl,
                          textCapitalization: TextCapitalization.characters,
                          inputFormatters: [
                            TextInputFormatter.withFunction(
                              (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
                            ),
                          ],
                          decoration: const InputDecoration(labelText: 'Full Name *', hintText: 'ENTER PLAYER NAME'),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: cityCtrl,
                          textCapitalization: TextCapitalization.characters,
                          inputFormatters: [
                            TextInputFormatter.withFunction(
                              (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
                            ),
                          ],
                          decoration: const InputDecoration(labelText: 'City / Locality', hintText: 'ENTER CITY OR GROUND'),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: phoneCtrl,
                          keyboardType: TextInputType.phone,
                          decoration: const InputDecoration(labelText: 'Phone Number', hintText: '10-digit mobile number'),
                        ),
                        const SizedBox(height: 10),
                        DropdownButtonFormField<String>(
                          value: status,
                          decoration: const InputDecoration(labelText: 'Status'),
                          items: const [
                            DropdownMenuItem(value: 'active', child: Text('Active')),
                            DropdownMenuItem(value: 'inactive', child: Text('Inactive')),
                          ],
                          onChanged: (v) {
                            if (v != null) setD(() => status = v);
                          },
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: saving
                              ? null
                              : () async {
                                  final fullName = nameCtrl.text.trim().toUpperCase();
                                  final cleanCity = cityCtrl.text.trim().toUpperCase();
                                  if (fullName.isEmpty) {
                                    _snack('Player name is required.');
                                    return;
                                  }
                                  setD(() => saving = true);
                                  final res = existing == null
                                      ? await SupabaseService.instance.createPlayer(
                                          fullName: fullName,
                                          playingRole: role,
                                          battingStyle: batStyle,
                                          bowlingStyle: bowlStyle,
                                          city: cleanCity,
                                          phone: phoneCtrl.text.trim(),
                                          status: status,
                                        )
                                      : await SupabaseService.instance.updatePlayer(existing.id, {
                                          'full_name': fullName,
                                          'playing_role': role,
                                          'batting_style': batStyle,
                                          'bowling_style': bowlStyle,
                                          'city': cleanCity,
                                          'phone': phoneCtrl.text.trim(),
                                          'status': status,
                                        });
                                  if (!ctx.mounted) return;
                                  if (res.ok) {
                                    Navigator.pop(ctx);
                                    _snack(existing == null ? 'Player added.' : 'Player updated.');
                                    _load();
                                  } else {
                                    setD(() => saving = false);
                                    _snack(res.error ?? 'Could not save player.');
                                  }
                                },
                          child: Text(saving ? 'Saving...' : (existing == null ? 'Add Player' : 'Save Changes')),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openPlayerLifetime(PlayerModel p) async {
    final res = await SupabaseService.instance.fetchPlayerLifetime(p.id);
    if (!mounted) return;
    if (!res.ok || res.data == null) {
      _snack(res.error ?? 'Could not load lifetime record.');
      return;
    }
    final data = res.data!;
    final playerMap = data['player'] is Map<String, dynamic> ? data['player'] as Map<String, dynamic> : <String, dynamic>{};
    final lifetime = data['lifetime'] is Map<String, dynamic> ? data['lifetime'] as Map<String, dynamic> : <String, dynamic>{};
    final refs = data['references'] is Map<String, dynamic> ? data['references'] as Map<String, dynamic> : <String, dynamic>{};
    final archived = playerMap['archivedAt'] != null;
    final status = (playerMap['status'] ?? p.status).toString();
    String stat(String key) => (lifetime[key] ?? 0).toString();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(16, 4, 16, 16 + MediaQuery.of(ctx).viewInsets.bottom),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(p.fullName, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
              const SizedBox(height: 2),
              Text(
                '${archived ? 'ARCHIVED' : status.toUpperCase()} • Tournament record',
                style: const TextStyle(fontSize: 12),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _statChip('Matches', stat('matches')),
                  _statChip('Innings', stat('innings')),
                  _statChip('Runs', stat('runs')),
                  _statChip('Highest Score', stat('highestScore')),
                  _statChip('Batting Avg', stat('battingAverage')),
                  _statChip('Strike Rate', stat('strikeRate')),
                  _statChip('4s', stat('fours')),
                  _statChip('6s', stat('sixes')),
                  _statChip('Wickets', stat('wickets')),
                  _statChip('Overs Bowled', stat('oversBowled')),
                  _statChip('Best Bowling', stat('bestBowling')),
                  _statChip('Catches', stat('catches')),
                  _statChip('Run Outs', stat('runOuts')),
                  _statChip('Stumpings', stat('stumpings')),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                'Protected historical links: ${refs['matchStats'] ?? 0} match stats, ${refs['ballEvents'] ?? 0} ball events, ${refs['teamLinks'] ?? 0} squads, ${refs['registrations'] ?? 0} registrations.',
                style: TextStyle(fontSize: 11, color: adaptiveMuted(ctx)),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: () {
                      Navigator.pop(ctx);
                      _openPlayerDialog(existing: p);
                    },
                    icon: const Icon(Icons.edit_outlined, size: 15),
                    label: const Text('Edit Details'),
                  ),
                  if (archived)
                    ElevatedButton(
                      onPressed: () {
                        Navigator.pop(ctx);
                        _runPlayerAction('restore', p, 'Restore', 'Restore ${p.fullName} to active player records?');
                      },
                      child: const Text('Restore'),
                    )
                  else
                    OutlinedButton(
                      onPressed: () {
                        Navigator.pop(ctx);
                        _runPlayerAction(
                          status == 'active' ? 'deactivate' : 'activate',
                          p,
                          status == 'active' ? 'Deactivate' : 'Activate',
                          status == 'active'
                              ? 'Deactivate ${p.fullName}? The record and stats are preserved.'
                              : 'Activate ${p.fullName} again?',
                        );
                      },
                      child: Text(status == 'active' ? 'Deactivate' : 'Activate'),
                    ),
                  if (!archived)
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                      onPressed: () {
                        Navigator.pop(ctx);
                        _runPlayerAction('archive', p, 'Archive', 'Archive ${p.fullName}? Lifetime history stays preserved and can be restored.');
                      },
                      child: const Text('Archive'),
                    ),
                  OutlinedButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      _mergePlayerDialog(p);
                    },
                    child: const Text('Merge Duplicate'),
                  ),
                  OutlinedButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      _runPlayerAction(
                        'anonymize',
                        p,
                        'Anonymize',
                        'Anonymize ${p.fullName}? Personal details are removed while aggregate historical stats stay preserved.',
                        danger: true,
                      );
                    },
                    child: const Text('Anonymize'),
                  ),
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                    onPressed: () {
                      Navigator.pop(ctx);
                      _runPlayerAction(
                        'delete_permanent',
                        p,
                        'Permanent Delete',
                        'Permanently delete ${p.fullName}? This is blocked if any match stats, squads, history, ball events or registrations reference the player.',
                        danger: true,
                      );
                    },
                    child: const Text('Permanent Delete'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statChip(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(label, style: const TextStyle(fontSize: 10, color: AppColors.textMuted, fontWeight: FontWeight.w700)),
          Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
        ],
      ),
    );
  }

  Future<void> _runPlayerAction(
    String action,
    PlayerModel p,
    String label,
    String confirmMessage, {
    bool danger = false,
    Map<String, dynamic> extra = const {},
  }) async {
    final ok = action == 'delete_permanent'
        ? await showDoubleConfirmDeleteDialog(
            context,
            title: '$label Player?',
            message: confirmMessage,
            itemLabel: 'player "${p.fullName}"',
          )
        : await showConfirmDialog(
            context,
            title: '$label Player?',
            message: confirmMessage,
            confirmLabel: label,
            isDanger: danger,
          );
    if (!ok || !mounted) return;
    final res = await SupabaseService.instance.managePlayer(action, p.id, extra: extra);
    if (!mounted) return;
    _snack(res.ok ? '$label completed' : (res.error ?? '$label failed'));
    if (res.ok) _load();
  }

  Future<void> _mergePlayerDialog(PlayerModel p) async {
    final targets = _players
        .where((other) => other.id != p.id && (other.mergedIntoPlayerId ?? '').isEmpty && (other.archivedAt ?? '').isEmpty)
        .toList();
    if (targets.isEmpty) {
      _snack('No other active player is available to merge into.');
      return;
    }
    String selectedId = targets.first.id;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          title: const Text('Merge Duplicate Player', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Merge "${p.fullName}" into the surviving player. Stats are combined, squads/history move over, and the source record is archived with an audit trail.', style: const TextStyle(fontSize: 12)),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: selectedId,
                isExpanded: true,
                decoration: const InputDecoration(labelText: 'Surviving player'),
                items: targets
                    .map((t) => DropdownMenuItem(
                          value: t.id,
                          child: Text('${t.fullName} • ${t.playingRole}', overflow: TextOverflow.ellipsis),
                        ))
                    .toList(),
                onChanged: (v) {
                  if (v != null) setDlg(() => selectedId = v);
                },
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Merge')),
          ],
        ),
      ),
    );
    if (confirmed != true || !mounted) return;
    final res = await SupabaseService.instance.managePlayer(
      'merge',
      p.id,
      extra: {'sourceId': p.id, 'targetId': selectedId, 'reason': 'admin_duplicate_merge'},
    );
    if (!mounted) return;
    _snack(res.ok ? 'Duplicate player merged' : (res.error ?? 'Merge failed'));
    if (res.ok) _load();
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
          itemCount: _tournaments.length + 1,
          itemBuilder: (_, i) {
            if (i == 0) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        '${_tournaments.length} tournaments • full admin control',
                        style: TextStyle(fontSize: 12, color: adaptiveMuted(context)),
                      ),
                    ),
                    TextButton.icon(
                      onPressed: () {
                        setState(() => _includeArchivedTournaments = !_includeArchivedTournaments);
                        _load();
                      },
                      icon: Icon(_includeArchivedTournaments ? Icons.visibility_off_outlined : Icons.visibility_outlined, size: 16),
                      label: Text(_includeArchivedTournaments ? 'Hide archived' : 'Show archived'),
                    ),
                  ],
                ),
              );
            }
            final t = _tournaments[i - 1];
            final account = _accounts.where((a) => a.id == t.ownerAccountId).firstOrNull;
            final ownerLabel = account != null
                ? '${account.name} (${account.username})'
                : (t.ownerAccountId ?? 'No verified owner');
            final isArchived = (t.archivedAt ?? '').isNotEmpty;
            return Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            t.name,
                            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15, color: adaptiveHeading(context)),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: isArchived ? adaptiveDangerBg(context) : adaptiveEmeraldBg(context),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            isArchived ? 'ARCHIVED' : t.status.toUpperCase(),
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w900,
                              color: isArchived ? adaptiveDangerFg(context) : adaptiveEmeraldFg(context),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text('${t.venueName} • ${t.overs} Ov', style: TextStyle(fontSize: 11, color: adaptiveMuted(context))),
                    const SizedBox(height: 2),
                    Text(
                      'Owner: $ownerLabel',
                      style: TextStyle(fontSize: 11, color: adaptiveMuted(context)),
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (t.ownerReviewRequired || t.ownerAccountId == null) ...[
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                        decoration: BoxDecoration(
                          color: adaptiveWarningBg(context),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: const Color(0xFFF59E0B)),
                        ),
                        child: Text(
                          'Ownership review required — assign a verified organizer',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: adaptiveWarningFg(context)),
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        if (isArchived)
                          ElevatedButton.icon(
                            onPressed: () => _restoreTournament(t),
                            icon: const Icon(Icons.restore_rounded, size: 16),
                            label: const Text('Restore'),
                          )
                        else if (!t.isApprovedPublic)
                          ElevatedButton.icon(
                            onPressed: () => _adminSetTournamentStatus(t, 'registration_open', 'Approve & Publish'),
                            icon: const Icon(Icons.publish_rounded, size: 16),
                            label: const Text('Approve'),
                          )
                        else if (t.status == 'suspended' || t.status == 'postponed')
                          ElevatedButton.icon(
                            onPressed: () => _adminSetTournamentStatus(t, 'published', 'Publish'),
                            icon: const Icon(Icons.play_arrow_rounded, size: 16),
                            label: const Text('Publish'),
                          )
                        else
                          OutlinedButton.icon(
                            onPressed: () => _openAdminEditTournament(t),
                            icon: const Icon(Icons.edit_outlined, size: 16),
                            label: const Text('Edit'),
                          ),
                        const Spacer(),
                        PopupMenuButton<String>(
                          tooltip: 'More tournament controls',
                          onSelected: (value) async {
                            if (value == 'edit') {
                              _openAdminEditTournament(t);
                            } else if (value == 'awards') {
                              _openAdminSeriesAwardsDialog(t);
                            } else if (value == 'publish') {
                              _adminSetTournamentStatus(t, 'registration_open', 'Approve & Publish');
                            } else if (value == 'pause') {
                              _adminSetTournamentStatus(t, 'suspended', 'Pause');
                            } else if (value == 'archive') {
                              final ok = await showConfirmDialog(
                                context,
                                title: 'Archive Tournament?',
                                message: 'Archive "${t.name}"? It can be restored later and all results stay intact.',
                                confirmLabel: 'Archive',
                                isDanger: true,
                              );
                              if (!ok || !mounted) return;
                              final done = await SupabaseService.instance.deleteTournament(t.id);
                              if (!mounted) return;
                              _snack(done ? 'Tournament archived' : 'Archive failed');
                              if (done) _load();
                            } else if (value == 'delete_permanent') {
                              final ok = await showDoubleConfirmDeleteDialog(
                                context,
                                title: 'Delete Tournament Permanently?',
                                message: 'Permanently delete "${t.name}"? This cannot be undone. Tournaments with linked matches/registrations must be cleared or archived first.',
                                itemLabel: 'tournament "${t.name}"',
                              );
                              if (!ok || !mounted) return;
                              final res = await SupabaseService.instance.permanentDeleteTournament(t.id);
                              if (!mounted) return;
                              _snack(res.ok ? 'Tournament permanently deleted' : (res.error ?? 'Delete failed'));
                              if (res.ok) _load();
                            } else if (value == 'restore') {
                              _restoreTournament(t);
                            } else if (value == 'owner') {
                              _assignOwnerDialog(t);
                            }
                          },
                          itemBuilder: (_) => [
                            if (!isArchived) const PopupMenuItem(value: 'edit', child: Text('Edit tournament')),
                            const PopupMenuItem(value: 'awards', child: Text('Series awards & honors')),
                            if (!isArchived) const PopupMenuItem(value: 'publish', child: Text('Publish / resume')),
                            if (!isArchived) const PopupMenuItem(value: 'pause', child: Text('Pause / suspend')),
                            const PopupMenuItem(value: 'owner', child: Text('Assign / transfer owner')),
                            if (!isArchived)
                              const PopupMenuItem(
                                value: 'archive',
                                child: Text('Archive', style: TextStyle(color: AppColors.danger)),
                              ),
                            const PopupMenuItem(
                              value: 'delete_permanent',
                              child: Text('Delete permanently', style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800)),
                            ),
                            if (isArchived)
                              const PopupMenuItem(value: 'restore', child: Text('Restore from archive')),
                          ],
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
      final filteredUsers = _userRoleFilter == 'all'
          ? visibleAccounts
          : visibleAccounts.where((a) => a.role == _userRoleFilter).toList();
      final roleTabs = <MapEntry<String, String>>[
        MapEntry('all', 'All (${visibleAccounts.length})'),
        MapEntry('organizer', 'Organizers (${visibleAccounts.where((a) => a.role == 'organizer').length})'),
        MapEntry('scorer', 'Scorers (${visibleAccounts.where((a) => a.role == 'scorer').length})'),
        MapEntry('team_manager', 'Captains (${visibleAccounts.where((a) => a.role == 'team_manager').length})'),
        MapEntry('admin', 'Admins (${visibleAccounts.where((a) => a.role == 'admin').length})'),
        MapEntry('player', 'Players (${visibleAccounts.where((a) => a.role == 'player').length})'),
      ];
      return RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Align(
              alignment: Alignment.centerLeft,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: ElevatedButton.icon(
                  onPressed: () => _openAccountDialog(defaultRole: _userRoleFilter == 'all' ? 'organizer' : _userRoleFilter),
                  icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
                  label: const Text('Add User'),
                ),
              ),
            ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: roleTabs.map((tab) {
                  final selected = _userRoleFilter == tab.key;
                  return Padding(
                    padding: const EdgeInsets.only(right: 8, bottom: 12),
                    child: ChoiceChip(
                      label: Text(tab.value, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                      selected: selected,
                      onSelected: (_) => setState(() => _userRoleFilter = tab.key),
                    ),
                  );
                }).toList(),
              ),
            ),
            if (filteredUsers.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 32),
                child: Center(
                  child: Text(
                    'No users found in this role.',
                    style: TextStyle(fontSize: 13, color: adaptiveMuted(context)),
                  ),
                ),
              ),
            ...filteredUsers.map((acc) {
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
                        OutlinedButton.icon(
                          onPressed: () => _openAccountDialog(existing: acc),
                          icon: const Icon(Icons.edit_outlined, size: 15),
                          label: const Text('Edit', style: TextStyle(fontSize: 11)),
                        ),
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
                        if (acc.role == 'organizer')
                          OutlinedButton.icon(
                            onPressed: () async {
                              final uname = acc.username.toLowerCase();
                              final currentlyAllowed = _ytAllowedUsers.contains(uname);
                              final nextAllowed = !currentlyAllowed;
                              final resp = await http.post(
                                Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/permissions'),
                                headers: SupabaseService.instance.apiHeaders,
                                body: jsonEncode({'username': uname, 'allowed': nextAllowed}),
                              );
                              if (!mounted) return;
                              if (resp.statusCode >= 300) {
                                String err = 'Could not update YouTube permission.';
                                try {
                                  final j = jsonDecode(resp.body);
                                  if (j['error'] != null) err = j['error'].toString();
                                } catch (_) {}
                                ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
                                return;
                              }
                              setState(() {
                                if (nextAllowed) {
                                  _ytAllowedUsers.add(uname);
                                } else {
                                  _ytAllowedUsers.remove(uname);
                                }
                              });
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text('${acc.name}: YouTube Live ${nextAllowed ? "Allowed" : "Disabled"}')),
                              );
                            },
                            icon: Icon(
                              _ytAllowedUsers.contains(acc.username.toLowerCase()) ? Icons.live_tv_rounded : Icons.videocam_off_outlined,
                              size: 14,
                              color: _ytAllowedUsers.contains(acc.username.toLowerCase()) ? AppColors.emerald : AppColors.danger,
                            ),
                            label: Text(
                              _ytAllowedUsers.contains(acc.username.toLowerCase()) ? 'YT: Allowed' : 'YT: Off',
                              style: TextStyle(
                                fontSize: 11,
                                color: _ytAllowedUsers.contains(acc.username.toLowerCase()) ? adaptiveHeading(context) : AppColors.danger,
                              ),
                            ),
                          ),
                        OutlinedButton.icon(
                          onPressed: () async {
                            final passCtrl = TextEditingController();
                            final newPass = await showDialog<String>(
                              context: context,
                              builder: (ctx) => AlertDialog(
                                title: Text('Change Password: ${acc.name}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                                content: TextField(
                                  controller: passCtrl,
                                  obscureText: true,
                                  decoration: const InputDecoration(labelText: 'New Password (min 8 chars)'),
                                ),
                                actions: [
                                  TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
                                  ElevatedButton(
                                    onPressed: () => Navigator.pop(ctx, passCtrl.text),
                                    child: const Text('Update'),
                                  ),
                                ],
                              ),
                            );
                            if (newPass == null || newPass.isEmpty) return;
                            final res = await SupabaseService.instance.resetAccountPassword(acc.id, newPass);
                            if (!mounted) return;
                            _snack(res.ok ? 'Password updated for ${acc.name}.' : (res.error ?? 'Could not update password.'));
                          },
                          icon: const Icon(Icons.lock_reset_rounded, size: 15),
                          label: const Text('Password', style: TextStyle(fontSize: 11)),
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
                        OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppColors.danger,
                            side: const BorderSide(color: AppColors.danger),
                          ),
                          onPressed: () async {
                            final okConfirm = await showDoubleConfirmDeleteDialog(
                              context,
                              title: 'Delete Account Permanently?',
                              message: 'Permanently delete "${acc.name}" (${acc.username})? This frees the email/username so a new scorer or account can be created with the same ID.',
                              itemLabel: 'account "${acc.name}" (${acc.username})',
                            );
                            if (!okConfirm) return;
                            final res = await SupabaseService.instance.permanentDeleteAccount(acc.id);
                            if (!mounted) return;
                            _snack(res.ok ? 'Account deleted. Same ID can be reused.' : (res.error ?? 'Could not delete account.'));
                            if (res.ok) _load();
                          },
                          child: const Text('Delete', style: TextStyle(fontWeight: FontWeight.w800)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          }),
          ],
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
                            if (m.status.toLowerCase() != 'completed' && widget.onOpenScorerMatch != null)
                              TextButton.icon(
                                onPressed: () => widget.onOpenScorerMatch!(m),
                                icon: const Icon(Icons.sports_cricket_outlined, size: 16, color: AppColors.emerald),
                                label: const Text('Score', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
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
                            IconButton(
                              tooltip: 'Delete Match Permanently',
                              icon: const Icon(Icons.delete_forever_outlined, size: 18, color: AppColors.danger),
                              onPressed: () async {
                                final okConfirm = await showDoubleConfirmDeleteDialog(
                                  context,
                                  title: 'Delete Match Permanently?',
                                  message: 'Permanently delete "${m.teamAName} vs ${m.teamBName}"? This cannot be undone.',
                                  itemLabel: 'match "${m.teamAName} vs ${m.teamBName}"',
                                );
                                if (!okConfirm) return;
                                final res = await SupabaseService.instance.permanentDeleteMatch(m.id);
                                if (!mounted) return;
                                _snack(res.ok ? 'Match deleted.' : (res.error ?? 'Could not delete match.'));
                                if (res.ok) _load();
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
        [
          Align(
            alignment: Alignment.centerLeft,
            child: ElevatedButton.icon(
              onPressed: () => _openAccountDialog(defaultRole: 'organizer'),
              icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
              label: const Text('Add Organizer'),
            ),
          ),
          const SizedBox(height: 10),
          if (organizers.isEmpty)
            const Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No organizer accounts yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))
          else
            ...organizers.map((a) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    dense: true,
                    leading: const Icon(Icons.campaign_outlined, color: AppColors.emerald),
                    title: Text(a.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                    subtitle: Text('${a.username} • ${a.status.toUpperCase()}', style: const TextStyle(fontSize: 11)),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: 'Edit Organizer',
                          icon: const Icon(Icons.edit_outlined, size: 18),
                          onPressed: () => _openAccountDialog(existing: a),
                        ),
                        IconButton(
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
                        IconButton(
                          tooltip: 'Delete Organizer Permanently',
                          icon: const Icon(Icons.delete_forever_outlined, size: 18, color: AppColors.danger),
                          onPressed: () async {
                            final okConfirm = await showDoubleConfirmDeleteDialog(
                              context,
                              title: 'Delete Organizer Permanently?',
                              message: 'Permanently delete "${a.name}" (${a.username})? This frees the email/username so it can be reused.',
                              itemLabel: 'organizer "${a.name}" (${a.username})',
                            );
                            if (!okConfirm) return;
                            final res = await SupabaseService.instance.permanentDeleteAccount(a.id);
                            if (!mounted) return;
                            _snack(res.ok ? 'Organizer deleted.' : (res.error ?? 'Could not delete organizer.'));
                            if (res.ok) _load();
                          },
                        ),
                      ],
                    ),
                  ),
                )),
        ],
      );
    }

    if (widget.section == 'admin_teams') {
      Future<void> openTeamDialog([TeamModel? existing]) async {
        final nameCtrl = TextEditingController(text: existing?.name ?? '');
        final shortCtrl = TextEditingController(text: existing?.shortName ?? '');
        final cityCtrl = TextEditingController(text: existing?.city ?? '');
        bool saving = false;
        await showDialog<void>(
          context: context,
          builder: (ctx) => StatefulBuilder(
            builder: (ctx2, setD) => AlertDialog(
              title: Text(existing == null ? 'Add Team' : 'Edit Team', style: const TextStyle(fontWeight: FontWeight.w900)),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Team Name *')),
                  const SizedBox(height: 10),
                  TextField(controller: shortCtrl, decoration: const InputDecoration(labelText: 'Short Name (e.g. CSK)')),
                  const SizedBox(height: 10),
                  TextField(controller: cityCtrl, decoration: const InputDecoration(labelText: 'City / Locality')),
                ],
              ),
              actions: [
                TextButton(onPressed: saving ? null : () => Navigator.pop(ctx), child: const Text('Cancel')),
                ElevatedButton(
                  onPressed: saving
                      ? null
                      : () async {
                          final name = nameCtrl.text.trim();
                          if (name.isEmpty) return;
                          setD(() => saving = true);
                          final res = existing == null
                              ? await SupabaseService.instance.createTeam(
                                  name: name,
                                  shortName: shortCtrl.text.trim(),
                                  city: cityCtrl.text.trim(),
                                )
                              : await SupabaseService.instance.updateTeam(existing.id, {
                                  'name': name,
                                  if (shortCtrl.text.trim().isNotEmpty) 'short_name': shortCtrl.text.trim().toUpperCase(),
                                  'city': cityCtrl.text.trim(),
                                });
                          if (!ctx.mounted) return;
                          Navigator.pop(ctx);
                          if (!mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(res.ok ? (existing == null ? 'Team added.' : 'Team updated.') : (res.error ?? 'Action failed.'))),
                          );
                          if (res.ok) _load();
                        },
                  child: Text(saving ? 'Saving...' : 'Save'),
                ),
              ],
            ),
          ),
        );
      }

      return _sectionShell(
        'Teams',
        '${_teams.length} active teams across the platform. Add, edit or archive teams safely.',
        [
          Align(
            alignment: Alignment.centerLeft,
            child: ElevatedButton.icon(
              onPressed: () => openTeamDialog(),
              icon: const Icon(Icons.add_rounded, size: 18),
              label: const Text('Add Team'),
            ),
          ),
          const SizedBox(height: 12),
          if (_teams.isEmpty)
            const Card(child: Padding(padding: EdgeInsets.all(14), child: Text('No teams yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))))
          else
            ..._teams.map((t) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    dense: true,
                    leading: const Icon(Icons.groups_outlined, color: AppColors.emerald),
                    title: Text(t.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                    subtitle: Text('${t.shortName} • ${t.city.isEmpty ? '—' : t.city} • ${t.matchesWon} wins', style: const TextStyle(fontSize: 11)),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: 'Edit Team',
                          icon: const Icon(Icons.edit_outlined, size: 18),
                          onPressed: () => openTeamDialog(t),
                        ),
                        IconButton(
                          tooltip: 'Archive Team',
                          icon: const Icon(Icons.archive_outlined, size: 18, color: AppColors.danger),
                          onPressed: () async {
                            final okConfirm = await showConfirmDialog(
                              context,
                              title: 'Archive Team?',
                              message: 'Archive "${t.name}"? Historical matches and scorecards remain intact.',
                              confirmLabel: 'Archive',
                              isDanger: true,
                            );
                            if (!okConfirm) return;
                            final ok = await SupabaseService.instance.archiveTeam(t.id);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text(ok ? 'Team archived.' : 'Could not archive team.')),
                            );
                            if (ok) _load();
                          },
                        ),
                        IconButton(
                          tooltip: 'Delete Team Permanently',
                          icon: const Icon(Icons.delete_forever_outlined, size: 18, color: AppColors.danger),
                          onPressed: () async {
                            final okConfirm = await showDoubleConfirmDeleteDialog(
                              context,
                              title: 'Delete Team Permanently?',
                              message: 'Permanently delete "${t.name}"? This cannot be undone.',
                              itemLabel: 'team "${t.name}"',
                            );
                            if (!okConfirm) return;
                            final res = await SupabaseService.instance.permanentDeleteTeam(t.id);
                            if (!mounted) return;
                            _snack(res.ok ? 'Team deleted.' : (res.error ?? 'Could not delete team.'));
                            if (res.ok) _load();
                          },
                        ),
                      ],
                    ),
                  ),
                )),
        ],
      );
    }

    if (widget.section == 'admin_players') {
      final query = _playerSearch.trim().toLowerCase();
      final visiblePlayers = _players.where((p) {
        if (query.isEmpty) return true;
        return p.fullName.toLowerCase().contains(query) ||
            p.playingRole.toLowerCase().contains(query) ||
            p.city.toLowerCase().contains(query);
      }).toList();
      return _sectionShell(
        'Players',
        '${visiblePlayers.length} of ${_players.length} players. Tap a player for lifetime records and lifecycle controls.',
        [
          Align(
            alignment: Alignment.centerLeft,
            child: ElevatedButton.icon(
              onPressed: () => _openPlayerDialog(),
              icon: const Icon(Icons.person_add_alt_1_rounded, size: 18),
              label: const Text('Add Player'),
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search_rounded),
              labelText: 'Search players by name, role or city',
            ),
            onChanged: (value) => setState(() => _playerSearch = value),
          ),
          const SizedBox(height: 12),
          if (visiblePlayers.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(14),
                child: Text('No players match this view.', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
              ),
            ),
          ...visiblePlayers.map((p) {
            final archived = (p.archivedAt ?? '').isNotEmpty;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                dense: true,
                onTap: () => _openPlayerLifetime(p),
                leading: const Icon(Icons.person_outline_rounded, color: AppColors.emerald),
                title: Text(p.fullName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                subtitle: Text(
                  '${p.playingRole} • ${p.matches} mat • ${p.runs} runs • ${p.wickets} wkts • ${archived ? 'ARCHIVED' : p.status.toUpperCase()}',
                  style: const TextStyle(fontSize: 11),
                ),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      tooltip: 'Edit Player',
                      icon: const Icon(Icons.edit_outlined, size: 18),
                      onPressed: () => _openPlayerDialog(existing: p),
                    ),
                    const Icon(Icons.chevron_right_rounded),
                  ],
                ),
              ),
            );
          }),
        ],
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
                        onPressed: () async {
                          try {
                            final res = await http.post(
                              Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/auth'),
                              headers: SupabaseService.instance.apiHeaders,
                            );
                            final decoded = jsonDecode(res.body);
                            final url = decoded is Map<String, dynamic> ? decoded['url']?.toString() : null;
                            if (res.statusCode < 300 && url != null && url.isNotEmpty) {
                              await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
                            } else {
                              if (!mounted) return;
                              final err = decoded is Map<String, dynamic> ? decoded['error']?.toString() : null;
                              _snack(err ?? 'Could not start YouTube connection.');
                            }
                          } catch (_) {
                            if (!mounted) return;
                            _snack('Network error starting YouTube connection.');
                          }
                        },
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
            child: ListTile(
              leading: const Icon(Icons.notifications_outlined),
              title: const Text('Notification Preferences', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
              subtitle: Text('Manage push, in-app, and email alerts.', style: TextStyle(fontSize: 12, color: adaptiveMuted(context))),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const NotificationPreferencesScreen()),
              ),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: ListTile(
              leading: const Icon(Icons.email_outlined),
              title: const Text('Email Templates', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
              subtitle: Text('Preview and inspect outgoing email templates.', style: TextStyle(fontSize: 12, color: adaptiveMuted(context))),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const EmailTemplatesScreen()),
              ),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.notifications_active_outlined, size: 18, color: AppColors.emerald),
                      const SizedBox(width: 8),
                      Text('Alerts', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Email logs loaded: ${_emailLogs.length}\nRecent audit events: ${_auditLogs.length}\nLive scores use Supabase Realtime; no per-ball emails.',
                    style: TextStyle(fontSize: 12, height: 1.5, color: adaptiveMuted(context)),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 10),
          Card(
            child: ExpansionTile(
              leading: const Icon(Icons.history_rounded, color: AppColors.emerald),
              title: Text('Audit Log (${_auditLogs.length})', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
              subtitle: Text('Recent privileged platform actions.', style: TextStyle(fontSize: 12, color: adaptiveMuted(context))),
              children: _auditLogs.isEmpty
                  ? const [
                      Padding(
                        padding: EdgeInsets.all(14),
                        child: Text('No audit activity recorded yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted)),
                      ),
                    ]
                  : _auditLogs
                      .take(25)
                      .map((a) => ListTile(
                            dense: true,
                            leading: const Icon(Icons.history_rounded, size: 16, color: AppColors.emerald),
                            title: Text(a['action']?.toString() ?? 'ACTION', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
                            subtitle: Text(
                              '${a['entity_type'] ?? ''} • ${a['entity_id'] ?? ''} • ${a['created_at'] ?? ''}',
                              style: const TextStyle(fontSize: 10),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ))
                      .toList(),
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

    Widget kpiTile(String label, String value, Color color, String route, AppSection section) {
      return Card(
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: () => widget.onOpenRoute?.call(route, section: section),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: adaptiveMuted(context))),
                const SizedBox(height: 6),
                Text(value, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w900, color: color)),
              ],
            ),
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              kpiTile('Tournaments', '${_tournaments.length}', AppColors.emerald, 'admin_tournaments', AppSection.tournaments),
              kpiTile('Teams', '${_teams.length}', adaptiveHeading(context), 'admin_teams', AppSection.teams),
              kpiTile('Matches', '${_matches.length}', AppColors.info, 'admin_matches', AppSection.matches),
              kpiTile('Players', '${_players.length}', AppColors.gold, 'admin_players', AppSection.players),
              kpiTile('Users & Roles', '${visibleAccounts.length}', AppColors.emerald, 'admin_users', AppSection.users),
              kpiTile('Registrations', '${_registrations.length}', AppColors.warning, 'admin_registrations', AppSection.registrations),
            ],
          ),
          const SizedBox(height: 16),
          Text('Quick Actions', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ActionChip(
                avatar: const Icon(Icons.emoji_events_outlined, size: 16),
                label: const Text('Tournaments'),
                onPressed: () => widget.onOpenRoute?.call('admin_tournaments', section: AppSection.tournaments),
              ),
              ActionChip(
                avatar: const Icon(Icons.groups_outlined, size: 16),
                label: const Text('Teams'),
                onPressed: () => widget.onOpenRoute?.call('admin_teams', section: AppSection.teams),
              ),
              ActionChip(
                avatar: const Icon(Icons.sports_cricket_outlined, size: 16),
                label: const Text('Matches'),
                onPressed: () => widget.onOpenRoute?.call('admin_matches', section: AppSection.matches),
              ),
              ActionChip(
                avatar: const Icon(Icons.scoreboard_outlined, size: 16),
                label: const Text('Scoring'),
                onPressed: () => widget.onOpenRoute?.call('scorer_console', section: AppSection.assigned),
              ),
              ActionChip(
                avatar: const Icon(Icons.manage_accounts_outlined, size: 16),
                label: const Text('Users & Roles'),
                onPressed: () => widget.onOpenRoute?.call('admin_users', section: AppSection.users),
              ),
              ActionChip(
                avatar: const Icon(Icons.bar_chart_outlined, size: 16),
                label: const Text('Reports'),
                onPressed: () => widget.onOpenRoute?.call('admin_reports', section: AppSection.reports),
              ),
              ActionChip(
                avatar: const Icon(Icons.settings_outlined, size: 16),
                label: const Text('Settings'),
                onPressed: () => widget.onOpenRoute?.call('admin_settings', section: AppSection.settings),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
