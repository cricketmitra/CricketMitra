import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';

class TournamentsScreen extends StatefulWidget {
  const TournamentsScreen({super.key});

  @override
  State<TournamentsScreen> createState() => _TournamentsScreenState();
}

class _TournamentsScreenState extends State<TournamentsScreen> {
  bool _loading = true;
  List<TournamentModel> _tournaments = [];
  String _statusFilter = 'all';
  TournamentModel? _selected;
  bool _showJoinForm = false;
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
  final List<String> _squadPlayers = [];
  String _paymentMethod = 'upi';
  String? _teamLogoUrl;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 15), (_) => _load(silent: true));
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
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    final rows = await SupabaseService.instance.fetchTournaments(includeDrafts: false);
    if (!mounted) return;
    setState(() {
      _tournaments = rows;
      _loading = false;
    });
  }

  Future<void> _submitJoin() async {
    final t = _selected;
    if (t == null) return;
    if (_teamNameCtrl.text.trim().isEmpty ||
        _captainNameCtrl.text.trim().isEmpty ||
        _phoneCtrl.text.trim().length < 10) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter Team Name, Captain Name & 10-digit Mobile.')),
      );
      return;
    }

    setState(() => _submitting = true);
    final res = await SupabaseService.instance.registerTeam(
      tournamentId: t.id,
      teamName: _teamNameCtrl.text,
      captainName: _captainNameCtrl.text,
      captainPhone: _phoneCtrl.text,
      cityVillage: _cityCtrl.text,
      utrNumber: _utrCtrl.text,
      amountPaid: int.tryParse(_amountCtrl.text.trim()) ?? 0,
      paymentMethod: _paymentMethod,
      logoUrl: _teamLogoUrl,
      squad: _squadPlayers.map((name) => {'name': name, 'role': 'Player'}).toList(),
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (res.ok) {
      _teamNameCtrl.clear();
      _utrCtrl.clear();
      _amountCtrl.clear();
      _squadPlayers.clear();
      setState(() => _showJoinForm = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Team registration submitted for Organizer approval!')),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res.error ?? 'Could not register team.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_selected != null && _showJoinForm) {
      final t = _selected!;
      return ListView(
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
                  TextField(
                    controller: _teamNameCtrl,
                    decoration: const InputDecoration(labelText: 'Team Name *', hintText: 'Enter your team name'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _captainNameCtrl,
                    decoration: const InputDecoration(labelText: 'Captain Name *', hintText: 'Enter captain full name'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _phoneCtrl,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'Captain WhatsApp / Mobile *', hintText: '10-digit mobile number'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _cityCtrl,
                    decoration: const InputDecoration(labelText: 'City / Locality', hintText: 'Enter your ground or city'),
                  ),
                  const SizedBox(height: 10),
                  if (t.organizerUpiId.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.all(12),
                      margin: const EdgeInsets.only(bottom: 10),
                      decoration: BoxDecoration(
                        color: AppColors.emeraldLight,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Organizer UPI ID: ${t.organizerUpiId} • Entry Fee: ₹${t.entryFee}',
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: AppColors.emeraldDark),
                          ),
                          if (t.entryFee > 0) ...[
                            const SizedBox(height: 8),
                            OutlinedButton.icon(
                              onPressed: () async {
                                final uri = Uri.parse(
                                  'upi://pay?pa=${Uri.encodeComponent(t.organizerUpiId)}&pn=${Uri.encodeComponent(t.name)}&am=${t.entryFee}&cu=INR',
                                );
                                await launchUrl(uri, mode: LaunchMode.externalApplication);
                              },
                              icon: const Icon(Icons.account_balance_wallet_outlined, size: 16),
                              label: Text('Pay ₹${t.entryFee} via UPI App'),
                            ),
                          ],
                        ],
                      ),
                    ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      ChoiceChip(
                        label: const Text('UPI Payment'),
                        selected: _paymentMethod == 'upi',
                        onSelected: (_) => setState(() => _paymentMethod = 'upi'),
                      ),
                      ChoiceChip(
                        label: const Text('Cash on Ground'),
                        selected: _paymentMethod == 'cash',
                        onSelected: (_) => setState(() => _paymentMethod = 'cash'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: () async {
                      final picked = await ImagePicker().pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 600);
                      if (picked == null) return;
                      final bytes = await picked.readAsBytes();
                      final up = await SupabaseService.instance.uploadImage(
                        fileName: 'team_${DateTime.now().millisecondsSinceEpoch}.jpg',
                        base64Data: base64Encode(bytes),
                        folder: 'teams',
                      );
                      if (up.ok && up.data != null) {
                        setState(() => _teamLogoUrl = up.data);
                      }
                    },
                    icon: const Icon(Icons.shield_outlined),
                    label: Text(_teamLogoUrl != null ? 'Team Logo Uploaded ✓' : 'Upload Team Logo (Optional)'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _utrCtrl,
                    decoration: const InputDecoration(labelText: 'UPI UTR / Reference (Optional)', hintText: 'Enter 12-digit UTR or leave blank for ground cash'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _amountCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: 'Amount Paid (₹)', hintText: 'Enter paid amount (0 if paying on ground)'),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _squadPlayerCtrl,
                          decoration: const InputDecoration(labelText: 'Add Squad Player', hintText: 'Player full name'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton(
                        onPressed: () {
                          final p = _squadPlayerCtrl.text.trim();
                          if (p.isNotEmpty && !_squadPlayers.contains(p)) {
                            setState(() {
                              _squadPlayers.add(p);
                              _squadPlayerCtrl.clear();
                            });
                          }
                        },
                        child: const Text('+ Add'),
                      ),
                    ],
                  ),
                  if (_squadPlayers.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: _squadPlayers
                          .map((p) => InputChip(
                                label: Text(p, style: const TextStyle(fontSize: 11)),
                                onDeleted: () => setState(() => _squadPlayers.remove(p)),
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
      final t = _selected!;
      final rawHi = t.prizeDetails['rules_hindi'];
      final hiRules = rawHi is List ? rawHi.map((e) => e.toString()).toList() : <String>[];
      final activeRules = _rulesHi && hiRules.isNotEmpty ? hiRules : t.rules;
      final user = AuthService.instance.user;

      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => setState(() => _selected = null),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back'),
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
                      'Join on CricketMitra: https://cricketmitra.vercel.app/tournaments';
                  launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(msg)}'), mode: LaunchMode.externalApplication);
                },
                icon: const Icon(Icons.chat_outlined, color: AppColors.emerald),
              ),
              IconButton(
                onPressed: () => Share.share(
                  '${t.name}\nVenue: ${t.venueName}\nOvers: ${t.overs} • 1st Prize: ₹${t.prizeFirst} • 2nd Prize: ₹${t.prizeSecond}\nJoin on CricketMitra: https://cricketmitra.vercel.app/tournaments',
                ),
                icon: const Icon(Icons.share_outlined, color: AppColors.emeraldDark),
              ),
            ],
          ),
          if (t.bannerUrl != null && t.bannerUrl!.startsWith('http')) ...[
            const SizedBox(height: 8),
            ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: Image.network(
                t.bannerUrl!,
                height: 160,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const SizedBox.shrink(),
              ),
            ),
          ],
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
                Text(t.name, style: const TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900)),
                const SizedBox(height: 6),
                Text('${t.venueName} • ${t.startDate} to ${t.endDate}', style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12)),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 12,
                  runSpacing: 6,
                  children: [
                    Text('1st Prize: ₹${t.prizeFirst}', style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w900, fontSize: 13)),
                    Text('2nd Prize: ₹${t.prizeSecond}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13)),
                    Text('Entry: ₹${t.entryFee}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13)),
                    Text('${t.overs} Overs (${t.ballType})', style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12)),
                  ],
                ),
                if (t.trophySummary.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    '🏆 ${t.trophySummary}',
                    style: const TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                ],
              ],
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
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Official Rules', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                      if (hiRules.isNotEmpty)
                        ChoiceChip(
                          label: Text(_rulesHi ? 'Hindi' : 'English'),
                          selected: _rulesHi,
                          onSelected: (v) => setState(() => _rulesHi = v),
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
                    ...activeRules.map((r) => Padding(
                          padding: const EdgeInsets.only(bottom: 5),
                          child: Text(r, style: const TextStyle(fontSize: 12, height: 1.35)),
                        )),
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

    final filtered = _tournaments.where((t) {
      if (_statusFilter == 'all') return true;
      if (_statusFilter == 'live') return t.status == 'ongoing' || t.status == 'in_progress';
      return t.status == _statusFilter;
    }).toList();

    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            children: [
              for (final f in const [
                ('all', 'All'),
                ('registration_open', 'Open'),
                ('live', 'Ongoing'),
                ('completed', 'Completed'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(f.$2),
                    selected: _statusFilter == f.$1,
                    selectedColor: AppColors.emeraldDark,
                    labelStyle: TextStyle(
                      color: _statusFilter == f.$1 ? Colors.white : AppColors.textPrimary,
                      fontWeight: FontWeight.w700,
                      fontSize: 12,
                    ),
                    onSelected: (_) => setState(() => _statusFilter = f.$1),
                  ),
                ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: _loading && _tournaments.isEmpty
                ? const Center(child: CircularProgressIndicator(color: AppColors.emerald))
                : filtered.isEmpty
                    ? ListView(
                        children: const [
                          Padding(
                            padding: EdgeInsets.all(32),
                            child: Center(
                              child: Text('No tournaments found.', style: TextStyle(color: AppColors.textMuted)),
                            ),
                          ),
                        ],
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: filtered.length,
                        itemBuilder: (_, i) {
                          final t = filtered[i];
                          return Card(
                            margin: const EdgeInsets.only(bottom: 12),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(16),
                              onTap: () => setState(() => _selected = t),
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
                                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                          decoration: BoxDecoration(
                                            color: AppColors.emeraldLight,
                                            borderRadius: BorderRadius.circular(10),
                                          ),
                                          child: Text(
                                            t.status.replaceAll('_', ' ').toUpperCase(),
                                            style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: AppColors.emerald),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text('${t.venueName} • ${t.overs} Ov', style: const TextStyle(fontSize: 12, color: AppColors.textMuted)),
                                    const SizedBox(height: 8),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text('Entry: ₹${t.entryFee}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
                                        Text('1st Prize: ₹${t.prizeFirst}', style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 12, color: AppColors.emerald)),
                                      ],
                                    ),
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
