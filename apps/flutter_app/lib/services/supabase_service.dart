import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../core/supabase_config.dart';
import '../models/models.dart';

class ActionResult<T> {
  final bool ok;
  final T? data;
  final String? error;

  const ActionResult({required this.ok, this.data, this.error});
}

/// Data access for the CricketMitra Android app.
///
/// Public tournament/team/match data is read through Supabase's read-only
/// public RLS policies. Every privileged mutation goes through the
/// authenticated Next.js API using a signed session bearer token; the app never
/// writes directly with the publishable/anon key and never stores passwords or
/// role decisions locally as authority.
class SupabaseService {
  SupabaseService._();
  static final SupabaseService instance = SupabaseService._();

  static String? _sessionToken;
  static final http.Client _httpClient = http.Client();
  static const Duration _requestTimeout = Duration(seconds: 15);

  // Short-lived in-memory caches to keep screen transitions instant while
  // staying fresh. Cleared automatically on every write/mutation or logout.
  static List<TournamentModel>? _tournamentsCache;
  static String _tournamentsCacheKey = '';
  static DateTime? _tournamentsCacheAt;
  static List<MatchModel>? _matchesCache;
  static DateTime? _matchesCacheAt;
  static List<TeamModel>? _teamsCache;
  static DateTime? _teamsCacheAt;
  static List<PlayerModel>? _playersCache;
  static String _playersCacheKey = '';
  static DateTime? _playersCacheAt;

  void invalidateCache() {
    _tournamentsCache = null;
    _tournamentsCacheAt = null;
    _matchesCache = null;
    _matchesCacheAt = null;
    _teamsCache = null;
    _teamsCacheAt = null;
    _playersCache = null;
    _playersCacheAt = null;
  }

  bool _isFresh(DateTime? ts, Duration ttl) {
    return ts != null && DateTime.now().difference(ts) < ttl;
  }

  String? get sessionToken => _sessionToken;

  void setSessionToken(String? token) {
    if (_sessionToken != token) {
      invalidateCache();
    }
    _sessionToken = token;
  }

  Map<String, String> get _publicHeaders {
    if (!SupabaseConfig.isConfigured) return const {'Content-Type': 'application/json'};
    return {
      'apikey': SupabaseConfig.anonKey,
      'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
      'Content-Type': 'application/json',
    };
  }

  Map<String, String> get apiHeaders {
    final token = _sessionToken;
    return {
      'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<http.Response> _apiPost(String path, Map<String, dynamic> body) async {
    final res = await _httpClient
        .post(
          Uri.parse('${SupabaseConfig.webBaseUrl}$path'),
          headers: apiHeaders,
          body: jsonEncode(body),
        )
        .timeout(_requestTimeout);
    if (res.statusCode < 300) {
      final action = body['action']?.toString() ?? '';
      if (action != 'list' && action != 'get_setting') {
        invalidateCache();
      }
    }
    return res;
  }

  Future<http.Response> _apiPatch(String path, Map<String, dynamic> body) async {
    final res = await _httpClient
        .patch(
          Uri.parse('${SupabaseConfig.webBaseUrl}$path'),
          headers: apiHeaders,
          body: jsonEncode(body),
        )
        .timeout(_requestTimeout);
    if (res.statusCode < 300) invalidateCache();
    return res;
  }

  Future<http.Response> _apiGet(String path) {
    return _httpClient
        .get(
          Uri.parse('${SupabaseConfig.webBaseUrl}$path'),
          headers: apiHeaders,
        )
        .timeout(_requestTimeout);
  }

  Future<http.Response> _publicGet(String url, {Map<String, String>? headers}) {
    return _httpClient
        .get(Uri.parse(url), headers: headers ?? _publicHeaders)
        .timeout(_requestTimeout);
  }

  String _apiError(http.Response res, String fallback) {
    try {
      final decoded = jsonDecode(res.body);
      if (decoded is Map<String, dynamic>) {
        final msg = decoded['error'] ?? decoded['message'];
        if (msg != null && msg.toString().trim().isNotEmpty) return msg.toString();
      }
    } catch (_) {}
    return fallback;
  }

  Future<ActionResult<UserSession>> login(String identifier, String password) async {
    final cleanId = identifier.trim().toLowerCase();
    final cleanPass = password;
    if (cleanId.isEmpty || cleanPass.trim().isEmpty) {
      return const ActionResult(ok: false, error: 'Enter your Email / Mobile and Password.');
    }
    if (!SupabaseConfig.isConfigured) {
      return const ActionResult(ok: false, error: 'App is not configured with Supabase credentials.');
    }
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/login'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({'identifier': cleanId, 'password': cleanPass}),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode >= 300 || data is! Map<String, dynamic> || data['success'] != true) {
        final msg = data is Map<String, dynamic>
            ? (data['message'] ?? data['error'])?.toString()
            : null;
        return ActionResult(ok: false, error: msg ?? 'Invalid credentials.');
      }
      final token = data['sessionToken']?.toString();
      if (token == null || token.isEmpty) {
        return const ActionResult(ok: false, error: 'Server did not return a valid session.');
      }
      setSessionToken(token);
      final u = data['user'] is Map<String, dynamic> ? data['user'] as Map<String, dynamic> : <String, dynamic>{};
      return ActionResult(
        ok: true,
        data: UserSession(
          id: u['id']?.toString() ?? '',
          username: u['username']?.toString() ?? cleanId,
          name: u['name']?.toString() ?? 'User',
          phone: u['phone']?.toString() ?? '',
          role: parseRole(u['role']?.toString()),
          tournamentName: u['tournament_name']?.toString() ?? '',
          assignedMatch: u['assigned_match']?.toString() ?? '',
          avatarUrl: u['avatar_url']?.toString(),
          hasDualRole: (u['assigned_match']?.toString() ?? '').toLowerCase().contains('dual'),
        ),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<UserSession>> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String roleChoice,
  }) async {
    final cleanEmail = email.trim().toLowerCase();
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    if (name.trim().isEmpty || !cleanEmail.contains('@') || digits.length < 10 || password.trim().length < 8) {
      return const ActionResult(ok: false, error: 'Fill valid Name, Email, 10-digit Mobile & 8+ character Password.');
    }
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/register'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({
              'name': name.trim(),
              'email': cleanEmail,
              'phone': phone.trim(),
              'password': password,
              'roleChoice': roleChoice,
            }),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode >= 300 || data is! Map<String, dynamic> || data['success'] != true) {
        return ActionResult(ok: false, error: _apiError(res, 'Registration failed.'));
      }
      if (data['requiresVerification'] == true) {
        final msg = data['message']?.toString() ??
            '6-digit OTP sent to your email. Enter the OTP to verify and activate your account.';
        return ActionResult(
          ok: false,
          error: 'VERIFY_OTP_REQUIRED::$cleanEmail::$msg',
        );
      }
      final token = data['sessionToken']?.toString();
      if (token != null && token.isNotEmpty) setSessionToken(token);
      final u = data['user'] is Map<String, dynamic> ? data['user'] as Map<String, dynamic> : <String, dynamic>{};
      return ActionResult(
        ok: true,
        data: UserSession(
          id: u['id']?.toString() ?? '',
          username: u['username']?.toString() ?? cleanEmail,
          name: u['name']?.toString() ?? name.trim(),
          phone: u['phone']?.toString() ?? phone.trim(),
          role: parseRole(u['role']?.toString()),
          tournamentName: u['tournamentName']?.toString() ?? '',
          assignedMatch: u['assignedMatch']?.toString() ?? '',
          hasDualRole: u['hasDualRole'] == true,
        ),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<UserSession>> verifyEmailOtp({
    required String email,
    required String otp,
  }) async {
    final cleanEmail = email.trim().toLowerCase();
    final cleanOtp = otp.replaceAll(RegExp(r'\D'), '');
    if (cleanOtp.length != 6) {
      return const ActionResult(ok: false, error: 'Please enter the 6-digit OTP.');
    }
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/verify-email'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({
              'email': cleanEmail,
              'otp': cleanOtp,
            }),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode >= 300 || data is! Map<String, dynamic> || data['success'] != true) {
        return ActionResult(ok: false, error: _apiError(res, 'Invalid or expired OTP.'));
      }
      final token = data['sessionToken']?.toString();
      if (token != null && token.isNotEmpty) setSessionToken(token);
      final u = data['user'] is Map<String, dynamic> ? data['user'] as Map<String, dynamic> : <String, dynamic>{};
      return ActionResult(
        ok: true,
        data: UserSession(
          id: u['id']?.toString() ?? '',
          username: u['username']?.toString() ?? cleanEmail,
          name: u['name']?.toString() ?? '',
          phone: u['phone']?.toString() ?? '',
          role: parseRole(u['role']?.toString()),
          tournamentName: u['tournamentName']?.toString() ?? '',
          assignedMatch: u['assignedMatch']?.toString() ?? '',
          hasDualRole: u['hasDualRole'] == true,
        ),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<String>> resendEmailVerificationOtp(String email) async {
    final cleanEmail = email.trim().toLowerCase();
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/verify-email'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({'email': cleanEmail, 'resend': true}),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode >= 300 || data is! Map<String, dynamic> || data['success'] != true) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not resend OTP.'));
      }
      return ActionResult(
        ok: true,
        data: data['message']?.toString() ?? 'A fresh 6-digit OTP has been sent.',
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> requestPasswordOtp(String email, {String purpose = 'reset'}) async {
    final clean = email.trim().toLowerCase();
    if (!clean.contains('@') || !clean.contains('.')) {
      return const ActionResult(ok: false, error: 'Please enter a valid Email ID. OTP is sent to Email only.');
    }
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/otp'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({
              'action': 'request',
              'purpose': purpose,
              'identifier': clean,
              'email': clean,
            }),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode < 300 && data['success'] == true) {
        return const ActionResult(ok: true, data: true);
      }
      return ActionResult(ok: false, error: _apiError(res, 'Could not send OTP.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<UserSession>> verifyEmailOtpLogin({
    required String email,
    required String code,
  }) async {
    final clean = email.trim().toLowerCase();
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/otp'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({
              'action': 'verify',
              'purpose': 'login',
              'identifier': clean,
              'otp': code.trim(),
            }),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode < 300 && data['success'] == true && data['user'] is Map) {
        final token = data['sessionToken']?.toString();
        if (token == null || token.isEmpty) {
          return const ActionResult(ok: false, error: 'Server did not return a valid session.');
        }
        setSessionToken(token);
        final u = data['user'] as Map<String, dynamic>;
        return ActionResult(
          ok: true,
          data: UserSession(
            id: u['id']?.toString() ?? '',
            username: u['loginId']?.toString() ?? clean,
            name: u['name']?.toString() ?? 'User',
            phone: u['phone']?.toString() ?? '',
            role: parseRole(u['role']?.toString()),
            tournamentName: u['tournamentName']?.toString() ?? '',
            assignedMatch: u['assignedMatch']?.toString() ?? '',
          ),
        );
      }
      return ActionResult(ok: false, error: _apiError(res, 'Invalid or expired OTP.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> verifyResetOtp({
    required String identifier,
    required String code,
    required String newPassword,
  }) async {
    final clean = identifier.trim().toLowerCase();
    if (newPassword.trim().length < 8) {
      return const ActionResult(ok: false, error: 'New password must be at least 8 characters.');
    }
    try {
      final res = await _httpClient
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/otp'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({
              'action': 'reset',
              'purpose': 'reset',
              'identifier': clean,
              'otp': code.trim(),
              'newPassword': newPassword,
            }),
          )
          .timeout(_requestTimeout);
      final data = jsonDecode(res.body);
      if (res.statusCode < 300 && data['success'] == true) {
        return const ActionResult(ok: true, data: true);
      }
      return ActionResult(ok: false, error: _apiError(res, 'Password reset failed.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> changePassword({
    required String username,
    required String currentPassword,
    required String newPassword,
  }) async {
    if (newPassword.trim().length < 8) {
      return const ActionResult(ok: false, error: 'New password must be at least 8 characters.');
    }
    try {
      final res = await _apiPost('/api/accounts/profile', {
        'action': 'change_password',
        'currentPassword': currentPassword,
        'newPassword': newPassword,
      });
      if (res.statusCode < 300) return const ActionResult(ok: true, data: true);
      return ActionResult(ok: false, error: _apiError(res, 'Could not update password.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  /// Returns:
  /// - `unauthorized`: true only when server explicitly returned 401/403 (token expired/disabled)
  /// - `session`: updated UserSession on HTTP 200
  /// - both false/null on temporary network/5xx errors so users stay logged in offline!
  Future<({UserSession? session, bool unauthorized})> syncSession(UserSession current) async {
    final token = _sessionToken;
    if (token == null || token.isEmpty) {
      return (session: null, unauthorized: true);
    }
    try {
      final res = await _apiGet('/api/auth/session');
      if (res.statusCode == 401 || res.statusCode == 403) {
        setSessionToken(null);
        return (session: null, unauthorized: true);
      }
      if (res.statusCode != 200) {
        return (session: null, unauthorized: false);
      }
      final data = jsonDecode(res.body);
      if (data is! Map<String, dynamic> || data['success'] == false) {
        return (session: null, unauthorized: false);
      }
      final refreshed = data['sessionToken']?.toString().trim() ?? '';
      if (refreshed.isNotEmpty) {
        setSessionToken(refreshed);
      }
      final u = data['user'] is Map<String, dynamic> ? data['user'] as Map<String, dynamic> : data;
      final fresh = current.copyWith(
        name: u['name']?.toString() ?? current.name,
        phone: u['phone']?.toString() ?? current.phone,
        role: parseRole(u['role']?.toString()),
        tournamentName: (u['tournamentName'] ?? u['tournament_name'])?.toString() ?? current.tournamentName,
        assignedMatch: (u['assignedMatch'] ?? u['assigned_match'])?.toString() ?? current.assignedMatch,
        avatarUrl: (u['avatarUrl'] ?? u['avatar_url'])?.toString() ?? current.avatarUrl,
      );
      return (session: fresh, unauthorized: false);
    } catch (_) {
      // Transient network error / timeout: NEVER wipe the user's saved session!
      return (session: null, unauthorized: false);
    }
  }

  Future<void> logout() async {
    try {
      await http.delete(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/session'),
        headers: apiHeaders,
      );
    } catch (_) {
      // Local session is still cleared even if the network is unavailable.
    } finally {
      setSessionToken(null);
    }
  }

  Future<ActionResult<bool>> updateProfile({
    required String username,
    required String name,
    required String phone,
    String? avatarUrl,
  }) async {
    try {
      final body = <String, dynamic>{
        if (name.trim().isNotEmpty) 'name': name.trim(),
        if (phone.trim().isNotEmpty) 'phone': phone.trim(),
        if (avatarUrl != null && avatarUrl.isNotEmpty) 'avatarUrl': avatarUrl,
      };
      if (body.isEmpty) {
        return const ActionResult(ok: false, error: 'No profile changes supplied.');
      }
      final res = await _apiPatch('/api/accounts/profile', body);
      if (res.statusCode < 300) return const ActionResult(ok: true, data: true);
      return ActionResult(ok: false, error: _apiError(res, 'Could not update profile.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<String>> uploadImage({
    required String fileName,
    required String base64Data,
    String folder = 'profiles',
  }) async {
    try {
      final res = await _apiPost('/api/storage/upload', {
        'fileName': fileName,
        'mimeType': 'image/jpeg',
        'folder': folder,
        'base64Data': base64Data,
      });
      final body = jsonDecode(res.body);
      if (res.statusCode == 200 && body['success'] == true && body['url'] != null) {
        return ActionResult(ok: true, data: body['url'].toString());
      }
      return ActionResult(ok: false, error: _apiError(res, 'Upload failed.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Upload failed. Please try again.');
    }
  }

  // ==================== TOURNAMENTS ====================

  Future<List<TournamentModel>> fetchTournaments({
    bool includeDrafts = true,
    bool includeArchived = false,
    bool forceRefresh = true,
  }) async {
    final cacheKey = '${_sessionToken ?? ''}|$includeDrafts|$includeArchived';
    if (!forceRefresh &&
        _tournamentsCache != null &&
        _tournamentsCacheKey == cacheKey &&
        _isFresh(_tournamentsCacheAt, const Duration(seconds: 25))) {
      return _tournamentsCache!;
    }
    // Signed-in users read through the authorized API so organizers always see
    // their owned drafts/paused/archived records and admins see everything.
    final token = _sessionToken;
    if (token != null && token.isNotEmpty) {
      try {
        final res = await _apiGet(
          '/api/tournaments/manage?includeArchived=${includeArchived ? 'true' : 'false'}',
        );
        if (res.statusCode == 200) {
          final decoded = jsonDecode(res.body);
          final data = decoded is Map<String, dynamic> ? decoded['data'] : null;
          if (data is List) {
            final parsed = data
                .whereType<Map<String, dynamic>>()
                .map(TournamentModel.fromJson)
                .toList();
            _tournamentsCache = parsed;
            _tournamentsCacheKey = cacheKey;
            _tournamentsCacheAt = DateTime.now();
            return parsed;
          }
        }
      } catch (_) {}
    }
    if (!SupabaseConfig.isConfigured) return [];
    try {
      final filter = includeDrafts ? '' : '&status=neq.draft';
      final archived = includeArchived ? '' : '&archived_at=is.null';
      final res = await _publicGet(
        '${SupabaseConfig.url}/rest/v1/tournaments?select=*$archived&order=created_at.desc$filter',
      );
      if (res.statusCode != 200) return [];
      final list = jsonDecode(res.body);
      if (list is! List) return [];
      final parsed = list.map((e) => TournamentModel.fromJson(e as Map<String, dynamic>)).toList();
      _tournamentsCache = parsed;
      _tournamentsCacheKey = cacheKey;
      _tournamentsCacheAt = DateTime.now();
      return parsed;
    } catch (_) {
      return _tournamentsCache ?? [];
    }
  }

  Future<ActionResult<bool>> createTournament({
    required String name,
    required String venueName,
    required String contactNumber,
    required int overs,
    required String ballType,
    required String matchType,
    required int entryFee,
    required int prizeFirst,
    required int prizeSecond,
    required int teamLimit,
    required String startDate,
    required String endDate,
    required String organizerUpiId,
    required bool allowReEntry,
    required bool allowMultiTeamPlayer,
    required int maxOversPerBowler,
    required bool lastManBatting,
    required bool superOverOnTie,
    required List<String> rulesEn,
    required List<String> rulesHi,
    String format = 'knockout',
    String trophyDetails = '',
    String? organizerId,
    bool isAdmin = false,
    String? bannerUrl,
    String? logoUrl,
    String? ownerAccountId,
  }) async {
    try {
      final cleanSlug =
          '${name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-').replaceAll(RegExp(r'^-|-$'), '')}-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}';
      final today = DateTime.now().toIso8601String().split('T').first;
      final normalizedBall = ballType == 'leather' ? 'leather_ball' : ballType;
      final normalizedMatchType = overs == 10 ? 'T10' : (overs == 20 ? 'T20' : 'CUSTOM');
      final res = await _apiPost('/api/tournaments/manage', {
        'action': 'create',
        'payload': {
          'name': name.trim(),
          'slug': cleanSlug,
          'venue_name': venueName.trim(),
          'start_date': startDate.isEmpty ? today : startDate,
          'end_date': endDate.isEmpty ? today : endDate,
          'registration_start_date': today,
          'registration_end_date': startDate.isEmpty ? today : startDate,
          'entry_fee': entryFee,
          'prize_first': prizeFirst,
          'prize_second': prizeSecond,
          'prize_third': 0,
          'format': format,
          'match_type': normalizedMatchType,
          'overs': overs,
          'ball_type': normalizedBall,
          'team_limit': teamLimit,
          if (bannerUrl != null && bannerUrl.isNotEmpty) 'banner_url': bannerUrl,
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl,
          'rules': rulesEn,
          'prize_details': {
            'first_prize': prizeFirst,
            'second_prize': prizeSecond,
            'winner_trophy': trophyDetails.trim(),
            'trophy_details': trophyDetails.trim(),
            'organizer_upi_id': organizerUpiId.trim(),
            'allow_team_reentry': allowReEntry,
            'allow_multi_team_player': allowMultiTeamPlayer,
            'max_overs_per_bowler': maxOversPerBowler,
            'last_man_batting': lastManBatting,
            'super_over_on_tie': superOverOnTie,
            'rules_hindi': rulesHi,
          },
          'description': '${name.trim()} at ${venueName.trim()}',
          'contact_number': contactNumber.trim(),
          'status': isAdmin ? 'registration_open' : 'draft',
          'registered_teams_count': 0,
          if (isAdmin && ownerAccountId != null && ownerAccountId.isNotEmpty)
            'owner_account_id': ownerAccountId,
        },
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not create tournament.'));
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> updateTournament(String id, Map<String, dynamic> patch) async {
    try {
      final res = await _apiPost('/api/tournaments/manage', {
        'action': 'update',
        'id': id,
        'patch': patch,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> setTournamentStatus(String id, String status) async {
    try {
      final res = await _apiPost('/api/tournaments/manage', {
        'action': 'status',
        'id': id,
        'status': status,
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not update tournament status.'));
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> deleteTournament(String id) async {
    try {
      final res = await _apiPost('/api/tournaments/manage', {'action': 'delete', 'id': id});
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> permanentDeleteTournament(String id) async {
    try {
      final res = await _apiPost('/api/tournaments/manage', {'action': 'delete_permanent', 'id': id});
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not permanently delete tournament.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> restoreTournament(String id) async {
    try {
      final res = await _apiPost('/api/tournaments/manage', {'action': 'restore', 'id': id});
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> assignTournamentOwner(
    String tournamentId,
    String ownerAccountId,
  ) async {
    try {
      final res = await _apiPost('/api/tournaments/manage', {
        'action': 'assign_owner',
        'id': tournamentId,
        'owner_account_id': ownerAccountId,
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not assign tournament owner.'));
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<Map<String, dynamic>>> fetchPlayerLifetime(String playerId) async {
    try {
      final res = await _apiGet('/api/players/manage?id=${Uri.encodeQueryComponent(playerId)}');
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not load player lifetime record.'));
      }
      final decoded = jsonDecode(res.body);
      final data = decoded is Map<String, dynamic> ? decoded['data'] : null;
      if (data is! Map<String, dynamic>) {
        return const ActionResult(ok: false, error: 'Player record unavailable.');
      }
      return ActionResult(ok: true, data: data);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> managePlayer(
    String action,
    String playerId, {
    Map<String, dynamic> extra = const {},
  }) async {
    try {
      final res = await _apiPost('/api/players/manage', {
        'action': action,
        'id': playerId,
        ...extra,
      });
      if (res.statusCode >= 300) {
        String message = 'Could not update player.';
        try {
          final decoded = jsonDecode(res.body);
          if (decoded is Map<String, dynamic>) {
            message = decoded['error']?.toString() ?? message;
          }
        } catch (_) {}
        return ActionResult(ok: false, error: message);
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> deleteMatch(String id) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'matches',
        'action': 'delete',
        'id': id,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> permanentDeleteMatch(String id) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'matches',
        'action': 'delete_permanent',
        'id': id,
      });
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not permanently delete match.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  // ==================== REGISTRATIONS ====================

  Future<List<RegistrationModel>> fetchRegistrations() async {
    if (!SupabaseConfig.isConfigured) return [];
    if (_sessionToken != null && _sessionToken!.isNotEmpty) {
      try {
        final res = await _apiPost('/api/entities/manage', {
          'entity': 'tournament_registrations',
          'action': 'list',
        });
        if (res.statusCode == 200) {
          final decoded = jsonDecode(res.body);
          final list = decoded is Map<String, dynamic> ? decoded['data'] : null;
          if (list is List) {
            return list
                .whereType<Map<String, dynamic>>()
                .map(RegistrationModel.fromJson)
                .toList();
          }
        }
      } catch (_) {}
    }
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/public/tournament-registrations'),
      );
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body);
        final list = decoded is Map<String, dynamic> ? decoded['data'] : null;
        if (list is List) {
          return list
              .whereType<Map<String, dynamic>>()
              .map(RegistrationModel.fromJson)
              .toList();
        }
      }
    } catch (_) {}
    return [];
  }

  Future<ActionResult<bool>> registerTeam({
    required String tournamentId,
    required String teamName,
    required String captainName,
    required String captainPhone,
    required String cityVillage,
    required String utrNumber,
    required int amountPaid,
    String paymentMethod = 'upi',
    String? logoUrl,
    List<Map<String, dynamic>> squad = const [],
  }) async {
    try {
      final normTeam = teamName.trim().toUpperCase();
      final normCaptain = captainName.trim().toUpperCase();
      final normCity = cityVillage.trim().toUpperCase();
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'tournament_registrations',
        'action': 'create',
        'payload': {
          'tournament_id': tournamentId,
          'team_name': normTeam,
          'captain_name': normCaptain,
          'captain_phone': captainPhone.trim(),
          'city_village': normCity,
          'utr_number': utrNumber.trim(),
          'payment_method': paymentMethod,
          'amount_paid': amountPaid,
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl,
          'status': 'pending',
          'payment_status': 'pending',
          if (squad.isNotEmpty) 'squad': squad,
        },
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not register team.'));
      }
      final squadFailures = await syncSquadPlayersToDb(squad, normCity);
      if (squadFailures > 0) {
        debugPrint('[registration] $squadFailures squad player(s) failed to sync; team registration was saved.');
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<int> syncSquadPlayersToDb(List<Map<String, dynamic>> squad, String city) async {
    var failures = 0;
    final seenInBatch = <String>{};
    final normCity = city.trim().isEmpty ? 'LOCAL' : city.trim().toUpperCase();
    for (final p in squad) {
      final rawName = p['name']?.toString().trim() ?? '';
      if (rawName.isEmpty) continue;
      final name = rawName.toUpperCase();
      p['name'] = name;
      // CRITICAL: Skip players already linked to a DB player row so repeated
      // squad edits / Playing XI toggles NEVER create duplicate player records!
      final existingId = (p['player_id'] ?? p['id'])?.toString().trim() ?? '';
      if (existingId.isNotEmpty || p['synced_to_db'] == true) continue;
      if (seenInBatch.contains(name)) continue;
      seenInBatch.add(name);
      final photo = p['photo_url']?.toString();
      try {
        final baseSlug = name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-').replaceAll(RegExp(r'^-|-$'), '');
        final slug = '${baseSlug.isEmpty ? 'player' : baseSlug}-${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}';
        final res = await _apiPost('/api/entities/manage', {
          'entity': 'players',
          'action': 'create',
          'payload': {
            'full_name': name,
            'slug': slug,
            if (photo != null && photo.isNotEmpty) 'profile_photo_url': photo,
            'city': normCity,
          },
        });
        if (res.statusCode >= 300) {
          failures += 1;
          debugPrint('[squad-sync] player "$name" could not be saved: HTTP ${res.statusCode}');
        } else {
          p['synced_to_db'] = true;
          try {
            final decoded = jsonDecode(res.body);
            final data = decoded is Map ? decoded['data'] : null;
            final created = data is List && data.isNotEmpty ? data.first : data;
            final newId = created is Map ? created['id']?.toString() : null;
            if (newId != null && newId.isNotEmpty) {
              p['player_id'] = newId;
            }
          } catch (_) {}
        }
      } catch (e) {
        failures += 1;
        debugPrint('[squad-sync] player "$name" sync error: $e');
      }
    }
    return failures;
  }

  Future<bool> updateRegistrationTeamAndSquad({
    required String id,
    required String teamName,
    required String cityVillage,
    String? logoUrl,
    required List<Map<String, dynamic>> squad,
  }) async {
    try {
      final normTeam = teamName.trim().toUpperCase();
      final normCity = cityVillage.trim().toUpperCase();
      // Normalize names and sync only genuinely new players first so player_id
      // is persisted back into tournament_registrations.squad (preventing duplicates).
      for (final p in squad) {
        final n = p['name']?.toString().trim() ?? '';
        if (n.isNotEmpty) p['name'] = n.toUpperCase();
      }
      final failures = await syncSquadPlayersToDb(squad, normCity);
      if (failures > 0) {
        debugPrint('[registration] $failures new squad player(s) failed to sync before update.');
      }
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'tournament_registrations',
        'action': 'update',
        'id': id,
        'payload': {
          'team_name': normTeam,
          'city_village': normCity,
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl,
          'squad': squad,
        },
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> updateRegistrationStatus(String id, String status) async {
    return updateRegistration(id, {'status': status});
  }

  Future<bool> updateRegistration(String id, Map<String, dynamic> patch) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'tournament_registrations',
        'action': 'update',
        'id': id,
        'payload': patch,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> deleteRegistration(String id) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'tournament_registrations',
        'action': 'delete',
        'id': id,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> permanentDeleteRegistration(String id) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'tournament_registrations',
        'action': 'delete_permanent',
        'id': id,
      });
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not permanently delete registration.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  // ==================== MATCHES & LIVE SCORING ====================

  Future<List<MatchModel>> fetchMatches({bool forceRefresh = true}) async {
    if (!SupabaseConfig.isConfigured) return [];
    if (!forceRefresh &&
        _matchesCache != null &&
        _isFresh(_matchesCacheAt, const Duration(seconds: 10))) {
      return _matchesCache!;
    }
    try {
      final results = await Future.wait([
        _publicGet('${SupabaseConfig.url}/rest/v1/matches?select=*&archived_at=is.null&order=created_at.desc'),
        _publicGet('${SupabaseConfig.url}/rest/v1/teams?select=id,name'),
        _publicGet('${SupabaseConfig.url}/rest/v1/match_score_snapshots?select=*'),
      ]);
      if (results[0].statusCode != 200) return _matchesCache ?? [];
      final mList = jsonDecode(results[0].body) as List<dynamic>;
      final tList = results[1].statusCode == 200 ? jsonDecode(results[1].body) as List<dynamic> : <dynamic>[];
      final sList = results[2].statusCode == 200 ? jsonDecode(results[2].body) as List<dynamic> : <dynamic>[];

      final teamNames = <String, String>{};
      for (final t in tList) {
        if (t is Map<String, dynamic>) {
          teamNames[t['id'].toString()] = t['name'].toString();
        }
      }
      final snapshots = <String, Map<String, dynamic>>{};
      for (final s in sList) {
        if (s is Map<String, dynamic>) {
          snapshots[s['match_id'].toString()] = s;
        }
      }

      final parsed = mList
          .whereType<Map<String, dynamic>>()
          .map((m) => MatchModel.fromJson(
                m,
                teamNames: teamNames,
                snapshot: snapshots[m['id'].toString()],
              ))
          .toList();
      _matchesCache = parsed;
      _matchesCacheAt = DateTime.now();
      return parsed;
    } catch (_) {
      return _matchesCache ?? [];
    }
  }

  Future<MatchModel?> fetchSingleMatchSnapshot(MatchModel current) async {
    if (!SupabaseConfig.isConfigured) return null;
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_score_snapshots?match_id=eq.${Uri.encodeComponent(current.id)}&select=snapshot&limit=1'),
        headers: {..._publicHeaders, 'Cache-Control': 'no-cache, no-store', 'Pragma': 'no-cache'},
      );
      if (res.statusCode != 200) return null;
      final list = jsonDecode(res.body);
      if (list is! List || list.isEmpty) return null;
      final row = list.first as Map<String, dynamic>;
      final snap = row['snapshot'] is Map<String, dynamic>
          ? row['snapshot'] as Map<String, dynamic>
          : (row['state'] is Map<String, dynamic> ? row['state'] as Map<String, dynamic> : const <String, dynamic>{});
      final strikerObj = snap['current_striker'];
      final nonStrikerObj = snap['current_non_striker'];
      final bowlerObj = snap['current_bowler'];
      int parseNum(dynamic v, int fb) => v is num ? v.toInt() : (int.tryParse(v?.toString() ?? '') ?? fb);
      final snapStatus = snap['status']?.toString();
      final snapMargin = snap['result_text']?.toString() ?? snap['win_margin']?.toString();
      final snapOvers = parseNum(snap['max_overs'], current.overs);
      return MatchModel(
        id: current.id,
        tournamentId: current.tournamentId,
        roundName: current.roundName,
        matchType: current.matchType,
        venue: current.venue,
        overs: snapOvers > 0 ? snapOvers : current.overs,
        status: (snapStatus != null && snapStatus.isNotEmpty) ? snapStatus : current.status,
        scorerId: current.scorerId,
        teamAId: current.teamAId,
        teamBId: current.teamBId,
        teamAName: current.teamAName,
        teamBName: current.teamBName,
        tossWinnerTeamId: current.tossWinnerTeamId,
        tossDecision: current.tossDecision,
        tossRecordedBy: current.tossRecordedBy,
        tossRecordedAt: current.tossRecordedAt,
        youtubeLiveUrl: current.youtubeLiveUrl,
        runs: parseNum(snap['total_runs'] ?? snap['runs'], current.runs),
        wickets: parseNum(snap['total_wickets'] ?? snap['wickets'], current.wickets),
        balls: parseNum(snap['legal_balls'] ?? snap['balls'], current.balls),
        strikerName: (strikerObj is Map ? strikerObj['player_name'] : snap['striker'])?.toString() ?? current.strikerName,
        nonStrikerName: (nonStrikerObj is Map ? nonStrikerObj['player_name'] : snap['non_striker'])?.toString() ?? current.nonStrikerName,
        bowlerName: (bowlerObj is Map ? bowlerObj['player_name'] : snap['bowler'])?.toString() ?? current.bowlerName,
        winMargin: (snapMargin != null && snapMargin.isNotEmpty) ? snapMargin : current.winMargin,
        matchDate: current.matchDate,
      );
    } catch (_) {
      return null;
    }
  }

  Future<Map<String, dynamic>?> fetchRawScoreSnapshot(String matchId) async {
    if (!SupabaseConfig.isConfigured) return null;
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_score_snapshots?match_id=eq.${Uri.encodeComponent(matchId)}&select=snapshot&limit=1'),
        headers: {..._publicHeaders, 'Cache-Control': 'no-cache, no-store', 'Pragma': 'no-cache'},
      );
      if (res.statusCode != 200) return null;
      final list = jsonDecode(res.body);
      if (list is! List || list.isEmpty) return null;
      final row = list.first as Map<String, dynamic>;
      return row['snapshot'] is Map<String, dynamic>
          ? row['snapshot'] as Map<String, dynamic>
          : (row['state'] is Map<String, dynamic> ? row['state'] as Map<String, dynamic> : null);
    } catch (_) {
      return null;
    }
  }

  Future<String?> _resolveOrCreateTeamId(String teamName) async {
    final clean = teamName.trim();
    if (clean.isEmpty) return null;
    if (SupabaseConfig.isConfigured) {
      try {
        final found = await http.get(
          Uri.parse('${SupabaseConfig.url}/rest/v1/teams?name=ilike.${Uri.encodeComponent(clean)}&select=id&limit=1'),
          headers: _publicHeaders,
        );
        if (found.statusCode == 200) {
          final list = jsonDecode(found.body);
          if (list is List && list.isNotEmpty) return list.first['id']?.toString();
        }
      } catch (_) {}
    }
    try {
      final short = clean.replaceAll(RegExp(r'[^a-zA-Z0-9\s]'), '').split(RegExp(r'\s+')).where((w) => w.isNotEmpty).map((w) => w[0]).join().toUpperCase();
      final slug = '${clean.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-')}-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}';
      final created = await _apiPost('/api/entities/manage', {
        'entity': 'teams',
        'action': 'create',
        'payload': {
          'name': clean,
          'short_name': short.isEmpty ? 'TM' : short.substring(0, short.length > 4 ? 4 : short.length),
          'slug': slug,
          'city': 'Local Ground',
        },
      });
      if (created.statusCode < 300) {
        final rows = jsonDecode(created.body);
        final data = rows is Map<String, dynamic> ? rows['data'] : null;
        if (data is Map<String, dynamic>) return data['id']?.toString();
      }
    } catch (_) {}
    return null;
  }

  Future<ActionResult<bool>> createMatch({
    required String tournamentId,
    required String teamA,
    required String teamB,
    required String venue,
    required int overs,
    int? matchNumber,
    String? matchType,
    String? roundName,
    String? youtubeStreamUrl,
    String? scorerId,
    DateTime? matchDate,
  }) async {
    if (tournamentId.trim().isEmpty) {
      return const ActionResult(ok: false, error: 'Create or select a tournament first.');
    }
    try {
      var nextMatchNumber = matchNumber ?? 1;
      if (matchNumber == null && SupabaseConfig.isConfigured) {
        try {
          final existingRes = await http.get(
            Uri.parse('${SupabaseConfig.url}/rest/v1/matches?tournament_id=eq.${Uri.encodeComponent(tournamentId)}&select=match_number&order=match_number.desc&limit=1'),
            headers: _publicHeaders,
          );
          if (existingRes.statusCode == 200) {
            final rows = jsonDecode(existingRes.body);
            if (rows is List && rows.isNotEmpty) {
              final prev = int.tryParse(rows.first['match_number']?.toString() ?? '0') ?? 0;
              nextMatchNumber = prev + 1;
            }
          }
        } catch (_) {}
      }

      String? cleanYt;
      final rawYt = youtubeStreamUrl?.trim() ?? '';
      if (rawYt.isNotEmpty) {
        if (rawYt.startsWith('//')) {
          cleanYt = 'https:$rawYt';
        } else if (!rawYt.startsWith('http://') && !rawYt.startsWith('https://')) {
          cleanYt = 'https://$rawYt';
        } else {
          cleanYt = rawYt;
        }
      }

      final teamIds = await Future.wait([
        _resolveOrCreateTeamId(teamA),
        _resolveOrCreateTeamId(teamB),
      ]);
      final normalizedType = overs == 10 ? 'T10' : (overs == 20 ? 'T20' : 'CUSTOM');
      final cleanRound = (roundName ?? '').trim();
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'matches',
        'action': 'create',
        'payload': {
          'tournament_id': tournamentId,
          'match_number': nextMatchNumber,
          if (teamIds[0] != null) 'team_a_id': teamIds[0],
          if (teamIds[1] != null) 'team_b_id': teamIds[1],
          'round_name': cleanRound.isNotEmpty ? cleanRound : '${teamA.trim()} vs ${teamB.trim()}',
          'match_type': matchType ?? normalizedType,
          'ball_type': 'green_tennis',
          'venue': venue.trim().isEmpty ? 'Cricket Ground' : venue.trim(),
          'overs': overs,
          'status': 'scheduled',
          if (scorerId != null && scorerId.trim().isNotEmpty) 'scorer_id': scorerId.trim(),
          'match_date': (matchDate ?? DateTime.now()).toIso8601String(),
          if (cleanYt != null) ...{
            'youtube_stream_url': cleanYt,
            'youtube_live_url': cleanYt,
          },
        },
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not create match.'));
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> updateMatch(String id, Map<String, dynamic> patch) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'matches',
        'action': 'update',
        'id': id,
        'payload': patch,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  /// Records the result of a physical, manual toss. A saved toss is required
  /// before scoring; corrections require a reason and are audited server-side.
  Future<bool> recordMatchToss({
    required String matchId,
    required String tossWinnerTeamId,
    required String tossDecision,
    required String recordedBy,
    String? previousWinnerTeamId,
    String? previousDecision,
    String? correctionReason,
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'record_toss',
        'matchId': matchId,
        'winnerTeamId': tossWinnerTeamId,
        'decision': tossDecision,
        if (correctionReason != null && correctionReason.trim().isNotEmpty)
          'reason': correctionReason.trim(),
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> completeMatch({
    required String matchId,
    required String winnerTeamName,
    required String winMargin,
    int winnerRuns = 0,
    int loserRuns = 0,
    double winnerOversDecimal = 0,
    double loserOversDecimal = 0,
    List<Map<String, dynamic>> playerUpdates = const [],
    String resultType = 'win',
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'complete_match',
        'matchId': matchId,
        'resultType': resultType,
        'winnerTeamName': winnerTeamName,
        'winMargin': winMargin,
        'winnerRuns': winnerRuns,
        'loserRuns': loserRuns,
        'winnerOversDecimal': winnerOversDecimal,
        'loserOversDecimal': loserOversDecimal,
        'playerUpdates': playerUpdates,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> recordWalkover({
    required String matchId,
    required String winnerTeamName,
    String reason = 'opponent withdrew',
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'record_walkover',
        'matchId': matchId,
        'winnerTeamName': winnerTeamName,
        'reason': reason,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  /// Legacy career-stat helpers are intentionally no-ops. Match completion now
  /// updates standings and career stats atomically through /api/scoring.
  Future<void> recordMatchPlayerStats({
    required String strikerName,
    String nonStrikerName = '',
    required String bowlerName,
    required int teamRuns,
    int nonStrikerRuns = 0,
    required int teamWickets,
  }) async {}

  Future<void> updateTeamResultStats({
    required String winnerName,
    required String loserName,
  }) async {}

  Future<Map<String, dynamic>> generateFixtures({
    required String tournamentId,
    required String mode,
    bool doubleRoundRobin = false,
    int groupsCount = 2,
    List<Map<String, dynamic>>? teams,
  }) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'matches',
        'action': 'generate_fixtures',
        'payload': {
          'tournamentId': tournamentId,
          'mode': mode,
          'doubleRoundRobin': doubleRoundRobin,
          'groupsCount': groupsCount,
          if (teams != null) 'teams': teams,
        },
      });
      final body = jsonDecode(res.body);
      if (res.statusCode >= 300 || body is! Map || body['success'] != true) {
        return {'ok': false, 'error': _apiError(res, 'Could not generate fixtures.')};
      }
      return {'ok': true, 'data': body['data']};
    } catch (_) {
      return {'ok': false, 'error': 'Network error. Please try again.'};
    }
  }

  Future<Map<String, dynamic>> savePlayingXI({
    required String matchId,
    required List<Map<String, dynamic>> players,
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'save_playing_xi',
        'matchId': matchId,
        'players': players,
      });
      final body = jsonDecode(res.body);
      if (res.statusCode >= 300 || body is! Map || body['success'] != true) {
        return {'ok': false, 'error': _apiError(res, 'Could not save Playing XI.')};
      }
      return {'ok': true, 'data': body['data']};
    } catch (_) {
      return {'ok': false, 'error': 'Network error. Please try again.'};
    }
  }

  Future<Map<String, dynamic>> nominateMotm({
    required String matchId,
    required String playerId,
    String? teamId,
    num? score,
    String? summary,
    Map<String, dynamic>? stats,
    List<Map<String, dynamic>>? shortlist,
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'nominate_motm',
        'matchId': matchId,
        'playerId': playerId,
        if (teamId != null && teamId.trim().isNotEmpty) 'teamId': teamId,
        if (score != null) 'score': score,
        if (summary != null) 'summary': summary,
        if (stats != null) 'stats': stats,
        if (shortlist != null) 'shortlist': shortlist,
      });
      final body = jsonDecode(res.body);
      if (res.statusCode >= 300 || body is! Map || body['success'] != true) {
        return {'ok': false, 'error': _apiError(res, 'Could not nominate Man of the Match.')};
      }
      return {'ok': true, 'data': body['data']};
    } catch (_) {
      return {'ok': false, 'error': 'Network error. Please try again.'};
    }
  }

  Future<Map<String, dynamic>> confirmMotm({
    required String matchId,
    required String playerId,
    String? teamId,
    String? summary,
    Map<String, dynamic>? stats,
    List<Map<String, dynamic>>? shortlist,
    String? reason,
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'confirm_motm',
        'matchId': matchId,
        'playerId': playerId,
        if (teamId != null && teamId.trim().isNotEmpty) 'teamId': teamId,
        if (summary != null) 'summary': summary,
        if (stats != null) 'stats': stats,
        if (shortlist != null) 'shortlist': shortlist,
        if (reason != null) 'reason': reason,
      });
      final body = jsonDecode(res.body);
      if (res.statusCode >= 300 || body is! Map || body['success'] != true) {
        return {'ok': false, 'error': _apiError(res, 'Could not confirm Man of the Match.')};
      }
      return {'ok': true, 'data': body['data']};
    } catch (_) {
      return {'ok': false, 'error': 'Network error. Please try again.'};
    }
  }

  Future<Map<String, dynamic>> computeSeriesAwards({
    required String matchId,
    required String tournamentId,
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'compute_series_awards',
        'matchId': matchId,
        'tournamentId': tournamentId,
      });
      final body = jsonDecode(res.body);
      if (res.statusCode >= 300 || body is! Map || body['success'] != true) {
        return {'ok': false, 'error': _apiError(res, 'Could not compute series awards.')};
      }
      return {'ok': true, 'data': body['data']};
    } catch (_) {
      return {'ok': false, 'error': 'Network error. Please try again.'};
    }
  }

  Future<Map<String, dynamic>> confirmSeriesAward({
    required String matchId,
    required String category,
    required String playerId,
    String? summary,
    Map<String, dynamic>? stats,
    List<Map<String, dynamic>>? shortlist,
    String? reason,
  }) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'confirm_series_award',
        'matchId': matchId,
        'category': category,
        'playerId': playerId,
        if (summary != null) 'summary': summary,
        if (stats != null) 'stats': stats,
        if (shortlist != null) 'shortlist': shortlist,
        if (reason != null) 'reason': reason,
      });
      final body = jsonDecode(res.body);
      if (res.statusCode >= 300 || body is! Map || body['success'] != true) {
        return {'ok': false, 'error': _apiError(res, 'Could not confirm series award.')};
      }
      return {'ok': true, 'data': body['data']};
    } catch (_) {
      return {'ok': false, 'error': 'Network error. Please try again.'};
    }
  }

  Future<bool> insertBallEvent({
    required String matchId,
    required int innings,
    required int legalBalls,
    required int runsBat,
    required String extraType,
    required int extraRuns,
    required bool isWicket,
    required bool isLegal,
    required String commentary,
    String? idempotencyKey,
    String? strikerId,
    String? nonStrikerId,
    String? bowlerId,
    String? dismissalType,
    String? dismissedPlayerId,
    String? assistedByPlayerId,
  }) async {
    try {
      final key = (idempotencyKey != null && idempotencyKey.trim().isNotEmpty)
          ? idempotencyKey.trim()
          : '$matchId-$innings-$legalBalls-${DateTime.now().microsecondsSinceEpoch}';
      final res = await _apiPost('/api/scoring', {
        'action': 'record_event',
        'matchId': matchId,
        'event': {
          'innings': innings,
          'legal_balls': legalBalls,
          'runs_bat': runsBat,
          'extra_type': extraType,
          'extra_runs': extraRuns,
          'is_wicket': isWicket,
          'is_legal_delivery': isLegal,
          if (strikerId != null && strikerId.trim().isNotEmpty) 'striker_id': strikerId.trim(),
          if (nonStrikerId != null && nonStrikerId.trim().isNotEmpty) 'non_striker_id': nonStrikerId.trim(),
          if (bowlerId != null && bowlerId.trim().isNotEmpty) 'bowler_id': bowlerId.trim(),
          if (dismissalType != null && dismissalType.trim().isNotEmpty) 'dismissal_type': dismissalType.trim(),
          if (dismissedPlayerId != null && dismissedPlayerId.trim().isNotEmpty)
            'dismissed_player_id': dismissedPlayerId.trim(),
          if (assistedByPlayerId != null && assistedByPlayerId.trim().isNotEmpty)
            'assisted_by_player_id': assistedByPlayerId.trim(),
          'commentary': commentary,
          'idempotency_key': key,
        },
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> syncScoreSnapshot({
    required String matchId,
    required int runs,
    required int wickets,
    required int balls,
    required String striker,
    required String nonStriker,
    required String bowler,
    required List<String> recentBalls,
    String battingTeam = 'Team A',
    String bowlingTeam = 'Team B',
    String battingTeamId = '',
    String bowlingTeamId = '',
    String strikerId = '',
    String nonStrikerId = '',
    String bowlerId = '',
    int maxOvers = 10,
    int innings = 1,
    int? targetRuns,
    int strikerRuns = 0,
    int strikerBalls = 0,
    int strikerFours = 0,
    int strikerSixes = 0,
    int nonStrikerRuns = 0,
    int nonStrikerBalls = 0,
    int nonStrikerFours = 0,
    int nonStrikerSixes = 0,
    int bowlerRuns = 0,
    int bowlerWickets = 0,
    int bowlerBalls = 0,
    bool isFreeHit = false,
    int? partnershipRuns,
    int? partnershipBalls,
    int extrasTotal = 0,
    String lastWicket = '',
    List<Map<String, dynamic>> battingCard = const [],
    List<Map<String, dynamic>> bowlingCard = const [],
    Map<String, dynamic>? innings1Card,
    List<String> yetToBat = const [],
  }) async {
    try {
      final oversFormatted = '${balls ~/ 6}.${balls % 6}';
      final crr = balls > 0 ? double.parse(((runs / (balls / 6.0))).toStringAsFixed(2)) : 0.0;
      final runsNeeded = targetRuns != null ? (targetRuns - runs).clamp(0, 9999) : null;
      final ballsRemaining = ((maxOvers * 6) - balls).clamp(0, 9999);
      final rrr = (runsNeeded != null && ballsRemaining > 0)
          ? double.parse(((runsNeeded * 6.0) / ballsRemaining).toStringAsFixed(2))
          : 0.0;
      final payload = {
        'action': 'save_snapshot',
        'matchId': matchId,
        'snapshot': {
          'match_id': matchId,
          'current_innings': innings,
          'batting_team_id': battingTeamId,
          'batting_team_name': battingTeam,
          'bowling_team_id': bowlingTeamId,
          'bowling_team_name': bowlingTeam,
          'total_runs': runs,
          'total_wickets': wickets,
          'legal_balls': balls,
          'overs_formatted': oversFormatted,
          'max_overs': maxOvers,
          'current_run_rate': crr,
          'is_free_hit': isFreeHit,
          'extras_total': extrasTotal,
          if (lastWicket.isNotEmpty) 'last_wicket': lastWicket,
          'batting_card': battingCard,
          'bowling_card': bowlingCard,
          if (yetToBat.isNotEmpty) 'yet_to_bat': yetToBat,
          if (innings1Card != null) 'innings_1_card': innings1Card,
          if (targetRuns != null) ...{
            'target_runs': targetRuns,
            'runs_needed': runsNeeded,
            'balls_remaining': ballsRemaining,
            'required_run_rate': rrr,
          },
          'current_striker': {
            'player_id': strikerId,
            'player_name': striker,
            'runs': strikerRuns,
            'balls': strikerBalls,
            'fours': strikerFours,
            'sixes': strikerSixes,
            'strike_rate': strikerBalls > 0 ? double.parse(((strikerRuns * 100) / strikerBalls).toStringAsFixed(1)) : 0,
          },
          'current_non_striker': {
            'player_id': nonStrikerId,
            'player_name': nonStriker,
            'runs': nonStrikerRuns,
            'balls': nonStrikerBalls,
            'fours': nonStrikerFours,
            'sixes': nonStrikerSixes,
            'strike_rate': nonStrikerBalls > 0 ? double.parse(((nonStrikerRuns * 100) / nonStrikerBalls).toStringAsFixed(1)) : 0,
          },
          'current_bowler': {
            'player_id': bowlerId,
            'player_name': bowler,
            'overs_formatted': '${bowlerBalls ~/ 6}.${bowlerBalls % 6}',
            'legal_balls': bowlerBalls,
            'maidens': 0,
            'runs_conceded': bowlerRuns,
            'wickets': bowlerWickets,
            'economy': bowlerBalls > 0 ? double.parse(((bowlerRuns * 6) / bowlerBalls).toStringAsFixed(2)) : crr,
          },
          'partnership': {
            'runs': partnershipRuns ?? (strikerRuns + nonStrikerRuns),
            'balls': partnershipBalls ?? (strikerBalls + nonStrikerBalls),
          },
          'recent_balls': recentBalls.reversed.toList(),
          'recent_balls_order': 'asc',
          'status': 'in_progress',
          'last_updated': DateTime.now().toIso8601String(),
        },
      };

      const retryDelays = [Duration(milliseconds: 350), Duration(milliseconds: 850)];
      for (var attempt = 0; attempt <= retryDelays.length; attempt++) {
        try {
          final res = await _apiPost('/api/scoring', payload);
          if (res.statusCode < 300) return true;
          // Do not retry deterministic 4xx client errors (400/401/403/409).
          if (res.statusCode >= 400 && res.statusCode < 500) return false;
        } catch (_) {
          // Transient network error — retry if attempts remain.
        }
        if (attempt < retryDelays.length) {
          await Future<void>.delayed(retryDelays[attempt]);
        }
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  // ==================== TEAMS, PLAYERS & ACCOUNTS ====================

  Future<List<TeamModel>> fetchTeams({bool forceRefresh = true}) async {
    if (!forceRefresh &&
        _teamsCache != null &&
        _isFresh(_teamsCacheAt, const Duration(seconds: 25))) {
      return _teamsCache!;
    }
    if (SupabaseConfig.isConfigured) {
      try {
        final res = await _publicGet(
          '${SupabaseConfig.url}/rest/v1/teams?select=id,name,short_name,slug,logo_url,city,district,captain_id,manager_id,matches_played,matches_won,matches_lost,matches_tied,archived_at,created_at,updated_at&archived_at=is.null&order=matches_won.desc',
        );
        if (res.statusCode == 200) {
          final list = jsonDecode(res.body);
          if (list is List) {
            final parsed = list.whereType<Map<String, dynamic>>().map(TeamModel.fromJson).toList();
            _teamsCache = parsed;
            _teamsCacheAt = DateTime.now();
            return parsed;
          }
        }
      } catch (_) {}
    }
    return _teamsCache ?? [];
  }

  Future<ActionResult<bool>> createTeam({
    required String name,
    String shortName = '',
    String city = '',
    String? logoUrl,
  }) async {
    final trimmed = name.trim();
    if (trimmed.isEmpty) {
      return const ActionResult(ok: false, error: 'Team name is required.');
    }
    final short = shortName.trim().isNotEmpty
        ? shortName.trim().toUpperCase()
        : trimmed.replaceAll(RegExp(r'[^a-zA-Z0-9\s]'), '').split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(3).map((w) => w[0].toUpperCase()).join();
    final slug = '${trimmed.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-').replaceAll(RegExp(r'^-|-$'), '')}-${DateTime.now().millisecondsSinceEpoch % 10000}';
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'teams',
        'action': 'create',
        'payload': {
          'name': trimmed,
          'short_name': short,
          'slug': slug,
          if (city.trim().isNotEmpty) 'city': city.trim(),
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl,
        },
      });
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not add team.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error while adding team.');
    }
  }

  Future<ActionResult<bool>> updateTeam(String id, Map<String, dynamic> updates) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'teams',
        'action': 'update',
        'id': id,
        'payload': updates,
      });
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not update team.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error while updating team.');
    }
  }

  Future<bool> archiveTeam(String id) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'teams',
        'action': 'delete',
        'id': id,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> permanentDeleteTeam(String id) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'teams',
        'action': 'delete_permanent',
        'id': id,
      });
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not permanently delete team.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error while deleting team.');
    }
  }

  Future<List<PlayerModel>> fetchPlayers({
    bool includeArchived = false,
    bool forceRefresh = true,
  }) async {
    final cacheKey = '${_sessionToken ?? ''}|$includeArchived';
    if (!forceRefresh &&
        _playersCache != null &&
        _playersCacheKey == cacheKey &&
        _isFresh(_playersCacheAt, const Duration(seconds: 25))) {
      return _playersCache!;
    }
    final token = _sessionToken;
    if (token != null && token.isNotEmpty) {
      try {
        final res = await _apiGet(
          '/api/players/manage?includeArchived=${includeArchived ? 'true' : 'false'}',
        );
        if (res.statusCode == 200) {
          final decoded = jsonDecode(res.body);
          final data = decoded is Map<String, dynamic> ? decoded['data'] : null;
          if (data is List) {
            final parsed = data
                .whereType<Map<String, dynamic>>()
                .map(PlayerModel.fromJson)
                .toList();
            _playersCache = parsed;
            _playersCacheKey = cacheKey;
            _playersCacheAt = DateTime.now();
            return parsed;
          }
        }
      } catch (_) {}
    }
    if (!SupabaseConfig.isConfigured) return [];
    try {
      final archived = includeArchived ? '' : '&archived_at=is.null';
      final res = await _publicGet(
        '${SupabaseConfig.url}/rest/v1/players?select=id,full_name,slug,city,playing_role,batting_style,bowling_style,profile_photo_url,jersey_number,matches,innings,runs,highest_score,highest_score_not_out,batting_average,batting_strike_rate,fifties,hundreds,fours,sixes,wickets,overs_bowled,runs_conceded,bowling_average,bowling_economy,best_bowling_figures,catches,run_outs,stumpings,status,archived_at,merged_into_player_id,created_at,updated_at$archived&order=runs.desc',
      );
      if (res.statusCode != 200) return _playersCache ?? [];
      final list = jsonDecode(res.body);
      if (list is! List) return _playersCache ?? [];
      final parsed = list.whereType<Map<String, dynamic>>().map(PlayerModel.fromJson).toList();
      _playersCache = parsed;
      _playersCacheKey = cacheKey;
      _playersCacheAt = DateTime.now();
      return parsed;
    } catch (_) {
      return _playersCache ?? [];
    }
  }

  Future<ActionResult<bool>> createPlayer({
    required String fullName,
    String playingRole = 'All-Rounder',
    String battingStyle = 'Right-Handed',
    String bowlingStyle = 'Right-Arm Medium',
    String city = '',
    String phone = '',
    String status = 'active',
  }) async {
    final cleanName = fullName.trim().toUpperCase();
    if (cleanName.isEmpty) {
      return const ActionResult(ok: false, error: 'Player name is required.');
    }
    final slugBase = cleanName
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    final slug = '${slugBase.isEmpty ? 'player' : slugBase}-${DateTime.now().millisecondsSinceEpoch % 100000}';
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'players',
        'action': 'create',
        'payload': {
          'full_name': cleanName,
          'slug': slug,
          'playing_role': playingRole.trim().isEmpty ? 'All-Rounder' : playingRole.trim(),
          'batting_style': battingStyle.trim().isEmpty ? 'Right-Handed' : battingStyle.trim(),
          'bowling_style': bowlingStyle.trim().isEmpty ? 'Right-Arm Medium' : bowlingStyle.trim(),
          'city': city.trim().toUpperCase(),
          'phone': phone.trim(),
          'status': status.trim().isEmpty ? 'active' : status.trim(),
        },
      });
      final ok = res.statusCode < 300;
      return ActionResult(
        ok: ok,
        data: ok,
        error: ok ? null : _apiError(res, 'Could not create player.'),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> updatePlayer(String id, Map<String, dynamic> updates) async {
    try {
      final normalized = Map<String, dynamic>.from(updates);
      if (normalized['full_name'] is String) {
        normalized['full_name'] = (normalized['full_name'] as String).trim().toUpperCase();
      }
      if (normalized['city'] is String) {
        normalized['city'] = (normalized['city'] as String).trim().toUpperCase();
      }
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'players',
        'action': 'update',
        'id': id,
        'payload': normalized,
      });
      final ok = res.statusCode < 300;
      return ActionResult(
        ok: ok,
        data: ok,
        error: ok ? null : _apiError(res, 'Could not update player.'),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<List<ManagedAccountModel>> fetchManagedAccounts() async {
    for (var attempt = 0; attempt < 2; attempt++) {
      try {
        final res = await _apiGet('/api/accounts/manage');
        if (res.statusCode == 200) {
          final data = jsonDecode(res.body);
          final list = data is Map<String, dynamic> ? data['accounts'] : null;
          if (list is List) {
            return list.whereType<Map<String, dynamic>>().map(ManagedAccountModel.fromJson).toList();
          }
        }
      } catch (_) {}
      if (attempt == 0) {
        await Future<void>.delayed(const Duration(milliseconds: 400));
      }
    }
    return [];
  }

  Future<ActionResult<bool>> createManagedAccount({
    required String name,
    required String username,
    required String password,
    required String role,
    String phone = '',
    String tournamentName = 'CricketMitra',
    String assignedMatch = '',
  }) async {
    final cleanUsername = username.trim().toLowerCase();
    if (name.trim().isEmpty || cleanUsername.isEmpty || password.length < 8) {
      return const ActionResult(ok: false, error: 'Enter name, valid email/username & 8+ character password.');
    }
    try {
      final res = await _apiPost('/api/accounts/manage', {
        'action': 'create',
        'role': role.trim().toLowerCase(),
        'name': name.trim(),
        'username': cleanUsername,
        'password': password,
        'phone': phone.trim(),
        'tournamentName': tournamentName.trim().isEmpty ? 'CricketMitra' : tournamentName.trim(),
        'assignedMatch': assignedMatch.trim(),
      });
      final ok = res.statusCode < 300;
      return ActionResult(
        ok: ok,
        data: ok,
        error: ok ? null : _apiError(res, 'Could not create account.'),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> createScorerAccount({
    required String name,
    required String email,
    required String password,
    required String phone,
    required String tournamentName,
    required String assignedMatch,
  }) async {
    final cleanEmail = email.trim().toLowerCase();
    if (name.trim().isEmpty || !cleanEmail.contains('@') || password.trim().length < 8) {
      return const ActionResult(ok: false, error: 'Enter scorer name, valid email & 8+ character password.');
    }
    try {
      final res = await _apiPost('/api/accounts/manage', {
        'action': 'create',
        'role': 'scorer',
        'name': name.trim(),
        'username': cleanEmail,
        'password': password,
        'phone': phone.trim(),
        'tournamentName': tournamentName.trim(),
        'assignedMatch': assignedMatch.trim().isEmpty ? 'All Tournament Matches' : assignedMatch.trim(),
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not create scorer account.'));
      }
      return const ActionResult(ok: true, data: true);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<bool>> updateAccountDetails(String id, Map<String, dynamic> patch) async {
    try {
      final res = await _apiPost('/api/accounts/manage', {
        'action': 'update',
        'id': id,
        ...patch,
      });
      final ok = res.statusCode < 300;
      return ActionResult(
        ok: ok,
        data: ok,
        error: ok ? null : _apiError(res, 'Could not update account.'),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> updateAccount(String id, Map<String, dynamic> patch) async {
    try {
      final action = patch.length == 1 && patch.containsKey('role')
          ? 'role'
          : (patch.length == 1 && patch.containsKey('status') ? 'status' : 'update');
      final res = await _apiPost('/api/accounts/manage', {
        'action': action,
        'id': id,
        ...patch,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> resetAccountPassword(String id, String newPassword) async {
    if (newPassword.length < 8) {
      return const ActionResult(ok: false, error: 'Password must be at least 8 characters.');
    }
    try {
      final res = await _apiPost('/api/accounts/manage', {
        'action': 'reset_password',
        'id': id,
        'newPassword': newPassword,
      });
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not change password.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> deleteAccount(String id) async {
    try {
      final res = await _apiPost('/api/accounts/manage', {'action': 'delete', 'id': id});
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<ActionResult<bool>> permanentDeleteAccount(String id) async {
    try {
      final res = await _apiPost('/api/accounts/manage', {'action': 'delete_permanent', 'id': id});
      final ok = res.statusCode < 300;
      return ActionResult(ok: ok, data: ok, error: ok ? null : _apiError(res, 'Could not permanently delete account.'));
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<List<Map<String, dynamic>>> fetchLedgerEntries() async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'platform_settings',
        'action': 'get_setting',
        'key': 'organizer_ledger_expenses',
      });
      if (res.statusCode == 200) {
        final data = jsonDecode(res.body);
        final value = data is Map<String, dynamic> ? data['data'] : null;
        if (value is List) return value.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  Future<bool> saveLedgerEntries(List<Map<String, dynamic>> entries) async {
    try {
      final res = await _apiPost('/api/entities/manage', {
        'entity': 'platform_settings',
        'action': 'save_setting',
        'key': 'organizer_ledger_expenses',
        'value': entries,
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<List<Map<String, dynamic>>> fetchEmailLogs() async {
    if (_sessionToken == null || _sessionToken!.isEmpty) return [];
    try {
      final res = await _apiGet('/api/admin/logs');
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body);
        final rows = decoded is Map<String, dynamic> ? decoded['emailLogs'] : null;
        if (rows is List) return rows.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  Future<ActionResult<bool>> sendTestEmail(String toEmail) async {
    try {
      final res = await _apiPost('/api/notifications/send-email', {
        'to': toEmail.trim(),
        'subject': 'CricketMitra Email Webhook Test 🏏',
        'title': 'Email Webhook Active!',
        'message': 'Your Google Apps Script webhook is connected and delivering emails from CricketMitra.',
        'matchUrl': SupabaseConfig.webBaseUrl,
      });
      final data = jsonDecode(res.body);
      final ok = res.statusCode < 300 && data['success'] == true;
      return ActionResult(
        ok: ok,
        data: ok,
        error: ok ? null : _apiError(res, 'Email send failed.'),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<bool> deleteLastBallEvent(String matchId, {String? idempotencyKey}) async {
    try {
      final res = await _apiPost('/api/scoring', {
        'action': 'delete_last_event',
        'matchId': matchId,
        if (idempotencyKey != null && idempotencyKey.trim().isNotEmpty)
          'idempotencyKey': idempotencyKey.trim(),
      });
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<List<Map<String, dynamic>>> fetchAuditLogs() async {
    if (_sessionToken == null || _sessionToken!.isEmpty) return [];
    try {
      final res = await _apiGet('/api/admin/logs');
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body);
        final rows = decoded is Map<String, dynamic> ? decoded['auditLogs'] : null;
        if (rows is List) return rows.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }

  // ==================== EMAIL TEMPLATE PREVIEW (ADMIN) ====================

  Future<ActionResult<List<Map<String, dynamic>>>> fetchEmailTemplates() async {
    if (_sessionToken == null || _sessionToken!.isEmpty) {
      return const ActionResult(ok: false, error: 'Admin sign-in required.');
    }
    try {
      final res = await _apiGet('/api/admin/email-templates');
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not load email templates.'));
      }
      final decoded = jsonDecode(res.body);
      final list = decoded is Map<String, dynamic> ? decoded['templates'] : null;
      if (list is! List) {
        return const ActionResult(ok: false, error: 'Invalid template response.');
      }
      return ActionResult(
        ok: true,
        data: list.whereType<Map<String, dynamic>>().toList(),
      );
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<Map<String, dynamic>>> renderEmailTemplatePreview(
    String templateId, {
    Map<String, dynamic>? data,
  }) async {
    if (_sessionToken == null || _sessionToken!.isEmpty) {
      return const ActionResult(ok: false, error: 'Admin sign-in required.');
    }
    try {
      final res = await _apiPost('/api/admin/email-templates', {
        'templateId': templateId,
        if (data != null) 'data': data,
      });
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not render template preview.'));
      }
      final decoded = jsonDecode(res.body);
      final rendered = decoded is Map<String, dynamic> ? decoded['rendered'] : null;
      if (rendered is! Map<String, dynamic>) {
        return const ActionResult(ok: false, error: 'Invalid preview response.');
      }
      return ActionResult(ok: true, data: rendered);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  // ==================== NOTIFICATION PREFERENCES ====================

  Future<ActionResult<Map<String, dynamic>>> fetchNotificationPreferences() async {
    if (_sessionToken == null || _sessionToken!.isEmpty) {
      return const ActionResult(ok: false, error: 'Sign in required.');
    }
    try {
      final res = await _apiGet('/api/notifications/preferences');
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not load notification preferences.'));
      }
      final decoded = jsonDecode(res.body);
      final prefs = decoded is Map<String, dynamic> ? decoded['preferences'] : null;
      if (prefs is! Map<String, dynamic>) {
        return const ActionResult(ok: false, error: 'Invalid preferences response.');
      }
      return ActionResult(ok: true, data: prefs);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }

  Future<ActionResult<Map<String, dynamic>>> updateNotificationPreferences(
    Map<String, dynamic> patch,
  ) async {
    if (_sessionToken == null || _sessionToken!.isEmpty) {
      return const ActionResult(ok: false, error: 'Sign in required.');
    }
    try {
      final res = await _apiPatch('/api/notifications/preferences', patch);
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: _apiError(res, 'Could not save notification preferences.'));
      }
      final decoded = jsonDecode(res.body);
      final prefs = decoded is Map<String, dynamic> ? decoded['preferences'] : null;
      if (prefs is! Map<String, dynamic>) {
        return const ActionResult(ok: false, error: 'Invalid preferences response.');
      }
      return ActionResult(ok: true, data: prefs);
    } catch (_) {
      return const ActionResult(ok: false, error: 'Network error. Please try again.');
    }
  }
}
