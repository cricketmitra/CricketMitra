import 'package:flutter_test/flutter_test.dart';
import 'package:cricket_mitra/core/permissions.dart';
import 'package:cricket_mitra/models/models.dart';

void main() {
  group('CricketMitra role scope parity', () {
    test('maps legacy roles to canonical roles', () {
      expect(canonicalRole(UserRole.admin), 'admin');
      expect(canonicalRole(UserRole.organizer), 'organizer');
      expect(canonicalRole(UserRole.scorer), 'scorer');
      expect(canonicalRole(UserRole.captain), 'team_manager');
      expect(canonicalRole(UserRole.player), 'player');
      expect(canonicalRole(UserRole.spectator), 'spectator');
    });

    test('exposes exact role sections', () {
      expect(getRoleSections(UserRole.admin), const [
        AppSection.overview,
        AppSection.tournaments,
        AppSection.teams,
        AppSection.matches,
        AppSection.players,
        AppSection.registrations,
        AppSection.organizers,
        AppSection.users,
        AppSection.finance,
        AppSection.reports,
        AppSection.alerts,
        AppSection.audit,
        AppSection.settings,
      ]);
      expect(canAccessAppSection(UserRole.organizer, AppSection.matches), isTrue);
      expect(canAccessAppSection(UserRole.organizer, AppSection.teams), isTrue);
      expect(canAccessAppSection(UserRole.organizer, AppSection.audit), isFalse);
      expect(canAccessAppSection(UserRole.scorer, AppSection.assigned), isTrue);
      expect(canAccessAppSection(UserRole.scorer, AppSection.settings), isFalse);
      expect(canAccessAppSection(UserRole.captain, AppSection.myTeam), isTrue);
      expect(canAccessAppSection(UserRole.captain, AppSection.alerts), isTrue);
      expect(canAccessAppSection(UserRole.spectator, AppSection.home), isTrue);
      expect(canAccessAppSection(UserRole.spectator, AppSection.settings), isFalse);
    });

    test('guards management routes by role', () {
      expect(canAccessRoute(UserRole.admin, 'admin_users'), isTrue);
      expect(canAccessRoute(UserRole.organizer, 'org_approvals'), isTrue);
      expect(canAccessRoute(UserRole.organizer, 'admin_users'), isFalse);
      expect(canAccessRoute(UserRole.scorer, 'scorer_console'), isTrue);
      expect(canAccessRoute(UserRole.organizer, 'scorer_console'), isFalse);
      expect(canAccessRoute(UserRole.captain, 'captain_teams'), isTrue);
      expect(canAccessRoute(UserRole.spectator, 'captain_teams'), isFalse);
      expect(canAccessRoute(UserRole.spectator, 'public_contact'), isTrue);
      expect(canAccessRoute(UserRole.spectator, 'notification_preferences'), isFalse);
      expect(canAccessRoute(UserRole.scorer, 'notification_preferences'), isTrue);
    });

    test('enforces least privilege permissions', () {
      expect(hasPermission(UserRole.admin, AppPermission.managePlatform), isTrue);
      expect(hasPermission(UserRole.organizer, AppPermission.managePlatform), isFalse);
      expect(hasPermission(UserRole.organizer, AppPermission.approveTeamRegistrations), isTrue);
      expect(hasPermission(UserRole.organizer, AppPermission.approveTournaments), isFalse);
      expect(hasPermission(UserRole.scorer, AppPermission.scoreAssignedMatches), isTrue);
      expect(hasPermission(UserRole.scorer, AppPermission.hostTournament), isFalse);
      expect(hasPermission(UserRole.captain, AppPermission.manageOwnSquad), isTrue);
      expect(hasPermission(UserRole.spectator, AppPermission.editOwnProfile), isFalse);
    });

    test('fails closed on ownership and explicit scorer assignment', () {
      expect(
        canPerformAction(
          UserRole.scorer,
          ScopedAction.scoreBall,
          context: const OwnershipContext(actorId: 's1', assignedScorerId: 's1'),
        ),
        isTrue,
      );
      expect(
        canPerformAction(
          UserRole.scorer,
          ScopedAction.scoreBall,
          context: const OwnershipContext(actorId: 's1', assignedScorerId: 's2'),
        ),
        isFalse,
      );
      expect(
        canPerformAction(
          UserRole.scorer,
          ScopedAction.scoreBall,
          context: const OwnershipContext(actorId: 's1'),
        ),
        isFalse,
      );
      expect(
        canPerformAction(
          UserRole.organizer,
          ScopedAction.manageTournament,
          context: const OwnershipContext(actorId: 'o1', resourceOwnerId: 'o1'),
        ),
        isTrue,
      );
      expect(
        canPerformAction(
          UserRole.organizer,
          ScopedAction.manageTournament,
          context: const OwnershipContext(actorId: 'o1', resourceOwnerId: 'o2'),
        ),
        isFalse,
      );
      expect(
        canPerformAction(
          UserRole.organizer,
          ScopedAction.scoreBall,
          context: const OwnershipContext(actorId: 'o1', assignedScorerId: 'o1'),
        ),
        isFalse,
      );
      expect(
        canPerformAction(
          UserRole.organizer,
          ScopedAction.scoreBall,
          context: const OwnershipContext(actorId: 'o1', resourceOwnerId: 'o1'),
        ),
        isTrue,
      );
      expect(
        canPerformAction(
          UserRole.organizer,
          ScopedAction.scoreBall,
          context: const OwnershipContext(actorId: 'o1', resourceOwnerId: 'o2'),
        ),
        isFalse,
      );
      expect(
        canPerformAction(
          UserRole.organizer,
          ScopedAction.publishResult,
          context: const OwnershipContext(actorId: 'o1', resourceOwnerId: 'o1'),
        ),
        isTrue,
      );
      expect(
        canPerformAction(
          UserRole.captain,
          ScopedAction.manageSquad,
          context: const OwnershipContext(actorId: 'c1', resourceTeamId: 't1', actorTeamIds: ['t1']),
        ),
        isTrue,
      );
      expect(
        canPerformAction(
          UserRole.captain,
          ScopedAction.manageSquad,
          context: const OwnershipContext(actorId: 'c1', resourceTeamId: 't2', actorTeamIds: ['t1']),
        ),
        isFalse,
      );
      expect(canPerformAction(UserRole.admin, ScopedAction.publishResult), isTrue);
    });
  });
}
