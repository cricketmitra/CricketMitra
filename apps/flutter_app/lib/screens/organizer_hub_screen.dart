import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/permissions.dart';
import '../widgets/skeleton_loader.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/player_list_scanner.dart';
import '../services/supabase_service.dart';
import '../widgets/match_vs_card.dart';
import 'notification_preferences_screen.dart';
import 'youtube_live_camera_screen.dart';

class OrganizerHubScreen extends StatefulWidget {
  final String section; // org_overview | org_tournaments | org_approvals | org_matches | org_scorers | org_rules | org_ledger
  final void Function(MatchModel match)? onOpenScorerMatch;
  final void Function(String route, {AppSection? section})? onOpenRoute;

  const OrganizerHubScreen({super.key, required this.section, this.onOpenScorerMatch, this.onOpenRoute});

  @override
  State<OrganizerHubScreen> createState() => _OrganizerHubScreenState();
}

class _OrganizerHubScreenState extends State<OrganizerHubScreen> {
  bool _loading = true;
  List<TournamentModel> _tournaments = [];
  List<RegistrationModel> _regs = [];
  List<MatchModel> _matches = [];
  List<ManagedAccountModel> _accounts = [];
  List<TeamModel> _teams = [];

  // Host Tournament inline state (zero pre-filled amounts)
  bool _showHostForm = false;
  bool _savingHost = false;
  final _tNameCtrl = TextEditingController();
  final _tVenueCtrl = TextEditingController();
  final _tCityCtrl = TextEditingController();
  final _tPhoneCtrl = TextEditingController();
  final _tOversCtrl = TextEditingController(text: '10');
  final _tEntryFeeCtrl = TextEditingController();
  final _tFirstPrizeCtrl = TextEditingController();
  final _tSecondPrizeCtrl = TextEditingController();
  final _tTrophyCtrl = TextEditingController();
  final _tTeamLimitCtrl = TextEditingController();
  final _tUpiCtrl = TextEditingController();
  final _tStartDateCtrl = TextEditingController();
  final _tEndDateCtrl = TextEditingController();
  String _tBallType = 'green_tennis';
  String _tFormat = 'knockout';
  String? _tBannerUrl;
  String? _tLogoUrl;
  bool _tAllowReEntry = false;
  bool _tAllowMultiTeam = false;
  bool _tLastMan = false;
  bool _tSuperOver = true;
  final Set<String> _selectedRuleIds = kPresetGroundRules.where((r) => r.defaultOn).map((r) => r.id).toSet();

  // Match Scheduler inline state
  bool _showMatchForm = false;
  bool _savingMatch = false;
  String? _mTournamentId;
  String _mStage = 'League';
  final _mTeamACtrl = TextEditingController();
  final _mTeamBCtrl = TextEditingController();
  final _mVenueCtrl = TextEditingController();
  final _mOversCtrl = TextEditingController(text: '10');
  final _mYoutubeCtrl = TextEditingController();
  DateTime _mMatchDate = DateTime.now().add(const Duration(hours: 1));

  // Ground Scorer inline state
  bool _showScorerForm = false;
  bool _savingScorer = false;
  String? _sTournamentId;
  final _sNameCtrl = TextEditingController();
  final _sEmailCtrl = TextEditingController();
  final _sPassCtrl = TextEditingController();
  final _sPhoneCtrl = TextEditingController();
  String _sFixture = 'All Tournament Matches';

  // Rules & Ledger state
  final _ruleOversCtrl = TextEditingController(text: '10');
  final _ruleMaxBowlerCtrl = TextEditingController(text: '2');
  bool _savingRules = false;
  List<Map<String, dynamic>> _expenses = [];
  Timer? _syncTimer;
  final _expTitleCtrl = TextEditingController();
  final _expAmtCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _tPhoneCtrl.text = AuthService.instance.user.phone;
    _load();
    _syncTimer = Timer.periodic(const Duration(seconds: 30), (_) => _load(silent: true));
  }

  @override
  void didUpdateWidget(covariant OrganizerHubScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.section != widget.section) {
      _load(silent: true);
    }
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    _tNameCtrl.dispose();
    _tVenueCtrl.dispose();
    _tCityCtrl.dispose();
    _tPhoneCtrl.dispose();
    _tOversCtrl.dispose();
    _tEntryFeeCtrl.dispose();
    _tFirstPrizeCtrl.dispose();
    _tSecondPrizeCtrl.dispose();
    _tTrophyCtrl.dispose();
    _tTeamLimitCtrl.dispose();
    _tUpiCtrl.dispose();
    _tStartDateCtrl.dispose();
    _tEndDateCtrl.dispose();
    _mTeamACtrl.dispose();
    _mTeamBCtrl.dispose();
    _mVenueCtrl.dispose();
    _mOversCtrl.dispose();
    _mYoutubeCtrl.dispose();
    _sNameCtrl.dispose();
    _sEmailCtrl.dispose();
    _sPassCtrl.dispose();
    _sPhoneCtrl.dispose();
    _ruleOversCtrl.dispose();
    _ruleMaxBowlerCtrl.dispose();
    _expTitleCtrl.dispose();
    _expAmtCtrl.dispose();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    final res = await Future.wait([
      SupabaseService.instance.fetchTournaments(includeDrafts: true),
      SupabaseService.instance.fetchRegistrations(),
      SupabaseService.instance.fetchMatches(),
      SupabaseService.instance.fetchManagedAccounts(),
      SupabaseService.instance.fetchLedgerEntries(),
      SupabaseService.instance.fetchTeams(),
    ]);
    if (!mounted) return;
    final user = AuthService.instance.user;
    var tournaments = res[0] as List<TournamentModel>;
    var regs = res[1] as List<RegistrationModel>;
    var matches = res[2] as List<MatchModel>;
    final accounts = res[3] as List<ManagedAccountModel>;
    final expenses = res[4] as List<Map<String, dynamic>>;
    if (user.role == UserRole.organizer) {
      // Organizer scope: only owned tournaments and their registrations/matches.
      // The server enforces the same ownership rule; this keeps the dashboard
      // free of unrelated tournaments.
      final ownedIds = tournaments
          .where((t) =>
              (t.ownerAccountId ?? '').trim() == user.id ||
              (t.organizerId ?? '').trim() == user.id)
          .map((t) => t.id)
          .toSet();
      tournaments = tournaments.where((t) => ownedIds.contains(t.id)).toList();
      regs = regs.where((r) => ownedIds.contains(r.tournamentId)).toList();
      matches = matches.where((m) => ownedIds.contains(m.tournamentId)).toList();
    }
    setState(() {
      _tournaments = tournaments;
      _regs = regs;
      _matches = matches;
      _accounts = accounts;
      _expenses = expenses;
      _teams = res[5] as List<TeamModel>;
      _loading = false;
    });
  }

  Future<void> _generateKnockoutFixtures(List<String> approvedTeams) async {
    if (approvedTeams.length < 2) {
      _snack('At least 2 approved teams are required.');
      return;
    }
    if (_tournaments.isEmpty) {
      _snack('Host a tournament first.');
      return;
    }
    final tId = _tournaments.first.id;
    final res = await SupabaseService.instance.generateFixtures(
      tournamentId: tId,
      mode: 'knockout',
    );
    final created = res['ok'] == true
        ? ((res['data'] is Map ? res['data']['created'] : 0) ?? 0)
        : 0;
    _snack(res['ok'] == true
        ? '$created Knockout fixtures generated!'
        : '${res['error'] ?? 'Could not generate fixtures.'}');
    _load(silent: true);
  }

  void _openManualTossInScorer() {
    if (_matches.isNotEmpty && widget.onOpenScorerMatch != null) {
      widget.onOpenScorerMatch!(_matches.first);
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Open a scheduled match in Scorer Console to record the real coin toss result.'),
        ),
      );
    }
  }

  void _openDlsCalculator() {
    final t1RunsCtrl = TextEditingController();
    final origOversCtrl = TextEditingController(text: '10');
    final revOversCtrl = TextEditingController(text: '6');
    String? targetText;

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: const Text('Rain DLS Target Calculator', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: t1RunsCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '1st Innings Score')),
              const SizedBox(height: 8),
              TextField(controller: origOversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Original Overs')),
              const SizedBox(height: 8),
              TextField(controller: revOversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Revised Overs')),
              if (targetText != null) ...[
                const SizedBox(height: 12),
                Text(targetText!, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppColors.emerald)),
              ],
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
            ElevatedButton(
              onPressed: () {
                final r1 = int.tryParse(t1RunsCtrl.text.trim()) ?? 0;
                final o1 = double.tryParse(origOversCtrl.text.trim()) ?? 10;
                final o2 = double.tryParse(revOversCtrl.text.trim()) ?? 6;
                if (o1 > 0 && o2 > 0) {
                  final revised = ((r1 * (o2 / o1)).floor()) + 1;
                  setDlgState(() => targetText = 'Revised Target: $revised runs in ${o2.toStringAsFixed(0)} ov');
                }
              },
              child: const Text('Calculate'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openSeriesAwardsDialog(TournamentModel t) async {
    final tMatches = _matches.where((m) => m.tournamentId == t.id).toList();
    if (tMatches.isEmpty) {
      _snack('Create at least one match in ${t.name} before computing series awards.');
      return;
    }
    final res = await SupabaseService.instance.computeSeriesAwards(
      matchId: tMatches.first.id,
      tournamentId: t.id,
    );
    if (!mounted) return;
    if (res['ok'] != true) {
      _snack(res['error']?.toString() ?? 'Could not compute series award rankings.');
      return;
    }
    final data = res['data'] is Map ? res['data'] as Map : const {};
    final shortlist = (data['shortlist'] is List ? data['shortlist'] as List : const [])
        .whereType<Map>()
        .toList();
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Series Awards • ${t.name}', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
        content: SizedBox(
          width: 360,
          child: shortlist.isEmpty
              ? const Text('No completed player match statistics recorded yet for this tournament.')
              : Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Statistical rankings (Man of the Series / Best Batter / Best Bowler). Only Admin confirms final honors on completed tournaments.',
                      style: TextStyle(fontSize: 11, color: AppColors.textMuted),
                    ),
                    const SizedBox(height: 10),
                    ...shortlist.take(5).map((entry) {
                      final name = (entry['playerName'] ?? entry['player_name'] ?? 'Player').toString();
                      final pts = entry['score'] ?? entry['points'] ?? 0;
                      final summary = (entry['summary'] ?? '').toString();
                      return ListTile(
                        dense: true,
                        leading: const Icon(Icons.emoji_events_outlined, color: AppColors.gold),
                        title: Text('$name ($pts pts)', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text(summary.isNotEmpty ? summary : 'Impact leaderboard', style: const TextStyle(fontSize: 11)),
                      );
                    }),
                  ],
                ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
        ],
      ),
    );
  }

  void _openEditTournament(TournamentModel t) {
    final nameCtrl = TextEditingController(text: t.name);
    final venueCtrl = TextEditingController(text: t.venueName);
    final oversCtrl = TextEditingController(text: '${t.overs}');
    final feeCtrl = TextEditingController(text: '${t.entryFee}');
    final p1Ctrl = TextEditingController(text: '${t.prizeFirst}');
    final p2Ctrl = TextEditingController(text: '${t.prizeSecond}');
    final trophyCtrl = TextEditingController(text: t.trophySummary);
    String? bannerUrl = t.bannerUrl;
    bool uploadingBanner = false;

    showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          titlePadding: const EdgeInsets.fromLTRB(20, 20, 20, 12),
          contentPadding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
          actionsPadding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
          title: const Text('Edit Tournament', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 17)),
          content: SizedBox(
            width: 340,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (bannerUrl != null && bannerUrl!.isNotEmpty)
                    Container(
                      decoration: BoxDecoration(
                        color: const Color(0xFF0E241C),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: adaptiveBorder(ctx)),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: AspectRatio(
                        aspectRatio: 16 / 9,
                        child: Image.network(bannerUrl!, fit: BoxFit.contain),
                      ),
                    ),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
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
                    icon: Icon(uploadingBanner ? Icons.hourglass_top : Icons.add_photo_alternate_outlined, size: 17),
                    label: Text(uploadingBanner
                        ? 'Uploading Banner...'
                        : (bannerUrl != null && bannerUrl!.isNotEmpty ? 'Change Tournament Banner' : 'Add Tournament Banner')),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Tournament Name *',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: venueCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Venue *',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: oversCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Overs',
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: feeCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: 'Entry Fee (₹)',
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: p1Ctrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: '1st Prize (₹)',
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: p2Ctrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                            labelText: '2nd Prize (₹)',
                            border: OutlineInputBorder(),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: trophyCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Trophy & Awards Details',
                      border: OutlineInputBorder(),
                    ),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ElevatedButton(
              onPressed: uploadingBanner
                  ? null
                  : () async {
                      final p1 = int.tryParse(p1Ctrl.text.trim()) ?? t.prizeFirst;
                      final p2 = int.tryParse(p2Ctrl.text.trim()) ?? t.prizeSecond;
                      final nextDetails = Map<String, dynamic>.from(t.prizeDetails);
                      nextDetails['first_prize'] = p1;
                      nextDetails['second_prize'] = p2;
                      nextDetails['trophy_details'] = trophyCtrl.text.trim();
                      final ok = await SupabaseService.instance.updateTournament(t.id, {
                        'name': nameCtrl.text.trim(),
                        'venue_name': venueCtrl.text.trim(),
                        'overs': int.tryParse(oversCtrl.text.trim()) ?? t.overs,
                        'entry_fee': int.tryParse(feeCtrl.text.trim()) ?? t.entryFee,
                        'prize_first': p1,
                        'prize_second': p2,
                        'prize_details': nextDetails,
                        if (bannerUrl != null && bannerUrl!.isNotEmpty) 'banner_url': bannerUrl,
                      });
                      if (!ctx.mounted) return;
                      Navigator.pop(ctx);
                      _snack(ok ? 'Tournament updated!' : 'Update failed');
                      if (ok) _load(silent: true);
                    },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    if (_loading && _tournaments.isEmpty && _regs.isEmpty) {
      return const BoxySkeletonList(count: 5, height: 110);
    }

    switch (widget.section) {
      case 'org_tournaments':
        return _buildTournaments();
      case 'org_teams':
      case 'org_approvals':
      case 'org_registrations':
        return _buildApprovals();
      case 'org_matches':
      case 'org_fixtures':
        return _buildMatches();
      case 'org_scorers':
        return _buildScorers();
      case 'org_rules':
      case 'org_settings':
        return _buildRules();
      case 'org_ledger':
      case 'org_finance':
        return _buildLedger();
      case 'org_players':
      case 'org_points':
      case 'org_reports':
      case 'org_alerts':
        return _buildScopedInfo();
      case 'captain_teams':
        return _buildCaptainTeams();
      case 'org_overview':
      default:
        return _buildOverview();
    }
  }

  Widget _buildScopedInfo() {
    final approved = _regs.where((r) => r.status == 'approved').toList();
    final squadCount = _regs.fold<int>(0, (sum, r) => sum + r.squad.length);
    final live = _matches.where((m) => m.status == 'live' || m.status == 'in_progress').length;
    final String title;
    final List<Widget> body;
    switch (widget.section) {
      case 'org_teams':
        title = 'Teams';
        body = approved.isEmpty
            ? const [Text('No approved teams yet.', style: TextStyle(color: AppColors.textMuted, fontSize: 12))]
            : approved
                .map((r) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.groups_rounded, color: AppColors.emerald),
                        title: Text(r.teamName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('Captain: ${r.captainName} • Players: ${r.squad.length}', style: const TextStyle(fontSize: 11)),
                      ),
                    ))
                .toList();
        break;
      case 'org_players':
        title = 'Players';
        body = _regs.isEmpty
            ? const [Text('No registered players yet.', style: TextStyle(color: AppColors.textMuted, fontSize: 12))]
            : [
                Card(
                  child: ListTile(
                    dense: true,
                    leading: const Icon(Icons.person_search_rounded, color: AppColors.emerald),
                    title: Text('$squadCount squad players across ${_regs.length} entries', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                  ),
                ),
              ];
        break;
      case 'org_points':
        title = 'Points Table';
        body = _matches.isEmpty
            ? const [Text('No matches scheduled yet.', style: TextStyle(color: AppColors.textMuted, fontSize: 12))]
            : _matches
                .take(15)
                .map((m) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: const Icon(Icons.leaderboard_outlined, color: AppColors.emerald),
                        title: Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('${m.status.replaceAll('_', ' ').toUpperCase()} • ${m.winMargin.isEmpty ? '—' : m.winMargin}', style: const TextStyle(fontSize: 11)),
                      ),
                    ))
                .toList();
        break;
      case 'org_reports':
        title = 'Reports';
        body = [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Text(
                'Owned tournaments: ${_tournaments.length}\nRegistrations: ${_regs.length}\nApproved teams: ${approved.length}\nMatches: ${_matches.length}\nLive matches: $live\nLedger entries: ${_expenses.length}',
                style: const TextStyle(fontSize: 12, height: 1.6),
              ),
            ),
          ),
        ];
        break;
      default:
        title = 'Alerts';
        body = [
          const Card(
            child: Padding(
              padding: EdgeInsets.all(14),
              child: Text(
                'Live score updates use Supabase Realtime. Emails are reserved for approved milestones and never sent per ball. Manage your quiet hours and digest in Notification Preferences from the menu.',
                style: TextStyle(fontSize: 12, height: 1.5),
              ),
            ),
          ),
        ];
        break;
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(title, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
          const SizedBox(height: 10),
          ...body,
        ],
      ),
    );
  }

  Widget _buildOverview() {
    final pending = _regs.where((r) => r.status != 'approved' && r.status != 'rejected').length;
    final scorers = _accounts.where((a) => a.role == 'scorer' && a.username.toLowerCase() != AuthService.instance.user.username).length;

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
            childAspectRatio: 1.5,
            children: [
              _kpiCard('Tournaments', '${_tournaments.length}', adaptiveHeading(context)),
              _kpiCard('Pending Approvals', '$pending', AppColors.warning),
              _kpiCard('Scheduled Matches', '${_matches.length}', AppColors.info),
              _kpiCard('Ground Scorers', '$scorers', AppColors.emerald),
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
                onPressed: () => widget.onOpenRoute?.call('org_tournaments', section: AppSection.tournaments),
              ),
              ActionChip(
                avatar: const Icon(Icons.groups_outlined, size: 16),
                label: const Text('Teams'),
                onPressed: () => widget.onOpenRoute?.call('org_teams', section: AppSection.teams),
              ),
              ActionChip(
                avatar: const Icon(Icons.sports_cricket_outlined, size: 16),
                label: const Text('Matches'),
                onPressed: () => widget.onOpenRoute?.call('org_matches', section: AppSection.matches),
              ),
              ActionChip(
                avatar: const Icon(Icons.person_add_alt_1_outlined, size: 16),
                label: const Text('Scorers'),
                onPressed: () => widget.onOpenRoute?.call('org_scorers'),
              ),
              ActionChip(
                avatar: const Icon(Icons.leaderboard_outlined, size: 16),
                label: const Text('Points Table'),
                onPressed: () => widget.onOpenRoute?.call('org_points', section: AppSection.points),
              ),
              ActionChip(
                avatar: const Icon(Icons.settings_outlined, size: 16),
                label: const Text('Rules & Settings'),
                onPressed: () => widget.onOpenRoute?.call('org_settings', section: AppSection.settings),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _kpiCard(String label, String value, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.textMuted)),
            const SizedBox(height: 6),
            Text(value, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: color)),
          ],
        ),
      ),
    );
  }

  Widget _buildTournaments() {
    if (_showHostForm) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _showHostForm = false),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              const Text('Host New Tournament', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
            ],
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(controller: _tNameCtrl, decoration: const InputDecoration(labelText: 'Tournament Title *')),
                  const SizedBox(height: 10),
                  TextField(controller: _tVenueCtrl, decoration: const InputDecoration(labelText: 'Ground / Venue *')),
                  const SizedBox(height: 10),
                  TextField(controller: _tCityCtrl, decoration: const InputDecoration(labelText: 'City / Locality')),
                  const SizedBox(height: 10),
                  TextField(controller: _tPhoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Contact Mobile *')),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _tStartDateCtrl,
                          readOnly: true,
                          decoration: const InputDecoration(labelText: 'Start Date', hintText: 'YYYY-MM-DD'),
                          onTap: () async {
                            final d = await showDatePicker(
                              context: context,
                              firstDate: DateTime.now().subtract(const Duration(days: 30)),
                              lastDate: DateTime.now().add(const Duration(days: 365)),
                              initialDate: DateTime.now(),
                            );
                            if (d != null) {
                              setState(() => _tStartDateCtrl.text = d.toIso8601String().split('T').first);
                            }
                          },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _tEndDateCtrl,
                          readOnly: true,
                          decoration: const InputDecoration(labelText: 'End Date', hintText: 'YYYY-MM-DD'),
                          onTap: () async {
                            final d = await showDatePicker(
                              context: context,
                              firstDate: DateTime.now().subtract(const Duration(days: 30)),
                              lastDate: DateTime.now().add(const Duration(days: 365)),
                              initialDate: DateTime.now(),
                            );
                            if (d != null) {
                              setState(() => _tEndDateCtrl.text = d.toIso8601String().split('T').first);
                            }
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const Text('Tournament Format', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      for (final f in const [
                        ('knockout', 'Knockout'),
                        ('league', 'League'),
                        ('round_robin', 'Round Robin'),
                      ])
                        ChoiceChip(
                          label: Text(f.$2),
                          selected: _tFormat == f.$1,
                          onSelected: (_) => setState(() => _tFormat = f.$1),
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 1200);
                            if (picked == null) return;
                            final bytes = await picked.readAsBytes();
                            final up = await SupabaseService.instance.uploadImage(
                              fileName: 'banner_${DateTime.now().millisecondsSinceEpoch}.jpg',
                              base64Data: base64Encode(bytes),
                              folder: 'tournaments',
                            );
                            if (up.ok && up.data != null) {
                              setState(() => _tBannerUrl = up.data);
                              _snack('Banner uploaded!');
                            } else {
                              _snack(up.error ?? 'Banner upload failed');
                            }
                          },
                          icon: const Icon(Icons.panorama_outlined, size: 16),
                          label: Text(_tBannerUrl != null ? 'Banner ✓' : 'Upload Banner', style: const TextStyle(fontSize: 11)),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 600);
                            if (picked == null) return;
                            final bytes = await picked.readAsBytes();
                            final up = await SupabaseService.instance.uploadImage(
                              fileName: 'tlogo_${DateTime.now().millisecondsSinceEpoch}.jpg',
                              base64Data: base64Encode(bytes),
                              folder: 'tournaments',
                            );
                            if (up.ok && up.data != null) {
                              setState(() => _tLogoUrl = up.data);
                              _snack('Logo uploaded!');
                            } else {
                              _snack(up.error ?? 'Logo upload failed');
                            }
                          },
                          icon: const Icon(Icons.shield_outlined, size: 16),
                          label: Text(_tLogoUrl != null ? 'Logo ✓' : 'Upload Logo', style: const TextStyle(fontSize: 11)),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const Text('Ball Category', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      for (final b in const [
                        ('green_tennis', 'Green Tennis'),
                        ('red_tennis', 'Red Tennis'),
                        ('leather_ball', 'Leather Ball'),
                      ])
                        ChoiceChip(
                          label: Text(b.$2),
                          selected: _tBallType == b.$1,
                          onSelected: (_) => setState(() => _tBallType = b.$1),
                        ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: _tOversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs (Custom)'))),
                      const SizedBox(width: 10),
                      Expanded(child: TextField(controller: _tTeamLimitCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Team Limit', hintText: 'e.g. 16'))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: _tEntryFeeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Entry Fee (₹)', hintText: 'Enter fee'))),
                      const SizedBox(width: 10),
                      Expanded(child: TextField(controller: _tUpiCtrl, decoration: const InputDecoration(labelText: 'Host UPI ID'))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: _tFirstPrizeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '1st Prize (₹)', hintText: 'Enter prize'))),
                      const SizedBox(width: 10),
                      Expanded(child: TextField(controller: _tSecondPrizeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '2nd Prize (₹)', hintText: 'Enter prize'))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _tTrophyCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Trophy & Awards Details',
                      hintText: 'e.g. Winner & Runner Trophy + Man of the Series',
                    ),
                  ),
                  const SizedBox(height: 12),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('1. Defeated Team Re-Entry Allowed?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    subtitle: const Text('हारने के बाद टीम दोबारा रजिस्टर कर सके?', style: TextStyle(fontSize: 11)),
                    value: _tAllowReEntry,
                    onChanged: (v) => setState(() => _tAllowReEntry = v),
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('2. Multi-Team Player Allowed?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    subtitle: const Text('एक ही टूर्नामेंट में 2 टीम से खेलना?', style: TextStyle(fontSize: 11)),
                    value: _tAllowMultiTeam,
                    onChanged: (v) => setState(() => _tAllowMultiTeam = v),
                  ),
                  const Divider(),
                  const Text('Bilingual Rules (English + Hindi)', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 6),
                  ...kPresetGroundRules.asMap().entries.map((entry) {
                    final r = entry.value;
                    final checked = _selectedRuleIds.contains(r.id);
                    return CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      dense: true,
                      value: checked,
                      title: Text('${entry.key + 1}. ${r.en}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                      subtitle: Text(r.hi, style: const TextStyle(fontSize: 11)),
                      onChanged: (v) => setState(() {
                        if (v == true) {
                          _selectedRuleIds.add(r.id);
                        } else {
                          _selectedRuleIds.remove(r.id);
                        }
                      }),
                    );
                  }),
                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: _savingHost
                        ? null
                        : () async {
                            if (_tNameCtrl.text.trim().isEmpty || _tVenueCtrl.text.trim().isEmpty) {
                              _snack('Enter Tournament Title and Ground.');
                              return;
                            }
                            setState(() => _savingHost = true);
                            final picked = kPresetGroundRules.where((r) => _selectedRuleIds.contains(r.id)).toList();
                            final today = DateTime.now().toIso8601String().split('T').first;
                            final overs = int.tryParse(_tOversCtrl.text.trim()) ?? 10;
                            final res = await SupabaseService.instance.createTournament(
                              name: _tNameCtrl.text,
                              venueName: _tCityCtrl.text.trim().isNotEmpty
                                  ? '${_tVenueCtrl.text.trim()}, ${_tCityCtrl.text.trim()}'
                                  : _tVenueCtrl.text,
                              contactNumber: _tPhoneCtrl.text,
                              overs: overs,
                              ballType: _tBallType,
                              format: _tFormat,
                              matchType: overs == 10 ? 'T10' : (overs == 20 ? 'T20' : 'CUSTOM'),
                              entryFee: int.tryParse(_tEntryFeeCtrl.text.trim()) ?? 0,
                              prizeFirst: int.tryParse(_tFirstPrizeCtrl.text.trim()) ?? 0,
                              prizeSecond: int.tryParse(_tSecondPrizeCtrl.text.trim()) ?? 0,
                              trophyDetails: _tTrophyCtrl.text,
                              organizerId: AuthService.instance.user.id,
                              isAdmin: AuthService.instance.user.role == UserRole.admin,
                              teamLimit: int.tryParse(_tTeamLimitCtrl.text.trim()) ?? 16,
                              startDate: _tStartDateCtrl.text.trim().isNotEmpty ? _tStartDateCtrl.text.trim() : today,
                              endDate: _tEndDateCtrl.text.trim().isNotEmpty ? _tEndDateCtrl.text.trim() : today,
                              bannerUrl: _tBannerUrl,
                              logoUrl: _tLogoUrl,
                              organizerUpiId: _tUpiCtrl.text,
                              allowReEntry: _tAllowReEntry,
                              allowMultiTeamPlayer: _tAllowMultiTeam,
                              maxOversPerBowler: (overs / 5).ceil().clamp(1, overs),
                              lastManBatting: _tLastMan,
                              superOverOnTie: _tSuperOver,
                              rulesEn: picked.asMap().entries.map((e) => '${e.key + 1}. ${e.value.en}').toList(),
                              rulesHi: picked.asMap().entries.map((e) => '${e.key + 1}. ${e.value.hi}').toList(),
                            );
                            if (!mounted) return;
                            setState(() => _savingHost = false);
                            if (res.ok) {
                              _tNameCtrl.clear();
                              _tVenueCtrl.clear();
                              _tEntryFeeCtrl.clear();
                              _tFirstPrizeCtrl.clear();
                              _tSecondPrizeCtrl.clear();
                              _tTrophyCtrl.clear();
                              setState(() => _showHostForm = false);
                              _snack('Tournament saved and visible in Tournaments');
                              _load(silent: true);
                            } else {
                              _snack(res.error ?? 'Failed to publish tournament.');
                            }
                          },
                    child: Text(_savingHost ? 'Saving...' : 'Save Draft Tournament'),
                  ),
                ],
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
          ElevatedButton.icon(
            onPressed: () => setState(() => _showHostForm = true),
            icon: const Icon(Icons.add_circle_outline),
            label: const Text('+ Host New Tournament'),
          ),
          const SizedBox(height: 12),
          ..._tournaments.map(
            (t) {
              final tMatchScorerIds = _matches
                  .where((m) => m.tournamentId == t.id && m.scorerId.isNotEmpty)
                  .map((m) => m.scorerId)
                  .toSet();
              final tScorers = _accounts.where((a) {
                if (a.role != 'scorer') return false;
                if (a.username.toLowerCase() == AuthService.instance.user.username.toLowerCase()) return false;
                final matchesTournamentName = a.tournamentName.trim().isNotEmpty &&
                    a.tournamentName.trim().toLowerCase() == t.name.trim().toLowerCase();
                return matchesTournamentName || tMatchScorerIds.contains(a.id);
              }).toList();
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
                          child: Text(t.name, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                        ),
                        Text('Entry ₹${t.entryFee}', style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.emerald, fontSize: 12)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text('${t.venueName} • ${t.overs} Ov • ${t.status.toUpperCase()}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                    const SizedBox(height: 4),
                    Text(
                      '1st: ₹${t.prizeFirst} • 2nd: ₹${t.prizeSecond}${t.trophySummary.isNotEmpty ? ' • 🏆 ${t.trophySummary}' : ''}',
                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: adaptiveHeading(context)),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                      decoration: BoxDecoration(
                        color: tScorers.isNotEmpty ? adaptiveEmeraldBg(context) : adaptiveWarningBg(context),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: tScorers.isNotEmpty
                              ? AppColors.emerald.withValues(alpha: 0.45)
                              : const Color(0xFFF59E0B).withValues(alpha: 0.6),
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            tScorers.isNotEmpty ? Icons.assignment_ind_rounded : Icons.person_off_outlined,
                            size: 14,
                            color: tScorers.isNotEmpty ? adaptiveEmeraldFg(context) : adaptiveWarningFg(context),
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              tScorers.isNotEmpty
                                  ? 'Scorer: ${tScorers.map((s) => '${s.name} (${s.assignedMatch})').join(', ')}'
                                  : 'No Scorer Assigned — open Scorers from menu to add',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: tScorers.isNotEmpty ? adaptiveEmeraldFg(context) : adaptiveWarningFg(context),
                              ),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        if (t.status == 'draft')
                          ElevatedButton.icon(
                            onPressed: () => _changeTournamentStatus(t, 'published', 'Publish'),
                            icon: const Icon(Icons.publish_rounded, size: 15),
                            label: const Text('Publish'),
                          )
                        else if (t.status == 'suspended' || t.status == 'postponed')
                          ElevatedButton.icon(
                            onPressed: () => _changeTournamentStatus(t, 'published', 'Publish'),
                            icon: const Icon(Icons.play_arrow_rounded, size: 15),
                            label: const Text('Resume'),
                          )
                        else if (['published', 'registration_open'].contains(t.status))
                          OutlinedButton.icon(
                            onPressed: () => _changeTournamentStatus(t, 'suspended', 'Pause'),
                            icon: const Icon(Icons.pause_rounded, size: 15),
                            label: const Text('Pause'),
                          )
                        else
                          OutlinedButton.icon(
                            onPressed: () => _openEditTournament(t),
                            icon: const Icon(Icons.edit_outlined, size: 15),
                            label: const Text('Edit'),
                          ),
                        const Spacer(),
                        PopupMenuButton<String>(
                          tooltip: 'More tournament actions',
                          onSelected: (value) async {
                            if (value == 'edit') {
                              _openEditTournament(t);
                            } else if (value == 'awards') {
                              _openSeriesAwardsDialog(t);
                            } else if (value == 'publish') {
                              _changeTournamentStatus(t, 'published', 'Publish');
                            } else if (value == 'open_entry') {
                              final nextDetails = Map<String, dynamic>.from(t.prizeDetails)..['allow_team_entry'] = true;
                              final ok = await SupabaseService.instance.updateTournament(t.id, {'prize_details': nextDetails});
                              if (!mounted) return;
                              _snack(ok ? 'Team Entry OPENED for "${t.name}"!' : 'Could not update team entry.');
                              if (ok) _load(silent: true);
                            } else if (value == 'close_entry') {
                              final nextDetails = Map<String, dynamic>.from(t.prizeDetails)..['allow_team_entry'] = false;
                              final ok = await SupabaseService.instance.updateTournament(t.id, {'prize_details': nextDetails});
                              if (!mounted) return;
                              _snack(ok ? 'Team Entry CLOSED for "${t.name}"!' : 'Could not update team entry.');
                              if (ok) _load(silent: true);
                            } else if (value == 'pause') {
                              _changeTournamentStatus(t, 'suspended', 'Pause');
                            } else if (value == 'archive') {
                              final okConfirm = await showConfirmDialog(
                                context,
                                title: 'Archive Tournament?',
                                message: 'Archive "${t.name}"? It will be hidden from public discovery but retained for audit.',
                                confirmLabel: 'Archive',
                                isDanger: true,
                              );
                              if (!okConfirm || !mounted) return;
                              final ok = await SupabaseService.instance.deleteTournament(t.id);
                              if (!mounted) return;
                              _snack(ok ? 'Tournament archived' : 'Archive failed');
                              if (ok) _load(silent: true);
                            } else if (value == 'delete_permanent') {
                              final okConfirm = await showDoubleConfirmDeleteDialog(
                                context,
                                title: 'Delete Tournament Permanently?',
                                message: 'Permanently delete "${t.name}"? This cannot be undone.',
                                itemLabel: 'tournament "${t.name}"',
                              );
                              if (!okConfirm || !mounted) return;
                              final res = await SupabaseService.instance.permanentDeleteTournament(t.id);
                              if (!mounted) return;
                              _snack(res.ok ? 'Tournament deleted permanently' : (res.error ?? 'Delete failed'));
                              if (res.ok) _load(silent: true);
                            } else if (value == 'ledger') {
                              _openExpenseLedgerDialog(t);
                            } else if (value == 'owner') {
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
                                  builder: (ctx2, setDlg) => AlertDialog(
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
                              if (res.ok) _load(silent: true);
                            }
                          },
                          itemBuilder: (_) => [
                            if (t.status != 'draft')
                              const PopupMenuItem(value: 'edit', child: Text('Edit tournament')),
                            const PopupMenuItem(value: 'awards', child: Text('Series awards & honors')),
                            const PopupMenuItem(value: 'ledger', child: Text('Hisaab / Expense Ledger')),
                            if (AuthService.instance.user.role == UserRole.admin)
                              const PopupMenuItem(value: 'owner', child: Text('Assign / transfer owner')),
                            if (t.status != 'draft' && t.status != 'suspended')
                              const PopupMenuItem(value: 'pause', child: Text('Pause / suspend')),
                            if (t.prizeDetails['allow_team_entry'] != true &&
                                (t.status == 'ongoing' || t.status == 'live' || t.status == 'registration_closed' || t.status == 'published'))
                              const PopupMenuItem(value: 'open_entry', child: Text('Re-open Team Entry')),
                            if (t.prizeDetails['allow_team_entry'] == true ||
                                (t.prizeDetails['allow_team_entry'] != false && t.status == 'registration_open'))
                              const PopupMenuItem(value: 'close_entry', child: Text('Close Team Entry')),
                            if (t.status == 'suspended' || t.status == 'postponed' || t.status == 'cancelled')
                              const PopupMenuItem(value: 'publish', child: Text('Publish / resume')),
                            const PopupMenuItem(
                              value: 'archive',
                              child: Text('Archive', style: TextStyle(color: AppColors.danger)),
                            ),
                            const PopupMenuItem(
                              value: 'delete_permanent',
                              child: Text('Delete permanently', style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800)),
                            ),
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
        ],
      ),
    );
  }

  Future<void> _changeTournamentStatus(
    TournamentModel t,
    String status,
    String label,
  ) async {
    if (status == 'suspended') {
      final ok = await showConfirmDialog(
        context,
        title: 'Pause Tournament?',
        message: 'Pause "${t.name}"? Public discovery hides paused events until resumed.',
        confirmLabel: 'Pause',
      );
      if (!ok || !mounted) return;
    }
    final res = await SupabaseService.instance.setTournamentStatus(t.id, status);
    if (!mounted) return;
    _snack(res.ok ? '$label applied to ${t.name}' : (res.error ?? '$label failed'));
    if (res.ok) _load(silent: true);
  }

  Future<void> _openExpenseLedgerDialog(TournamentModel t) async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'cm_ledger_${t.id}';
    final raw = prefs.getString(key);
    final List<Map<String, dynamic>> items = [];
    if (raw != null && raw.isNotEmpty) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is List) {
          for (final e in decoded) {
            if (e is Map) {
              items.add({
                'title': e['title']?.toString() ?? 'Expense',
                'amount': (e['amount'] is num) ? (e['amount'] as num).toInt() : (int.tryParse(e['amount']?.toString() ?? '0') ?? 0),
                'type': e['type']?.toString() == 'income' ? 'income' : 'expense',
              });
            }
          }
        }
      } catch (_) {}
    }

    final approvedRegs = _regs.where((r) => r.tournamentId == t.id && r.status == 'approved').toList();
    final autoEntryIncome = approvedRegs.fold<int>(0, (sum, r) => sum + r.amountPaid);

    Future<void> save() async {
      await prefs.setString(key, jsonEncode(items));
    }

    if (!mounted) return;
    final titleCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    String entryType = 'expense';

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx2, setD) {
          final extraIncome = items.where((e) => e['type'] == 'income').fold<int>(0, (s, e) => s + (e['amount'] as int));
          final totalExpense = items.where((e) => e['type'] == 'expense').fold<int>(0, (s, e) => s + (e['amount'] as int));
          final totalIncome = autoEntryIncome + extraIncome;
          final balance = totalIncome - totalExpense;
          return AlertDialog(
            title: Text('Hisaab: ${t.name}', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
            content: SizedBox(
              width: 340,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: adaptiveEmeraldBg(ctx2),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: adaptiveBorder(ctx2)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Entry Fees (${approvedRegs.length} approved): ₹$autoEntryIncome', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                          Text('Total Income: ₹$totalIncome', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.emerald)),
                          Text('Total Expense: ₹$totalExpense', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.danger)),
                          const Divider(height: 12),
                          Text(
                            'Net Balance: ₹$balance',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w900,
                              color: balance >= 0 ? AppColors.emeraldDark : AppColors.danger,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: titleCtrl,
                      decoration: const InputDecoration(
                        labelText: 'Item (e.g. Umpire, Balls, Prize, Sponsor)',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: amountCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(
                              labelText: 'Amount (₹)',
                              border: OutlineInputBorder(),
                              isDense: true,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        DropdownButton<String>(
                          value: entryType,
                          items: const [
                            DropdownMenuItem(value: 'expense', child: Text('Expense')),
                            DropdownMenuItem(value: 'income', child: Text('Income')),
                          ],
                          onChanged: (v) => setD(() => entryType = v ?? 'expense'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    ElevatedButton.icon(
                      onPressed: () async {
                        final nm = titleCtrl.text.trim();
                        final amt = int.tryParse(amountCtrl.text.trim()) ?? 0;
                        if (nm.isEmpty || amt <= 0) return;
                        setD(() {
                          items.insert(0, {'title': nm, 'amount': amt, 'type': entryType});
                          titleCtrl.clear();
                          amountCtrl.clear();
                        });
                        await save();
                      },
                      icon: const Icon(Icons.add_rounded, size: 16),
                      label: const Text('Add Entry'),
                    ),
                    const SizedBox(height: 10),
                    if (items.isEmpty)
                      Text('No custom entries yet.', style: TextStyle(fontSize: 11, color: adaptiveMuted(ctx2)), textAlign: TextAlign.center)
                    else
                      ...items.asMap().entries.map((entry) {
                        final idx = entry.key;
                        final it = entry.value;
                        final isInc = it['type'] == 'income';
                        return ListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          title: Text('${it['title']}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${isInc ? '+' : '-'}₹${it['amount']}',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                  color: isInc ? AppColors.emerald : AppColors.danger,
                                ),
                              ),
                              IconButton(
                                icon: const Icon(Icons.close, size: 15),
                                onPressed: () async {
                                  setD(() => items.removeAt(idx));
                                  await save();
                                },
                              ),
                            ],
                          ),
                        );
                      }),
                  ],
                ),
              ),
            ),
            actions: [
              TextButton.icon(
                onPressed: () {
                  final lines = items.map((e) => '• ${e['title']}: ${e['type'] == 'income' ? '+' : '-'}₹${e['amount']}').join('\n');
                  Share.share(
                    '💰 *${t.name} — Hisaab Summary*\n\nEntry Fees (${approvedRegs.length} teams): ₹$autoEntryIncome\nTotal Income: ₹$totalIncome\nTotal Expense: ₹$totalExpense\nNet Balance: ₹$balance${lines.isNotEmpty ? '\n\nEntries:\n$lines' : ''}',
                  );
                },
                icon: const Icon(Icons.share_rounded, size: 16),
                label: const Text('Share'),
              ),
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
            ],
          );
        },
      ),
    );
  }

  Widget _buildApprovals() {
    final pendingList = _regs.where((r) => r.status != 'approved' && r.status != 'rejected').toList();
    final eligibleTournaments = _tournaments.where((t) {
      if (t.archivedAt != null && t.archivedAt!.isNotEmpty) return false;
      final st = t.status.trim().toLowerCase();
      return st == 'ongoing' || st == 'published' || st == 'registration_open';
    }).toList();
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ElevatedButton.icon(
            onPressed: () {
              if (eligibleTournaments.isEmpty) {
                _snack('No open, published, or ongoing tournament available. Only registration_open, published, or ongoing tournaments accept teams.');
                return;
              }
              String tid = eligibleTournaments.first.id;
              final tNameCtrl = TextEditingController();
              final shortNameCtrl = TextEditingController();
              final cNameCtrl = TextEditingController();
              final cPhoneCtrl = TextEditingController();
              final cityCtrl = TextEditingController();
              final feeCtrl = TextEditingController(text: '0');
              final quickSquadCtrl = TextEditingController();
              String? logoUrl;
              bool uploadingLogo = false;
              bool saving = false;
              Navigator.of(context).push<void>(
                MaterialPageRoute(
                  builder: (ctx) => StatefulBuilder(
                    builder: (ctx2, setD) => Scaffold(
                      appBar: AppBar(
                        title: const Text('Add Team', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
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
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                    decoration: BoxDecoration(
                                      color: adaptiveEmeraldBg(ctx2),
                                      borderRadius: BorderRadius.circular(10),
                                      border: Border.all(color: AppColors.emerald.withValues(alpha: 0.35)),
                                    ),
                                    child: Text(
                                      'No Captain Email/Password required — team is approved directly without creating a Captain login ID.',
                                      style: TextStyle(fontSize: 11, height: 1.35, color: adaptiveEmeraldFg(ctx2)),
                                    ),
                                  ),
                                  const SizedBox(height: 12),
                                  DropdownButtonFormField<String>(
                                    value: tid,
                                    isExpanded: true,
                                    decoration: const InputDecoration(
                                      labelText: 'Tournament * (Open / Published / Ongoing)',
                                    ),
                                    items: eligibleTournaments
                                        .map(
                                          (t) => DropdownMenuItem(
                                            value: t.id,
                                            child: Text(
                                              '${t.name} (${t.status.trim().toUpperCase()})',
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                        )
                                        .toList(),
                                    onChanged: (v) => setD(() => tid = v ?? tid),
                                  ),
                                  const SizedBox(height: 10),
                                  TextField(
                                    controller: tNameCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Team Name *',
                                      hintText: 'Enter team name',
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: TextField(
                                          controller: shortNameCtrl,
                                          maxLength: 5,
                                          textCapitalization: TextCapitalization.characters,
                                          decoration: const InputDecoration(
                                            labelText: 'Short Name (Optional)',
                                            hintText: 'e.g. SPL',
                                            counterText: '',
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 10),
                                      OutlinedButton.icon(
                                        onPressed: uploadingLogo
                                            ? null
                                            : () async {
                                                final picked = await ImagePicker().pickImage(
                                                  source: ImageSource.gallery,
                                                  imageQuality: 70,
                                                  maxWidth: 600,
                                                );
                                                if (picked == null) return;
                                                setD(() => uploadingLogo = true);
                                                final up = await SupabaseService.instance.uploadImage(
                                                  fileName: 'team_logo_${DateTime.now().millisecondsSinceEpoch}.jpg',
                                                  base64Data: base64Encode(await picked.readAsBytes()),
                                                  folder: 'teams',
                                                );
                                                if (!ctx2.mounted) return;
                                                setD(() {
                                                  uploadingLogo = false;
                                                  if (up.ok && up.data != null) {
                                                    logoUrl = up.data;
                                                  }
                                                });
                                                if (!up.ok) {
                                                  _snack(up.error ?? 'Could not upload team logo');
                                                }
                                              },
                                        icon: Icon(
                                          logoUrl != null ? Icons.check_circle_rounded : Icons.image_outlined,
                                          size: 16,
                                          color: logoUrl != null ? AppColors.emerald : null,
                                        ),
                                        label: Text(
                                          uploadingLogo
                                              ? 'Uploading...'
                                              : (logoUrl != null ? 'Logo ✓' : 'Logo'),
                                          style: const TextStyle(fontSize: 12),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 10),
                                  TextField(
                                    controller: cNameCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'Captain Name *',
                                      hintText: 'Enter captain full name',
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  TextField(
                                    controller: cPhoneCtrl,
                                    keyboardType: TextInputType.phone,
                                    decoration: const InputDecoration(
                                      labelText: 'Captain Mobile (Optional)',
                                      hintText: '10-digit mobile number',
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  TextField(
                                    controller: cityCtrl,
                                    decoration: const InputDecoration(
                                      labelText: 'City / Locality',
                                      hintText: 'Enter ground or city',
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  TextField(
                                    controller: feeCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(
                                      labelText: 'Entry Fee Paid (₹)',
                                      hintText: '0',
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  TextField(
                                    controller: quickSquadCtrl,
                                    maxLines: 2,
                                    decoration: const InputDecoration(
                                      labelText: 'Quick-Add Squad (Optional)',
                                      hintText: 'Comma-separated names, e.g. Rohit, Virat, Bumrah',
                                    ),
                                  ),
                                  const SizedBox(height: 16),
                                  ElevatedButton(
                                    onPressed: saving || uploadingLogo
                                        ? null
                                        : () async {
                                            final desiredName = tNameCtrl.text.trim();
                                            if (desiredName.isEmpty || cNameCtrl.text.trim().isEmpty) {
                                              _snack('Enter Team Name & Captain Name.');
                                              return;
                                            }
                                            final duplicateExists = _regs.any(
                                              (r) =>
                                                  r.tournamentId == tid &&
                                                  r.status.toLowerCase() != 'rejected' &&
                                                  r.teamName.trim().toLowerCase() == desiredName.toLowerCase(),
                                            );
                                            if (duplicateExists) {
                                              _snack('Team "$desiredName" already exists in this tournament.');
                                              return;
                                            }
                                            setD(() => saving = true);
                                            final quickSquad = quickSquadCtrl.text
                                                .split(RegExp(r'[,\n]+'))
                                                .map((s) => s.trim())
                                                .where((s) => s.isNotEmpty)
                                                .map((name) => <String, dynamic>{
                                                      'name': name,
                                                      'role': 'All-Rounder',
                                                      'batting_style': 'Right-Handed',
                                                      'bowling_style': 'Right-Arm Medium',
                                                    })
                                                .toList();
                                            final res = await SupabaseService.instance.registerTeam(
                                              tournamentId: tid,
                                              teamName: tNameCtrl.text.trim(),
                                              captainName: cNameCtrl.text.trim(),
                                              captainPhone: cPhoneCtrl.text.trim().isEmpty ? '0000000000' : cPhoneCtrl.text.trim(),
                                              cityVillage: cityCtrl.text.trim().isEmpty ? 'Local Ground' : cityCtrl.text.trim(),
                                              utrNumber: '',
                                              amountPaid: int.tryParse(feeCtrl.text.trim()) ?? 0,
                                              paymentMethod: 'cash',
                                              logoUrl: logoUrl,
                                              squad: quickSquad,
                                            );
                                            if (res.ok) {
                                              final desiredShort = shortNameCtrl.text.trim().toUpperCase();
                                              if (desiredShort.isNotEmpty) {
                                                await SupabaseService.instance.createTeam(
                                                  name: tNameCtrl.text.trim(),
                                                  shortName: desiredShort,
                                                  city: cityCtrl.text.trim().isEmpty ? 'Local Ground' : cityCtrl.text.trim(),
                                                  logoUrl: logoUrl,
                                                );
                                              }
                                              await _load(silent: true);
                                              if (ctx.mounted) Navigator.pop(ctx);
                                              _snack('Team "${tNameCtrl.text.trim()}" added directly by Host!');
                                            } else {
                                              setD(() => saving = false);
                                              _snack(res.error ?? 'Failed to add team');
                                            }
                                          },
                                    child: Text(saving ? 'Adding...' : 'Add Team'),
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
            },
            icon: const Icon(Icons.group_add_rounded, size: 18),
            label: const Text('Add Team'),
          ),
          const SizedBox(height: 12),
          if (pendingList.length > 1)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: OutlinedButton.icon(
                onPressed: () async {
                  final approvedPhones = _regs
                      .where((r) => r.status == 'approved')
                      .map((r) => r.captainPhone.replaceAll(RegExp(r'\D'), ''))
                      .where((p) => p.length >= 10)
                      .map((p) => p.substring(p.length - 10))
                      .toSet();
                  int removed = 0;
                  for (final p in pendingList) {
                    final d = p.captainPhone.replaceAll(RegExp(r'\D'), '');
                    final tail = d.length >= 10 ? d.substring(d.length - 10) : '';
                    if (tail.isNotEmpty && approvedPhones.contains(tail)) {
                      await SupabaseService.instance.deleteRegistration(p.id);
                      removed++;
                    }
                  }
                  _snack(removed > 0 ? 'Removed $removed duplicate pending entries!' : 'No duplicate pending entries found.');
                  if (removed > 0) _load(silent: true);
                },
                icon: const Icon(Icons.cleaning_services_outlined, size: 16),
                label: const Text('Clean Duplicate Pending Entries'),
              ),
            ),
          if (_regs.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text('No team registrations yet.', style: TextStyle(color: AppColors.textMuted)),
              ),
            )
          else
            ..._regs.map(
                  (r) {
                    final st = r.status.toLowerCase();
                    final isApproved = st == 'approved';
                    final isRejected = st == 'rejected';
                    final badgeLabel = isApproved ? 'APPROVED' : isRejected ? 'REJECTED' : 'PENDING';
                    final badgeBg = isApproved
                        ? adaptiveEmeraldBg(context)
                        : isRejected
                            ? adaptiveDangerBg(context)
                            : adaptiveWarningBg(context);
                    final badgeFg = isApproved
                        ? adaptiveEmeraldFg(context)
                        : isRejected
                            ? adaptiveDangerFg(context)
                            : adaptiveWarningFg(context);
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                if (r.logoUrl != null && r.logoUrl!.startsWith('http')) ...[
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: Image.network(r.logoUrl!, width: 40, height: 40, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const SizedBox.shrink()),
                                  ),
                                  const SizedBox(width: 10),
                                ],
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(r.teamName, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                                      const SizedBox(height: 2),
                                      Text('Captain: ${r.captainName} (${r.captainPhone}) • Players: ${r.squad.length} • UTR: ${r.utrNumber.isEmpty ? 'Cash' : r.utrNumber}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                                    ],
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(color: badgeBg, borderRadius: BorderRadius.circular(10)),
                                  child: Text(badgeLabel, style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: badgeFg)),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if (!isApproved)
                                  ElevatedButton(
                                    onPressed: () async {
                                      await SupabaseService.instance.updateRegistrationStatus(r.id, 'approved');
                                      _load(silent: true);
                                    },
                                    child: const Text('Approve'),
                                  ),
                                if (!isRejected)
                                  OutlinedButton(
                                    onPressed: () async {
                                      await SupabaseService.instance.updateRegistrationStatus(r.id, 'rejected');
                                      _load(silent: true);
                                    },
                                    child: const Text('Reject'),
                                  ),
                                OutlinedButton.icon(
                                  onPressed: () => _openCaptainSquadManager(r),
                                  icon: const Icon(Icons.groups_outlined, size: 15),
                                  label: const Text('Manage Team & Players'),
                                ),
                                OutlinedButton.icon(
                                  onPressed: () {
                                    final digits = r.captainPhone.replaceAll(RegExp(r'\D'), '');
                                    final phone = digits.length == 10 ? '91$digits' : digits;
                                    final msg = '🏏 *CricketMitra Team Update*\n\n'
                                        'Team: ${r.teamName}\n'
                                        'Captain: ${r.captainName}\n'
                                        'Status: $badgeLabel\n'
                                        'Paid: ₹${r.amountPaid}\n'
                                        'UTR: ${r.utrNumber.isEmpty ? 'Cash on Ground' : r.utrNumber}\n'
                                        'Portal: https://cricketmitra.in/tournaments';
                                    final uri = Uri.parse(
                                      phone.isNotEmpty
                                          ? 'https://wa.me/$phone?text=${Uri.encodeComponent(msg)}'
                                          : 'https://wa.me/?text=${Uri.encodeComponent(msg)}',
                                    );
                                    launchUrl(uri, mode: LaunchMode.externalApplication);
                                  },
                                  icon: const Icon(Icons.chat_outlined, size: 14),
                                  label: const Text('WhatsApp'),
                                ),
                                IconButton(
                                  tooltip: 'Archive Team Entry',
                                  onPressed: () async {
                                    final okConfirm = await showConfirmDialog(
                                      context,
                                      title: 'Archive Team Entry?',
                                      message: 'Archive "${r.teamName}" from this tournament? It will be hidden but retained for audit.',
                                      confirmLabel: 'Archive',
                                      isDanger: true,
                                    );
                                    if (!okConfirm) return;
                                    await SupabaseService.instance.deleteRegistration(r.id);
                                    _snack('Team registration archived');
                                    _load(silent: true);
                                  },
                                  icon: const Icon(Icons.archive_outlined, color: AppColors.danger, size: 20),
                                ),
                                if (AuthService.instance.user.role == UserRole.admin)
                                  IconButton(
                                    tooltip: 'Delete Team Entry Permanently',
                                    onPressed: () async {
                                      final okConfirm = await showDoubleConfirmDeleteDialog(
                                        context,
                                        title: 'Delete Registration Permanently?',
                                        message: 'Permanently delete "${r.teamName}" registration? This cannot be undone.',
                                        itemLabel: 'registration "${r.teamName}"',
                                      );
                                      if (!okConfirm) return;
                                      final res = await SupabaseService.instance.permanentDeleteRegistration(r.id);
                                      if (!mounted) return;
                                      _snack(res.ok ? 'Registration deleted permanently.' : (res.error ?? 'Delete failed.'));
                                      if (res.ok) _load(silent: true);
                                    },
                                    icon: const Icon(Icons.delete_forever_outlined, color: AppColors.danger, size: 20),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
          Builder(builder: (ctx) {
            final regTeamNames = _regs.map((r) => r.teamName.trim().toLowerCase()).where((n) => n.isNotEmpty).toSet();
            final otherTeams = _teams
                .where((t) => !regTeamNames.contains(t.name.trim().toLowerCase()))
                .toList();
            if (otherTeams.isEmpty) return const SizedBox.shrink();
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 18),
                Text(
                  'Other Teams (${otherTeams.length})',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
                ),
                const SizedBox(height: 6),
                ...otherTeams.map((t) => Card(
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        dense: true,
                        leading: (t.logoUrl != null && t.logoUrl!.startsWith('http'))
                            ? ClipRRect(
                                borderRadius: BorderRadius.circular(8),
                                child: Image.network(t.logoUrl!, width: 34, height: 34, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.groups_outlined, color: AppColors.emerald)),
                              )
                            : const Icon(Icons.groups_outlined, color: AppColors.emerald),
                        title: Text(t.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                        subtitle: Text('${t.shortName} • ${t.city.isEmpty ? '—' : t.city} • ${t.matchesWon} wins', style: const TextStyle(fontSize: 11)),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: 'Edit Team',
                          icon: const Icon(Icons.edit_outlined, size: 18),
                          onPressed: () async {
                            final nameCtrl = TextEditingController(text: t.name);
                            final shortCtrl = TextEditingController(text: t.shortName);
                            final cityCtrl = TextEditingController(text: t.city);
                            String? logoUrl = t.logoUrl;
                            bool uploadingLogo = false;
                            bool saving = false;
                            await Navigator.of(context).push<void>(
                              MaterialPageRoute(
                                builder: (ctx) => StatefulBuilder(
                                  builder: (ctx2, setD) => Scaffold(
                                    appBar: AppBar(
                                      title: const Text('Edit Team', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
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
                                                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Team Name *', hintText: 'Enter team name')),
                                                const SizedBox(height: 10),
                                                Row(
                                                  children: [
                                                    Expanded(
                                                      child: TextField(
                                                        controller: shortCtrl,
                                                        maxLength: 5,
                                                        textCapitalization: TextCapitalization.characters,
                                                        decoration: const InputDecoration(labelText: 'Short Name', hintText: 'e.g. SPL', counterText: ''),
                                                      ),
                                                    ),
                                                    const SizedBox(width: 10),
                                                    OutlinedButton.icon(
                                                      onPressed: uploadingLogo
                                                          ? null
                                                          : () async {
                                                              final picked = await ImagePicker().pickImage(
                                                                source: ImageSource.gallery,
                                                                imageQuality: 70,
                                                                maxWidth: 600,
                                                              );
                                                              if (picked == null) return;
                                                              setD(() => uploadingLogo = true);
                                                              final up = await SupabaseService.instance.uploadImage(
                                                                fileName: 'team_logo_${DateTime.now().millisecondsSinceEpoch}.jpg',
                                                                base64Data: base64Encode(await picked.readAsBytes()),
                                                                folder: 'teams',
                                                              );
                                                              if (!ctx2.mounted) return;
                                                              setD(() {
                                                                uploadingLogo = false;
                                                                if (up.ok && up.data != null) logoUrl = up.data;
                                                              });
                                                              if (!up.ok) _snack(up.error ?? 'Could not upload team logo');
                                                            },
                                                      icon: Icon(
                                                        logoUrl != null && logoUrl!.isNotEmpty ? Icons.check_circle_rounded : Icons.image_outlined,
                                                        size: 16,
                                                        color: logoUrl != null && logoUrl!.isNotEmpty ? AppColors.emerald : null,
                                                      ),
                                                      label: Text(
                                                        uploadingLogo ? 'Uploading...' : (logoUrl != null && logoUrl!.isNotEmpty ? 'Logo ✓' : 'Logo'),
                                                        style: const TextStyle(fontSize: 12),
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                                const SizedBox(height: 10),
                                                TextField(controller: cityCtrl, decoration: const InputDecoration(labelText: 'City / Locality', hintText: 'Enter ground or city')),
                                                const SizedBox(height: 16),
                                                ElevatedButton(
                                                  onPressed: saving || uploadingLogo
                                                      ? null
                                                      : () async {
                                                          if (nameCtrl.text.trim().isEmpty) return;
                                                          setD(() => saving = true);
                                                          final res = await SupabaseService.instance.updateTeam(t.id, {
                                                            'name': nameCtrl.text.trim(),
                                                            if (shortCtrl.text.trim().isNotEmpty) 'short_name': shortCtrl.text.trim().toUpperCase(),
                                                            'city': cityCtrl.text.trim(),
                                                            if (logoUrl != null && logoUrl!.isNotEmpty) 'logo_url': logoUrl,
                                                          });
                                                          if (!ctx.mounted) return;
                                                          if (res.ok) {
                                                            Navigator.pop(ctx);
                                                            _snack('Team updated.');
                                                            _load(silent: true);
                                                          } else {
                                                            setD(() => saving = false);
                                                            _snack(res.error ?? 'Could not update team.');
                                                          }
                                                        },
                                                  child: Text(saving ? 'Saving...' : 'Save Changes'),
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
                          },
                        ),
                        IconButton(
                          tooltip: 'Archive Team',
                          icon: const Icon(Icons.archive_outlined, size: 18, color: AppColors.danger),
                          onPressed: () async {
                            final okConfirm = await showConfirmDialog(
                              context,
                              title: 'Archive Team?',
                              message: 'Archive "${t.name}"? Historical matches remain safe.',
                              confirmLabel: 'Archive',
                              isDanger: true,
                            );
                            if (!okConfirm) return;
                            final ok = await SupabaseService.instance.archiveTeam(t.id);
                            _snack(ok ? 'Team archived.' : 'Could not archive team.');
                            if (ok) _load(silent: true);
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
                            _snack(res.ok ? 'Team deleted.' : (res.error ?? 'Could not delete team.'));
                            if (res.ok) _load(silent: true);
                          },
                        ),
                      ],
                    ),
                  ),
                )),
              ],
            );
          }),
        ],
      ),
    );
  }

  ({List<String> teams, Map<String, String> badges, String hint}) _eligibleTeamsForStage(
    String tournamentId,
    String stage,
    List<String> allApproved,
  ) {
    final tObj = _tournaments.where((t) => t.id == tournamentId).firstOrNull;
    final rawFmt =
        (tObj?.prizeDetails['format'] ?? tObj?.prizeDetails['tournament_format'] ?? '')
            .toString()
            .toLowerCase();
    final isKnockoutTournament = rawFmt.isEmpty ||
        rawFmt.contains('knockout') ||
        rawFmt.contains('elimination');

    final completed = _matches
        .where((m) =>
            m.tournamentId == tournamentId &&
            m.status.toLowerCase() == 'completed')
        .toList();

    final wins = <String, int>{};
    final losses = <String, int>{};
    final played = <String, int>{};
    final leagueWins = <String, int>{};
    final qfWins = <String, int>{};
    final sfWins = <String, int>{};
    final eliminatedKeys = <String>{};

    String norm(String s) => s.trim().toLowerCase();

    // Map lowercase approved team name -> canonical approved display name
    final canonicalByKey = <String, String>{
      for (final t in allApproved) norm(t): t,
    };

    String canonicalFor(String rawName) {
      final k = norm(rawName);
      if (canonicalByKey.containsKey(k)) return canonicalByKey[k]!;
      // Fuzzy prefix match (e.g. "Zafar Electronics" vs "Zafar Electronics (Sahibganj)")
      for (final entry in canonicalByKey.entries) {
        if (k.isNotEmpty &&
            (entry.key.startsWith(k) || k.startsWith(entry.key))) {
          return entry.value;
        }
      }
      return rawName.trim();
    }

    ({String? winner, String? loser}) detectOutcome(MatchModel m) {
      final aName = canonicalFor(m.teamAName);
      final bName = canonicalFor(m.teamBName);
      final wId = (m.winnerTeamId ?? '').trim();
      if (wId.isNotEmpty) {
        if (wId == m.teamAId && aName.isNotEmpty) {
          return (winner: aName, loser: bName.isNotEmpty ? bName : null);
        }
        if (wId == m.teamBId && bName.isNotEmpty) {
          return (winner: bName, loser: aName.isNotEmpty ? aName : null);
        }
      }
      final wm = m.winMargin.toLowerCase();
      if (wm.isEmpty ||
          wm.contains('tied') ||
          wm.contains('no result') ||
          wm.contains('abandoned')) {
        return (winner: null, loser: null);
      }
      final aLow = norm(m.teamAName);
      final bLow = norm(m.teamBName);
      final aMatch = aLow.isNotEmpty && wm.contains(aLow);
      final bMatch = bLow.isNotEmpty && wm.contains(bLow);
      if (aMatch && !bMatch) return (winner: aName, loser: bName.isNotEmpty ? bName : null);
      if (bMatch && !aMatch) return (winner: bName, loser: aName.isNotEmpty ? aName : null);
      return (winner: null, loser: null);
    }

    for (final m in completed) {
      final a = canonicalFor(m.teamAName);
      final b = canonicalFor(m.teamBName);
      final aKey = norm(a);
      final bKey = norm(b);
      if (aKey.isNotEmpty) played[aKey] = (played[aKey] ?? 0) + 1;
      if (bKey.isNotEmpty) played[bKey] = (played[bKey] ?? 0) + 1;

      final outcome = detectOutcome(m);
      if (outcome.winner == null) continue;
      final wKey = norm(outcome.winner!);
      final lKey = outcome.loser != null ? norm(outcome.loser!) : '';
      wins[wKey] = (wins[wKey] ?? 0) + 1;
      if (lKey.isNotEmpty) {
        losses[lKey] = (losses[lKey] ?? 0) + 1;
      }

      final rn = m.roundName.toLowerCase();
      final isSf = rn.contains('semi');
      final isQf = !isSf && rn.contains('quarter');
      final isFinal = !isSf && !isQf && rn.contains('final');
      if (isSf) {
        sfWins[wKey] = (sfWins[wKey] ?? 0) + 1;
        if (lKey.isNotEmpty) eliminatedKeys.add(lKey);
      } else if (isQf) {
        qfWins[wKey] = (qfWins[wKey] ?? 0) + 1;
        if (lKey.isNotEmpty) eliminatedKeys.add(lKey);
      } else if (isFinal) {
        if (lKey.isNotEmpty) eliminatedKeys.add(lKey);
      } else {
        leagueWins[wKey] = (leagueWins[wKey] ?? 0) + 1;
        // In a knockout tournament, losing any Round 1 / League match knocks the team out!
        if (isKnockoutTournament && lKey.isNotEmpty) {
          eliminatedKeys.add(lKey);
        }
      }
    }

    final badges = <String, String>{};
    for (final t in allApproved) {
      final k = norm(t);
      final w = wins[k] ?? 0;
      final l = losses[k] ?? 0;
      final p = played[k] ?? 0;
      if ((sfWins[k] ?? 0) > 0) {
        badges[t] = 'SF Winner';
      } else if ((qfWins[k] ?? 0) > 0 && !eliminatedKeys.contains(k)) {
        badges[t] = 'QF Winner';
      } else if (eliminatedKeys.contains(k)) {
        badges[t] = 'OUT • ${w}W-${l}L';
      } else if (p > 0) {
        badges[t] = '${w}W-${l}L';
      }
    }

    final activeTeams = allApproved
        .where((t) => !eliminatedKeys.contains(norm(t)))
        .toList();
    final knockedOutCount = allApproved.length - activeTeams.length;
    final outNote =
        knockedOutCount > 0 ? ' • $knockedOutCount knocked-out hidden' : '';

    final stLower = stage.toLowerCase();
    if (stLower.contains('semi')) {
      final qfWinners = activeTeams
          .where((t) => (qfWins[norm(t)] ?? 0) > 0)
          .toList();
      if (qfWinners.isNotEmpty) {
        return (
          teams: qfWinners,
          badges: badges,
          hint: 'QF winners eligible for Semi Final (${qfWinners.length})$outNote.',
        );
      }
      final lgWinners = activeTeams
          .where((t) => (leagueWins[norm(t)] ?? 0) > 0)
          .toList();
      if (lgWinners.isNotEmpty) {
        return (
          teams: lgWinners,
          badges: badges,
          hint: 'No QF results yet — League winners (${lgWinners.length})$outNote.',
        );
      }
      return (
        teams: activeTeams,
        badges: badges,
        hint: 'Active teams for Semi Final (${activeTeams.length})$outNote.',
      );
    }

    if (stLower.contains('quarter')) {
      final lgWinners = activeTeams
          .where((t) => (leagueWins[norm(t)] ?? 0) > 0)
          .toList();
      if (lgWinners.isNotEmpty) {
        return (
          teams: lgWinners,
          badges: badges,
          hint: 'League winners eligible for Quarter Final (${lgWinners.length})$outNote.',
        );
      }
      return (
        teams: activeTeams,
        badges: badges,
        hint: 'Active teams for Quarter Final (${activeTeams.length})$outNote.',
      );
    }

    if (stLower.contains('final')) {
      final sfWinners = activeTeams
          .where((t) => (sfWins[norm(t)] ?? 0) > 0)
          .toList();
      if (sfWinners.isNotEmpty) {
        return (
          teams: sfWinners,
          badges: badges,
          hint: 'Semi Final winners eligible for Final (${sfWinners.length})$outNote.',
        );
      }
      final qfWinners = activeTeams
          .where((t) => (qfWins[norm(t)] ?? 0) > 0)
          .toList();
      if (qfWinners.isNotEmpty) {
        return (
          teams: qfWinners,
          badges: badges,
          hint: 'No SF results yet — QF winners (${qfWinners.length})$outNote.',
        );
      }
      return (
        teams: activeTeams,
        badges: badges,
        hint: 'Active teams for Final (${activeTeams.length})$outNote.',
      );
    }

    return (
      teams: activeTeams,
      badges: badges,
      hint: 'Eligible teams for $stage (${activeTeams.length})$outNote.',
    );
  }

  Widget _buildMatches() {
    final targetTid = _mTournamentId ?? (_tournaments.isNotEmpty ? _tournaments.first.id : null);
    final approvedTeams = _regs
        .where((r) => r.status == 'approved' && (targetTid == null || r.tournamentId == targetTid))
        .map((r) => r.teamName)
        .toSet()
        .toList();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () => setState(() => _showMatchForm = !_showMatchForm),
              icon: Icon(_showMatchForm ? Icons.close : Icons.add_circle_outline),
              label: Text(_showMatchForm ? 'Close Form' : 'Schedule Match'),
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _openManualTossInScorer,
                  icon: const Icon(Icons.toll_rounded, size: 16),
                  label: const Text('Toss', style: TextStyle(fontSize: 12)),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _openDlsCalculator,
                  icon: const Icon(Icons.umbrella_rounded, size: 16),
                  label: const Text('DLS', style: TextStyle(fontSize: 12)),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _generateKnockoutFixtures(approvedTeams),
                  icon: const Icon(Icons.account_tree_outlined, size: 16),
                  label: const Text('Knockout', style: TextStyle(fontSize: 12)),
                ),
              ),
            ],
          ),
          if (_matches.isNotEmpty) ...[
            const SizedBox(height: 6),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () {
                  final lines = _matches.take(15).toList().asMap().entries.map((e) {
                    final m = e.value;
                    return '${e.key + 1}. ${m.teamAName} vs ${m.teamBName} (${m.overs} Ov) • ${m.status.toUpperCase()}';
                  }).join('\n');
                  Share.share('🏏 *MATCH SCHEDULE — CricketMitra*\n\n$lines\n\nLive Scores: ${SupabaseConfig.webBaseUrl}/matches');
                },
                icon: const Icon(Icons.share_rounded, size: 15),
                label: const Text('Share Match Schedule on WhatsApp', style: TextStyle(fontSize: 12)),
              ),
            ),
          ],
          if (approvedTeams.length >= 4) ...[
            const SizedBox(height: 6),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: () async {
                  final t = _tournaments.isNotEmpty
                      ? _tournaments.firstWhere(
                          (x) => x.id == _mTournamentId,
                          orElse: () => _tournaments.first,
                        )
                      : null;
                  if (t == null) {
                    _snack('Create a tournament first.');
                    return;
                  }
                  final wins = <String, int>{for (final nm in approvedTeams) nm: 0};
                  for (final m in _matches.where((m) => m.tournamentId == t.id && m.status == 'completed')) {
                    final wm = m.winMargin.toLowerCase();
                    if (wm.contains(m.teamAName.toLowerCase()) && wins.containsKey(m.teamAName)) {
                      wins[m.teamAName] = (wins[m.teamAName] ?? 0) + 1;
                    } else if (wm.contains(m.teamBName.toLowerCase()) && wins.containsKey(m.teamBName)) {
                      wins[m.teamBName] = (wins[m.teamBName] ?? 0) + 1;
                    }
                  }
                  final ranked = [...approvedTeams]..sort((a, b) => (wins[b] ?? 0).compareTo(wins[a] ?? 0));
                  final ok = await showConfirmDialog(
                    context,
                    title: 'Seed Semi-Finals?',
                    message:
                        'Create 2 Semi-Final fixtures from current standings:\n\n• SF 1: ${ranked[0]} (#1) vs ${ranked[3]} (#4)\n• SF 2: ${ranked[1]} (#2) vs ${ranked[2]} (#3)',
                    confirmLabel: 'Create Semi-Finals',
                  );
                  if (!ok || !mounted) return;
                  final baseNum = _matches.where((m) => m.tournamentId == t.id).length;
                  final r1 = await SupabaseService.instance.createMatch(
                    tournamentId: t.id,
                    teamA: ranked[0],
                    teamB: ranked[3],
                    venue: t.venueName,
                    overs: t.overs,
                    matchNumber: baseNum + 1,
                  );
                  final r2 = await SupabaseService.instance.createMatch(
                    tournamentId: t.id,
                    teamA: ranked[1],
                    teamB: ranked[2],
                    venue: t.venueName,
                    overs: t.overs,
                    matchNumber: baseNum + 2,
                  );
                  if (!mounted) return;
                  if (r1.ok && r2.ok) {
                    _snack('Semi-Finals seeded (#1 vs #4, #2 vs #3)!');
                    _load(silent: true);
                  } else {
                    _snack(r1.error ?? r2.error ?? 'Could not create semi-finals.');
                  }
                },
                icon: const Icon(Icons.emoji_events_outlined, size: 15),
                label: const Text('Seed Semi-Finals (#1 vs #4, #2 vs #3)', style: TextStyle(fontSize: 12)),
              ),
            ),
          ],
          if (_showMatchForm) ...[
            const SizedBox(height: 10),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_tournaments.isNotEmpty) ...[
                      DropdownButtonFormField<String>(
                        value: _tournaments.any((t) => t.id == _mTournamentId)
                            ? _mTournamentId
                            : _tournaments.first.id,
                        decoration: const InputDecoration(labelText: 'Tournament'),
                        items: _tournaments
                            .map((t) => DropdownMenuItem(value: t.id, child: Text(t.name, overflow: TextOverflow.ellipsis)))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _mTournamentId = v);
                        },
                      ),
                      const SizedBox(height: 10),
                    ],
                    if (approvedTeams.length >= 2) ...[
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          OutlinedButton.icon(
                            onPressed: _savingMatch
                                ? null
                                : () async {
                                    setState(() => _savingMatch = true);
                                    final tid = _mTournamentId ?? (_tournaments.isNotEmpty ? _tournaments.first.id : '');
                                    final gen = await SupabaseService.instance.generateFixtures(
                                      tournamentId: tid,
                                      mode: 'league',
                                    );
                                    final created = gen['ok'] == true
                                        ? ((gen['data'] is Map ? gen['data']['created'] : 0) ?? 0)
                                        : 0;
                                    if (!mounted) return;
                                    setState(() => _savingMatch = false);
                                    _snack(gen['ok'] == true
                                        ? (created > 0 ? 'Generated $created League fixtures!' : 'All league fixtures already exist.')
                                        : '${gen['error'] ?? 'Could not generate fixtures.'}');
                                    _load(silent: true);
                                  },
                            icon: const Icon(Icons.auto_fix_high_rounded, size: 15),
                            label: const Text('Auto League Fixtures', style: TextStyle(fontSize: 11)),
                          ),
                          OutlinedButton.icon(
                            onPressed: _savingMatch
                                ? null
                                : () async {
                                    setState(() => _savingMatch = true);
                                    final tid = _mTournamentId ?? (_tournaments.isNotEmpty ? _tournaments.first.id : '');
                                    final gen = await SupabaseService.instance.generateFixtures(
                                      tournamentId: tid,
                                      mode: 'knockout',
                                    );
                                    final created = gen['ok'] == true
                                        ? ((gen['data'] is Map ? gen['data']['created'] : 0) ?? 0)
                                        : 0;
                                    if (!mounted) return;
                                    setState(() => _savingMatch = false);
                                    _snack(gen['ok'] == true
                                        ? 'Generated $created Knockout Round-1 fixtures!'
                                        : '${gen['error'] ?? 'Could not generate fixtures.'}');
                                    _load(silent: true);
                                  },
                            icon: const Icon(Icons.account_tree_outlined, size: 15),
                            label: const Text('Auto Knockout Bracket', style: TextStyle(fontSize: 11)),
                          ),
                          OutlinedButton.icon(
                            onPressed: _savingMatch
                                ? null
                                : () async {
                                    final tid = _mTournamentId ?? (_tournaments.isNotEmpty ? _tournaments.first.id : '');
                                    final t = _tournaments.where((x) => x.id == tid).firstOrNull;
                                    if (t == null) return;
                                    final completed = _matches
                                        .where((m) => m.tournamentId == t.id && m.status.toLowerCase() == 'completed')
                                        .toList();
                                    final winners = <String>{};
                                    final losers = <String>{};
                                    for (final cm in completed) {
                                      String? wName;
                                      String? lName;
                                      final wId = (cm.winnerTeamId ?? '').trim();
                                      if (wId.isNotEmpty) {
                                        if (wId == cm.teamAId) {
                                          wName = cm.teamAName;
                                          lName = cm.teamBName;
                                        } else if (wId == cm.teamBId) {
                                          wName = cm.teamBName;
                                          lName = cm.teamAName;
                                        }
                                      }
                                      if (wName == null) {
                                        final wm = cm.winMargin.toLowerCase();
                                        if (wm.contains(cm.teamAName.toLowerCase())) {
                                          wName = cm.teamAName;
                                          lName = cm.teamBName;
                                        } else if (wm.contains(cm.teamBName.toLowerCase())) {
                                          wName = cm.teamBName;
                                          lName = cm.teamAName;
                                        }
                                      }
                                      if (wName != null && wName.isNotEmpty) winners.add(wName);
                                      if (lName != null && lName.isNotEmpty) losers.add(lName.toLowerCase());
                                    }
                                    final uniqueWinners = winners
                                        .where((w) => !losers.contains(w.toLowerCase()))
                                        .toList();
                                    if (uniqueWinners.length < 2) {
                                      _snack('Need at least 2 active (non-eliminated) winners for Next Knockout Round.');
                                      return;
                                    }
                                    final byeTeam = uniqueWinners.length.isOdd ? uniqueWinners.last : null;
                                    final roundLabel = uniqueWinners.length == 2
                                        ? 'Final'
                                        : uniqueWinners.length <= 4
                                            ? 'Semi Final'
                                            : 'Quarter Final';
                                    final ok = await showConfirmDialog(
                                      context,
                                      title: 'Generate $roundLabel?',
                                      message:
                                          'Pair ${uniqueWinners.length} winners (${uniqueWinners.join(", ")}) into $roundLabel fixtures?${byeTeam != null ? "\n\nBye: $byeTeam advances automatically." : ""}',
                                      confirmLabel: 'Generate',
                                    );
                                    if (!ok) return;
                                    setState(() => _savingMatch = true);
                                    int created = 0;
                                    for (int i = 0; i + 1 < uniqueWinners.length; i += 2) {
                                      final res = await SupabaseService.instance.createMatch(
                                        tournamentId: t.id,
                                        teamA: uniqueWinners[i],
                                        teamB: uniqueWinners[i + 1],
                                        venue: t.venueName,
                                        overs: t.overs,
                                        roundName: roundLabel,
                                        matchNumber: _matches.where((m) => m.tournamentId == t.id).length + created + 1,
                                      );
                                      if (res.ok) created++;
                                    }
                                    if (!mounted) return;
                                    setState(() => _savingMatch = false);
                                    _snack('Generated $created $roundLabel fixture(s)!${byeTeam != null ? " (Bye: $byeTeam)" : ""}');
                                    _load(silent: true);
                                  },
                            icon: const Icon(Icons.emoji_events_outlined, size: 15),
                            label: const Text('Next Knockout Round', style: TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      const Text('Or Create Manual Fixture:', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 6),
                    ],
                    Builder(
                      builder: (_) {
                        final tid = _mTournamentId ?? (_tournaments.isNotEmpty ? _tournaments.first.id : '');
                        final stageInfo = _eligibleTeamsForStage(tid, _mStage, approvedTeams);
                        final displayTeams = stageInfo.teams;
                        const stages = [
                          'League',
                          'Group-A League',
                          'Group-B League',
                          'Quarter Final',
                          'Semi Final',
                          'Final',
                        ];
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text('1. Select Match Stage:', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                            const SizedBox(height: 6),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: stages.map((st) {
                                final selected = _mStage == st;
                                return ChoiceChip(
                                  label: Text(st, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                                  selected: selected,
                                  onSelected: (_) {
                                    setState(() {
                                      _mStage = st;
                                      final nextEligible = _eligibleTeamsForStage(tid, st, approvedTeams).teams;
                                      if (_mTeamACtrl.text.isNotEmpty && !nextEligible.contains(_mTeamACtrl.text.trim())) {
                                        _mTeamACtrl.clear();
                                      }
                                      if (_mTeamBCtrl.text.isNotEmpty && !nextEligible.contains(_mTeamBCtrl.text.trim())) {
                                        _mTeamBCtrl.clear();
                                      }
                                    });
                                  },
                                );
                              }).toList(),
                            ),
                            const SizedBox(height: 8),
                            if (approvedTeams.isNotEmpty) ...[
                              Text(
                                stageInfo.hint,
                                style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: AppColors.emerald),
                              ),
                              const SizedBox(height: 6),
                              const Text('2. Tap Eligible Teams:', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: displayTeams.map((team) {
                                  final badge = stageInfo.badges[team];
                                  final isPicked = _mTeamACtrl.text.trim() == team || _mTeamBCtrl.text.trim() == team;
                                  return ActionChip(
                                    backgroundColor: isPicked ? AppColors.emerald.withValues(alpha: 0.16) : null,
                                    side: isPicked ? const BorderSide(color: AppColors.emerald, width: 1.5) : null,
                                    label: Text(badge != null ? '$team ($badge)' : team, style: const TextStyle(fontSize: 11)),
                                    onPressed: () {
                                      setState(() {
                                        if (_mTeamACtrl.text.trim() == team) {
                                          _mTeamACtrl.clear();
                                        } else if (_mTeamBCtrl.text.trim() == team) {
                                          _mTeamBCtrl.clear();
                                        } else if (_mTeamACtrl.text.trim().isEmpty) {
                                          _mTeamACtrl.text = team;
                                        } else if (_mTeamBCtrl.text.trim().isEmpty) {
                                          _mTeamBCtrl.text = team;
                                        } else {
                                          _mTeamBCtrl.text = team;
                                        }
                                      });
                                    },
                                  );
                                }).toList(),
                              ),
                              const SizedBox(height: 10),
                            ],
                          ],
                        );
                      },
                    ),
                    TextField(
                      controller: _mTeamACtrl,
                      readOnly: true,
                      decoration: const InputDecoration(
                        labelText: 'Team A * (Select Only)',
                        hintText: 'Tap an eligible team above',
                        suffixIcon: Icon(Icons.lock_outline_rounded, size: 16),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _mTeamBCtrl,
                      readOnly: true,
                      decoration: const InputDecoration(
                        labelText: 'Team B * (Select Only)',
                        hintText: 'Tap an eligible team above',
                        helperText: 'Team ka naam edit karne ke liye Teams tab mein jakar Edit karein.',
                        suffixIcon: Icon(Icons.lock_outline_rounded, size: 16),
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(controller: _mOversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs')),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: () async {
                        final pickedDate = await showDatePicker(
                          context: context,
                          initialDate: _mMatchDate,
                          firstDate: DateTime.now().subtract(const Duration(days: 1)),
                          lastDate: DateTime.now().add(const Duration(days: 365)),
                        );
                        if (pickedDate == null || !mounted) return;
                        final pickedTime = await showTimePicker(
                          context: context,
                          initialTime: TimeOfDay.fromDateTime(_mMatchDate),
                        );
                        if (!mounted) return;
                        setState(() {
                          _mMatchDate = DateTime(
                            pickedDate.year,
                            pickedDate.month,
                            pickedDate.day,
                            pickedTime?.hour ?? _mMatchDate.hour,
                            pickedTime?.minute ?? _mMatchDate.minute,
                          );
                        });
                      },
                      icon: const Icon(Icons.event_rounded, size: 16),
                      label: Text(
                        'Match Date & Time: ${_mMatchDate.day.toString().padLeft(2, '0')}/${_mMatchDate.month.toString().padLeft(2, '0')}/${_mMatchDate.year} • ${(_mMatchDate.hour % 12 == 0 ? 12 : _mMatchDate.hour % 12).toString().padLeft(2, '0')}:${_mMatchDate.minute.toString().padLeft(2, '0')} ${_mMatchDate.hour >= 12 ? "PM" : "AM"}',
                        style: const TextStyle(fontSize: 12),
                      ),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: _savingMatch
                          ? null
                          : () async {
                              final teamA = _mTeamACtrl.text.trim();
                              final teamB = _mTeamBCtrl.text.trim();
                              if (teamA.isEmpty || teamB.isEmpty) {
                                _snack('Enter both Team A and Team B.');
                                return;
                              }
                              if (teamA.toLowerCase() == teamB.toLowerCase()) {
                                _snack('Team A and Team B cannot be the same.');
                                return;
                              }
                              setState(() => _savingMatch = true);
                              final tid = _mTournamentId ?? (_tournaments.isNotEmpty ? _tournaments.first.id : '');
                              final tObj = _tournaments.where((t) => t.id == tid).firstOrNull;
                              final res = await SupabaseService.instance.createMatch(
                                tournamentId: tid,
                                teamA: teamA,
                                teamB: teamB,
                                venue: tObj?.venueName ?? _mVenueCtrl.text,
                                overs: int.tryParse(_mOversCtrl.text.trim()) ?? 10,
                                roundName: _mStage,
                                youtubeStreamUrl: '',
                                matchDate: _mMatchDate,
                              );
                              if (!mounted) return;
                              setState(() => _savingMatch = false);
                              if (res.ok) {
                                _mTeamACtrl.clear();
                                _mTeamBCtrl.clear();
                                _mYoutubeCtrl.clear();
                                setState(() {
                                  _showMatchForm = false;
                                });
                                _snack('$_mStage fixture created!');
                                _load(silent: true);
                              } else {
                                _snack(res.error ?? 'Failed');
                              }
                            },
                      child: Text(_savingMatch ? 'Creating...' : 'Create $_mStage Fixture'),
                    ),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          ..._matches.map(
            (m) {
              final st = m.status.toLowerCase();
              final isLive = st == 'in_progress' || st == 'live';
              final isDone = st == 'completed';
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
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
                              color: isLive ? adaptiveDangerBg(context) : adaptiveEmeraldBg(context),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              isLive ? '● LIVE' : m.status.toUpperCase(),
                              style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: isLive ? adaptiveDangerFg(context) : adaptiveEmeraldFg(context)),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text('${m.venue} • ${m.overs} Ov', style: TextStyle(fontSize: 11, color: adaptiveMuted(context)), overflow: TextOverflow.ellipsis),
                          ),
                          Text('Score: ${m.runs}/${m.wickets}', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                        ],
                      ),
                      const SizedBox(height: 8),
                      MatchVsHeader(match: m),
                      MatchCountdownBadge(match: m),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          if (!isDone)
                            ElevatedButton.icon(
                              onPressed: () async {
                                if (widget.onOpenScorerMatch != null) {
                                  widget.onOpenScorerMatch!(m);
                                } else {
                                  _load(silent: true);
                                }
                              },
                              icon: const Icon(Icons.play_arrow_rounded, size: 15),
                              label: Text(isLive ? 'Score Live' : 'Start Match'),
                            ),
                          if (isLive)
                            OutlinedButton.icon(
                              onPressed: () async {
                                final okConfirm = await showConfirmDialog(
                                  context,
                                  title: 'End Match?',
                                  message: 'Mark "${m.teamAName} vs ${m.teamBName}" as completed and stop any active YouTube Live stream?',
                                  confirmLabel: 'End Match',
                                  isDanger: true,
                                );
                                if (!okConfirm) return;
                                _snack('Complete this match from Scorer Console so the result and standings are saved atomically.');
                              },
                              icon: const Icon(Icons.flag_outlined, size: 14),
                              label: const Text('End Match'),
                            ),
                          if (!isLive && !isDone)
                            OutlinedButton.icon(
                              onPressed: () {
                                final dt = m.matchDateTime;
                                final timeStr = dt != null
                                    ? '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year} at ${(dt.hour % 12 == 0 ? 12 : dt.hour % 12).toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')} ${dt.hour >= 12 ? "PM" : "AM"}'
                                    : 'Today';
                                final msg = '🏏 *Match Reminder — CricketMitra*\n'
                                    '*${m.teamAName} vs ${m.teamBName}* (${m.overs} Ov)\n'
                                    '📍 Ground: ${m.venue}\n'
                                    '🗓️ Time: $timeStr\n'
                                    'Both Captains please report 15 mins before toss!';
                                launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                              },
                              icon: const Icon(Icons.notifications_active_outlined, size: 14),
                              label: const Text('Remind Captains'),
                            ),
                          OutlinedButton.icon(
                            onPressed: () {
                              final teamACtrl = TextEditingController(text: m.teamAName);
                              final teamBCtrl = TextEditingController(text: m.teamBName);
                              final oversCtrl = TextEditingController(text: '${m.overs}');
                              DateTime editDate = m.matchDateTime ?? DateTime.now().add(const Duration(hours: 1));
                              showDialog<void>(
                                context: context,
                                builder: (ctx) => StatefulBuilder(
                                  builder: (ctx, setDlg) => AlertDialog(
                                    title: const Text('Edit Fixture', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                                    content: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        TextField(controller: teamACtrl, decoration: const InputDecoration(labelText: 'Team A')),
                                        const SizedBox(height: 8),
                                        TextField(controller: teamBCtrl, decoration: const InputDecoration(labelText: 'Team B')),
                                        const SizedBox(height: 8),
                                        TextField(controller: oversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs')),
                                        const SizedBox(height: 8),
                                        OutlinedButton.icon(
                                          onPressed: () async {
                                            final d = await showDatePicker(
                                              context: ctx,
                                              initialDate: editDate,
                                              firstDate: DateTime.now().subtract(const Duration(days: 30)),
                                              lastDate: DateTime.now().add(const Duration(days: 365)),
                                            );
                                            if (d == null || !ctx.mounted) return;
                                            final t = await showTimePicker(
                                              context: ctx,
                                              initialTime: TimeOfDay.fromDateTime(editDate),
                                            );
                                            if (!ctx.mounted) return;
                                            setDlg(() {
                                              editDate = DateTime(d.year, d.month, d.day, t?.hour ?? editDate.hour, t?.minute ?? editDate.minute);
                                            });
                                          },
                                          icon: const Icon(Icons.event_rounded, size: 15),
                                          label: Text(
                                            '${editDate.day.toString().padLeft(2, '0')}/${editDate.month.toString().padLeft(2, '0')}/${editDate.year} • ${(editDate.hour % 12 == 0 ? 12 : editDate.hour % 12).toString().padLeft(2, '0')}:${editDate.minute.toString().padLeft(2, '0')} ${editDate.hour >= 12 ? "PM" : "AM"}',
                                            style: const TextStyle(fontSize: 11),
                                          ),
                                        ),
                                      ],
                                    ),
                                    actions: [
                                      TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
                                      ElevatedButton(
                                        onPressed: () async {
                                          final ok = await SupabaseService.instance.updateMatch(m.id, {
                                            'round_name': m.roundName.trim().isNotEmpty ? m.roundName.trim() : '${teamACtrl.text.trim().toUpperCase()} vs ${teamBCtrl.text.trim().toUpperCase()}',
                                            'overs': int.tryParse(oversCtrl.text.trim()) ?? m.overs,
                                            'match_date': editDate.toUtc().toIso8601String(),
                                          });
                                          if (!ctx.mounted) return;
                                          Navigator.pop(ctx);
                                          _snack(ok ? 'Fixture updated!' : 'Update failed.');
                                          if (ok) _load(silent: true);
                                        },
                                        child: const Text('Save'),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(Icons.edit_outlined, size: 14),
                            label: const Text('Edit'),
                          ),
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                            onPressed: () async {
                              final okConfirm = await showConfirmDialog(
                                context,
                                title: 'Archive Fixture?',
                                message: 'Archive "${m.teamAName} vs ${m.teamBName}"? It will be hidden from schedules but retained for audit.',
                                confirmLabel: 'Archive',
                                isDanger: true,
                              );
                              if (!okConfirm) return;
                              final ok = await SupabaseService.instance.deleteMatch(m.id);
                              _snack(ok ? 'Fixture archived!' : 'Could not archive fixture.');
                              if (ok) _load(silent: true);
                            },
                            icon: const Icon(Icons.archive_outlined, size: 14),
                            label: const Text('Archive'),
                          ),
                          OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppColors.danger,
                              side: const BorderSide(color: AppColors.danger),
                            ),
                            onPressed: () async {
                              final okConfirm = await showDoubleConfirmDeleteDialog(
                                context,
                                title: 'Delete Fixture Permanently?',
                                message: 'Permanently delete "${m.teamAName} vs ${m.teamBName}"? This cannot be undone.',
                                itemLabel: 'fixture "${m.teamAName} vs ${m.teamBName}"',
                              );
                              if (!okConfirm) return;
                              final res = await SupabaseService.instance.permanentDeleteMatch(m.id);
                              _snack(res.ok ? 'Fixture deleted!' : (res.error ?? 'Could not delete fixture.'));
                              if (res.ok) _load(silent: true);
                            },
                            icon: const Icon(Icons.delete_forever_outlined, size: 14),
                            label: const Text('Delete'),
                          ),
                          if (!isDone &&
                              st != 'abandoned' &&
                              st != 'no_result' &&
                              st != 'cancelled')
                            ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
                              onPressed: () => _launchInAppYouTubeLive(m),
                              icon: const Icon(Icons.live_tv_rounded, size: 14),
                              label: const Text('Go Live'),
                            ),
                          OutlinedButton.icon(
                            onPressed: () {
                              final url = '${SupabaseConfig.webBaseUrl}/match/${m.id}/overlay?transparent=1';
                              Clipboard.setData(ClipboardData(text: url));
                              _snack('TV Broadcast Overlay URL copied for OBS / Prism Live!');
                            },
                            icon: const Icon(Icons.tv_rounded, size: 14),
                            label: const Text('Overlay'),
                          ),
                          if (m.youtubeLiveUrl != null && m.youtubeLiveUrl!.isNotEmpty)
                            OutlinedButton.icon(
                              onPressed: () => launchUrl(Uri.parse(m.youtubeLiveUrl!), mode: LaunchMode.externalApplication),
                              icon: const Icon(Icons.play_circle_outline, size: 14, color: AppColors.danger),
                              label: Text(isDone ? 'Watch Replay' : 'YouTube'),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Future<void> _launchInAppYouTubeLive(MatchModel m, {bool forceNewAfterEnd = false}) async {
    final st = m.status.toLowerCase();
    if (st == 'completed' || st == 'abandoned' || st == 'no_result' || st == 'cancelled') {
      _snack('Match complete ho chuka hai — YouTube Go Live unavailable hai.');
      return;
    }
    _snack('Preparing YouTube Live broadcast...');
    try {
      final user = AuthService.instance.user;
      final isAdmin = user.role == UserRole.admin;
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/broadcast'),
        headers: SupabaseService.instance.apiHeaders,
        body: jsonEncode({
          'matchId': m.id,
          'title': '${m.teamAName} vs ${m.teamBName} • Live Cricket',
          'startedByEmail': user.username,
          'startedByRole': user.role.name,
          if (forceNewAfterEnd) 'forceNewAfterEnd': true,
        }),
      );
      final data = jsonDecode(res.body);
      if (!mounted) return;
      if (data['needsConnect'] == true && data['connectUrl'] != null) {
        if (isAdmin) {
          launchUrl(Uri.parse(data['connectUrl'].toString()), mode: LaunchMode.externalApplication);
        } else {
          _snack('Only Admin can connect the official YouTube channel first.');
        }
        return;
      }
      if (data['alreadyLive'] == true) {
        final watchUrl = data['watchUrl']?.toString() ?? '';
        await showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Match Pehle Se LIVE Hai!'),
            content: Text(
              data['error']?.toString() ??
                  'Ye match pehle se YouTube par LIVE chal raha hai. Dusre mobile se naya live start nahi ho sakta.',
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('OK')),
              if (watchUrl.isNotEmpty)
                ElevatedButton(
                  onPressed: () {
                    Navigator.pop(ctx);
                    launchUrl(Uri.parse(watchUrl), mode: LaunchMode.externalApplication);
                  },
                  child: const Text('Watch Live'),
                ),
            ],
          ),
        );
        return;
      }
      if (data['alreadyEnded'] == true) {
        final watchUrl = data['watchUrl']?.toString() ?? '';
        final startNew = await showDialog<bool>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Pichhla Live End Ho Chuka Hai'),
            content: Text(
              data['error']?.toString() ??
                  'YouTube ended video ko dobara live nahi karne deta. Naya live link start karein?',
            ),
            actions: [
              if (watchUrl.isNotEmpty)
                TextButton(
                  onPressed: () {
                    Navigator.pop(ctx, false);
                    launchUrl(Uri.parse(watchUrl), mode: LaunchMode.externalApplication);
                  },
                  child: const Text('Watch Video'),
                ),
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
              ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Start New Live')),
            ],
          ),
        );
        if (startNew == true && mounted) {
          await _launchInAppYouTubeLive(m, forceNewAfterEnd: true);
        }
        return;
      }
      if (res.statusCode < 300 && data['success'] == true) {
        if (data['reused'] == true) {
          _snack('Existing match broadcast reused — same YouTube link!');
        }
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => YouTubeLiveCameraScreen(
              match: m,
              broadcastId: data['broadcastId']?.toString() ?? '',
              rtmpUrl: data['rtmpUrl']?.toString() ?? 'rtmp://a.rtmp.youtube.com/live2',
              streamKey: data['streamKey']?.toString() ?? '',
              watchUrl: data['watchUrl']?.toString() ?? '',
            ),
          ),
        );
      } else {
        _snack(data['error']?.toString() ?? 'Could not start YouTube Live.');
      }
    } catch (e) {
      _snack('YouTube Live error: $e');
    }
  }

  Widget _buildScorers() {
    final scorers = _accounts
        .where((a) => a.role == 'scorer' && a.username.toLowerCase() != AuthService.instance.user.username)
        .toList();
    final fixtureChoices = <String>[
      'All Tournament Matches',
      ..._matches.map((m) => '${m.teamAName} vs ${m.teamBName}'),
      ..._regs.where((r) => r.status == 'approved').map((r) => 'Team: ${r.teamName}'),
    ];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ElevatedButton.icon(
            onPressed: () => setState(() => _showScorerForm = !_showScorerForm),
            icon: Icon(_showScorerForm ? Icons.close : Icons.person_add_outlined),
            label: Text(_showScorerForm ? 'Close Scorer Form' : '+ Create Ground Scorer'),
          ),
          if (_showScorerForm) ...[
            const SizedBox(height: 10),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextField(controller: _sNameCtrl, decoration: const InputDecoration(labelText: 'Scorer Full Name *')),
                    const SizedBox(height: 8),
                    TextField(controller: _sEmailCtrl, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Scorer Email ID *')),
                    const SizedBox(height: 8),
                    TextField(controller: _sPassCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password (min 8 chars) *')),
                    const SizedBox(height: 8),
                    TextField(controller: _sPhoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'WhatsApp / Mobile')),
                    const SizedBox(height: 10),
                    if (_tournaments.isNotEmpty) ...[
                      DropdownButtonFormField<String>(
                        value: _tournaments.any((t) => t.id == _sTournamentId) ? _sTournamentId : _tournaments.first.id,
                        decoration: const InputDecoration(labelText: 'Assigned Tournament *'),
                        items: _tournaments
                            .map((t) => DropdownMenuItem(value: t.id, child: Text(t.name, overflow: TextOverflow.ellipsis)))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _sTournamentId = v);
                        },
                      ),
                      const SizedBox(height: 10),
                    ],
                    DropdownButtonFormField<String>(
                      value: fixtureChoices.contains(_sFixture) ? _sFixture : 'All Tournament Matches',
                      decoration: const InputDecoration(labelText: 'Assigned Fixture'),
                      items: fixtureChoices.map((c) => DropdownMenuItem(value: c, child: Text(c, overflow: TextOverflow.ellipsis))).toList(),
                      onChanged: (v) {
                        if (v != null) setState(() => _sFixture = v);
                      },
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: _savingScorer
                          ? null
                          : () async {
                              setState(() => _savingScorer = true);
                              final selectedTournament = _tournaments.isEmpty
                                  ? null
                                  : _tournaments.firstWhere(
                                      (t) => t.id == _sTournamentId,
                                      orElse: () => _tournaments.first,
                                    );
                              final res = await SupabaseService.instance.createScorerAccount(
                                name: _sNameCtrl.text,
                                email: _sEmailCtrl.text,
                                password: _sPassCtrl.text,
                                phone: _sPhoneCtrl.text,
                                tournamentName: selectedTournament?.name ?? '',
                                assignedMatch: _sFixture,
                              );
                              if (!mounted) return;
                              setState(() => _savingScorer = false);
                              if (res.ok) {
                                _sNameCtrl.clear();
                                _sEmailCtrl.clear();
                                _sPassCtrl.clear();
                                _sPhoneCtrl.clear();
                                setState(() => _showScorerForm = false);
                                _snack('Ground Scorer created!');
                                _load(silent: true);
                              } else {
                                _snack(res.error ?? 'Failed');
                              }
                            },
                      child: Text(_savingScorer ? 'Saving...' : 'Save & Activate Scorer'),
                    ),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          ...scorers.map(
            (s) => Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.name, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15)),
                    Text('ID: ${s.username} • ${s.assignedMatch}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        OutlinedButton(
                          onPressed: () {
                            final msg = 'CricketMitra Scorer Access\nLogin ID: ${s.username}\nAssigned: ${s.assignedMatch}\nDownload Android App: https://cricketmitra.in/download';
                            launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                          },
                          child: const Text('WhatsApp'),
                        ),
                        OutlinedButton.icon(
                          onPressed: () async {
                            final passCtrl = TextEditingController();
                            final newPass = await showDialog<String>(
                              context: context,
                              builder: (ctx) => AlertDialog(
                                title: Text('Change Password: ${s.name}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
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
                            final res = await SupabaseService.instance.resetAccountPassword(s.id, newPass);
                            if (!mounted) return;
                            _snack(res.ok ? 'Password updated for ${s.name}.' : (res.error ?? 'Could not update password.'));
                          },
                          icon: const Icon(Icons.lock_reset_rounded, size: 15),
                          label: const Text('Password'),
                        ),
                        OutlinedButton(
                          onPressed: () async {
                            final okConfirm = await showConfirmDialog(
                              context,
                              title: 'Archive Scorer Access?',
                              message: 'Archive "${s.name}" (${s.username})? Their login stops working immediately and the record is retained for audit.',
                              confirmLabel: 'Archive',
                              isDanger: true,
                            );
                            if (!okConfirm) return;
                            await SupabaseService.instance.deleteAccount(s.id);
                            _load(silent: true);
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
                              title: 'Delete Scorer Permanently?',
                              message: 'Permanently delete "${s.name}" (${s.username})? After deleting, you can create a new scorer account with the same ID/email.',
                              itemLabel: 'scorer "${s.name}" (${s.username})',
                            );
                            if (!okConfirm) return;
                            final res = await SupabaseService.instance.permanentDeleteAccount(s.id);
                            _snack(res.ok ? 'Scorer deleted. Same ID can be reused.' : (res.error ?? 'Could not delete scorer.'));
                            if (res.ok) _load(silent: true);
                          },
                          child: const Text('Delete', style: TextStyle(fontWeight: FontWeight.w800)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRules() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Unified Tournament Rules & Governance', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: _ruleOversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs / Innings'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: _ruleMaxBowlerCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Max Overs / Bowler'))),
                  ],
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Defeated Team Re-Entry Allowed?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  value: _tAllowReEntry,
                  onChanged: (v) => setState(() => _tAllowReEntry = v),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Multi-Team Player Allowed?', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  value: _tAllowMultiTeam,
                  onChanged: (v) => setState(() => _tAllowMultiTeam = v),
                ),
                const Divider(),
                ...kPresetGroundRules.asMap().entries.map((entry) {
                  final r = entry.value;
                  final checked = _selectedRuleIds.contains(r.id);
                  return CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    value: checked,
                    title: Text('${entry.key + 1}. ${r.en}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                    subtitle: Text(r.hi, style: const TextStyle(fontSize: 11)),
                    onChanged: (v) => setState(() {
                      if (v == true) {
                        _selectedRuleIds.add(r.id);
                      } else {
                        _selectedRuleIds.remove(r.id);
                      }
                    }),
                  );
                }),
                const SizedBox(height: 10),
                ElevatedButton(
                  onPressed: _savingRules
                      ? null
                      : () async {
                          if (_tournaments.isEmpty) {
                            _snack('Host a tournament first.');
                            return;
                          }
                          setState(() => _savingRules = true);
                          final picked = kPresetGroundRules.where((r) => _selectedRuleIds.contains(r.id)).toList();
                          final mergedDetails = Map<String, dynamic>.from(_tournaments.first.prizeDetails);
                          mergedDetails['allow_team_reentry'] = _tAllowReEntry;
                          mergedDetails['allow_multi_team_player'] = _tAllowMultiTeam;
                          mergedDetails['max_overs_per_bowler'] = int.tryParse(_ruleMaxBowlerCtrl.text.trim()) ?? 2;
                          mergedDetails['rules_hindi'] = picked.asMap().entries.map((e) => '${e.key + 1}. ${e.value.hi}').toList();
                          final ok = await SupabaseService.instance.updateTournament(_tournaments.first.id, {
                            'overs': int.tryParse(_ruleOversCtrl.text.trim()) ?? 10,
                            'rules': picked.asMap().entries.map((e) => '${e.key + 1}. ${e.value.en}').toList(),
                            'prize_details': mergedDetails,
                          });
                          if (!mounted) return;
                          setState(() => _savingRules = false);
                          _snack(ok ? 'All Rules saved to live database!' : 'Failed to save rules.');
                        },
                  child: Text(_savingRules ? 'Saving...' : 'Save All Rules'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: ListTile(
            leading: const Icon(Icons.notifications_outlined),
            title: const Text('Notification Preferences', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
            subtitle: const Text('Manage push, in-app, and email alert settings.', style: TextStyle(fontSize: 12)),
            trailing: const Icon(Icons.chevron_right_rounded),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const NotificationPreferencesScreen()),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.notifications_active_outlined, size: 18, color: AppColors.emerald),
                    SizedBox(width: 8),
                    Text('Alerts', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Pending approvals: ${_regs.where((r) => r.status != 'approved' && r.status != 'rejected').length}\nMatches tracked: ${_matches.length}\nLive scores sync via Supabase Realtime; no per-ball emails.',
                  style: const TextStyle(fontSize: 12, height: 1.5),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildLedger() {
    final activeRegs = _regs.where((r) => r.status != 'rejected').toList();
    final approvedSum = _regs.where((r) => r.status == 'approved').fold<int>(0, (s, r) => s + r.amountPaid);
    final pendingSum = _regs.where((r) => r.status != 'approved' && r.status != 'rejected').fold<int>(0, (s, r) => s + r.amountPaid);
    final expSum = _expenses
        .where((e) => (e['type']?.toString() ?? 'expense') == 'expense')
        .fold<int>(0, (s, e) => s + ((e['amount'] as num?)?.toInt() ?? 0));
    int feeForReg(RegistrationModel r) {
      final t = _tournaments.where((x) => x.id == r.tournamentId).firstOrNull;
      return t?.entryFee ?? 0;
    }
    final totalDue = activeRegs.fold<int>(0, (s, r) => s + (feeForReg(r) - r.amountPaid).clamp(0, 999999));

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.6,
          children: [
            _kpiCard('Fees Collected', '₹$approvedSum', AppColors.emerald),
            _kpiCard('Total Due', '₹$totalDue', totalDue > 0 ? AppColors.danger : adaptiveHeading(context)),
            _kpiCard('Pending UTR', '₹$pendingSum', AppColors.warning),
            _kpiCard('Net Balance', '₹${approvedSum - expSum}', adaptiveHeading(context)),
          ],
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Team-by-Team Entry Fee Ledger (${activeRegs.length})',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
                ),
                const SizedBox(height: 8),
                if (activeRegs.isEmpty)
                  const Text('No active team registrations yet.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))
                else
                  ...activeRegs.map((r) {
                    final fee = feeForReg(r);
                    final due = (fee - r.amountPaid).clamp(0, 999999);
                    final isDark = Theme.of(context).brightness == Brightness.dark;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: due == 0
                            ? (isDark ? const Color(0xFF103022) : const Color(0xFFF0FDF4))
                            : (isDark ? const Color(0xFF2C2210) : const Color(0xFFFFFBEB)),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: due == 0 ? AppColors.emerald.withValues(alpha: 0.4) : AppColors.warning.withValues(alpha: 0.4)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(r.teamName, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                                Text(
                                  'Fee: ₹$fee • Paid: ₹${r.amountPaid} • Due: ₹$due',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                    color: due == 0 ? adaptiveHeading(context) : AppColors.danger,
                                  ),
                                ),
                                Text(
                                  'Capt: ${r.captainName} • ${r.utrNumber.isEmpty ? 'Cash on Ground' : 'UTR: ${r.utrNumber}'}',
                                  style: const TextStyle(fontSize: 10, color: AppColors.textMuted),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            tooltip: due == 0 ? 'Send Fee Receipt on WhatsApp' : 'Send Due Reminder on WhatsApp',
                            icon: Icon(
                              due == 0 ? Icons.receipt_long_rounded : Icons.notifications_active_outlined,
                              size: 18,
                              color: due == 0 ? AppColors.emerald : AppColors.gold,
                            ),
                            onPressed: () {
                              final tName = _tournaments.where((x) => x.id == r.tournamentId).firstOrNull?.name ?? 'Tournament';
                              final msg = due == 0
                                  ? '✅ *CricketMitra Entry Fee Receipt*\nTeam: *${r.teamName}*\nTournament: *$tName*\nPaid: *₹${r.amountPaid}* (Full Paid)\nThank you & All the Best!'
                                  : '📌 *CricketMitra Entry Fee Reminder*\nTeam: *${r.teamName}*\nTournament: *$tName*\nTotal Fee: ₹$fee\nPaid: ₹${r.amountPaid}\n*Balance Due: ₹$due*\nPlease clear the balance before your match.';
                              final cleanPhone = r.captainPhone.replaceAll(RegExp(r'[^0-9]'), '');
                              final waUrl = cleanPhone.isNotEmpty
                                  ? 'https://wa.me/91$cleanPhone?text=${Uri.encodeComponent(msg)}'
                                  : 'https://wa.me/?text=${Uri.encodeComponent(msg)}';
                              launchUrl(Uri.parse(waUrl), mode: LaunchMode.externalApplication);
                            },
                          ),
                          OutlinedButton(
                            onPressed: () {
                              final amtCtrl = TextEditingController(text: '${due > 0 ? fee : r.amountPaid}');
                              showModalBottomSheet<void>(
                                context: context,
                                isScrollControlled: true,
                                shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
                                builder: (ctx) => Padding(
                                  padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 20),
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    crossAxisAlignment: CrossAxisAlignment.stretch,
                                    children: [
                                      Text('Update Fee: ${r.teamName}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                                      const SizedBox(height: 10),
                                      TextField(
                                        controller: amtCtrl,
                                        keyboardType: TextInputType.number,
                                        decoration: InputDecoration(labelText: 'Total Amount Paid (₹) — Entry Fee: ₹$fee'),
                                      ),
                                      const SizedBox(height: 12),
                                      ElevatedButton(
                                        onPressed: () async {
                                          final paid = int.tryParse(amtCtrl.text.trim()) ?? r.amountPaid;
                                          Navigator.pop(ctx);
                                          await SupabaseService.instance.updateRegistration(r.id, {
                                            'amount_paid': paid,
                                            'payment_status': paid >= fee ? 'verified' : 'pay_on_ground',
                                          });
                                          _snack('Updated payment for ${r.teamName}: ₹$paid');
                                          _load(silent: true);
                                        },
                                        child: const Text('Save Payment'),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                            child: Text(due > 0 ? 'Collect Due' : 'Edit', style: const TextStyle(fontSize: 11)),
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Add Ground Expense', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                TextField(controller: _expTitleCtrl, decoration: const InputDecoration(labelText: 'Expense Title')),
                const SizedBox(height: 8),
                TextField(controller: _expAmtCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount (₹)')),
                const SizedBox(height: 10),
                ElevatedButton(
                  onPressed: () async {
                    final amt = int.tryParse(_expAmtCtrl.text.trim()) ?? 0;
                    if (_expTitleCtrl.text.trim().isEmpty || amt <= 0) return;
                    final next = List<Map<String, dynamic>>.from(_expenses)
                      ..add({
                        'id': DateTime.now().millisecondsSinceEpoch.toString(),
                        'label': _expTitleCtrl.text.trim(),
                        'title': _expTitleCtrl.text.trim(),
                        'type': 'expense',
                        'amount': amt,
                      });
                    setState(() {
                      _expenses = next;
                      _expTitleCtrl.clear();
                      _expAmtCtrl.clear();
                    });
                    await SupabaseService.instance.saveLedgerEntries(next);
                  },
                  child: const Text('+ Add Expense'),
                ),
                ..._expenses.map(
                  (e) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text((e['label'] ?? e['title'] ?? 'Entry').toString(), style: const TextStyle(fontWeight: FontWeight.w700)),
                    trailing: TextButton(
                      onPressed: () async {
                        final next = _expenses.where((x) => x['id'] != e['id']).toList();
                        setState(() => _expenses = next);
                        await SupabaseService.instance.saveLedgerEntries(next);
                      },
                      child: const Text('Remove', style: TextStyle(color: AppColors.danger)),
                    ),
                    subtitle: Text('-₹${e['amount']}', style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  void _openCaptainSquadManager(RegistrationModel r) {
    final teamCtrl = TextEditingController(text: r.teamName);
    final cityCtrl = TextEditingController(text: r.cityVillage);
    String? logoUrl = r.logoUrl;
    final squad = r.squad.map((item) {
      if (item is Map) {
        return Map<String, dynamic>.from(item);
      }
      return <String, dynamic>{
        'name': item.toString(),
        'role': 'All-Rounder',
        'batting_style': 'Right-Handed',
        'bowling_style': 'None',
      };
    }).toList();

    final pNameCtrl = TextEditingController();
    String pRole = 'Batsman';
    String pBat = 'Right-Handed';
    String pBowl = 'None';
    String? pPhoto;
    bool saving = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final titleColor = isDark ? AppColors.gold : AppColors.emeraldDark;
          final cardBg = isDark ? const Color(0xFF102D24) : const Color(0xFFF8FAFC);
          final xiCardBg = isDark ? const Color(0xFF0F3528) : const Color(0xFFF0FDF4);
          final cardBorder = isDark ? const Color(0xFF1E4438) : AppColors.border;
          final textColor = isDark ? Colors.white : AppColors.textPrimary;
          final mutedColor = isDark ? const Color(0xFF9FB8AE) : AppColors.textMuted;
          final badgeBg = isDark ? const Color(0xFF132D23) : const Color(0xFFF1F5F9);
          final xiBadgeBg = isDark ? const Color(0xFF103A2C) : AppColors.emeraldLight;
          final xiBadgeText = isDark ? const Color(0xFF7EE2B8) : AppColors.emeraldDark;
          final avatarBg = isDark ? const Color(0xFF1A4638) : AppColors.emeraldLight;
          final avatarText = isDark ? Colors.white : AppColors.emeraldDark;
          return Padding(
          padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Manage Team & Players',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: titleColor),
                      ),
                    ),
                    TextButton.icon(
                      onPressed: () async {
                        final otherRegs = _regs.where((x) => x.id != r.id && x.squad.isNotEmpty).toList();
                        if (otherRegs.isEmpty) {
                          _snack('No previous team squads found to import.');
                          return;
                        }
                        final pickedReg = await showDialog<RegistrationModel>(
                          context: ctx,
                          builder: (dCtx) => SimpleDialog(
                            title: const Text('Import Players From Team'),
                            children: otherRegs
                                .map((ot) => SimpleDialogOption(
                                      onPressed: () => Navigator.pop(dCtx, ot),
                                      child: Text('${ot.teamName} (${ot.squad.length} players)', style: const TextStyle(fontWeight: FontWeight.w700)),
                                    ))
                                .toList(),
                          ),
                        );
                        if (pickedReg == null) return;
                        int added = 0;
                        setDlg(() {
                          for (final item in pickedReg.squad) {
                            final map = item is Map
                                ? Map<String, dynamic>.from(item)
                                : <String, dynamic>{
                                    'name': item.toString(),
                                    'role': 'All-Rounder',
                                    'batting_style': 'Right-Handed',
                                    'bowling_style': 'None',
                                  };
                            final nm = (map['name'] ?? '').toString().trim();
                            if (nm.isNotEmpty && !squad.any((s) => (s['name'] ?? '').toString().toLowerCase() == nm.toLowerCase())) {
                              squad.add(map);
                              added++;
                            }
                          }
                        });
                        _snack('Imported $added player(s) from ${pickedReg.teamName}! Tap Save to confirm.');
                      },
                      icon: const Icon(Icons.download_rounded, size: 15),
                      label: const Text('Import', style: TextStyle(fontSize: 11)),
                    ),
                    IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    if (logoUrl != null && logoUrl!.startsWith('http')) ...[
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.network(logoUrl!, width: 44, height: 44, fit: BoxFit.cover),
                      ),
                      const SizedBox(width: 10),
                    ],
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 600);
                          if (picked == null) return;
                          final up = await SupabaseService.instance.uploadImage(
                            fileName: 'team_${DateTime.now().millisecondsSinceEpoch}.jpg',
                            base64Data: base64Encode(await picked.readAsBytes()),
                            folder: 'teams',
                          );
                          if (up.ok && up.data != null) setDlg(() => logoUrl = up.data);
                        },
                        icon: const Icon(Icons.shield_outlined, size: 16),
                        label: Text(logoUrl != null && logoUrl!.startsWith('http') ? 'Team Logo ✓' : 'Upload Team Logo'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: teamCtrl,
                  textCapitalization: TextCapitalization.characters,
                  inputFormatters: [
                    TextInputFormatter.withFunction(
                      (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
                    ),
                  ],
                  decoration: const InputDecoration(labelText: 'Team Name *'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: cityCtrl,
                  textCapitalization: TextCapitalization.characters,
                  inputFormatters: [
                    TextInputFormatter.withFunction(
                      (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
                    ),
                  ],
                  decoration: const InputDecoration(labelText: 'City / Village'),
                ),
                const Divider(height: 24),
                const Text('Add Player (No Player Login Needed)', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                TextField(
                  controller: pNameCtrl,
                  textCapitalization: TextCapitalization.characters,
                  inputFormatters: [
                    TextInputFormatter.withFunction(
                      (oldValue, newValue) => newValue.copyWith(text: newValue.text.toUpperCase()),
                    ),
                  ],
                  decoration: const InputDecoration(labelText: 'Player Full Name *'),
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: OutlinedButton.icon(
                    onPressed: () async {
                      final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 500);
                      if (picked == null) return;
                      final up = await SupabaseService.instance.uploadImage(
                        fileName: 'player_${DateTime.now().millisecondsSinceEpoch}.jpg',
                        base64Data: base64Encode(await picked.readAsBytes()),
                        folder: 'players',
                      );
                      if (up.ok && up.data != null) setDlg(() => pPhoto = up.data);
                    },
                    icon: const Icon(Icons.camera_alt_outlined, size: 16),
                    label: Text(pPhoto != null ? 'Photo ✓' : 'Photo (Optional)', style: const TextStyle(fontSize: 12)),
                  ),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: () {
                    final nm = pNameCtrl.text.trim().toUpperCase();
                    if (nm.isEmpty) return;
                    setDlg(() {
                      squad.add({
                        'name': nm,
                        'role': pRole,
                        'batting_style': pBat,
                        'bowling_style': pBowl,
                        'is_playing_xi': squad.where((e) => e['is_playing_xi'] == true).length < 11,
                        'is_captain': false,
                        'is_vice_captain': false,
                        if (pPhoto != null) 'photo_url': pPhoto,
                      });
                      pNameCtrl.clear();
                      pPhoto = null;
                    });
                  },
                  icon: const Icon(Icons.person_add_outlined, size: 16),
                  label: const Text('Add Player'),
                ),
                const SizedBox(height: 6),
                OutlinedButton.icon(
                  onPressed: () async {
                    final existing = squad.map((e) => (e['name'] ?? '').toString()).toSet();
                    final scanned = await PlayerListScanner.scanAndPickNames(
                      context,
                      existingNames: existing,
                    );
                    if (scanned.isEmpty) return;
                    setDlg(() {
                      for (final nm in scanned) {
                        squad.add({
                          'name': nm,
                          'role': pRole,
                          'batting_style': pBat,
                          'bowling_style': pBowl,
                          'is_playing_xi': squad.where((e) => e['is_playing_xi'] == true).length < 11,
                          'is_captain': false,
                          'is_vice_captain': false,
                        });
                      }
                    });
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('${scanned.length} player(s) added from photo!')),
                      );
                    }
                  },
                  icon: const Icon(Icons.document_scanner_rounded, size: 16, color: AppColors.emerald),
                  label: const Text('Scan List Photo (Auto-Add)', style: TextStyle(fontWeight: FontWeight.w800, color: AppColors.emerald)),
                ),
                const SizedBox(height: 6),
                OutlinedButton.icon(
                  onPressed: () async {
                    final allPlayers = await SupabaseService.instance.fetchPlayers();
                    if (!context.mounted) return;
                    final searchCtrl = TextEditingController();
                    showModalBottomSheet<void>(
                      context: context,
                      isScrollControlled: true,
                      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
                      builder: (sCtx) => StatefulBuilder(
                        builder: (sCtx, setSheet) {
                          final q = searchCtrl.text.trim().toLowerCase();
                          final filtered = q.isEmpty
                              ? allPlayers
                              : allPlayers.where((pl) => pl.fullName.toLowerCase().contains(q) || pl.city.toLowerCase().contains(q)).toList();
                          return SizedBox(
                            height: MediaQuery.of(sCtx).size.height * 0.7,
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                children: [
                                  const Text('Pick Existing Platform Player', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                                  const SizedBox(height: 8),
                                  TextField(
                                    controller: searchCtrl,
                                    onChanged: (_) => setSheet(() {}),
                                    decoration: const InputDecoration(
                                      prefixIcon: Icon(Icons.search),
                                      hintText: 'Search player name or city...',
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Expanded(
                                    child: filtered.isEmpty
                                        ? const Center(child: Text('No existing players found. Add as new player!'))
                                        : ListView.builder(
                                            itemCount: filtered.length,
                                            itemBuilder: (_, idx) {
                                              final pl = filtered[idx];
                                              final alreadyAdded = squad.any((e) => e['name']?.toString().toLowerCase() == pl.fullName.toLowerCase());
                                              return ListTile(
                                                dense: true,
                                                title: Text(pl.fullName.toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w800)),
                                                subtitle: Text('${pl.city.isNotEmpty ? '${pl.city} • ' : ''}${pl.runs}R / ${pl.wickets}W', style: const TextStyle(fontSize: 11)),
                                                trailing: alreadyAdded
                                                    ? const Text('Added', style: TextStyle(color: AppColors.emerald, fontWeight: FontWeight.w800, fontSize: 11))
                                                    : const Icon(Icons.add_circle_outline, color: AppColors.emerald),
                                                onTap: alreadyAdded
                                                    ? null
                                                    : () {
                                                        setDlg(() {
                                                          squad.add({
                                                            'player_id': pl.id,
                                                            'name': pl.fullName.toUpperCase(),
                                                            'role': pl.playingRole,
                                                            'batting_style': pl.battingStyle,
                                                            'bowling_style': pl.bowlingStyle,
                                                            'is_playing_xi': squad.where((e) => e['is_playing_xi'] == true).length < 11,
                                                            'is_captain': false,
                                                            'is_vice_captain': false,
                                                            if (pl.profilePhotoUrl != null && pl.profilePhotoUrl!.isNotEmpty) 'photo_url': pl.profilePhotoUrl,
                                                          });
                                                        });
                                                        Navigator.pop(sCtx);
                                                      },
                                              );
                                            },
                                          ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    );
                  },
                  icon: const Icon(Icons.person_search_outlined, size: 16),
                  label: const Text('Pick Existing Player'),
                ),
                const SizedBox(height: 6),
                OutlinedButton.icon(
                  onPressed: () {
                    final pasteCtrl = TextEditingController();
                    showDialog<void>(
                      context: context,
                      builder: (pCtx) => AlertDialog(
                        title: const Text('Paste Players List (1 per line)', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                        content: TextField(
                          controller: pasteCtrl,
                          maxLines: 6,
                          decoration: const InputDecoration(
                            hintText: '1. Rahul - Batsman\n2. Rohit - Bowler\n3. Virat',
                          ),
                        ),
                        actions: [
                          TextButton(onPressed: () => Navigator.pop(pCtx), child: const Text('Cancel')),
                          ElevatedButton(
                            onPressed: () {
                              final lines = pasteCtrl.text.split('\n').map((l) => l.trim()).where((l) => l.isNotEmpty);
                              setDlg(() {
                                for (final raw in lines) {
                                  final cleaned = raw.replaceFirst(RegExp(r'^\d+[\.\)\-\s]+'), '').trim();
                                  final parts = cleaned.split(RegExp(r'\s*[-–|]\s*'));
                                  final nm = parts.first.trim();
                                  if (nm.isEmpty) continue;
                                  final roleHint = parts.length > 1 ? parts[1].trim() : pRole;
                                  squad.add({
                                    'name': nm,
                                    'role': roleHint,
                                    'batting_style': pBat,
                                    'bowling_style': pBowl,
                                    'is_playing_xi': squad.where((e) => e['is_playing_xi'] == true).length < 11,
                                    'is_captain': false,
                                    'is_vice_captain': false,
                                  });
                                }
                              });
                              Navigator.pop(pCtx);
                            },
                            child: const Text('Import Players'),
                          ),
                        ],
                      ),
                    );
                  },
                  icon: const Icon(Icons.content_paste_go_rounded, size: 16),
                  label: const Text('Paste Players List'),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: xiBadgeBg,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AppColors.emerald.withValues(alpha: isDark ? 0.55 : 1)),
                      ),
                      child: Text(
                        'Playing XI: ${squad.where((e) => e['is_playing_xi'] == true).length}/11',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: xiBadgeText),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: badgeBg,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: cardBorder),
                      ),
                      child: Text(
                        'Bench: ${squad.where((e) => e['is_playing_xi'] != true).length}',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: mutedColor),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                ...squad.asMap().entries.map((entry) {
                  final idx = entry.key;
                  final p = entry.value;
                  final ph = p['photo_url']?.toString();
                  final isXi = p['is_playing_xi'] == true;
                  final isCap = p['is_captain'] == true;
                  final isVc = p['is_vice_captain'] == true;
                  return Card(
                    color: isXi ? xiCardBg : cardBg,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: BorderSide(color: isXi ? AppColors.emerald.withValues(alpha: 0.45) : cardBorder),
                    ),
                    margin: const EdgeInsets.only(bottom: 6),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                      child: Column(
                        children: [
                          Row(
                            children: [
                              (ph != null && ph.startsWith('http'))
                                  ? ClipRRect(
                                      borderRadius: BorderRadius.circular(8),
                                      child: Image.network(ph, width: 34, height: 34, fit: BoxFit.cover),
                                    )
                                  : CircleAvatar(
                                      radius: 17,
                                      backgroundColor: avatarBg,
                                      child: Text('${idx + 1}', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: avatarText)),
                                    ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(p['name']?.toString() ?? 'Player', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13, color: textColor)),
                                  ],
                                ),
                              ),
                              IconButton(
                                tooltip: 'Edit Player',
                                icon: Icon(Icons.edit_outlined, color: isDark ? AppColors.gold : AppColors.emeraldDark, size: 18),
                                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                                padding: EdgeInsets.zero,
                                onPressed: () async {
                                  final oldName = p['name']?.toString().trim() ?? '';
                                  final editCtrl = TextEditingController(text: oldName.toUpperCase());
                                  final updated = await showDialog<String>(
                                    context: ctx,
                                    builder: (eCtx) => AlertDialog(
                                      title: const Text('Edit Player Name'),
                                      content: TextField(
                                        controller: editCtrl,
                                        autofocus: true,
                                        textCapitalization: TextCapitalization.characters,
                                        decoration: const InputDecoration(
                                          labelText: 'Player Full Name',
                                          border: OutlineInputBorder(),
                                        ),
                                        onChanged: (v) {
                                          final upper = v.toUpperCase();
                                          if (v != upper) {
                                            editCtrl.value = editCtrl.value.copyWith(
                                              text: upper,
                                              selection: TextSelection.collapsed(offset: upper.length),
                                            );
                                          }
                                        },
                                        onSubmitted: (v) => Navigator.pop(eCtx, v.trim().toUpperCase()),
                                      ),
                                      actions: [
                                        TextButton(
                                          onPressed: () => Navigator.pop(eCtx),
                                          child: const Text('Cancel'),
                                        ),
                                        ElevatedButton(
                                          onPressed: () => Navigator.pop(eCtx, editCtrl.text.trim().toUpperCase()),
                                          child: const Text('Save'),
                                        ),
                                      ],
                                    ),
                                  );
                                  editCtrl.dispose();
                                  if (updated == null || updated.isEmpty) return;
                                  final isDup = squad.asMap().entries.any(
                                        (e) => e.key != idx && (e.value['name']?.toString().trim().toUpperCase() ?? '') == updated,
                                      );
                                  if (isDup) {
                                    _snack('$updated is already in this squad');
                                    return;
                                  }
                                  setDlg(() => p['name'] = updated);
                                },
                              ),
                              IconButton(
                                tooltip: 'Delete Player',
                                icon: const Icon(Icons.delete_outline, color: AppColors.danger, size: 18),
                                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                                padding: EdgeInsets.zero,
                                onPressed: () => setDlg(() => squad.removeAt(idx)),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              FilterChip(
                                label: Text(
                                  'Playing XI',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: isXi ? (isDark ? Colors.white : AppColors.emeraldDark) : textColor,
                                  ),
                                ),
                                selected: isXi,
                                selectedColor: isDark ? AppColors.emerald.withValues(alpha: 0.45) : AppColors.emeraldLight,
                                backgroundColor: badgeBg,
                                side: BorderSide(color: isXi ? AppColors.emerald : cardBorder),
                                checkmarkColor: isDark ? Colors.white : AppColors.emeraldDark,
                                onSelected: (v) => setDlg(() => p['is_playing_xi'] = v),
                              ),
                              const SizedBox(width: 6),
                              FilterChip(
                                label: Text(
                                  'C',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w900,
                                    color: isCap ? (isDark ? AppColors.gold : AppColors.emeraldDark) : textColor,
                                  ),
                                ),
                                selected: isCap,
                                selectedColor: isDark ? const Color(0xFF3A3018) : AppColors.gold.withValues(alpha: 0.4),
                                backgroundColor: badgeBg,
                                side: BorderSide(color: isCap ? AppColors.gold : cardBorder),
                                checkmarkColor: isDark ? AppColors.gold : AppColors.emeraldDark,
                                onSelected: (v) => setDlg(() {
                                  for (final item in squad) {
                                    item['is_captain'] = false;
                                  }
                                  p['is_captain'] = v;
                                }),
                              ),
                              const SizedBox(width: 6),
                              FilterChip(
                                label: Text(
                                  'VC',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w900,
                                    color: isVc ? (isDark ? AppColors.gold : AppColors.textPrimary) : textColor,
                                  ),
                                ),
                                selected: isVc,
                                selectedColor: isDark ? const Color(0xFF2E2918) : AppColors.gold.withValues(alpha: 0.25),
                                backgroundColor: badgeBg,
                                side: BorderSide(color: isVc ? AppColors.gold.withValues(alpha: 0.7) : cardBorder),
                                checkmarkColor: isDark ? AppColors.gold : AppColors.emeraldDark,
                                onSelected: (v) => setDlg(() {
                                  for (final item in squad) {
                                    item['is_vice_captain'] = false;
                                  }
                                  p['is_vice_captain'] = v;
                                }),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: saving
                      ? null
                      : () async {
                          setDlg(() => saving = true);
                          final ok = await SupabaseService.instance.updateRegistrationTeamAndSquad(
                            id: r.id,
                            teamName: teamCtrl.text,
                            cityVillage: cityCtrl.text,
                            logoUrl: logoUrl,
                            squad: squad,
                          );
                          if (!ctx.mounted) return;
                          Navigator.pop(ctx);
                          _snack(ok ? 'Team & Players synced live!' : 'Could not update players');
                          if (ok) _load(silent: true);
                        },
                  child: Text(saving ? 'Saving...' : 'Save Team & Players'),
                ),
              ],
            ),
          ),
        );
        },
      ),
    );
  }

  Widget _buildCaptainTeams() {
    final user = AuthService.instance.user;
    final isAdminOrOrg = user.role == UserRole.admin || user.role == UserRole.organizer;
    final myRegs = _regs.where((r) {
      final phoneDigits = user.phone.replaceAll(RegExp(r'\D'), '');
      final regDigits = r.captainPhone.replaceAll(RegExp(r'\D'), '');
      if (phoneDigits.length < 10 || regDigits.length < 10) return false;
      final p10 = phoneDigits.substring(phoneDigits.length - 10);
      if (p10 == '0000000000') return false;
      return regDigits.endsWith(p10);
    }).toList();
    final list = isAdminOrOrg ? _regs : myRegs;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: list.isEmpty
            ? const [
                Card(
                  child: Padding(
                    padding: EdgeInsets.all(18),
                    child: Text('No team entries found. Register your team from the Events tab.', style: TextStyle(color: AppColors.textMuted)),
                  ),
                ),
              ]
            : list
                .map(
                  (r) => Card(
                    margin: const EdgeInsets.only(bottom: 10),
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              if (r.logoUrl != null && r.logoUrl!.startsWith('http')) ...[
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(10),
                                  child: Image.network(r.logoUrl!, width: 40, height: 40, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const SizedBox.shrink()),
                                ),
                                const SizedBox(width: 10),
                              ],
                              Expanded(child: Text(r.teamName, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900))),
                              Chip(
                                label: Text(r.status.toUpperCase(), style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800)),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text('Captain: ${r.captainName} • Paid: ₹${r.amountPaid} • UTR: ${r.utrNumber.isEmpty ? 'Cash' : r.utrNumber}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                          if (r.squad.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text('Players (${r.squad.length}): ${r.squad.map((p) => p is Map ? (p['name'] ?? '') : p.toString()).join(', ')}', style: const TextStyle(fontSize: 11)),
                          ],
                          const SizedBox(height: 10),
                          SizedBox(
                            width: double.infinity,
                            child: ElevatedButton.icon(
                              onPressed: () => _openCaptainSquadManager(r),
                              icon: const Icon(Icons.groups_rounded, size: 16),
                              label: const Text('Manage Team, Logo & Players'),
                            ),
                          ),
                          if (user.role == UserRole.admin) ...[
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: [
                                if (r.status != 'approved')
                                  OutlinedButton(
                                    onPressed: () async {
                                      await SupabaseService.instance.updateRegistrationStatus(r.id, 'approved');
                                      _load(silent: true);
                                    },
                                    child: const Text('Admin Approve'),
                                  ),
                                if (r.status != 'rejected')
                                  OutlinedButton(
                                    style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                                    onPressed: () async {
                                      await SupabaseService.instance.updateRegistrationStatus(r.id, 'rejected');
                                      _load(silent: true);
                                    },
                                    child: const Text('Reject'),
                                  ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                )
                .toList(),
      ),
    );
  }
}
