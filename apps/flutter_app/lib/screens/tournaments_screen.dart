import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/date_format.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../widgets/skeleton_loader.dart';

class TournamentsScreen extends StatefulWidget {
  final TournamentModel? initialTournament;
  final String? initialFilter;
  final bool openHostFormOnInit;

  const TournamentsScreen({
    super.key,
    this.initialTournament,
    this.initialFilter,
    this.openHostFormOnInit = false,
  });

  @override
  State<TournamentsScreen> createState() => _TournamentsScreenState();
}

class _TournamentsScreenState extends State<TournamentsScreen> {
  bool _loading = true;
  List<TournamentModel> _tournaments = [];
  List<RegistrationModel> _registrations = [];
  List<MatchModel> _matches = [];
  String _statusFilter = 'all';
  TournamentModel? _selected;
  bool _showJoinForm = false;
  bool _showHostForm = false;
  bool _savingHost = false;
  bool _rulesHi = false;
  Timer? _timer;

  // Join Team Form (zero pre-filled values)
  final _teamNameCtrl = TextEditingController();
  final _captainNameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _utrCtrl = TextEditingController();
  final _amountCtrl = TextEditingController();
  final _squadPlayerCtrl = TextEditingController();
  final List<Map<String, dynamic>> _squadPlayers = [];
  String _squadRole = 'Batsman';
  String _squadBat = 'Right-Handed';
  String _squadBowl = 'None';
  String? _squadPhoto;
  String _paymentMethod = 'upi';
  String? _teamLogoUrl;
  bool _submitting = false;

  // Host Tournament Form (zero pre-filled prize/fee amounts)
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
  final Set<String> _selectedRuleIds =
      kPresetGroundRules.where((r) => r.defaultOn).map((r) => r.id).toSet();

  @override
  void initState() {
    super.initState();
    _selected = widget.initialTournament;
    if (widget.initialFilter != null) {
      _statusFilter = widget.initialFilter!;
    }
    _showHostForm = widget.openHostFormOnInit;
    _tPhoneCtrl.text = AuthService.instance.user.phone;
    _load();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _load(silent: true));
  }

  @override
  void didUpdateWidget(covariant TournamentsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTournament != null &&
        widget.initialTournament?.id != oldWidget.initialTournament?.id) {
      _selected = widget.initialTournament;
      _showJoinForm = false;
      _showHostForm = false;
    }
    if (widget.initialFilter != null &&
        widget.initialFilter != oldWidget.initialFilter) {
      _statusFilter = widget.initialFilter!;
    }
    if (widget.openHostFormOnInit && !oldWidget.openHostFormOnInit) {
      _selected = null;
      _showHostForm = true;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _teamNameCtrl.dispose();
    _captainNameCtrl.dispose();
    _phoneCtrl.dispose();
    _cityCtrl.dispose();
    _utrCtrl.dispose();
    _amountCtrl.dispose();
    _squadPlayerCtrl.dispose();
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
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    final role = AuthService.instance.user.role;
    final canSeeAll = role == UserRole.admin || role == UserRole.organizer;
    final results = await Future.wait([
      SupabaseService.instance.fetchTournaments(includeDrafts: canSeeAll),
      SupabaseService.instance.fetchRegistrations(),
      SupabaseService.instance.fetchMatches(),
    ]);
    if (!mounted) return;
    setState(() {
      _tournaments = results[0] as List<TournamentModel>;
      _registrations = results[1] as List<RegistrationModel>;
      _matches = results[2] as List<MatchModel>;
      _loading = false;
    });
  }

  bool _hasValidImg(String? url) {
    return url != null &&
        (url.startsWith('http') || url.startsWith('data:image')) &&
        !url.contains('/favicon.svg');
  }

  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _submitJoin() async {
    final t = _selected;
    if (t == null) return;
    if (_teamNameCtrl.text.trim().isEmpty ||
        _captainNameCtrl.text.trim().isEmpty ||
        _phoneCtrl.text.trim().length < 10) {
      _snack('Enter Team Name, Captain Name & 10-digit Mobile.');
      return;
    }
    if (t.entryFee > 0 && _paymentMethod == 'upi' && _utrCtrl.text.trim().length < 6) {
      _snack('Enter valid UPI UTR / Transaction Reference ID (min 6 chars), or choose Cash on Ground.');
      return;
    }

    final submitUtr = (t.entryFee == 0 || _paymentMethod == 'cash') ? '' : _utrCtrl.text.trim();
    final submitAmt = t.entryFee == 0
        ? 0
        : _paymentMethod == 'cash'
            ? 0
            : (int.tryParse(_amountCtrl.text.trim()) ?? t.entryFee);

    setState(() => _submitting = true);
    final res = await SupabaseService.instance.registerTeam(
      tournamentId: t.id,
      teamName: _teamNameCtrl.text,
      captainName: _captainNameCtrl.text,
      captainPhone: _phoneCtrl.text,
      cityVillage: _cityCtrl.text,
      utrNumber: submitUtr,
      amountPaid: submitAmt,
      paymentMethod: t.entryFee == 0 ? 'cash' : _paymentMethod,
      logoUrl: _teamLogoUrl,
      squad: _squadPlayers,
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (res.ok) {
      _teamNameCtrl.clear();
      _utrCtrl.clear();
      _amountCtrl.clear();
      _squadPlayers.clear();
      setState(() {
        _showJoinForm = false;
        _teamLogoUrl = null;
      });
      _snack('Team registration submitted for Organizer approval!');
      _load(silent: true);
    } else {
      _snack(res.error ?? 'Could not register team.');
    }
  }

  void _openEditTournament(TournamentModel t, {required bool isAdmin}) {
    final nameCtrl = TextEditingController(text: t.name);
    final venueCtrl = TextEditingController(text: t.venueName);
    final oversCtrl = TextEditingController(text: '${t.overs}');
    final feeCtrl = TextEditingController(text: '${t.entryFee}');
    final p1Ctrl = TextEditingController(text: '${t.prizeFirst}');
    final p2Ctrl = TextEditingController(text: '${t.prizeSecond}');
    final trophyCtrl = TextEditingController(text: t.trophySummary);
    final upiCtrl = TextEditingController(text: t.organizerUpiId);
    String? editBanner = t.bannerUrl;
    String? editLogo = t.logoUrl;
    String statusVal = [
      'draft',
      'registration_open',
      'published',
      'ongoing',
      'completed',
      'cancelled',
    ].contains(t.status)
        ? t.status
        : 'registration_open';

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlg) => Padding(
          padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        isAdmin ? 'Admin Edit Tournament' : 'Edit Tournament',
                        style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 18, color: AppColors.emeraldDark),
                      ),
                    ),
                    IconButton(onPressed: () => Navigator.pop(ctx), icon: const Icon(Icons.close)),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Tournament Name')),
                const SizedBox(height: 10),
                TextField(controller: venueCtrl, decoration: const InputDecoration(labelText: 'Venue')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: oversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: feeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Entry Fee (₹)'))),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: p1Ctrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '1st Prize (₹)'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: p2Ctrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '2nd Prize (₹)'))),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: trophyCtrl, decoration: const InputDecoration(labelText: 'Trophy & Awards Details')),
                const SizedBox(height: 10),
                TextField(controller: upiCtrl, decoration: const InputDecoration(labelText: 'Organizer UPI ID')),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 1200);
                          if (picked == null) return;
                          final up = await SupabaseService.instance.uploadImage(
                            fileName: 'banner_${DateTime.now().millisecondsSinceEpoch}.jpg',
                            base64Data: base64Encode(await picked.readAsBytes()),
                            folder: 'tournaments',
                          );
                          if (up.ok && up.data != null) setDlg(() => editBanner = up.data);
                        },
                        icon: const Icon(Icons.panorama_outlined, size: 16),
                        label: Text(_hasValidImg(editBanner) ? 'Banner ✓' : 'Banner', style: const TextStyle(fontSize: 12)),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 600);
                          if (picked == null) return;
                          final up = await SupabaseService.instance.uploadImage(
                            fileName: 'logo_${DateTime.now().millisecondsSinceEpoch}.jpg',
                            base64Data: base64Encode(await picked.readAsBytes()),
                            folder: 'tournaments',
                          );
                          if (up.ok && up.data != null) setDlg(() => editLogo = up.data);
                        },
                        icon: const Icon(Icons.shield_outlined, size: 16),
                        label: Text(_hasValidImg(editLogo) ? 'Logo ✓' : 'Logo', style: const TextStyle(fontSize: 12)),
                      ),
                    ),
                  ],
                ),
                if (isAdmin) ...[
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    value: statusVal,
                    decoration: const InputDecoration(labelText: 'Status'),
                    items: const [
                      DropdownMenuItem(value: 'draft', child: Text('Pending Approval')),
                      DropdownMenuItem(value: 'registration_open', child: Text('Approved / Entries Open')),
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
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: const Text('Cancel'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () async {
                          final p1 = int.tryParse(p1Ctrl.text.trim()) ?? t.prizeFirst;
                          final p2 = int.tryParse(p2Ctrl.text.trim()) ?? t.prizeSecond;
                          final oversVal = int.tryParse(oversCtrl.text.trim()) ?? t.overs;
                          final nextDetails = Map<String, dynamic>.from(t.prizeDetails);
                          nextDetails['first_prize'] = p1;
                          nextDetails['second_prize'] = p2;
                          nextDetails['trophy_details'] = trophyCtrl.text.trim();
                          nextDetails['winner_trophy'] = trophyCtrl.text.trim();
                          nextDetails['organizer_upi_id'] = upiCtrl.text.trim();
                          nextDetails['approval_state'] = statusVal == 'draft'
                              ? 'pending_approval'
                              : statusVal == 'cancelled'
                                  ? 'rejected'
                                  : 'approved';
                          final ok = await SupabaseService.instance.updateTournament(t.id, {
                            'name': nameCtrl.text.trim(),
                            'venue_name': venueCtrl.text.trim(),
                            'overs': oversVal,
                            'match_type': oversVal == 10 ? 'T10' : (oversVal == 20 ? 'T20' : 'CUSTOM'),
                            'entry_fee': int.tryParse(feeCtrl.text.trim()) ?? t.entryFee,
                            'prize_first': p1,
                            'prize_second': p2,
                            if (_hasValidImg(editBanner)) 'banner_url': editBanner,
                            if (_hasValidImg(editLogo)) 'logo_url': editLogo,
                            if (isAdmin) 'status': statusVal,
                            'prize_details': nextDetails,
                          });
                          if (!ctx.mounted) return;
                          Navigator.pop(ctx);
                          _snack(ok ? 'Tournament updated!' : 'Update failed');
                          if (ok) _load(silent: true);
                        },
                        child: const Text('Save Changes'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHostTournamentForm() {
    final user = AuthService.instance.user;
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
                          if (d != null) setState(() => _tStartDateCtrl.text = d.toIso8601String().split('T').first);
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
                          if (d != null) setState(() => _tEndDateCtrl.text = d.toIso8601String().split('T').first);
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
                    for (final f in const [('knockout', 'Knockout'), ('league', 'League'), ('round_robin', 'Round Robin')])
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
                          final up = await SupabaseService.instance.uploadImage(
                            fileName: 'banner_${DateTime.now().millisecondsSinceEpoch}.jpg',
                            base64Data: base64Encode(await picked.readAsBytes()),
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
                        label: Text(_tBannerUrl != null ? 'Banner ✓' : 'Cover Banner', style: const TextStyle(fontSize: 11)),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 600);
                          if (picked == null) return;
                          final up = await SupabaseService.instance.uploadImage(
                            fileName: 'logo_${DateTime.now().millisecondsSinceEpoch}.jpg',
                            base64Data: base64Encode(await picked.readAsBytes()),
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
                        label: Text(_tLogoUrl != null ? 'Logo ✓' : 'Tournament Logo', style: const TextStyle(fontSize: 11)),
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
                    for (final b in const [('green_tennis', 'Green Tennis'), ('red_tennis', 'Red Tennis'), ('leather_ball', 'Leather Ball')])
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
                    Expanded(child: TextField(controller: _tOversCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Overs'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: _tTeamLimitCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Team Limit', hintText: 'e.g. 16'))),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: _tEntryFeeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Entry Fee (₹)'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: _tUpiCtrl, decoration: const InputDecoration(labelText: 'Host UPI ID'))),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(child: TextField(controller: _tFirstPrizeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '1st Prize (₹)'))),
                    const SizedBox(width: 10),
                    Expanded(child: TextField(controller: _tSecondPrizeCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: '2nd Prize (₹)'))),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: _tTrophyCtrl, decoration: const InputDecoration(labelText: 'Trophy & Awards Details', hintText: 'Winner & Runner Trophy + Man of Series')),
                const SizedBox(height: 8),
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
                const Text('Bilingual Rules (English + Hindi)', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
                ...kPresetGroundRules.asMap().entries.map((entry) {
                  final r = entry.value;
                  return CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    value: _selectedRuleIds.contains(r.id),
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
                            organizerId: user.id,
                            isAdmin: user.role == UserRole.admin,
                            teamLimit: int.tryParse(_tTeamLimitCtrl.text.trim()) ?? 16,
                            startDate: _tStartDateCtrl.text.trim().isNotEmpty ? _tStartDateCtrl.text.trim() : today,
                            endDate: _tEndDateCtrl.text.trim().isNotEmpty ? _tEndDateCtrl.text.trim() : today,
                            bannerUrl: _tBannerUrl,
                            logoUrl: _tLogoUrl,
                            organizerUpiId: _tUpiCtrl.text,
                            allowReEntry: _tAllowReEntry,
                            allowMultiTeamPlayer: _tAllowMultiTeam,
                            maxOversPerBowler: (overs / 5).ceil().clamp(1, overs),
                            lastManBatting: false,
                            superOverOnTie: true,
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
                            setState(() {
                              _showHostForm = false;
                              _tBannerUrl = null;
                              _tLogoUrl = null;
                            });
                            _snack(user.role == UserRole.admin
                                ? 'Tournament published live!'
                                : 'Submitted for Admin approval!');
                            _load(silent: true);
                          } else {
                            _snack(res.error ?? 'Failed to publish tournament.');
                          }
                        },
                  child: Text(_savingHost ? 'Publishing...' : 'Publish Tournament'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService.instance.user;
    final isAdmin = user.role == UserRole.admin;
    final isOrganizer = user.role == UserRole.organizer;

    if (_showHostForm) {
      return _buildHostTournamentForm();
    }

    if (_selected != null && _showJoinForm) {
      final t = _selected!;
      return ListView(
        key: ValueKey('join_form_${t.id}'),
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _showJoinForm = false),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Join ${t.name}',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(controller: _teamNameCtrl, decoration: const InputDecoration(labelText: 'Team Name *', hintText: 'Enter your team name')),
                  const SizedBox(height: 10),
                  TextField(controller: _captainNameCtrl, decoration: const InputDecoration(labelText: 'Captain Name *', hintText: 'Enter captain full name')),
                  const SizedBox(height: 10),
                  TextField(controller: _phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Captain WhatsApp / Mobile *', hintText: '10-digit mobile number')),
                  const SizedBox(height: 10),
                  TextField(controller: _cityCtrl, decoration: const InputDecoration(labelText: 'City / Locality', hintText: 'Enter your ground or city')),
                  const SizedBox(height: 10),
                  if (t.entryFee > 0) ...[
                    Wrap(
                      spacing: 8,
                      children: [
                        ChoiceChip(
                          label: const Text('UPI Payment'),
                          selected: _paymentMethod == 'upi',
                          onSelected: (_) => setState(() {
                            _paymentMethod = 'upi';
                            if (_amountCtrl.text.trim().isEmpty || _amountCtrl.text.trim() == '0') {
                              _amountCtrl.text = '${t.entryFee}';
                            }
                          }),
                        ),
                        ChoiceChip(
                          label: const Text('Cash on Ground'),
                          selected: _paymentMethod == 'cash',
                          onSelected: (_) => setState(() {
                            _paymentMethod = 'cash';
                            _utrCtrl.clear();
                            _amountCtrl.text = '0';
                          }),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (_paymentMethod == 'upi') ...[
                      if (t.organizerUpiId.isNotEmpty) ...[
                        Builder(builder: (_) {
                          final rawUpi = t.organizerUpiId.trim();
                          final digitsOnly = rawUpi.replaceAll(RegExp(r'\D'), '');
                          final vpa = (!rawUpi.contains('@') && digitsOnly.length == 10) ? '$digitsOnly@upi' : rawUpi;
                          final upiUri =
                              'upi://pay?pa=${Uri.encodeComponent(vpa)}&pn=${Uri.encodeComponent(t.name)}&am=${t.entryFee}&cu=INR&tn=${Uri.encodeComponent('EntryFee ${t.name}')}';
                          final qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${Uri.encodeComponent(upiUri)}';
                          return Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(14),
                            margin: const EdgeInsets.only(bottom: 10),
                            decoration: BoxDecoration(
                              color: AppColors.emeraldLight,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: AppColors.emerald.withValues(alpha: 0.4)),
                            ),
                            child: Column(
                              children: [
                                Text(
                                  'Scan QR or Pay ₹${t.entryFee} via UPI',
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
                                ),
                                const SizedBox(height: 8),
                                Container(
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
                                  child: Image.network(qrUrl, width: 150, height: 150, fit: BoxFit.contain),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Organizer UPI: $vpa',
                                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.emeraldDark),
                                ),
                                const SizedBox(height: 8),
                                OutlinedButton.icon(
                                  onPressed: () => launchUrl(Uri.parse(upiUri), mode: LaunchMode.externalApplication),
                                  icon: const Icon(Icons.account_balance_wallet_outlined, size: 16),
                                  label: Text('Pay ₹${t.entryFee} via UPI App'),
                                ),
                              ],
                            ),
                          );
                        }),
                      ] else ...[
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(12),
                          margin: const EdgeInsets.only(bottom: 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF3C7),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Text(
                            'Organizer UPI ID not configured. Select Cash on Ground or contact Organizer.',
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF92400E)),
                          ),
                        ),
                      ],
                      TextField(
                        controller: _utrCtrl,
                        decoration: const InputDecoration(
                          labelText: 'UPI UTR / Transaction Reference *',
                          hintText: 'Enter 12-digit UTR number after payment',
                        ),
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: _amountCtrl,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          labelText: 'Amount Paid (₹)',
                          hintText: '${t.entryFee}',
                        ),
                      ),
                    ] else ...[
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF3C7),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFF59E0B)),
                        ),
                        child: Text(
                          'Cash on Ground Selected: No UTR required. Submit ₹${t.entryFee} in cash directly to the organizer on ground.',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF92400E)),
                        ),
                      ),
                    ],
                  ] else ...[
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.emeraldLight,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Text(
                        'Free Entry Tournament — No Payment or UTR Required.',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.emeraldDark),
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      if (_hasValidImg(_teamLogoUrl)) ...[
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: Image.network(_teamLogoUrl!, width: 44, height: 44, fit: BoxFit.cover),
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
                            if (up.ok && up.data != null) {
                              setState(() => _teamLogoUrl = up.data);
                            }
                          },
                          icon: const Icon(Icons.shield_outlined),
                          label: Text(_teamLogoUrl != null ? 'Team Logo Uploaded ✓' : 'Upload Team Logo'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  const Text('Add Squad Players (Captain Manages Players)', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 8),
                  TextField(controller: _squadPlayerCtrl, decoration: const InputDecoration(labelText: 'Player Full Name', hintText: 'Enter player name')),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          value: _squadRole,
                          decoration: const InputDecoration(labelText: 'Role'),
                          items: const [
                            DropdownMenuItem(value: 'Batsman', child: Text('Batsman', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Bowler', child: Text('Bowler', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'All-Rounder', child: Text('All-Rounder', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Wicket-Keeper', child: Text('Keeper', style: TextStyle(fontSize: 12))),
                          ],
                          onChanged: (v) {
                            if (v != null) setState(() => _squadRole = v);
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          value: _squadBat,
                          decoration: const InputDecoration(labelText: 'Batting'),
                          items: const [
                            DropdownMenuItem(value: 'Right-Handed', child: Text('Right-Hand', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Left-Handed', child: Text('Left-Hand', style: TextStyle(fontSize: 12))),
                          ],
                          onChanged: (v) {
                            if (v != null) setState(() => _squadBat = v);
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          value: _squadBowl,
                          decoration: const InputDecoration(labelText: 'Bowling'),
                          items: const [
                            DropdownMenuItem(value: 'None', child: Text('None', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Right-Arm Fast', child: Text('Right Fast', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Right-Arm Spin', child: Text('Right Spin', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Left-Arm Fast', child: Text('Left Fast', style: TextStyle(fontSize: 12))),
                            DropdownMenuItem(value: 'Left-Arm Spin', child: Text('Left Spin', style: TextStyle(fontSize: 12))),
                          ],
                          onChanged: (v) {
                            if (v != null) setState(() => _squadBowl = v);
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        onPressed: () async {
                          final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 500);
                          if (picked == null) return;
                          final up = await SupabaseService.instance.uploadImage(
                            fileName: 'player_${DateTime.now().millisecondsSinceEpoch}.jpg',
                            base64Data: base64Encode(await picked.readAsBytes()),
                            folder: 'players',
                          );
                          if (up.ok && up.data != null) setState(() => _squadPhoto = up.data);
                        },
                        icon: const Icon(Icons.camera_alt_outlined, size: 15),
                        label: Text(_squadPhoto != null ? 'Photo ✓' : 'Photo', style: const TextStyle(fontSize: 11)),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () {
                      final p = _squadPlayerCtrl.text.trim();
                      if (p.isNotEmpty) {
                        setState(() {
                          _squadPlayers.add({
                            'name': p,
                            'role': _squadRole,
                            'batting_style': _squadBat,
                            'bowling_style': _squadBowl,
                            if (_squadPhoto != null) 'photo_url': _squadPhoto,
                          });
                          _squadPlayerCtrl.clear();
                          _squadPhoto = null;
                        });
                      }
                    },
                    icon: const Icon(Icons.person_add_outlined, size: 16),
                    label: const Text('+ Add Player to Squad'),
                  ),
                  if (_squadPlayers.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: _squadPlayers.asMap().entries
                          .map((e) => InputChip(
                                label: Text('${e.value['name']} (${e.value['role']})', style: const TextStyle(fontSize: 11)),
                                onDeleted: () => setState(() => _squadPlayers.removeAt(e.key)),
                              ))
                          .toList(),
                    ),
                  ],
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _submitting ? null : _submitJoin,
                    child: Text(_submitting ? 'Submitting...' : 'Submit Team Registration'),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    if (_selected != null) {
      final t = _tournaments.firstWhere((x) => x.id == _selected!.id, orElse: () => _selected!);
      final rawHi = t.prizeDetails['rules_hindi'];
      final hiRules = rawHi is List ? rawHi.map((e) => e.toString()).toList() : <String>[];
      final activeRules = _rulesHi && hiRules.isNotEmpty ? hiRules : t.rules;
      final approvedTeams = _registrations
          .where((r) => r.tournamentId == t.id && r.status == 'approved')
          .toList();

      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _selected = null),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('All Events'),
              ),
              const Spacer(),
              IconButton(
                tooltip: 'Share on WhatsApp',
                onPressed: () {
                  final msg = '🏆 *${t.name}*\n'
                      '📍 ${t.venueName}\n'
                      '🥇 1st Prize: ₹${t.prizeFirst} | 🥈 2nd Prize: ₹${t.prizeSecond}\n'
                      '${t.trophySummary.isNotEmpty ? '🏆 ${t.trophySummary}\n' : ''}'
                      '💰 Entry Fee: ₹${t.entryFee} • ${t.overs} Overs\n'
                      'Join on CricketMitra: https://cricketmitra.vercel.app/tournament/${t.slug}';
                  launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                },
                icon: const Icon(Icons.chat_outlined, color: AppColors.emerald),
              ),
              IconButton(
                onPressed: () => Share.share(
                  '${t.name}\nVenue: ${t.venueName}\nOvers: ${t.overs} • 1st Prize: ₹${t.prizeFirst} • 2nd Prize: ₹${t.prizeSecond}\nJoin on CricketMitra: https://cricketmitra.vercel.app/tournament/${t.slug}',
                ),
                icon: const Icon(Icons.share_outlined, color: AppColors.emeraldDark),
              ),
            ],
          ),
          if (_hasValidImg(t.bannerUrl)) ...[
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: AspectRatio(
                aspectRatio: 16 / 9,
                child: Container(
                  color: const Color(0xFF091E16),
                  child: Image.network(
                    t.bannerUrl!,
                    width: double.infinity,
                    height: double.infinity,
                    fit: BoxFit.cover,
                    cacheWidth: 1280,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                ),
              ),
            ),
          ],
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(color: AppColors.emeraldDark, borderRadius: BorderRadius.circular(18)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    if (_hasValidImg(t.logoUrl)) ...[
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.network(t.logoUrl!, width: 48, height: 48, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const SizedBox.shrink()),
                      ),
                      const SizedBox(width: 12),
                    ],
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t.name, style: const TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900)),
                          const SizedBox(height: 4),
                          Text('${t.venueName} • Start: ${formatDateDMY(t.startDate)} • End: ${formatDateDMY(t.endDate)}', style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 12,
                  runSpacing: 6,
                  children: [
                    Text('1st Prize: ₹${t.prizeFirst}', style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w900, fontSize: 13)),
                    Text('2nd Prize: ₹${t.prizeSecond}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13)),
                    Text('Entry: ₹${t.entryFee}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13)),
                    Text('${t.overs} Overs', style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12)),
                  ],
                ),
                if (t.trophySummary.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text('🏆 ${t.trophySummary}', style: const TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w700)),
                ],
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: AppColors.gold)),
                  onPressed: () {
                    final teamsTxt = approvedTeams.isEmpty ? 'Registrations Open' : approvedTeams.map((e) => '• ${e.teamName}').join('\n');
                    final rulesTxt = activeRules.take(5).map((r) => '- $r').join('\n');
                    Share.share(
                      '🏏 *${t.name} — Official Tournament Pack*\n'
                      '📍 Venue: ${t.venueName}\n'
                      '📅 Start: ${formatDateDMY(t.startDate)} | End: ${formatDateDMY(t.endDate)}\n'
                      '🥇 1st Prize: ₹${t.prizeFirst} | 🥈 2nd Prize: ₹${t.prizeSecond}\n\n'
                      'Approved Teams (${approvedTeams.length}):\n$teamsTxt\n\n'
                      'Key Rules:\n$rulesTxt\n\n'
                      'Portal: https://cricketmitra.vercel.app/tournament/${t.slug}',
                    );
                  },
                  icon: const Icon(Icons.picture_as_pdf_outlined, size: 15, color: AppColors.gold),
                  label: const Text('Share Fixtures & Rules Pack', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (approvedTeams.isNotEmpty) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Points Table', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                    const SizedBox(height: 8),
                    ...(() {
                      final tMatches = _matches.where((m) => m.tournamentId == t.id && m.status == 'completed').toList();
                      final rows = approvedTeams.map((r) {
                        int played = 0;
                        int won = 0;
                        for (final m in tMatches) {
                          if (m.teamAName == r.teamName || m.teamBName == r.teamName) {
                            played++;
                            if (m.winMargin.toLowerCase().contains(r.teamName.toLowerCase())) {
                              won++;
                            }
                          }
                        }
                        final lost = (played - won).clamp(0, played);
                        final pts = won * 2;
                        return (name: r.teamName, p: played, w: won, l: lost, pts: pts);
                      }).toList()
                        ..sort((a, b) => b.pts.compareTo(a.pts));
                      return rows.map((row) => Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Row(
                              children: [
                                Expanded(child: Text(row.name, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800), overflow: TextOverflow.ellipsis)),
                                Text('M:${row.p}  W:${row.w}  L:${row.l}  ', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                  decoration: BoxDecoration(color: AppColors.emeraldLight, borderRadius: BorderRadius.circular(5)),
                                  child: Text('${row.pts} pts', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: AppColors.emeraldDark)),
                                ),
                              ],
                            ),
                          ));
                    })(),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 10),
          ],
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Participating Teams (${approvedTeams.length}/${t.teamLimit})', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 8),
                  if (approvedTeams.isEmpty)
                    const Text('Approved teams will appear here.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))
                  else
                    ...approvedTeams.map((r) => ListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          leading: _hasValidImg(r.logoUrl)
                              ? ClipRRect(
                                  borderRadius: BorderRadius.circular(8),
                                  child: Image.network(r.logoUrl!, width: 34, height: 34, fit: BoxFit.cover),
                                )
                              : CircleAvatar(
                                  radius: 17,
                                  backgroundColor: AppColors.emeraldDark,
                                  child: Text(
                                    r.teamName.isNotEmpty ? r.teamName[0].toUpperCase() : 'T',
                                    style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w900, fontSize: 13),
                                  ),
                                ),
                          title: Text(r.teamName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                          subtitle: Text('Capt: ${r.captainName} • ${r.squad.length} players', style: const TextStyle(fontSize: 11)),
                        )),
                ],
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
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Official Rules', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                      if (hiRules.isNotEmpty)
                        OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                            minimumSize: const Size(0, 32),
                          ),
                          onPressed: () => setState(() => _rulesHi = !_rulesHi),
                          child: Text(_rulesHi ? 'English' : 'Hindi', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text('• Re-Entry: ${t.allowReEntry ? 'Allowed' : 'Strict Knockout (No Re-Entry)'}', style: const TextStyle(fontSize: 12)),
                  Text('• Multi-Team Player: ${t.allowMultiTeamPlayer ? 'Allowed' : '1 Player = 1 Team Only'}', style: const TextStyle(fontSize: 12)),
                  const Divider(height: 18),
                  if (activeRules.isEmpty)
                    const Text('Standard CricketMitra tournament rules apply.', style: TextStyle(fontSize: 12, color: AppColors.textMuted))
                  else
                    ...activeRules.map((r) => Padding(padding: const EdgeInsets.only(bottom: 5), child: Text(r, style: const TextStyle(fontSize: 12, height: 1.35)))),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          ElevatedButton.icon(
            onPressed: () {
              _captainNameCtrl.text = user.role != UserRole.spectator ? user.name : '';
              _phoneCtrl.text = user.phone;
              setState(() => _showJoinForm = true);
            },
            icon: const Icon(Icons.group_add_outlined),
            label: const Text('Join / Register My Team'),
          ),
        ],
      );
    }

    // Unified filter tabs (role-aware so Host / Approved / Pending live in ONE clean screen)
    final filterTabs = <(String, String)>[
      ('all', 'All'),
      if (isAdmin || isOrganizer) ('pending', 'Pending Approval'),
      if (isAdmin || isOrganizer) ('approved', 'Approved'),
      if (!isAdmin && !isOrganizer) ('registration_open', 'Entries Open'),
      ('ongoing', 'Ongoing'),
      ('completed', 'Completed'),
      if (isAdmin) ('rejected', 'Rejected'),
    ];

    int countForFilter(String key) {
      return _tournaments.where((t) {
        if (!isAdmin && !isOrganizer && !t.isApprovedPublic) return false;
        if (key == 'all') return true;
        if (key == 'pending') return t.isPendingApproval;
        if (key == 'approved') return t.isApprovedPublic && t.status != 'completed';
        if (key == 'rejected') return t.isRejected;
        if (key == 'registration_open') return t.status == 'registration_open' || t.status == 'published';
        if (key == 'ongoing') return t.status == 'ongoing' || t.status == 'in_progress';
        return t.status == key;
      }).length;
    }

    final filtered = _tournaments.where((t) {
      if (!isAdmin && !isOrganizer && !t.isApprovedPublic) return false;
      if (_statusFilter == 'all') return true;
      if (_statusFilter == 'pending') return t.isPendingApproval;
      if (_statusFilter == 'approved') return t.isApprovedPublic && t.status != 'completed';
      if (_statusFilter == 'rejected') return t.isRejected;
      if (_statusFilter == 'registration_open') return t.status == 'registration_open' || t.status == 'published';
      if (_statusFilter == 'ongoing') return t.status == 'ongoing' || t.status == 'in_progress';
      return t.status == _statusFilter;
    }).toList();

    return Column(
      children: [
        if (isAdmin || isOrganizer)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () => setState(() => _showHostForm = true),
                icon: const Icon(Icons.add_circle_outline),
                label: const Text('Host Tournament'),
              ),
            ),
          ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: filterTabs
                .map((f) => Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text('${f.$2} (${countForFilter(f.$1)})'),
                        selected: _statusFilter == f.$1,
                        selectedColor: AppColors.emeraldDark,
                        labelStyle: TextStyle(
                          color: _statusFilter == f.$1 ? Colors.white : Theme.of(context).colorScheme.onSurface,
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                        onSelected: (_) => setState(() => _statusFilter = f.$1),
                      ),
                    ))
                .toList(),
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _loading && _tournaments.isEmpty
                ? const BoxySkeletonList()
                : filtered.isEmpty
                    ? ListView(
                        children: const [
                          Padding(
                            padding: EdgeInsets.all(32),
                            child: Center(child: Text('No tournaments found in this filter.', style: TextStyle(color: AppColors.textMuted))),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final t = filtered[i];
                          final isOwner = isOrganizer && t.organizerId == user.id;
                          return Card(
                            margin: const EdgeInsets.only(bottom: 14),
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                              side: const BorderSide(color: Color(0xFFD1D5DB), width: 1.2),
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: InkWell(
                              onTap: () => setState(() => _selected = t),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  // Clean 16:9 YouTube-Thumbnail Poster + Heading Below
                                  AspectRatio(
                                    aspectRatio: 16 / 9,
                                    child: Container(
                                      width: double.infinity,
                                      color: const Color(0xFF091E16),
                                      child: _hasValidImg(t.bannerUrl)
                                          ? Image.network(
                                              t.bannerUrl!,
                                              width: double.infinity,
                                              height: double.infinity,
                                              fit: BoxFit.cover,
                                              cacheWidth: 960,
                                              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                                            )
                                          : const Center(
                                              child: Text(
                                                'CRICKETMITRA TOURNAMENT',
                                                style: TextStyle(color: Colors.white54, fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.2),
                                              ),
                                            ),
                                    ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Container(
                                          width: 38,
                                          height: 38,
                                          decoration: BoxDecoration(
                                            color: AppColors.gold,
                                            borderRadius: BorderRadius.circular(8),
                                            border: Border.all(color: AppColors.emerald.withValues(alpha: 0.2), width: 1.5),
                                          ),
                                          clipBehavior: Clip.antiAlias,
                                          child: _hasValidImg(t.logoUrl)
                                              ? Image.network(t.logoUrl!, fit: BoxFit.cover, cacheWidth: 160, errorBuilder: (_, __, ___) => Center(child: Text(t.name.isNotEmpty ? t.name[0] : 'T', style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.emeraldDark))))
                                              : Center(child: Text(t.name.isNotEmpty ? t.name[0].toUpperCase() : 'T', style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.emeraldDark))),
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                t.name,
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
                                              ),
                                              const SizedBox(height: 5),
                                              Wrap(
                                                spacing: 6,
                                                runSpacing: 4,
                                                children: [
                                                  Container(
                                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                                    decoration: BoxDecoration(
                                                      color: t.isPendingApproval
                                                          ? const Color(0xFFFEF3C7)
                                                          : t.isRejected
                                                              ? const Color(0xFFFEE2E2)
                                                              : AppColors.gold,
                                                      borderRadius: BorderRadius.circular(6),
                                                    ),
                                                    child: Text(
                                                      t.statusLabel,
                                                      style: TextStyle(
                                                        fontSize: 9,
                                                        fontWeight: FontWeight.w900,
                                                        color: t.isPendingApproval
                                                            ? AppColors.warning
                                                            : t.isRejected
                                                                ? AppColors.danger
                                                                : AppColors.emeraldDark,
                                                      ),
                                                    ),
                                                  ),
                                                  Container(
                                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                                    decoration: BoxDecoration(
                                                      color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF233A30) : const Color(0xFFF1F5F9),
                                                      borderRadius: BorderRadius.circular(6),
                                                    ),
                                                    child: Text(
                                                      '${t.overs} Ov',
                                                      style: TextStyle(
                                                        fontSize: 10,
                                                        fontWeight: FontWeight.w800,
                                                        color: Theme.of(context).brightness == Brightness.dark ? Colors.white : AppColors.textPrimary,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  // Boxy 3-Cell Prize & Entry Grid
                                  Container(
                                    decoration: BoxDecoration(
                                      color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1A2D24) : const Color(0xFFF8FAFC),
                                      border: Border(bottom: BorderSide(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF284236) : const Color(0xFFE2E8F0))),
                                    ),
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                            decoration: BoxDecoration(border: Border(right: BorderSide(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF284236) : const Color(0xFFE2E8F0)))),
                                            child: Column(
                                              children: [
                                                const Text('🥇 1ST PRIZE', style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: Color(0xFFF59E0B))),
                                                const SizedBox(height: 2),
                                                Text('₹${t.prizeFirst}', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                                              ],
                                            ),
                                          ),
                                        ),
                                        Expanded(
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                            decoration: const BoxDecoration(border: Border(right: BorderSide(color: Color(0xFFE2E8F0)))),
                                            child: Column(
                                              children: [
                                                const Text('🥈 2ND PRIZE', style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: AppColors.textMuted)),
                                                const SizedBox(height: 2),
                                                Text(t.prizeSecond > 0 ? '₹${t.prizeSecond}' : 'Trophy', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: Theme.of(context).colorScheme.onSurface)),
                                              ],
                                            ),
                                          ),
                                        ),
                                        Expanded(
                                          child: Padding(
                                            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                            child: Column(
                                              children: [
                                                const Text('ENTRY FEE', style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                                                const SizedBox(height: 2),
                                                Text(t.entryFee > 0 ? '₹${t.entryFee}' : 'FREE', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                                              ],
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.all(12),
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        if (t.trophySummary.isNotEmpty)
                                          Container(
                                            width: double.infinity,
                                            margin: const EdgeInsets.only(bottom: 8),
                                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFFFFFBEB),
                                              borderRadius: BorderRadius.circular(6),
                                              border: Border.all(color: const Color(0xFFFDE68A)),
                                            ),
                                            child: Text(
                                              '🏆 ${t.trophySummary}',
                                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF92400E)),
                                            ),
                                          ),
                                        Text('📍 ${t.venueName}\n📅 Start: ${formatDateDMY(t.startDate)} • End: ${formatDateDMY(t.endDate)}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: AppColors.textMuted)),
                                        if (isAdmin || isOwner) ...[
                                          const SizedBox(height: 10),
                                          Wrap(
                                            spacing: 8,
                                            runSpacing: 6,
                                            children: [
                                              if (isAdmin && !t.isApprovedPublic)
                                                ElevatedButton(
                                                  onPressed: () async {
                                                    final nextDetails = Map<String, dynamic>.from(t.prizeDetails)..['approval_state'] = 'approved';
                                                    await SupabaseService.instance.updateTournament(t.id, {'status': 'registration_open', 'prize_details': nextDetails});
                                                    _load(silent: true);
                                                  },
                                                  child: const Text('Approve'),
                                                ),
                                              if (isAdmin && !t.isRejected)
                                                OutlinedButton(
                                                  onPressed: () async {
                                                    final nextDetails = Map<String, dynamic>.from(t.prizeDetails)..['approval_state'] = 'rejected';
                                                    await SupabaseService.instance.updateTournament(t.id, {'status': 'cancelled', 'prize_details': nextDetails});
                                                    _load(silent: true);
                                                  },
                                                  child: const Text('Reject'),
                                                ),
                                              OutlinedButton.icon(
                                                onPressed: () => _openEditTournament(t, isAdmin: isAdmin),
                                                icon: const Icon(Icons.edit_outlined, size: 14),
                                                label: const Text('Edit'),
                                              ),
                                              OutlinedButton.icon(
                                                style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                                                onPressed: () async {
                                                  await SupabaseService.instance.deleteTournament(t.id);
                                                  _load(silent: true);
                                                },
                                                icon: const Icon(Icons.delete_outline, size: 14),
                                                label: const Text('Delete'),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ],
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
