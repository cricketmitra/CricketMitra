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

class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();

  int _tabIndex = 0;
  String? _activeRoute;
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

  void _navigateTab(int index) {
    setState(() {
      _activeRoute = null;
      _tabIndex = index;
    });
  }

  void _openRoute(String route) {
    setState(() {
      _activeRoute = route;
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
      case 'org_overview':
        return 'Dashboard';
      case 'org_tournaments':
        return 'My Tournaments';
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
      case 'admin_overview':
        return 'Admin Console';
      case 'admin_tournaments':
        return 'Approve Tournaments';
      case 'admin_users':
        return 'Users & Roles';
      case 'admin_matches':
        return 'All Matches';
      default:
        const titles = [
          'Cricket Mitra',
          'Tournaments',
          'Live Matches',
          'Rankings',
          'Account',
        ];
        return titles[_tabIndex.clamp(0, titles.length - 1)];
    }
  }

  Widget _buildBody() {
    if (_activeRoute != null) {
      final r = _activeRoute!;
      if (r.startsWith('org_') || r == 'captain_teams') {
        return OrganizerHubScreen(section: r);
      }
      if (r == 'scorer_console') {
        return const ScorerConsoleScreen();
      }
      if (r.startsWith('admin_')) {
        return AdminHubScreen(section: r);
      }
    }

    switch (_tabIndex) {
      case 0:
        return HomeScreen(
          onNavigateTab: _navigateTab,
          onOpenRoute: _openRoute,
        );
      case 1:
        return const TournamentsScreen();
      case 2:
        return const LiveScreen();
      case 3:
        return const RankingsScreen();
      case 4:
        return ProfileScreen(onOpenRoute: _openRoute);
      default:
        return HomeScreen(
          onNavigateTab: _navigateTab,
          onOpenRoute: _openRoute,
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
    return NavigationBar(
      selectedIndex: _activeRoute == null ? _tabIndex : 4,
      backgroundColor: AppColors.surface,
      indicatorColor: AppColors.emerald.withValues(alpha: 0.14),
      onDestinationSelected: _navigateTab,
      destinations: const [
        NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded, color: AppColors.emerald), label: 'Home'),
        NavigationDestination(icon: Icon(Icons.emoji_events_outlined), selectedIcon: Icon(Icons.emoji_events_rounded, color: AppColors.emerald), label: 'Events'),
        NavigationDestination(icon: Icon(Icons.sensors_outlined), selectedIcon: Icon(Icons.sensors_rounded, color: AppColors.emerald), label: 'Live'),
        NavigationDestination(icon: Icon(Icons.leaderboard_outlined), selectedIcon: Icon(Icons.leaderboard_rounded, color: AppColors.emerald), label: 'Rankings'),
        NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded, color: AppColors.emerald), label: 'Account'),
      ],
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
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.gold.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: AppColors.gold.withValues(alpha: 0.5),
                      ),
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
                                  )),
                              ...matches.take(3).map((m) => ListTile(
                                    dense: true,
                                    leading: const Icon(Icons.sports_cricket, color: AppColors.gold),
                                    title: Text('${m.teamAName} vs ${m.teamBName}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                                    subtitle: Text('${m.status.toUpperCase()} • ${m.runs}/${m.wickets} (${m.oversFormatted})', style: const TextStyle(fontSize: 11)),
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
                        const SnackBar(
                          content: Text('Aapka app latest version par hai!'),
                        ),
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

  Widget _buildDrawer(
    BuildContext context,
    UserSession? user,
    UserRole role,
  ) {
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
                    backgroundImage: (user?.avatarUrl != null &&
                            user!.avatarUrl!.isNotEmpty)
                        ? NetworkImage(user.avatarUrl!)
                        : null,
                    child: (user?.avatarUrl == null ||
                            user!.avatarUrl!.isEmpty)
                        ? Text(
                            (user?.name.isNotEmpty ?? false)
                                ? user!.name[0].toUpperCase()
                                : 'C',
                            style: const TextStyle(
                              color: AppColors.emeraldDark,
                              fontWeight: FontWeight.w900,
                              fontSize: 18,
                            ),
                          )
                        : null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.name ?? 'Cricket Mitra Guest',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                            fontSize: 15,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          user != null
                              ? '${_roleLabel(role)}${user.tournamentName.isNotEmpty ? ' • ${user.tournamentName}' : ''}'
                              : 'Login to manage events & teams',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12, height: 1),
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
                label: 'Live Matches',
                selected: _activeRoute == null && _tabIndex == 2,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(2);
                },
              ),
              _drawerTile(
                icon: Icons.leaderboard_rounded,
                label: 'Rankings & Stats',
                selected: _activeRoute == null && _tabIndex == 3,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(3);
                },
              ),
            ],
            if (role != UserRole.spectator) ...[
              const SizedBox(height: 6),
              _drawerSection('DASHBOARD (${_roleLabel(role)})'),
            ],
            if (role == UserRole.captain || role == UserRole.player) ...[
              _drawerTile(
                icon: Icons.groups_rounded,
                label: 'My Team Entries',
                selected: _activeRoute == 'captain_teams',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('captain_teams');
                },
              ),
              _drawerTile(
                icon: Icons.group_add_outlined,
                label: 'Join Tournament / Squad',
                selected: _activeRoute == null && _tabIndex == 1,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(1);
                },
              ),
            ],
            if (isOrganizer) ...[
              _drawerTile(
                icon: Icons.dashboard_rounded,
                label: 'Overview',
                selected: _activeRoute == 'org_overview',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('org_overview');
                },
              ),
              _drawerTile(
                icon: Icons.emoji_events_outlined,
                label: 'My Tournaments & Host',
                selected: _activeRoute == 'org_tournaments',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('org_tournaments');
                },
              ),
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
                label: 'Match Schedule',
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
            if (isAdmin) ...[
              _drawerTile(
                icon: Icons.fact_check_outlined,
                label: 'Approve Tournaments',
                selected: _activeRoute == 'admin_tournaments',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('admin_tournaments');
                },
              ),
              _drawerTile(
                icon: Icons.manage_accounts_outlined,
                label: 'Users & Roles',
                selected: _activeRoute == 'admin_users',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('admin_users');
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
        style: const TextStyle(
          color: AppColors.gold,
          fontSize: 11,
          fontWeight: FontWeight.w800,
          letterSpacing: 1.0,
        ),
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
      leading: Icon(
        icon,
        color: selected ? AppColors.gold : Colors.white70,
        size: 20,
      ),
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
