import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/supabase_service.dart';
import '../services/updater_service.dart';
import '../widgets/update_dialog.dart';
import 'admin_hub_screen.dart';
import 'home_screen.dart';
import 'live_screen.dart';
import 'organizer_hub_screen.dart';
import 'profile_screen.dart';
import 'rankings_screen.dart';
import 'scorer_console_screen.dart';
import 'tournaments_screen.dart';

class _NavTarget {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final int? tabIndex;
  final String? route;

  const _NavTarget({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.tabIndex,
    this.route,
  });
}

class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();

  int _tabIndex = 0;
  String? _activeRoute;
  TournamentModel? _focusedTournament;
  String? _tournamentFilter;
  MatchModel? _focusedMatch;
  MatchModel? _focusedScorerMatch;
  DateTime? _lastBackPress;
  bool _checkedUpdate = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkAppUpdate());
  }

  Future<void> _checkAppUpdate() async {
    if (_checkedUpdate) return;
    _checkedUpdate = true;
    final remote = await UpdaterService.checkForUpdate();
    if (!mounted || remote == null) return;
    showDialog<void>(
      context: context,
      barrierDismissible: true,
      builder: (_) => UpdateDialog(version: remote),
    );
  }

  void _navigateTab(int index, {TournamentModel? tournament, String? filter, MatchModel? match}) {
    setState(() {
      _activeRoute = null;
      _tabIndex = index;
      _focusedTournament = tournament;
      _tournamentFilter = filter;
      _focusedMatch = match;
    });
  }

  void _openRoute(String route, {MatchModel? scorerMatch}) {
    setState(() {
      _activeRoute = route;
      _focusedScorerMatch = scorerMatch;
    });
  }

  String _roleLabel(UserRole role) {
    switch (role) {
      case UserRole.admin:
        return 'ADMIN';
      case UserRole.organizer:
        return 'ORGANIZER';
      case UserRole.scorer:
        return 'SCORER';
      case UserRole.captain:
        return 'CAPTAIN';
      case UserRole.player:
        return 'PLAYER';
      case UserRole.spectator:
        return 'GUEST';
    }
  }

  String _pageTitle() {
    switch (_activeRoute) {
      case 'org_approvals':
        return 'Team Approvals';
      case 'org_matches':
        return 'Match Schedule';
      case 'org_scorers':
        return 'Ground Scorers';
      case 'org_rules':
        return 'Tournament Rules';
      case 'org_ledger':
        return 'Fees & Ledger';
      case 'captain_teams':
        return 'My Team Entries';
      case 'scorer_console':
        return 'Live Scorer';
      case 'admin_users':
        return 'Users & Roles';
      case 'admin_matches':
        return 'All Matches';
      default:
        const titles = [
          'Cricket Mitra',
          'Tournaments',
          'Matches & Live',
          'Rankings',
          'Profile & Account',
        ];
        return titles[_tabIndex.clamp(0, titles.length - 1)];
    }
  }

  List<_NavTarget> _bottomDestinations(UserRole role) {
    switch (role) {
      case UserRole.admin:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Tournaments', tabIndex: 1),
          _NavTarget(icon: Icons.manage_accounts_outlined, activeIcon: Icons.manage_accounts_rounded, label: 'Users', route: 'admin_users'),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Matches', tabIndex: 2),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.organizer:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Tournaments', tabIndex: 1),
          _NavTarget(icon: Icons.verified_user_outlined, activeIcon: Icons.verified_user_rounded, label: 'Approvals', route: 'org_approvals'),
          _NavTarget(icon: Icons.calendar_month_outlined, activeIcon: Icons.calendar_month_rounded, label: 'Fixtures', route: 'org_matches'),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.scorer:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.scoreboard_outlined, activeIcon: Icons.scoreboard_rounded, label: 'Scorer', route: 'scorer_console'),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Matches', tabIndex: 2),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Events', tabIndex: 1),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.captain:
      case UserRole.player:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Events', tabIndex: 1),
          _NavTarget(icon: Icons.groups_outlined, activeIcon: Icons.groups_rounded, label: 'My Teams', route: 'captain_teams'),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Matches', tabIndex: 2),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.spectator:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Events', tabIndex: 1),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Matches', tabIndex: 2),
          _NavTarget(icon: Icons.leaderboard_outlined, activeIcon: Icons.leaderboard_rounded, label: 'Rankings', tabIndex: 3),
          _NavTarget(icon: Icons.login_outlined, activeIcon: Icons.login_rounded, label: 'Login', tabIndex: 4),
        ];
    }
  }

  Widget _buildBody() {
    if (_activeRoute != null) {
      final r = _activeRoute!;
      if (r.startsWith('org_') || r == 'captain_teams') {
        return OrganizerHubScreen(section: r);
      }
      if (r == 'scorer_console') {
        return ScorerConsoleScreen(initialMatch: _focusedScorerMatch);
      }
      if (r.startsWith('admin_')) {
        return AdminHubScreen(section: r);
      }
    }

    switch (_tabIndex) {
      case 0:
        return HomeScreen(
          onNavigateTab: (idx) => _navigateTab(idx),
          onOpenRoute: (route) => _openRoute(route),
          onOpenTournament: (t) => _navigateTab(1, tournament: t),
          onOpenTournamentsFilter: (f) => _navigateTab(1, filter: f),
          onOpenMatch: (m) => _navigateTab(2, match: m),
          onOpenScorerMatch: (m) => _openRoute('scorer_console', scorerMatch: m),
        );
      case 1:
        return TournamentsScreen(
          initialTournament: _focusedTournament,
          initialFilter: _tournamentFilter,
        );
      case 2:
        return LiveScreen(initialMatch: _focusedMatch);
      case 3:
        return const RankingsScreen();
      case 4:
        return ProfileScreen(onOpenRoute: _openRoute);
      default:
        return HomeScreen(
          onNavigateTab: (idx) => _navigateTab(idx),
          onOpenRoute: (route) => _openRoute(route),
          onOpenTournament: (t) => _navigateTab(1, tournament: t),
          onOpenTournamentsFilter: (f) => _navigateTab(1, filter: f),
          onOpenMatch: (m) => _navigateTab(2, match: m),
          onOpenScorerMatch: (m) => _openRoute('scorer_console', scorerMatch: m),
        );
    }
  }

  Future<bool> _handleWillPop() async {
    if (_scaffoldKey.currentState?.isDrawerOpen ?? false) {
      Navigator.of(context).pop();
      return false;
    }
    if (_activeRoute != null) {
      setState(() => _activeRoute = null);
      return false;
    }
    if (_tabIndex != 0) {
      setState(() => _tabIndex = 0);
      return false;
    }
    final now = DateTime.now();
    if (_lastBackPress == null ||
        now.difference(_lastBackPress!) > const Duration(seconds: 2)) {
      _lastBackPress = now;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('App band karne ke liye dobara Back dabayein'),
          duration: Duration(seconds: 2),
        ),
      );
      return false;
    }
    SystemNavigator.pop();
    return true;
  }

  Widget _buildRoleBottomNav(UserRole role) {
    final items = _bottomDestinations(role);
    int selectedIdx = 0;
    for (var i = 0; i < items.length; i++) {
      if (_activeRoute != null && items[i].route == _activeRoute) {
        selectedIdx = i;
        break;
      }
      if (_activeRoute == null && items[i].tabIndex == _tabIndex) {
        selectedIdx = i;
        break;
      }
    }

    return NavigationBar(
      selectedIndex: selectedIdx,
      backgroundColor: AppColors.surface,
      indicatorColor: AppColors.emerald.withValues(alpha: 0.14),
      onDestinationSelected: (idx) {
        final target = items[idx];
        if (target.route != null) {
          _openRoute(target.route!);
        } else if (target.tabIndex != null) {
          _navigateTab(target.tabIndex!);
        }
      },
      destinations: items
          .map(
            (d) => NavigationDestination(
              icon: Icon(d.icon),
              selectedIcon: Icon(d.activeIcon, color: AppColors.emerald),
              label: d.label,
            ),
          )
          .toList(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: AuthService.instance,
      builder: (context, _) {
        final user = AuthService.instance.user;
        final role = user.role;

        return PopScope(
          canPop: false,
          onPopInvokedWithResult: (didPop, _) async {
            if (didPop) return;
            await _handleWillPop();
          },
          child: Scaffold(
            key: _scaffoldKey,
            backgroundColor: AppColors.background,
            appBar: AppBar(
              backgroundColor: AppColors.emeraldDark,
              foregroundColor: Colors.white,
              elevation: 0,
              leading: IconButton(
                icon: const Icon(Icons.menu_rounded),
                tooltip: 'Menu',
                onPressed: () => _scaffoldKey.currentState?.openDrawer(),
              ),
              titleSpacing: 0,
              title: Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: Image.asset(
                      'assets/icon.png',
                      width: 28,
                      height: 28,
                      errorBuilder: (_, __, ___) => const Icon(
                        Icons.sports_cricket_rounded,
                        color: AppColors.gold,
                        size: 24,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      _pageTitle(),
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                      ),
                    ),
                  ),
                ],
              ),
              actions: [
                if (role != UserRole.spectator)
                  Container(
                    margin: const EdgeInsets.only(right: 6),
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.gold.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: AppColors.gold.withValues(alpha: 0.5)),
                    ),
                    child: Text(
                      _roleLabel(role),
                      style: const TextStyle(
                        color: AppColors.gold,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.6,
                      ),
                    ),
                  ),
                IconButton(
                  icon: const Icon(Icons.notifications_outlined, size: 20),
                  tooltip: 'Notifications',
                  onPressed: () async {
                    final tournaments = await SupabaseService.instance.fetchTournaments(includeDrafts: false);
                    final matches = await SupabaseService.instance.fetchMatches();
                    if (!context.mounted) return;
                    showModalBottomSheet<void>(
                      context: context,
                      shape: const RoundedRectangleBorder(
                        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
                      ),
                      builder: (_) => Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Live Activity & Updates', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                            const SizedBox(height: 10),
                            if (tournaments.isEmpty && matches.isEmpty)
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 20),
                                child: Text('Abhi koi naya notification nahi hai.', style: TextStyle(color: AppColors.textMuted)),
                              )
                            else ...[
                              ...tournaments.take(3).map((t) => ListTile(
                                    dense: true,
                                    leading: const Icon(Icons.emoji_events, color: AppColors.emerald),
                                    title: Text(t.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                    subtitle: Text('${t.venueName} • Entry ₹${t.entryFee}', style: const TextStyle(fontSize: 11)),
                                    onTap: () {
                                      Navigator.pop(context);
                                      _navigateTab(1, tournament: t);
                                    },
                                  )),
                              ...matches.take(3).map((m) => ListTile(
                                    dense: true,
                                    leading: const Icon(Icons.sports_cricket, color: AppColors.gold),
                                    title: Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                    subtitle: Text('${m.status.toUpperCase()} • ${m.runs}/${m.wickets} (${m.oversFormatted})', style: const TextStyle(fontSize: 11)),
                                    onTap: () {
                                      Navigator.pop(context);
                                      _navigateTab(2, match: m);
                                    },
                                  )),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
                IconButton(
                  icon: const Icon(Icons.system_update_rounded, size: 20),
                  tooltip: 'Check App Update',
                  onPressed: () async {
                    final remote = await UpdaterService.checkForUpdate();
                    if (!context.mounted) return;
                    if (remote != null) {
                      showDialog<void>(
                        context: context,
                        barrierDismissible: true,
                        builder: (_) => UpdateDialog(version: remote),
                      );
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Aapka app latest version par hai!')),
                      );
                    }
                  },
                ),
              ],
            ),
            drawer: _buildDrawer(context, user, role),
            body: SafeArea(child: _buildBody()),
            bottomNavigationBar: _buildRoleBottomNav(role),
          ),
        );
      },
    );
  }

  Widget _buildDrawer(BuildContext context, UserSession user, UserRole role) {
    final isAdmin = role == UserRole.admin;
    final isOrganizer = role == UserRole.organizer || isAdmin;
    final isScorer = role == UserRole.scorer || isOrganizer;

    return Drawer(
      backgroundColor: AppColors.emeraldDark,
      child: SafeArea(
        child: ListView(
          padding: const EdgeInsets.symmetric(vertical: 12),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 24,
                    backgroundColor: AppColors.gold,
                    backgroundImage: (user.avatarUrl != null && user.avatarUrl!.isNotEmpty)
                        ? NetworkImage(user.avatarUrl!)
                        : null,
                    child: (user.avatarUrl == null || user.avatarUrl!.isEmpty)
                        ? Text(
                            user.name.isNotEmpty ? user.name[0].toUpperCase() : 'C',
                            style: const TextStyle(color: AppColors.emeraldDark, fontWeight: FontWeight.w900, fontSize: 18),
                          )
                        : null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 15),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          role == UserRole.spectator
                              ? 'Login to manage events & teams'
                              : '${_roleLabel(role)}${user.tournamentName.isNotEmpty ? ' • ${user.tournamentName}' : ''}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Colors.white70, fontSize: 12),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12, height: 1),

            // PUBLIC PORTAL — shown ONLY to Public (Not Logged In) users
            if (role == UserRole.spectator) ...[
              _drawerSection('PUBLIC PORTAL'),
              _drawerTile(
                icon: Icons.home_rounded,
                label: 'Home',
                selected: _activeRoute == null && _tabIndex == 0,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(0);
                },
              ),
              _drawerTile(
                icon: Icons.emoji_events_rounded,
                label: 'Tournaments',
                selected: _activeRoute == null && _tabIndex == 1,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(1);
                },
              ),
              _drawerTile(
                icon: Icons.sensors_rounded,
                label: 'Live & Upcoming Matches',
                selected: _activeRoute == null && _tabIndex == 2,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(2);
                },
              ),
              _drawerTile(
                icon: Icons.leaderboard_rounded,
                label: 'Rankings & Honors',
                selected: _activeRoute == null && _tabIndex == 3,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(3);
                },
              ),
            ] else ...[
              const SizedBox(height: 6),
              _drawerSection('DASHBOARD (${_roleLabel(role)})'),
              _drawerTile(
                icon: Icons.home_rounded,
                label: 'Home Snapshot',
                selected: _activeRoute == null && _tabIndex == 0,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(0);
                },
              ),
              _drawerTile(
                icon: Icons.emoji_events_rounded,
                label: isAdmin ? 'Tournaments (Approve & Host)' : 'Tournaments',
                selected: _activeRoute == null && _tabIndex == 1,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(1);
                },
              ),
              if (role == UserRole.captain || role == UserRole.player)
                _drawerTile(
                  icon: Icons.groups_rounded,
                  label: 'My Team Entries',
                  selected: _activeRoute == 'captain_teams',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('captain_teams');
                  },
                ),
              if (isOrganizer) ...[
                _drawerTile(
                  icon: Icons.verified_user_outlined,
                  label: 'Team Approvals',
                  selected: _activeRoute == 'org_approvals',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('org_approvals');
                  },
                ),
                _drawerTile(
                  icon: Icons.calendar_month_outlined,
                  label: 'Match Schedule & Toss',
                  selected: _activeRoute == 'org_matches',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('org_matches');
                  },
                ),
                _drawerTile(
                  icon: Icons.sports_cricket_outlined,
                  label: 'Ground Scorers',
                  selected: _activeRoute == 'org_scorers',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('org_scorers');
                  },
                ),
                _drawerTile(
                  icon: Icons.gavel_rounded,
                  label: 'Tournament Rules',
                  selected: _activeRoute == 'org_rules',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('org_rules');
                  },
                ),
                _drawerTile(
                  icon: Icons.account_balance_wallet_outlined,
                  label: 'Fees & Ledger',
                  selected: _activeRoute == 'org_ledger',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('org_ledger');
                  },
                ),
              ],
              if (isScorer)
                _drawerTile(
                  icon: Icons.scoreboard_rounded,
                  label: 'Live Ball-by-Ball Scorer',
                  selected: _activeRoute == 'scorer_console',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('scorer_console');
                  },
                ),
              if (isAdmin)
                _drawerTile(
                  icon: Icons.manage_accounts_outlined,
                  label: 'Users & Roles',
                  selected: _activeRoute == 'admin_users',
                  onTap: () {
                    Navigator.pop(context);
                    _openRoute('admin_users');
                  },
                ),
              _drawerTile(
                icon: Icons.sensors_rounded,
                label: 'Matches & Live Scores',
                selected: _activeRoute == null && _tabIndex == 2,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(2);
                },
              ),
              _drawerTile(
                icon: Icons.leaderboard_rounded,
                label: 'Rankings & Honors',
                selected: _activeRoute == null && _tabIndex == 3,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(3);
                },
              ),
            ],

            const Divider(color: Colors.white12, height: 16),
            _drawerTile(
              icon: Icons.person_rounded,
              label: role == UserRole.spectator ? 'Login / Register' : 'Profile & Settings',
              selected: _activeRoute == null && _tabIndex == 4,
              onTap: () {
                Navigator.pop(context);
                _navigateTab(4);
              },
            ),
            if (role != UserRole.spectator)
              _drawerTile(
                icon: Icons.logout_rounded,
                label: 'Sign Out',
                selected: false,
                onTap: () async {
                  Navigator.pop(context);
                  await AuthService.instance.logout();
                  if (!mounted) return;
                  setState(() {
                    _activeRoute = null;
                    _tabIndex = 0;
                  });
                },
              ),
            const SizedBox(height: 18),
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Developed & Designed by',
                    style: TextStyle(color: Colors.white54, fontSize: 10, fontWeight: FontWeight.w600),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Muzaffar Iqbal Ishaati',
                    style: TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _drawerSection(String title) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
      child: Text(
        title,
        style: const TextStyle(color: AppColors.gold, fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.0),
      ),
    );
  }

  Widget _drawerTile({
    required IconData icon,
    required String label,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return ListTile(
      dense: true,
      selected: selected,
      selectedTileColor: AppColors.emerald.withValues(alpha: 0.35),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      leading: Icon(icon, color: selected ? AppColors.gold : Colors.white70, size: 20),
      title: Text(
        label,
        style: TextStyle(
          color: selected ? Colors.white : Colors.white.withValues(alpha: 0.88),
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          fontSize: 14,
        ),
      ),
      onTap: onTap,
    );
  }
}
