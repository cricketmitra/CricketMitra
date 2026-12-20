import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/permissions.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/auth_service.dart';
import '../services/push_service.dart';
import '../services/supabase_service.dart';
import '../services/updater_service.dart';
import '../widgets/update_dialog.dart';
import 'admin_hub_screen.dart';
import 'home_screen.dart';
import 'live_screen.dart';
import 'organizer_hub_screen.dart';
import 'profile_screen.dart';
import 'rankings_screen.dart';
import 'contact_screen.dart';
import 'email_templates_screen.dart';
import 'notification_preferences_screen.dart';
import 'scorer_console_screen.dart';
import 'tournaments_screen.dart';

class _NavTarget {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final int? tabIndex;
  final String? route;
  final AppSection? section;

  const _NavTarget({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.tabIndex,
    this.route,
    this.section,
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
  AppSection? _activeSection;
  TournamentModel? _focusedTournament;
  String? _tournamentFilter;
  MatchModel? _focusedMatch;
  MatchModel? _focusedScorerMatch;
  DateTime? _lastBackPress;
  bool _checkedUpdate = false;
  int _notifCount = 0;
  bool _notifCleared = false;
  UserRole _lastRole = AuthService.instance.user.role;

  @override
  void initState() {
    super.initState();
    AuthService.instance.addListener(_onAuthChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkAppUpdate();
      _loadNotifCount();
    });
  }

  @override
  void dispose() {
    AuthService.instance.removeListener(_onAuthChanged);
    super.dispose();
  }

  void _onAuthChanged() {
    final newRole = AuthService.instance.user.role;
    if (_lastRole == UserRole.spectator && newRole != UserRole.spectator) {
      PushService.init(userId: AuthService.instance.user.id);
      setState(() {
        _tabIndex = 0;
        _activeRoute = null;
        _activeSection = null;
        _notifCleared = false;
      });
    }
    if (_activeRoute != null && !canAccessRoute(newRole, _activeRoute!)) {
      _activeRoute = null;
      _activeSection = null;
    }
    _lastRole = newRole;
    _loadNotifCount();
  }

  Future<void> _loadNotifCount() async {
    if (_notifCleared) return;
    final role = AuthService.instance.user.role;
    final canAudit = role == UserRole.admin || role == UserRole.organizer;
    try {
      final matches = await SupabaseService.instance.fetchMatches();
      final liveCount = matches.where((m) => m.status == 'in_progress').length;
      int pendingCount = 0;
      if (canAudit) {
        final regs = await SupabaseService.instance.fetchRegistrations();
        pendingCount = regs.where((r) => r.status != 'approved' && r.status != 'rejected').length;
      }
      final total = liveCount + pendingCount;
      if (mounted) setState(() => _notifCount = total);
    } catch (_) {}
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
      _activeSection = null;
      _tabIndex = index;
      _focusedTournament = tournament;
      _tournamentFilter = filter;
      _focusedMatch = match;
    });
  }

  void _openRoute(String route, {MatchModel? scorerMatch, AppSection? section}) {
    final role = AuthService.instance.user.role;
    if (!canAccessRoute(role, route)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('This section is not available for your role.')),
      );
      return;
    }
    setState(() {
      _activeRoute = route;
      _activeSection = section ?? sectionForRoute(route);
      _focusedScorerMatch = scorerMatch;
    });
  }

  static const Map<String, String> _routeTitles = {
    'admin_overview': 'Admin Overview',
    'admin_tournaments': 'Tournaments',
    'admin_matches': 'All Matches',
    'admin_organizers': 'Organizers',
    'admin_users': 'Users & Roles',
    'admin_teams': 'Teams',
    'admin_players': 'Players',
    'admin_registrations': 'Registrations',
    'admin_finance': 'Finance',
    'admin_reports': 'Reports',
    'admin_alerts': 'Alerts',
    'admin_audit': 'Audit Log',
    'admin_settings': 'Platform Settings',
    'admin_email_templates': 'Email Templates',
    'org_overview': 'Dashboard',
    'org_tournaments': 'Tournaments',
    'org_approvals': 'Team Approvals',
    'org_matches': 'Match Schedule',
    'org_fixtures': 'Fixtures',
    'org_scorers': 'Ground Scorers',
    'org_teams': 'Teams',
    'org_players': 'Players',
    'org_points': 'Points Table',
    'org_rules': 'Tournament Rules',
    'org_ledger': 'Fees & Ledger',
    'org_reports': 'Reports',
    'org_alerts': 'Alerts',
    'org_settings': 'Rules & Settings',
    'captain_teams': 'My Team Entries',
    'scorer_console': 'Live Scorer',
    'notification_preferences': 'Notification Preferences',
    'public_contact': 'Contact',
  };

  String _scorerSectionTitle(AppSection? section) {
    switch (section) {
      case AppSection.upcoming:
        return 'Upcoming Assigned Matches';
      case AppSection.live:
        return 'Live Scoring';
      case AppSection.scorecard:
        return 'Scorecard';
      case AppSection.toss:
        return 'Toss';
      case AppSection.playingXi:
        return 'Playing XI';
      case AppSection.ballLog:
        return 'Ball Log';
      case AppSection.results:
        return 'Results';
      default:
        return 'Assigned Matches';
    }
  }

  String _pageTitle() {
    if (_activeRoute != null) {
      if (_activeRoute == 'scorer_console') {
        return _scorerSectionTitle(_activeSection);
      }
      return _routeTitles[_activeRoute] ?? 'CricketMitra';
    }
    const titles = [
      'Cricket Mitra',
      'Tournaments',
      'Matches & Live',
      'Rankings',
      'Profile & Account',
    ];
    return titles[_tabIndex.clamp(0, titles.length - 1)];
  }

  _NavTarget? _targetForSection(UserRole role, AppSection section) {
    final canonical = canonicalRole(role);
    if (canonical == 'admin') {
      switch (section) {
        case AppSection.overview:
          return const _NavTarget(icon: Icons.dashboard_outlined, activeIcon: Icons.dashboard_rounded, label: 'Overview', route: 'admin_overview', section: AppSection.overview);
        case AppSection.tournaments:
          return const _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Tournaments', route: 'admin_tournaments', section: AppSection.tournaments);
        case AppSection.matches:
          return const _NavTarget(icon: Icons.sports_cricket_outlined, activeIcon: Icons.sports_cricket_rounded, label: 'Matches', route: 'admin_matches', section: AppSection.matches);
        case AppSection.organizers:
          return const _NavTarget(icon: Icons.campaign_outlined, activeIcon: Icons.campaign_rounded, label: 'Organizers', route: 'admin_organizers', section: AppSection.organizers);
        case AppSection.users:
          return const _NavTarget(icon: Icons.manage_accounts_outlined, activeIcon: Icons.manage_accounts_rounded, label: 'Users & Roles', route: 'admin_users', section: AppSection.users);
        case AppSection.teams:
          return const _NavTarget(icon: Icons.groups_outlined, activeIcon: Icons.groups_rounded, label: 'Teams', route: 'admin_teams', section: AppSection.teams);
        case AppSection.players:
          return const _NavTarget(icon: Icons.person_search_outlined, activeIcon: Icons.person_search_rounded, label: 'Players', route: 'admin_players', section: AppSection.players);
        case AppSection.registrations:
          return const _NavTarget(icon: Icons.assignment_outlined, activeIcon: Icons.assignment_rounded, label: 'Registrations', route: 'admin_registrations', section: AppSection.registrations);
        case AppSection.finance:
          return const _NavTarget(icon: Icons.account_balance_wallet_outlined, activeIcon: Icons.account_balance_wallet_rounded, label: 'Finance', route: 'admin_finance', section: AppSection.finance);
        case AppSection.reports:
          return const _NavTarget(icon: Icons.bar_chart_outlined, activeIcon: Icons.bar_chart_rounded, label: 'Reports', route: 'admin_reports', section: AppSection.reports);
        case AppSection.alerts:
          return const _NavTarget(icon: Icons.notifications_active_outlined, activeIcon: Icons.notifications_active_rounded, label: 'Alerts', route: 'admin_alerts', section: AppSection.alerts);
        case AppSection.audit:
          return const _NavTarget(icon: Icons.history_outlined, activeIcon: Icons.history_rounded, label: 'Audit Log', route: 'admin_audit', section: AppSection.audit);
        case AppSection.settings:
          return const _NavTarget(icon: Icons.settings_outlined, activeIcon: Icons.settings_rounded, label: 'Settings', route: 'admin_settings', section: AppSection.settings);
        default:
          return null;
      }
    }
    if (canonical == 'organizer') {
      switch (section) {
        case AppSection.overview:
          return const _NavTarget(icon: Icons.dashboard_outlined, activeIcon: Icons.dashboard_rounded, label: 'Dashboard', route: 'org_overview', section: AppSection.overview);
        case AppSection.tournaments:
          return const _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Tournaments', route: 'org_tournaments', section: AppSection.tournaments);
        case AppSection.matches:
          return const _NavTarget(icon: Icons.sports_cricket_outlined, activeIcon: Icons.sports_cricket_rounded, label: 'Matches', route: 'org_matches', section: AppSection.matches);
        case AppSection.teams:
          return const _NavTarget(icon: Icons.groups_outlined, activeIcon: Icons.groups_rounded, label: 'Teams', route: 'org_teams', section: AppSection.teams);
        case AppSection.players:
          return const _NavTarget(icon: Icons.person_search_outlined, activeIcon: Icons.person_search_rounded, label: 'Players', route: 'org_players', section: AppSection.players);
        case AppSection.registrations:
          return const _NavTarget(icon: Icons.verified_user_outlined, activeIcon: Icons.verified_user_rounded, label: 'Team Approvals', route: 'org_approvals', section: AppSection.registrations);
        case AppSection.fixtures:
          return const _NavTarget(icon: Icons.calendar_month_outlined, activeIcon: Icons.calendar_month_rounded, label: 'Fixtures', route: 'org_fixtures', section: AppSection.fixtures);
        case AppSection.points:
          return const _NavTarget(icon: Icons.leaderboard_outlined, activeIcon: Icons.leaderboard_rounded, label: 'Points Table', route: 'org_points', section: AppSection.points);
        case AppSection.finance:
          return const _NavTarget(icon: Icons.account_balance_wallet_outlined, activeIcon: Icons.account_balance_wallet_rounded, label: 'Fees & Ledger', route: 'org_ledger', section: AppSection.finance);
        case AppSection.reports:
          return const _NavTarget(icon: Icons.bar_chart_outlined, activeIcon: Icons.bar_chart_rounded, label: 'Reports', route: 'org_reports', section: AppSection.reports);
        case AppSection.alerts:
          return const _NavTarget(icon: Icons.notifications_active_outlined, activeIcon: Icons.notifications_active_rounded, label: 'Alerts', route: 'org_alerts', section: AppSection.alerts);
        case AppSection.settings:
          return const _NavTarget(icon: Icons.settings_outlined, activeIcon: Icons.settings_rounded, label: 'Rules & Settings', route: 'org_settings', section: AppSection.settings);
        default:
          return null;
      }
    }
    if (canonical == 'scorer') {
      String label = 'Assigned Matches';
      IconData icon = Icons.assignment_ind_outlined;
      switch (section) {
        case AppSection.upcoming:
          label = 'Upcoming';
          icon = Icons.schedule_outlined;
          break;
        case AppSection.live:
          label = 'Live Scoring';
          icon = Icons.sensors_outlined;
          break;
        case AppSection.scorecard:
          label = 'Scorecard';
          icon = Icons.receipt_long_outlined;
          break;
        case AppSection.toss:
          label = 'Toss';
          icon = Icons.toll_outlined;
          break;
        case AppSection.playingXi:
          label = 'Playing XI';
          icon = Icons.groups_outlined;
          break;
        case AppSection.ballLog:
          label = 'Ball Log';
          icon = Icons.format_list_numbered_outlined;
          break;
        case AppSection.results:
          label = 'Results';
          icon = Icons.emoji_events_outlined;
          break;
        default:
          break;
      }
      return _NavTarget(
        icon: icon,
        activeIcon: icon,
        label: label,
        route: 'scorer_console',
        section: section,
      );
    }
    if (canonical == 'team_manager' || canonical == 'player') {
      switch (section) {
        case AppSection.myTeam:
          return const _NavTarget(icon: Icons.groups_outlined, activeIcon: Icons.groups_rounded, label: 'My Team', route: 'captain_teams', section: AppSection.myTeam);
        case AppSection.squad:
          return const _NavTarget(icon: Icons.playlist_add_check_outlined, activeIcon: Icons.playlist_add_check_rounded, label: 'Squad', route: 'captain_teams', section: AppSection.squad);
        case AppSection.fixtures:
          return const _NavTarget(icon: Icons.calendar_month_outlined, activeIcon: Icons.calendar_month_rounded, label: 'Fixtures', tabIndex: 2, section: AppSection.fixtures);
        case AppSection.playingXi:
          return const _NavTarget(icon: Icons.star_outline_rounded, activeIcon: Icons.star_rounded, label: 'Playing XI', route: 'captain_teams', section: AppSection.playingXi);
        case AppSection.scorecard:
          return const _NavTarget(icon: Icons.receipt_long_outlined, activeIcon: Icons.receipt_long_rounded, label: 'Scorecard', tabIndex: 2, section: AppSection.scorecard);
        case AppSection.points:
          return const _NavTarget(icon: Icons.leaderboard_outlined, activeIcon: Icons.leaderboard_rounded, label: 'Points', tabIndex: 3, section: AppSection.points);
        case AppSection.alerts:
          return const _NavTarget(icon: Icons.notifications_active_outlined, activeIcon: Icons.notifications_active_rounded, label: 'Alerts', route: 'notification_preferences', section: AppSection.alerts);
        default:
          return null;
      }
    }
    if (canonical == 'spectator') {
      switch (section) {
        case AppSection.home:
          return const _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0, section: AppSection.home);
        case AppSection.tournaments:
          return const _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Tournaments', tabIndex: 1, section: AppSection.tournaments);
        case AppSection.live:
          return const _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Live', tabIndex: 2, section: AppSection.live);
        case AppSection.matches:
          return const _NavTarget(icon: Icons.sports_cricket_outlined, activeIcon: Icons.sports_cricket_rounded, label: 'Matches', tabIndex: 2, section: AppSection.matches);
        case AppSection.teams:
          return const _NavTarget(icon: Icons.groups_outlined, activeIcon: Icons.groups_rounded, label: 'Teams', tabIndex: 3, section: AppSection.teams);
        case AppSection.points:
          return const _NavTarget(icon: Icons.leaderboard_outlined, activeIcon: Icons.leaderboard_rounded, label: 'Points', tabIndex: 3, section: AppSection.points);
        case AppSection.results:
          return const _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Results', tabIndex: 2, section: AppSection.results);
        case AppSection.contact:
          return const _NavTarget(icon: Icons.mail_outline_rounded, activeIcon: Icons.mail_rounded, label: 'Contact', route: 'public_contact', section: AppSection.contact);
        default:
          return null;
      }
    }
    return null;
  }

  List<_NavTarget> _drawerTargets(UserRole role) {
    final targets = <_NavTarget>[];
    for (final section in getRoleSections(role)) {
      final target = _targetForSection(role, section);
      if (target != null) targets.add(target);
    }
    if (role == UserRole.admin && hasPermission(role, AppPermission.previewEmailTemplates)) {
      targets.add(const _NavTarget(
        icon: Icons.email_outlined,
        activeIcon: Icons.email_rounded,
        label: 'Email Templates',
        route: 'admin_email_templates',
        section: AppSection.settings,
      ));
    }
    return targets;
  }

  bool _isTargetSelected(_NavTarget target) {
    if (target.route != null) {
      if (_activeRoute != target.route) return false;
      if (target.section != null && _activeSection != null) {
        return _activeSection == target.section;
      }
      return true;
    }
    return _activeRoute == null && _tabIndex == target.tabIndex;
  }

  List<_NavTarget> _bottomDestinations(UserRole role) {
    switch (role) {
      case UserRole.admin:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Events', tabIndex: 1),
          _NavTarget(icon: Icons.manage_accounts_outlined, activeIcon: Icons.manage_accounts_rounded, label: 'Users', route: 'admin_users', section: AppSection.users),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Matches', tabIndex: 2),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.organizer:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Events', tabIndex: 1),
          _NavTarget(icon: Icons.verified_user_outlined, activeIcon: Icons.verified_user_rounded, label: 'Approvals', route: 'org_approvals', section: AppSection.registrations),
          _NavTarget(icon: Icons.calendar_month_outlined, activeIcon: Icons.calendar_month_rounded, label: 'Fixtures', route: 'org_fixtures', section: AppSection.fixtures),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.scorer:
        return const [
          _NavTarget(icon: Icons.assignment_ind_outlined, activeIcon: Icons.assignment_ind_rounded, label: 'Assigned', route: 'scorer_console', section: AppSection.assigned),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Live', route: 'scorer_console', section: AppSection.live),
          _NavTarget(icon: Icons.receipt_long_outlined, activeIcon: Icons.receipt_long_rounded, label: 'Scorecard', route: 'scorer_console', section: AppSection.scorecard),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Results', route: 'scorer_console', section: AppSection.results),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.captain:
      case UserRole.player:
        return const [
          _NavTarget(icon: Icons.groups_outlined, activeIcon: Icons.groups_rounded, label: 'My Team', route: 'captain_teams', section: AppSection.myTeam),
          _NavTarget(icon: Icons.playlist_add_check_outlined, activeIcon: Icons.playlist_add_check_rounded, label: 'Squad', route: 'captain_teams', section: AppSection.squad),
          _NavTarget(icon: Icons.calendar_month_outlined, activeIcon: Icons.calendar_month_rounded, label: 'Fixtures', tabIndex: 2),
          _NavTarget(icon: Icons.leaderboard_outlined, activeIcon: Icons.leaderboard_rounded, label: 'Points', tabIndex: 3),
          _NavTarget(icon: Icons.person_outline_rounded, activeIcon: Icons.person_rounded, label: 'Profile', tabIndex: 4),
        ];
      case UserRole.spectator:
        return const [
          _NavTarget(icon: Icons.home_outlined, activeIcon: Icons.home_rounded, label: 'Home', tabIndex: 0),
          _NavTarget(icon: Icons.emoji_events_outlined, activeIcon: Icons.emoji_events_rounded, label: 'Events', tabIndex: 1),
          _NavTarget(icon: Icons.sensors_outlined, activeIcon: Icons.sensors_rounded, label: 'Live', tabIndex: 2),
          _NavTarget(icon: Icons.leaderboard_outlined, activeIcon: Icons.leaderboard_rounded, label: 'Points', tabIndex: 3),
          _NavTarget(icon: Icons.login_outlined, activeIcon: Icons.login_rounded, label: 'Login', tabIndex: 4),
        ];
    }
  }

  Widget _buildBody() {
    if (_activeRoute != null) {
      final r = _activeRoute!;
      if (r == 'admin_email_templates') {
        return const EmailTemplatesScreen();
      }
      if (r.startsWith('admin_')) {
        return AdminHubScreen(
          section: r,
          onOpenScorerMatch: (m) => _openRoute('scorer_console', scorerMatch: m, section: AppSection.assigned),
        );
      }
      if (r.startsWith('org_') || r == 'captain_teams') {
        return OrganizerHubScreen(
          section: r,
          onOpenScorerMatch: (m) => _openRoute('scorer_console', scorerMatch: m, section: AppSection.assigned),
        );
      }
      if (r == 'scorer_console') {
        return ScorerConsoleScreen(
          initialMatch: _focusedScorerMatch,
          initialSection: _activeSection?.name ?? 'assigned',
        );
      }
      if (r == 'notification_preferences') {
        return const NotificationPreferencesScreen();
      }
      if (r == 'public_contact') {
        return const ContactScreen();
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
          onOpenScorerMatch: (m) => _openRoute('scorer_console', scorerMatch: m, section: AppSection.assigned),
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
        return ProfileScreen(onOpenRoute: (route) => _openRoute(route));
      default:
        return HomeScreen(
          onNavigateTab: (idx) => _navigateTab(idx),
          onOpenRoute: (route) => _openRoute(route),
          onOpenTournament: (t) => _navigateTab(1, tournament: t),
          onOpenTournamentsFilter: (f) => _navigateTab(1, filter: f),
          onOpenMatch: (m) => _navigateTab(2, match: m),
          onOpenScorerMatch: (m) => _openRoute('scorer_console', scorerMatch: m, section: AppSection.assigned),
        );
    }
  }

  Future<bool> _handleWillPop() async {
    if (_scaffoldKey.currentState?.isDrawerOpen ?? false) {
      Navigator.of(context).pop();
      return false;
    }
    if (_activeRoute != null) {
      setState(() {
        _activeRoute = null;
        _activeSection = null;
      });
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
      final item = items[i];
      if (_activeRoute != null && item.route == _activeRoute) {
        if (item.section == null || _activeSection == null || item.section == _activeSection) {
          selectedIdx = i;
          break;
        }
      }
      if (_activeRoute == null && item.tabIndex == _tabIndex) {
        if (item.section == null || _activeSection == null || item.section == _activeSection) {
          selectedIdx = i;
          break;
        }
      }
    }

    return NavigationBar(
      selectedIndex: selectedIdx,
      backgroundColor: Theme.of(context).cardTheme.color,
      indicatorColor: AppColors.emerald.withValues(alpha: 0.2),
      onDestinationSelected: (idx) {
        final target = items[idx];
        if (target.route != null) {
          _openRoute(target.route!, section: target.section);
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
            backgroundColor: Theme.of(context).scaffoldBackgroundColor,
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
                        fontSize: 15.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                      ),
                    ),
                  ),
                ],
              ),
              actions: [
                IconButton(
                  icon: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      const Icon(Icons.notifications_outlined, size: 22),
                      if (_notifCount > 0 && !_notifCleared)
                        Positioned(
                          right: -4,
                          top: -4,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                            decoration: BoxDecoration(
                              color: AppColors.danger,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '$_notifCount',
                              style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w900),
                            ),
                          ),
                        ),
                    ],
                  ),
                  tooltip: 'Notifications',
                  onPressed: () async {
                    final canAudit = role == UserRole.admin || role == UserRole.organizer;
                    final res = await Future.wait([
                      SupabaseService.instance.fetchTournaments(includeDrafts: canAudit),
                      SupabaseService.instance.fetchMatches(),
                      if (canAudit) SupabaseService.instance.fetchRegistrations() else Future.value(<RegistrationModel>[]),
                      if (role == UserRole.admin) SupabaseService.instance.fetchEmailLogs() else Future.value(<Map<String, dynamic>>[]),
                    ]);
                    final tournaments = res[0] as List<TournamentModel>;
                    final matches = res[1] as List<MatchModel>;
                    final regs = res[2] as List<RegistrationModel>;
                    final emailLogs = res[3] as List<Map<String, dynamic>>;
                    final pendingRegs = regs.where((r) => r.status != 'approved' && r.status != 'rejected').toList();
                    if (!context.mounted) return;
                    showModalBottomSheet<void>(
                      context: context,
                      isScrollControlled: true,
                      shape: const RoundedRectangleBorder(
                        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
                      ),
                      builder: (_) => Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text('Live Activity & Notifications', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
                                TextButton(
                                  onPressed: () {
                                    setState(() {
                                      _notifCleared = true;
                                      _notifCount = 0;
                                    });
                                    Navigator.pop(context);
                                  },
                                  child: const Text('Clear All', style: TextStyle(fontWeight: FontWeight.w800)),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            if (pendingRegs.isNotEmpty) ...[
                              ListTile(
                                dense: true,
                                leading: const Icon(Icons.pending_actions, color: AppColors.warning),
                                title: Text('${pendingRegs.length} Team Approvals Pending', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
                                subtitle: Text(pendingRegs.map((r) => r.teamName).take(3).join(', '), style: const TextStyle(fontSize: 11)),
                                onTap: () {
                                  Navigator.pop(context);
                                  _openRoute('org_approvals');
                                },
                              ),
                            ],
                            if (_notifCleared)
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 20),
                                child: Text('All notifications cleared.', style: TextStyle(color: AppColors.textMuted)),
                              )
                            else if (tournaments.isEmpty && matches.isEmpty && pendingRegs.isEmpty && emailLogs.isEmpty)
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 20),
                                child: Text('No new notifications right now.', style: TextStyle(color: AppColors.textMuted)),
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
    final targets = _drawerTargets(role);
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
                              ? 'Public discovery • read-only'
                              : '${canonicalRole(role).toUpperCase()} • ${user.username.isNotEmpty ? user.username : user.phone}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Colors.white70, fontSize: 11),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12, height: 1),
            const SizedBox(height: 4),
            ...targets.map((target) => _drawerTile(
                  icon: target.icon,
                  label: target.label,
                  selected: _isTargetSelected(target),
                  onTap: () {
                    Navigator.pop(context);
                    if (target.route != null) {
                      _openRoute(target.route!, section: target.section);
                    } else if (target.tabIndex != null) {
                      _navigateTab(target.tabIndex!);
                    }
                  },
                )),
            if (role == UserRole.admin || role == UserRole.organizer)
              _drawerTile(
                icon: Icons.person_add_alt_1_outlined,
                label: 'Scorers',
                selected: _activeRoute == 'org_scorers',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('org_scorers');
                },
              ),
            if (role == UserRole.admin)
              _drawerTile(
                icon: Icons.scoreboard_outlined,
                label: 'Live Scorer Console',
                selected: _activeRoute == 'scorer_console',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('scorer_console', section: AppSection.assigned);
                },
              ),
            const Divider(color: Colors.white12, height: 16),
            if (role == UserRole.spectator)
              _drawerTile(
                icon: Icons.login_rounded,
                label: 'Login / Register',
                selected: _activeRoute == null && _tabIndex == 4,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(4);
                },
              )
            else ...[
              _drawerTile(
                icon: Icons.notifications_outlined,
                label: 'Notification Preferences',
                selected: _activeRoute == 'notification_preferences',
                onTap: () {
                  Navigator.pop(context);
                  _openRoute('notification_preferences');
                },
              ),
              _drawerTile(
                icon: Icons.person_rounded,
                label: 'Profile & Account',
                selected: _activeRoute == null && _tabIndex == 4,
                onTap: () {
                  Navigator.pop(context);
                  _navigateTab(4);
                },
              ),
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
                    _activeSection = null;
                    _tabIndex = 0;
                  });
                },
              ),
            ],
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
