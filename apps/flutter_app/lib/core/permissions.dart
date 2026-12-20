import '../models/models.dart';

/// CricketMitra Android authorization mirror.
///
/// This is a usability/navigation layer only. The Next.js APIs and Supabase RLS
/// remain the enforcement boundary. Keep this matrix in sync with
/// `packages/shared/src/permissions/index.ts`.
enum AppSection {
  // admin + organizer
  overview,
  tournaments,
  matches,
  organizers,
  users,
  teams,
  players,
  registrations,
  finance,
  reports,
  alerts,
  audit,
  settings,
  // organizer
  fixtures,
  points,
  // scorer
  assigned,
  upcoming,
  live,
  scorecard,
  toss,
  playingXi,
  ballLog,
  results,
  // captain / player
  myTeam,
  squad,
  // public
  home,
  contact,
}

enum AppPermission {
  managePlatform,
  manageUsers,
  viewAuditLogs,
  approveTournaments,
  manageAllTeams,
  manageAllPlayers,
  hostTournament,
  editOwnTournament,
  approveTeamRegistrations,
  manageFixtures,
  assignScorers,
  manageRulesAndLedger,
  scoreAssignedMatches,
  manageOwnSquad,
  registerForTournament,
  editOwnProfile,
  recordMatchToss,
  undoLastBall,
  completeAssignedMatch,
  publishMatchResult,
  archiveRecords,
  viewReports,
  manageNotifications,
  previewEmailTemplates,
  manageTournamentFinance,
}

enum ScopedAction {
  manageTournament,
  manageRegistration,
  manageFixture,
  assignScorer,
  manageFinance,
  manageTeam,
  manageSquad,
  scoreBall,
  recordToss,
  undoBall,
  completeMatch,
  publishResult,
  archiveRecord,
  viewAudit,
  manageAccount,
  manageAlerts,
  previewEmail,
}

class OwnershipContext {
  final String? actorId;
  final String? resourceOwnerId;
  final String? assignedScorerId;
  final List<String> actorTeamIds;
  final String? resourceTeamId;
  final String? matchAssignedScorerId;

  const OwnershipContext({
    this.actorId,
    this.resourceOwnerId,
    this.assignedScorerId,
    this.actorTeamIds = const [],
    this.resourceTeamId,
    this.matchAssignedScorerId,
  });
}

String canonicalRole(UserRole role) {
  switch (role) {
    case UserRole.admin:
      return 'admin';
    case UserRole.organizer:
      return 'organizer';
    case UserRole.scorer:
      return 'scorer';
    case UserRole.captain:
      return 'team_manager';
    case UserRole.player:
      return 'player';
    case UserRole.spectator:
      return 'spectator';
  }
}

const Map<String, List<AppSection>> _roleSections = {
  'admin': [
    AppSection.overview,
    AppSection.tournaments,
    AppSection.matches,
    AppSection.teams,
    AppSection.players,
    AppSection.users,
    AppSection.organizers,
    AppSection.finance,
    AppSection.reports,
    AppSection.alerts,
    AppSection.audit,
    AppSection.settings,
  ],
  'organizer': [
    AppSection.overview,
    AppSection.tournaments,
    AppSection.teams,
    AppSection.matches,
    AppSection.points,
    AppSection.finance,
    AppSection.reports,
    AppSection.alerts,
    AppSection.settings,
  ],
  'scorer': [
    AppSection.assigned,
    AppSection.upcoming,
    AppSection.live,
    AppSection.scorecard,
    AppSection.toss,
    AppSection.playingXi,
    AppSection.ballLog,
    AppSection.results,
  ],
  'team_manager': [
    AppSection.myTeam,
    AppSection.squad,
    AppSection.fixtures,
    AppSection.playingXi,
    AppSection.scorecard,
    AppSection.points,
    AppSection.alerts,
  ],
  'player': [
    AppSection.myTeam,
    AppSection.squad,
    AppSection.fixtures,
    AppSection.playingXi,
    AppSection.scorecard,
    AppSection.points,
    AppSection.alerts,
  ],
  'spectator': [
    AppSection.home,
    AppSection.tournaments,
    AppSection.live,
    AppSection.matches,
    AppSection.teams,
    AppSection.points,
    AppSection.results,
    AppSection.contact,
  ],
};

const Map<String, Set<AppPermission>> _rolePermissions = {
  'admin': {
    AppPermission.managePlatform,
    AppPermission.manageUsers,
    AppPermission.viewAuditLogs,
    AppPermission.approveTournaments,
    AppPermission.manageAllTeams,
    AppPermission.manageAllPlayers,
    AppPermission.hostTournament,
    AppPermission.editOwnTournament,
    AppPermission.approveTeamRegistrations,
    AppPermission.manageFixtures,
    AppPermission.assignScorers,
    AppPermission.manageRulesAndLedger,
    AppPermission.scoreAssignedMatches,
    AppPermission.manageOwnSquad,
    AppPermission.registerForTournament,
    AppPermission.editOwnProfile,
    AppPermission.recordMatchToss,
    AppPermission.undoLastBall,
    AppPermission.completeAssignedMatch,
    AppPermission.publishMatchResult,
    AppPermission.archiveRecords,
    AppPermission.viewReports,
    AppPermission.manageNotifications,
    AppPermission.previewEmailTemplates,
    AppPermission.manageTournamentFinance,
  },
  'organizer': {
    AppPermission.hostTournament,
    AppPermission.editOwnTournament,
    AppPermission.approveTeamRegistrations,
    AppPermission.manageFixtures,
    AppPermission.assignScorers,
    AppPermission.manageRulesAndLedger,
    AppPermission.editOwnProfile,
    AppPermission.archiveRecords,
    AppPermission.viewReports,
    AppPermission.manageNotifications,
    AppPermission.manageTournamentFinance,
  },
  'scorer': {
    AppPermission.scoreAssignedMatches,
    AppPermission.editOwnProfile,
    AppPermission.recordMatchToss,
    AppPermission.undoLastBall,
    AppPermission.completeAssignedMatch,
  },
  'team_manager': {
    AppPermission.manageOwnSquad,
    AppPermission.registerForTournament,
    AppPermission.editOwnProfile,
  },
  'player': {
    AppPermission.editOwnProfile,
  },
  'spectator': <AppPermission>{},
};

List<AppSection> getRoleSections(UserRole role) {
  return List<AppSection>.unmodifiable(
    _roleSections[canonicalRole(role)] ?? const <AppSection>[],
  );
}

bool canAccessAppSection(UserRole role, AppSection section) {
  return getRoleSections(role).contains(section);
}

bool hasPermission(UserRole role, AppPermission permission) {
  return (_rolePermissions[canonicalRole(role)] ?? const <AppPermission>{}).contains(permission);
}

/// Route keys used by [AppShell]. A route is allowed only when its mapped
/// section is in the signed-in role's scope.
const Map<String, AppSection> _routeSections = {
  'admin_overview': AppSection.overview,
  'admin_tournaments': AppSection.tournaments,
  'admin_matches': AppSection.matches,
  'admin_organizers': AppSection.organizers,
  'admin_users': AppSection.users,
  'admin_teams': AppSection.teams,
  'admin_players': AppSection.players,
  'admin_registrations': AppSection.registrations,
  'admin_finance': AppSection.finance,
  'admin_reports': AppSection.reports,
  'admin_alerts': AppSection.alerts,
  'admin_audit': AppSection.audit,
  'admin_settings': AppSection.settings,
  'admin_email_templates': AppSection.settings,
  'org_overview': AppSection.overview,
  'org_tournaments': AppSection.tournaments,
  'org_teams': AppSection.teams,
  'org_approvals': AppSection.teams,
  'org_matches': AppSection.matches,
  'org_fixtures': AppSection.fixtures,
  'org_scorers': AppSection.matches,
  'org_players': AppSection.players,
  'org_points': AppSection.points,
  'org_rules': AppSection.settings,
  'org_ledger': AppSection.finance,
  'org_reports': AppSection.reports,
  'org_alerts': AppSection.alerts,
  'org_settings': AppSection.settings,
  'scorer_console': AppSection.assigned,
  'captain_teams': AppSection.myTeam,
};

AppSection? sectionForRoute(String route) => _routeSections[route];

bool canAccessRoute(UserRole role, String route) {
  if (route == 'public_contact') return true;
  // Account-level notification preferences are available to every signed-in
  // role; they do not grant access to any management screen.
  if (route == 'notification_preferences') return role != UserRole.spectator;
  if (canonicalRole(role) == 'admin') return true;
  final section = sectionForRoute(route);
  if (section == null) return false;
  return canAccessAppSection(role, section);
}

/// Ownership-aware action checks. Missing ownership/assignment fields fail
/// closed for scoped roles, matching the server-side contract.
bool canPerformAction(
  UserRole role,
  ScopedAction action, {
  OwnershipContext context = const OwnershipContext(),
}) {
  final canonical = canonicalRole(role);
  final actorId = (context.actorId ?? '').trim();
  final ownerId = (context.resourceOwnerId ?? '').trim();
  final scorerId = (context.assignedScorerId ?? context.matchAssignedScorerId ?? '').trim();

  if (canonical == 'admin') return true;

  switch (action) {
    case ScopedAction.manageTournament:
    case ScopedAction.manageRegistration:
    case ScopedAction.manageFixture:
    case ScopedAction.manageFinance:
    case ScopedAction.assignScorer:
    case ScopedAction.manageAccount:
    case ScopedAction.manageAlerts:
      return canonical == 'organizer' && actorId.isNotEmpty && ownerId.isNotEmpty && actorId == ownerId;
    case ScopedAction.manageTeam:
    case ScopedAction.manageSquad:
      final teamId = (context.resourceTeamId ?? '').trim();
      return canonical == 'team_manager' && teamId.isNotEmpty && context.actorTeamIds.contains(teamId);
    case ScopedAction.scoreBall:
    case ScopedAction.recordToss:
    case ScopedAction.undoBall:
    case ScopedAction.completeMatch:
      return (canonical == 'scorer' && actorId.isNotEmpty && scorerId.isNotEmpty && actorId == scorerId) ||
          (canonical == 'organizer' && actorId.isNotEmpty && ownerId.isNotEmpty && actorId == ownerId);
    case ScopedAction.publishResult:
      return canonical == 'organizer' && actorId.isNotEmpty && ownerId.isNotEmpty && actorId == ownerId;
    case ScopedAction.archiveRecord:
    case ScopedAction.viewAudit:
    case ScopedAction.previewEmail:
      return false;
  }
}
