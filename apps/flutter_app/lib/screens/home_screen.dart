import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';

class HomeScreen extends StatefulWidget {
  final void Function(int tabIndex) onNavigateTab;
  final void Function(String routeKey) onOpenRoute;

  const HomeScreen({
    super.key,
    required this.onNavigateTab,
    required this.onOpenRoute,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _loading = true;
  List<TournamentModel> _tournaments = [];
  List<MatchModel> _matches = [];
  List<RegistrationModel> _regs = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final res = await Future.wait([
      SupabaseService.instance.fetchTournaments(includeDrafts: true),
      SupabaseService.instance.fetchMatches(),
      SupabaseService.instance.fetchRegistrations(),
    ]);
    if (!mounted) return;
    setState(() {
      _tournaments = res[0] as List<TournamentModel>;
      _matches = res[1] as List<MatchModel>;
      _regs = res[2] as List<RegistrationModel>;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService.instance.user;
    final liveMatches = _matches.where((m) {
      final s = m.status.toLowerCase();
      return s == 'in_progress' || s == 'live';
    }).toList();
    final publicTournaments = _tournaments.where((t) {
      final s = t.status.toLowerCase();
      return s != 'pending_approval' && s != 'rejected';
    }).toList();
    final pendingTournaments = _tournaments.where((t) => t.status.toLowerCase() == 'pending_approval').length;
    final pendingRegs = _regs.where((r) => r.status != 'approved' && r.status != 'rejected').length;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Hero Card
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.emeraldDark, Color(0xFF163F33)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.gold.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: const Text(
                        'LIVE GRASSROOTS CRICKET',
                        style: TextStyle(
                          color: AppColors.gold,
                          fontSize: 10,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.6,
                        ),
                      ),
                    ),
                    const Spacer(),
                    if (user.role != UserRole.spectator)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppColors.emerald,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          user.role.name.toUpperCase(),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  user.role == UserRole.spectator
                      ? 'Welcome to CricketMitra'
                      : 'Welcome, ${user.name}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Discover verified local tournaments, track live ball-by-ball scores, and manage squads seamlessly.',
                  style: TextStyle(color: Color(0xFFA7F3D0), fontSize: 12, height: 1.4),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ElevatedButton.icon(
                      onPressed: () => widget.onNavigateTab(1),
                      icon: const Icon(Icons.emoji_events_outlined, size: 16),
                      label: const Text('Tournaments'),
                    ),
                    OutlinedButton.icon(
                      onPressed: () => widget.onNavigateTab(2),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: const BorderSide(color: Color(0xFF34D399)),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      icon: const Icon(Icons.live_tv_outlined, size: 16),
                      label: Text('Live (${liveMatches.length})'),
                    ),
                      if (user.role == UserRole.organizer || user.role == UserRole.admin)
                        ElevatedButton.icon(
                          onPressed: () => widget.onOpenRoute(
                            user.role == UserRole.admin ? 'admin_tournaments' : 'org_tournaments',
                          ),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.gold,
                            foregroundColor: AppColors.emeraldDark,
                          ),
                          icon: const Icon(Icons.dashboard_outlined, size: 16),
                          label: Text(user.role == UserRole.admin ? 'Admin Console' : 'My Dashboard'),
                        ),
                      if (user.role == UserRole.scorer)
                        ElevatedButton.icon(
                          onPressed: () => widget.onOpenRoute('scorer_console'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.gold,
                            foregroundColor: AppColors.emeraldDark,
                          ),
                          icon: const Icon(Icons.scoreboard_outlined, size: 16),
                          label: const Text('Start Scoring'),
                        ),
                      if (user.role == UserRole.spectator)
                        ElevatedButton.icon(
                          onPressed: () => widget.onNavigateTab(4),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.gold,
                            foregroundColor: AppColors.emeraldDark,
                          ),
                          icon: const Icon(Icons.login_rounded, size: 16),
                          label: const Text('Login / Register'),
                        ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Role-Wise Smart Summary Strip
          if (user.role == UserRole.admin || user.role == UserRole.organizer)
            Card(
              color: AppColors.emeraldLight,
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      user.role == UserRole.admin ? 'Super Admin Snapshot' : 'Organizer Quick Actions',
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        if (user.role == UserRole.admin) ...[
                          ActionChip(
                            label: Text('Pending Events: $pendingTournaments'),
                            onPressed: () => widget.onOpenRoute('admin_tournaments'),
                          ),
                          ActionChip(
                            label: const Text('Users & Roles'),
                            onPressed: () => widget.onOpenRoute('admin_users'),
                          ),
                        ] else ...[
                          ActionChip(
                            label: Text('Pending Teams: $pendingRegs'),
                            onPressed: () => widget.onOpenRoute('org_approvals'),
                          ),
                          ActionChip(
                            label: const Text('+ Host Tournament'),
                            onPressed: () => widget.onOpenRoute('org_tournaments'),
                          ),
                          ActionChip(
                            label: Text('Matches (${_matches.length})'),
                            onPressed: () => widget.onOpenRoute('org_matches'),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ),
          if (user.role == UserRole.captain || user.role == UserRole.player)
            Card(
              color: AppColors.emeraldLight,
              child: ListTile(
                leading: const Icon(Icons.groups_rounded, color: AppColors.emeraldDark),
                title: const Text('Team Captain Portal', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
                subtitle: Text('${_regs.length} total team entries • Tap to join a tournament'),
                trailing: const Icon(Icons.arrow_forward_ios, size: 14),
                onTap: () => widget.onNavigateTab(1),
              ),
            ),
          const SizedBox(height: 14),

          // Live Matches Section
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Live & Recent Matches',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
              ),
              TextButton(
                onPressed: () => widget.onNavigateTab(2),
                child: Text('View All (${_matches.length})'),
              ),
            ],
          ),
          if (_loading && _matches.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator(color: AppColors.emerald)),
            )
          else if (_matches.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text(
                  'No matches scheduled yet. Organizers can schedule matches from Match Schedule.',
                  style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ),
            )
          else
            ..._matches.take(3).map(
                  (m) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Card(
                      child: ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                        leading: CircleAvatar(
                          backgroundColor: (m.status.toLowerCase() == 'in_progress' || m.status.toLowerCase() == 'live')
                              ? const Color(0xFFFEE2E2)
                              : AppColors.emeraldLight,
                          child: Icon(
                            Icons.sports_cricket,
                            color: (m.status.toLowerCase() == 'in_progress' || m.status.toLowerCase() == 'live')
                                ? AppColors.danger
                                : AppColors.emerald,
                            size: 20,
                          ),
                        ),
                        title: Text(
                          '${m.teamAName} vs ${m.teamBName}',
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                        ),
                        subtitle: Text(
                          '${m.venue} • ${m.overs} Ov • ${m.status.toUpperCase()}',
                          style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                        ),
                        trailing: Text(
                          '${m.runs}/${m.wickets}\n(${m.oversFormatted})',
                          textAlign: TextAlign.right,
                          style: const TextStyle(
                            fontWeight: FontWeight.w900,
                            fontSize: 12,
                            color: AppColors.emeraldDark,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),

          const SizedBox(height: 14),

          // Tournaments Section
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Active Tournaments',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppColors.emeraldDark),
              ),
              TextButton(
                onPressed: () => widget.onNavigateTab(1),
                child: Text('See All (${publicTournaments.length})'),
              ),
            ],
          ),
          if (publicTournaments.isEmpty && !_loading)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text(
                  'No active tournaments yet.',
                  style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ),
            )
          else
            ...publicTournaments.take(3).map(
                  (t) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Card(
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
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    '${t.overs} Ov',
                                    style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.emerald),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${t.venueName} • Entry ₹${t.entryFee}',
                              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '1st Prize ₹${t.prizeFirst} • 2nd Prize ₹${t.prizeSecond}${t.trophySummary.isNotEmpty ? ' • 🏆 ${t.trophySummary}' : ''}',
                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.emeraldDark),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
        ],
      ),
    );
  }
}
