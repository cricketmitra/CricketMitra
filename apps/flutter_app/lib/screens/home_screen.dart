import 'dart:async';
import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../widgets/match_vs_card.dart';
import '../widgets/skeleton_loader.dart';
import '../widgets/app_splash_overlay.dart';

class HomeScreen extends StatefulWidget {
  final void Function(int tabIndex) onNavigateTab;
  final void Function(String routeKey) onOpenRoute;
  final void Function(TournamentModel tournament) onOpenTournament;
  final void Function(String filter) onOpenTournamentsFilter;
  final void Function(MatchModel match) onOpenMatch;
  final void Function(MatchModel match) onOpenScorerMatch;

  const HomeScreen({
    super.key,
    required this.onNavigateTab,
    required this.onOpenRoute,
    required this.onOpenTournament,
    required this.onOpenTournamentsFilter,
    required this.onOpenMatch,
    required this.onOpenScorerMatch,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _loading = true;
  bool _refreshing = false;
  bool _pendingReload = false;
  UserRole _loadedForRole = AuthService.instance.user.role;
  Timer? _liveTimer;
  List<TournamentModel> _tournaments = [];
  List<MatchModel> _matches = [];
  List<RegistrationModel> _regs = [];
  List<ManagedAccountModel> _accounts = [];

  @override
  void initState() {
    super.initState();
    _loadedForRole = AuthService.instance.user.role;
    AuthService.instance.addListener(_onAuthChanged);
    _load();
    // Free-tier friendly: only auto-refresh every 15s when a match is actually live.
    _liveTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (!mounted) return;
      final hasLive = _matches.any((m) =>
          m.status == 'in_progress' ||
          m.status == 'innings_break' ||
          m.status == 'super_over' ||
          m.status == 'toss');
      if (hasLive) _load(silent: true);
    });
  }

  void _onAuthChanged() {
    if (!mounted) return;
    final nextRole = AuthService.instance.user.role;
    if (nextRole != _loadedForRole) {
      _loadedForRole = nextRole;
      if (_refreshing) {
        _pendingReload = true;
      } else {
        _load();
      }
    }
  }

  @override
  void dispose() {
    AuthService.instance.removeListener(_onAuthChanged);
    _liveTimer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (_refreshing) return;
    _refreshing = true;
    final role = AuthService.instance.user.role;
    _loadedForRole = role;
    if (!silent) {
      setState(() => _loading = true);
    }
    try {
      final res = await Future.wait([
        SupabaseService.instance.fetchTournaments(includeDrafts: role == UserRole.admin || role == UserRole.organizer),
        SupabaseService.instance.fetchMatches(),
        SupabaseService.instance.fetchRegistrations(),
        if (role == UserRole.admin) SupabaseService.instance.fetchManagedAccounts() else Future.value(<ManagedAccountModel>[]),
      ]);
      if (!mounted) return;
      setState(() {
        _tournaments = res[0] as List<TournamentModel>;
        _matches = res[1] as List<MatchModel>;
        _regs = res[2] as List<RegistrationModel>;
        _accounts = res[3] as List<ManagedAccountModel>;
        _loading = false;
      });
    } finally {
      _refreshing = false;
      if (_pendingReload && mounted) {
        _pendingReload = false;
        _load();
      } else {
        if (mounted && _loading) {
          setState(() => _loading = false);
        }
        if (!appInitialDataReady.value) {
          appInitialDataReady.value = true;
        }
      }
    }
  }

  bool _hasValidImg(String? url) {
    return url != null &&
        (url.startsWith('http') || url.startsWith('data:image')) &&
        !url.contains('/favicon.svg');
  }

  Widget _statBox({
    required String label,
    required String value,
    required Color accent,
    required IconData icon,
    VoidCallback? onTap,
  }) {
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Theme.of(context).cardTheme.color,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Theme.of(context).dividerColor),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: AppColors.textMuted),
                  ),
                ),
                Icon(icon, size: 15, color: accent),
              ],
            ),
            const SizedBox(height: 6),
            if (_loading && _accounts.isEmpty && _tournaments.isEmpty && _matches.isEmpty)
              const BoxySkeletonCard(height: 24, width: 56, borderRadius: BorderRadius.all(Radius.circular(8)))
            else if (_loading && (label == 'Registered Users' && _accounts.isEmpty))
              const BoxySkeletonCard(height: 24, width: 48, borderRadius: BorderRadius.all(Radius.circular(8)))
            else
              Text(
                value,
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: accent),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService.instance.user;
    final role = user.role;

    final liveMatches = _matches.where((m) {
      final s = m.status.toLowerCase();
      return s == 'in_progress' || s == 'live' || s == 'toss' || s == 'innings_break' || s == 'super_over';
    }).toList();
    final upcomingMatches = _matches.where((m) {
      final s = m.status.toLowerCase();
      return s == 'scheduled' || s == 'upcoming';
    }).toList();
    final featuredMatches = [...liveMatches, ...upcomingMatches];

    final publicTournaments = _tournaments.where((t) => t.isApprovedPublic).toList();
    final pendingTournamentsCount = _tournaments.where((t) => t.isPendingApproval).length;
    final pendingRegsCount = _regs.where((r) => r.status != 'approved' && r.status != 'rejected').length;
    final approvedRegs = _regs.where((r) => r.status == 'approved').toList();
    final collectionsTotal = approvedRegs.fold<int>(0, (s, r) => s + r.amountPaid);
    final usersCount = _accounts.where((a) => a.role != 'admin' && a.username.toLowerCase() != AuthService.instance.user.username).length;

    final phoneDigits = user.phone.replaceAll(RegExp(r'\D'), '');
    final myCaptainRegs = _regs.where((r) {
      final regDigits = r.captainPhone.replaceAll(RegExp(r'\D'), '');
      if (phoneDigits.length < 10 || regDigits.length < 10) return false;
      final p10 = phoneDigits.substring(phoneDigits.length - 10);
      if (p10 == '0000000000') return false;
      return regDigits.endsWith(p10);
    }).toList();

    final homeTournaments = (role == UserRole.admin || role == UserRole.organizer)
        ? _tournaments
        : publicTournaments;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (featuredMatches.isNotEmpty) ...[
            SizedBox(
              height: 40,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: featuredMatches.length.clamp(0, 8),
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, i) {
                  final m = featuredMatches[i];
                  final isLive = liveMatches.contains(m);
                  return InkWell(
                    onTap: () => widget.onOpenMatch(m),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: isLive ? AppColors.emeraldDark : Theme.of(context).cardTheme.color,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: isLive ? AppColors.gold : AppColors.border,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                            decoration: BoxDecoration(
                              color: isLive ? AppColors.danger : const Color(0xFFFEF3C7),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              isLive ? 'LIVE' : 'NEXT',
                              style: TextStyle(
                                color: isLive ? Colors.white : AppColors.warning,
                                fontSize: 9,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            '${m.teamAName} vs ${m.teamBName}',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: isLive ? Colors.white : Theme.of(context).colorScheme.onSurface,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 12),
          ],
          // Clean Branded Hero Banner (NO redundant console buttons)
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
                        'CRICKETMITRA',
                        style: TextStyle(color: AppColors.gold, fontSize: 10, fontWeight: FontWeight.w900, letterSpacing: 0.6),
                      ),
                    ),
                    const Spacer(),
                    if (liveMatches.isNotEmpty)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(12)),
                        child: Text(
                          '● ${liveMatches.length} LIVE',
                          style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w900),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  role == UserRole.spectator ? 'Welcome to CricketMitra' : 'Welcome, ${user.name}',
                  style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 6),
                Text(
                  role == UserRole.admin
                      ? 'Platform overview, pending approvals, live scoring & user management synced live.'
                      : role == UserRole.organizer
                          ? 'Manage your tournaments, team approvals, match fixtures & collections in real time.'
                          : role == UserRole.scorer
                              ? 'Live scoring center: open your assigned match to broadcast ball-by-ball updates.'
                              : role == UserRole.captain || role == UserRole.player
                                  ? 'Track your team approvals, upcoming matches, and join verified tournaments.'
                                  : 'Discover verified local tournaments, live ball-by-ball scores & rankings.',
                  style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 12, height: 1.4),
                ),
                if (role == UserRole.spectator) ...[
                  const SizedBox(height: 14),
                  ElevatedButton.icon(
                    onPressed: () => widget.onNavigateTab(4),
                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.gold, foregroundColor: AppColors.emeraldDark),
                    icon: const Icon(Icons.login_rounded, size: 16),
                    label: const Text('Login / Register'),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (role != UserRole.spectator) ...[
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  if (role == UserRole.admin || role == UserRole.organizer) ...[
                    if (role == UserRole.admin) ...[
                      ActionChip(
                        avatar: const Icon(Icons.live_tv_rounded, size: 15, color: AppColors.danger),
                        label: const Text('YouTube Channel', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                        onPressed: () => widget.onOpenRoute('admin_overview'),
                      ),
                      const SizedBox(width: 8),
                    ],
                    ActionChip(
                      avatar: const Icon(Icons.podcasts_rounded, size: 15, color: AppColors.danger),
                      label: const Text('Go Live', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      onPressed: () => widget.onOpenRoute('org_matches'),
                    ),
                    const SizedBox(width: 8),
                    ActionChip(
                      avatar: const Icon(Icons.verified_user_outlined, size: 15, color: AppColors.warning),
                      label: Text('Approvals ($pendingRegsCount)', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      onPressed: () => widget.onOpenRoute('org_approvals'),
                    ),
                    const SizedBox(width: 8),
                    ActionChip(
                      avatar: const Icon(Icons.calendar_month_outlined, size: 15, color: AppColors.emerald),
                      label: const Text('Fixtures', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      onPressed: () => widget.onOpenRoute('org_matches'),
                    ),
                    const SizedBox(width: 8),
                    ActionChip(
                      avatar: const Icon(Icons.account_balance_wallet_outlined, size: 15, color: AppColors.emeraldDark),
                      label: const Text('Entry Fee Ledger', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      onPressed: () => widget.onOpenRoute('org_ledger'),
                    ),
                  ] else if (role == UserRole.scorer) ...[
                    ActionChip(
                      avatar: const Icon(Icons.scoreboard_outlined, size: 15, color: AppColors.emerald),
                      label: const Text('Open Scorer Console', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      onPressed: () => widget.onOpenRoute('scorer_console'),
                    ),
                  ] else if (role == UserRole.captain || role == UserRole.player) ...[
                    ActionChip(
                      avatar: const Icon(Icons.groups_outlined, size: 15, color: AppColors.emerald),
                      label: const Text('Manage Playing XI & Squad', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                      onPressed: () => widget.onOpenRoute('captain_teams'),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],

          // Role-Specific Live Statistics & Widgets
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.85,
            children: role == UserRole.admin
                ? [
                    _statBox(
                      label: 'Pending Events',
                      value: '$pendingTournamentsCount',
                      accent: AppColors.warning,
                      icon: Icons.pending_actions_rounded,
                      onTap: () => widget.onOpenTournamentsFilter('pending'),
                    ),
                    _statBox(
                      label: 'Active Events',
                      value: '${publicTournaments.length}',
                      accent: AppColors.emerald,
                      icon: Icons.emoji_events_outlined,
                      onTap: () => widget.onOpenTournamentsFilter('approved'),
                    ),
                    _statBox(
                      label: 'Registered Users',
                      value: '$usersCount',
                      accent: adaptiveHeading(context),
                      icon: Icons.manage_accounts_outlined,
                      onTap: () => widget.onOpenRoute('admin_users'),
                    ),
                    _statBox(
                      label: 'Fees Collected',
                      value: '₹$collectionsTotal',
                      accent: AppColors.info,
                      icon: Icons.account_balance_wallet_outlined,
                      onTap: () => widget.onOpenRoute('org_ledger'),
                    ),
                  ]
                : role == UserRole.organizer
                    ? [
                        _statBox(
                          label: 'Tournaments',
                          value: '${_tournaments.length}',
                          accent: adaptiveHeading(context),
                          icon: Icons.emoji_events_outlined,
                          onTap: () => widget.onOpenTournamentsFilter('all'),
                        ),
                        _statBox(
                          label: 'Pending Teams',
                          value: '$pendingRegsCount',
                          accent: AppColors.warning,
                          icon: Icons.verified_user_outlined,
                          onTap: () => widget.onOpenRoute('org_approvals'),
                        ),
                        _statBox(
                          label: 'Approved Squads',
                          value: '${approvedRegs.length}',
                          accent: AppColors.emerald,
                          icon: Icons.groups_rounded,
                          onTap: () => widget.onOpenRoute('org_approvals'),
                        ),
                        _statBox(
                          label: 'Collections',
                          value: '₹$collectionsTotal',
                          accent: AppColors.info,
                          icon: Icons.account_balance_wallet_outlined,
                          onTap: () => widget.onOpenRoute('org_ledger'),
                        ),
                      ]
                    : role == UserRole.scorer
                        ? [
                            _statBox(
                              label: 'Live Matches',
                              value: '${liveMatches.length}',
                              accent: AppColors.danger,
                              icon: Icons.sensors_rounded,
                              onTap: () => widget.onOpenRoute('scorer_console'),
                            ),
                            _statBox(
                              label: 'Upcoming',
                              value: '${upcomingMatches.length}',
                              accent: AppColors.emerald,
                              icon: Icons.schedule_rounded,
                              onTap: () => widget.onOpenRoute('scorer_console'),
                            ),
                            _statBox(
                              label: 'Total Fixtures',
                              value: '${_matches.length}',
                              accent: adaptiveHeading(context),
                              icon: Icons.scoreboard_outlined,
                              onTap: () => widget.onOpenRoute('scorer_console'),
                            ),
                            _statBox(
                              label: 'Tournaments',
                              value: '${publicTournaments.length}',
                              accent: AppColors.info,
                              icon: Icons.emoji_events_outlined,
                              onTap: () => widget.onOpenTournamentsFilter('all'),
                            ),
                          ]
                        : role == UserRole.captain || role == UserRole.player
                            ? [
                                _statBox(
                                  label: 'My Entries',
                                  value: '${myCaptainRegs.length}',
                                  accent: adaptiveHeading(context),
                                  icon: Icons.shield_outlined,
                                  onTap: () => widget.onOpenRoute('captain_teams'),
                                ),
                                _statBox(
                                  label: 'Approved',
                                  value: '${myCaptainRegs.where((r) => r.status == 'approved').length}',
                                  accent: AppColors.emerald,
                                  icon: Icons.check_circle_outline,
                                  onTap: () => widget.onOpenRoute('captain_teams'),
                                ),
                                _statBox(
                                  label: 'Live / Upcoming',
                                  value: '${featuredMatches.length}',
                                  accent: AppColors.danger,
                                  icon: Icons.sports_cricket_outlined,
                                  onTap: () => widget.onNavigateTab(2),
                                ),
                                _statBox(
                                  label: 'Open Events',
                                  value: '${publicTournaments.length}',
                                  accent: AppColors.info,
                                  icon: Icons.emoji_events_outlined,
                                  onTap: () => widget.onOpenTournamentsFilter('all'),
                                ),
                              ]
                            : [
                                _statBox(
                                  label: 'Open Events',
                                  value: '${publicTournaments.length}',
                                  accent: AppColors.emeraldDark,
                                  icon: Icons.emoji_events_outlined,
                                  onTap: () => widget.onNavigateTab(1),
                                ),
                                _statBox(
                                  label: 'Live Now',
                                  value: '${liveMatches.length}',
                                  accent: AppColors.danger,
                                  icon: Icons.sensors_rounded,
                                  onTap: () => widget.onNavigateTab(2),
                                ),
                                _statBox(
                                  label: 'Upcoming',
                                  value: '${upcomingMatches.length}',
                                  accent: AppColors.emerald,
                                  icon: Icons.calendar_today_outlined,
                                  onTap: () => widget.onNavigateTab(2),
                                ),
                                _statBox(
                                  label: 'Joined Teams',
                                  value: '${approvedRegs.length}',
                                  accent: AppColors.info,
                                  icon: Icons.groups_rounded,
                                  onTap: () => widget.onNavigateTab(1),
                                ),
                              ],
          ),

          // Scorer 1-Tap Resume Scoring Card
          if (role == UserRole.scorer && featuredMatches.isNotEmpty) ...[
            const SizedBox(height: 14),
            Card(
              color: Theme.of(context).brightness == Brightness.dark
                  ? const Color(0xFF102D24)
                  : AppColors.emeraldLight,
              child: ListTile(
                leading: Icon(Icons.scoreboard_rounded, color: adaptiveHeading(context)),
                title: Text(
                  'Score: ${featuredMatches.first.teamAName} vs ${featuredMatches.first.teamBName}',
                  style: TextStyle(
                    fontWeight: FontWeight.w900,
                    fontSize: 13,
                    color: adaptiveBodyText(context),
                  ),
                ),
                subtitle: Text(
                  '${featuredMatches.first.venue} • ${featuredMatches.first.runs}/${featuredMatches.first.wickets} (${featuredMatches.first.oversFormatted})',
                  style: TextStyle(fontSize: 11, color: adaptiveMuted(context)),
                ),
                trailing: ElevatedButton(
                  onPressed: () => widget.onOpenScorerMatch(featuredMatches.first),
                  child: const Text('Score Now'),
                ),
              ),
            ),
          ],

          // Captain Team Status Preview with Team Logo
          if ((role == UserRole.captain || role == UserRole.player) && myCaptainRegs.isNotEmpty) ...[
            const SizedBox(height: 14),
            ...myCaptainRegs.take(2).map((r) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: _hasValidImg(r.logoUrl)
                        ? ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Image.network(r.logoUrl!, width: 40, height: 40, fit: BoxFit.cover),
                          )
                        : CircleAvatar(
                            backgroundColor: AppColors.emeraldDark,
                            child: Text(
                              r.teamName.isNotEmpty ? r.teamName[0].toUpperCase() : 'T',
                              style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w900),
                            ),
                          ),
                    title: Text(r.teamName, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14)),
                    subtitle: Text('Status: ${r.status.toUpperCase()} • Paid ₹${r.amountPaid}', style: const TextStyle(fontSize: 11)),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => widget.onOpenRoute('captain_teams'),
                  ),
                )),
          ],

          const SizedBox(height: 16),

          // Live & Upcoming Matches Section (Clickable!)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Live & Upcoming Matches',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
              ),
              TextButton(
                onPressed: () => widget.onNavigateTab(2),
                child: Text('View All (${_matches.length})'),
              ),
            ],
          ),
          if (_loading && _matches.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 8),
              child: BoxySkeletonList(
                count: 3,
                height: 108,
                shrinkWrap: true,
                physics: NeverScrollableScrollPhysics(),
              ),
            )
          else if (featuredMatches.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text(
                  'No live or upcoming matches scheduled right now.',
                  style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ),
            )
          else
            ...featuredMatches.take(4).map((m) {
              final s = m.status.toLowerCase();
              final isLive = s == 'in_progress' || s == 'live' || s == 'toss' || s == 'innings_break';
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(16),
                    onTap: () => role == UserRole.scorer
                        ? widget.onOpenScorerMatch(m)
                        : widget.onOpenMatch(m),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: isLive ? const Color(0xFFFEE2E2) : AppColors.emeraldLight,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  isLive ? '● LIVE' : 'UPCOMING',
                                  style: TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: isLive ? AppColors.danger : AppColors.emeraldDark),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text('${m.venue} • ${m.overs} Ov', style: TextStyle(fontSize: 11, color: adaptiveMuted(context)), overflow: TextOverflow.ellipsis),
                              ),
                              Text(
                                '${m.runs}/${m.wickets} (${m.oversFormatted})',
                                style: TextStyle(fontWeight: FontWeight.w900, fontSize: 12, color: adaptiveHeading(context)),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          MatchVsHeader(match: m),
                          MatchCountdownBadge(match: m),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }),

          const SizedBox(height: 14),

          // Clickable Tournaments Section (with Banner + Logo!)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Tournaments',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
              ),
              TextButton(
                onPressed: () => widget.onOpenTournamentsFilter('all'),
                child: Text('See All (${homeTournaments.length})'),
              ),
            ],
          ),
          if (homeTournaments.isEmpty && !_loading)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text('No tournaments listed yet.', style: TextStyle(color: AppColors.textMuted, fontSize: 12)),
              ),
            )
          else
            ...homeTournaments.take(4).map(
                  (t) => Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Card(
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                        side: const BorderSide(color: Color(0xFFD1D5DB), width: 1.2),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => widget.onOpenTournament(t),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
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
                                          style: TextStyle(color: Colors.white54, fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 1.1),
                                        ),
                                      ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    width: 36,
                                    height: 36,
                                    decoration: BoxDecoration(
                                      color: AppColors.gold,
                                      borderRadius: BorderRadius.circular(7),
                                      border: Border.all(color: AppColors.emerald.withValues(alpha: 0.25), width: 1.4),
                                    ),
                                    clipBehavior: Clip.antiAlias,
                                    child: _hasValidImg(t.logoUrl)
                                        ? Image.network(t.logoUrl!, fit: BoxFit.cover, cacheWidth: 140)
                                        : Center(child: Text(t.name.isNotEmpty ? t.name[0].toUpperCase() : 'T', style: const TextStyle(fontWeight: FontWeight.w900, color: AppColors.emeraldDark))),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          t.name,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: adaptiveHeading(context)),
                                        ),
                                        const SizedBox(height: 4),
                                        Wrap(
                                          spacing: 6,
                                          runSpacing: 4,
                                          children: [
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                              decoration: BoxDecoration(color: AppColors.gold, borderRadius: BorderRadius.circular(5)),
                                              child: Text(t.statusLabel, style: const TextStyle(fontSize: 9, fontWeight: FontWeight.w900, color: AppColors.emeraldDark)),
                                            ),
                                            Container(
                                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                              decoration: BoxDecoration(
                                                color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF233A30) : const Color(0xFFF1F5F9),
                                                borderRadius: BorderRadius.circular(5),
                                              ),
                                              child: Text(
                                                '${t.overs} Ov',
                                                style: TextStyle(
                                                  fontSize: 9,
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
                            Container(
                              color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF1A2D24) : const Color(0xFFF8FAFC),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(vertical: 7),
                                      decoration: BoxDecoration(border: Border(right: BorderSide(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF284236) : const Color(0xFFE2E8F0)))),
                                      child: Column(
                                        children: [
                                          const Text('🥇 1ST PRIZE', style: TextStyle(fontSize: 8, fontWeight: FontWeight.w900, color: Color(0xFFF59E0B))),
                                          Text('₹${t.prizeFirst}', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: adaptiveHeading(context))),
                                        ],
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(vertical: 7),
                                      decoration: BoxDecoration(border: Border(right: BorderSide(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFF284236) : const Color(0xFFE2E8F0)))),
                                      child: Column(
                                        children: [
                                          const Text('🥈 2ND PRIZE', style: TextStyle(fontSize: 8, fontWeight: FontWeight.w900, color: AppColors.textMuted)),
                                          Text(t.prizeSecond > 0 ? '₹${t.prizeSecond}' : 'Trophy', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: Theme.of(context).colorScheme.onSurface)),
                                        ],
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(vertical: 7),
                                      child: Column(
                                        children: [
                                          const Text('ENTRY', style: TextStyle(fontSize: 8, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                                          Text(t.entryFee > 0 ? '₹${t.entryFee}' : 'FREE', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: AppColors.emerald)),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  if (t.trophySummary.isNotEmpty)
                                    Container(
                                      width: double.infinity,
                                      margin: const EdgeInsets.only(bottom: 6),
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFFFFBEB),
                                        borderRadius: BorderRadius.circular(5),
                                        border: Border.all(color: const Color(0xFFFDE68A)),
                                      ),
                                      child: Text('🏆 ${t.trophySummary}', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFF92400E))),
                                    ),
                                  Text('📍 ${t.venueName}', style: const TextStyle(fontSize: 11, color: AppColors.textMuted)),
                                ],
                              ),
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
