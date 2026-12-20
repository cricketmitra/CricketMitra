import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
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

  const AdminHubScreen({super.key, required this.section, this.onOpenScorerMatch});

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
  String _playerSearch = '';
  String _userRoleFilter = 'all';
  bool _includeArchivedTournaments = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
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
    String category = 'player_of_series';
    String selectedId = shortlist.isNotEmpty
        ? (shortlist.first['playerId'] ?? shortlist.first['player_id'] ?? '').toString()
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
            child: shortlist.isEmpty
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
                          onChanged: (v) => setD(() => category = v ?? 'player_of_series'),
                        ),
                        const SizedBox(height: 10),
                        ...shortlist.take(5).map((entry) {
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
            if (shortlist.isNotEmpty && selectedId.isNotEmpty)
              ElevatedButton(
                onPressed: busy
                    ? null
                    : () async {
                        setD(() => busy = true);
                        final picked = shortlist.firstWhere(
                          (e) => (e['playerId'] ?? e['player_id'] ?? '').toString() == selectedId,
                          orElse: () => shortlist.first,
                        );
                        final saveRes = await SupabaseService.instance.confirmSeriesAward(
                          matchId: tMatches.first.id,
                          category: category,
                          playerId: selectedId,
                          summary: '${picked['playerName'] ?? picked['player_name'] ?? ''} • ${picked['summary'] ?? ''}',
                          stats: Map<String, dynamic>.from(picked),
                          shortlist: shortlist.map((e) => Map<String, dynamic>.from(e)).toList(),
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
                '${p.playingRole} • ${archived ? 'ARCHIVED' : status.toUpperCase()} • Lifetime record',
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
    final ok = await showConfirmDialog(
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
                            color: isArchived ? AppColors.danger.withValues(alpha: 0.12) : AppColors.emeraldLight,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            isArchived ? 'ARCHIVED' : t.status.toUpperCase(),
                            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900),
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
                          color: const Color(0xFFFEF3C7),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: const Color(0xFFF59E0B)),
                        ),
                        child: const Text(
                          'Ownership review required — assign a verified organizer',
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF92400E)),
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
                trailing: const Icon(Icons.chevron_right_rounded),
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
