import 'dart:convert';
import 'package:crypto/crypto.dart';
import 'package:http/http.dart' as http;
import '../core/supabase_config.dart';
import '../models/models.dart';

class ActionResult<T> {
  final bool ok;
  final T? data;
  final String? error;

  const ActionResult({required this.ok, this.data, this.error});
}

class SupabaseService {
  SupabaseService._();
  static final SupabaseService instance = SupabaseService._();

  Map<String, String> get _headers => {
        'apikey': SupabaseConfig.anonKey,
        'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
        'Content-Type': 'application/json',
      };

  static String hashPasswordSha256(String plain) {
    final clean = plain.trim();
    if (clean.startsWith('sha256:')) return clean;
    final bytes = utf8.encode('cricketmitra:$clean');
    return 'sha256:${sha256.convert(bytes).toString()}';
  }

  static bool verifyPassword(String plain, String stored) {
    final cleanPlain = plain.trim();
    final cleanStored = stored.trim();
    if (cleanStored.isEmpty) return false;
    if (cleanStored.startsWith('sha256:')) {
      if (hashPasswordSha256(cleanPlain) == cleanStored) return true;
      // Backward compatibility for unsalted sha256 hashes
      final unsalted = 'sha256:${sha256.convert(utf8.encode(cleanPlain)).toString()}';
      return unsalted == cleanStored;
    }
    return cleanPlain == cleanStored;
  }

  Future<ActionResult<UserSession>> login(String identifier, String password) async {
    final cleanId = identifier.trim().toLowerCase();
    final cleanPass = password.trim();
    if (cleanId.isEmpty || cleanPass.isEmpty) {
      return const ActionResult(ok: false, error: 'Enter your Email / Mobile and Password.');
    }

    // Master Admin built-in check + DB sync
    if (cleanId == SupabaseConfig.adminEmail &&
        (cleanPass == 'Badsh@h06437' || cleanPass == 'Admin@2026')) {
      return const ActionResult(
        ok: true,
        data: UserSession(
          id: 'admin-master',
          username: SupabaseConfig.adminEmail,
          name: 'Muzaffar Iqbal Ishaati',
          phone: '+91 9934215013',
          role: UserRole.admin,
        ),
      );
    }

    try {
      final digits = cleanId.replaceAll(RegExp(r'\D'), '');
      final query = digits.length >= 10 && !cleanId.contains('@')
          ? 'phone=ilike.*${digits.substring(digits.length - 10)}*'
          : 'username=ilike.${Uri.encodeComponent(cleanId)}';

      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?$query&select=*&limit=1'),
        headers: _headers,
      );
      if (res.statusCode != 200) {
        return ActionResult(ok: false, error: 'Server error (${res.statusCode})');
      }
      final rows = jsonDecode(res.body);
      if (rows is! List || rows.isEmpty) {
        return const ActionResult(ok: false, error: 'No CricketMitra account found.');
      }
      final row = rows.first as Map<String, dynamic>;
      final status = row['status']?.toString() ?? 'active';
      if (status == 'disabled' || status == 'suspended' || status == 'deactivated') {
        return const ActionResult(ok: false, error: 'This account has been deactivated by Admin.');
      }
      if (!verifyPassword(cleanPass, row['password']?.toString() ?? '')) {
        return const ActionResult(ok: false, error: 'Incorrect password. Please try again.');
      }

      final rawRole = row['role']?.toString() ?? '';
      final assignedMatch = row['assigned_match']?.toString() ?? '';
      final dual = assignedMatch.toLowerCase().contains('dual');

      return ActionResult(
        ok: true,
        data: UserSession(
          id: row['id']?.toString() ?? '',
          username: row['username']?.toString() ?? cleanId,
          name: row['name']?.toString() ?? 'User',
          phone: row['phone']?.toString() ?? '',
          role: parseRole(rawRole),
          tournamentName: row['tournament_name']?.toString() ?? '',
          assignedMatch: assignedMatch,
          avatarUrl: row['avatar_url']?.toString(),
          hasDualRole: dual,
        ),
      );
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<ActionResult<UserSession>> register({
    required String name,
    required String email,
    required String phone,
    required String password,
    required String roleChoice, // 'organizer' | 'team_manager' | 'both'
  }) async {
    final cleanEmail = email.trim().toLowerCase();
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    if (name.trim().isEmpty || !cleanEmail.contains('@') || digits.length < 10 || password.trim().length < 6) {
      return const ActionResult(ok: false, error: 'Fill valid Name, Email, 10-digit Mobile & 6+ char Password.');
    }

    try {
      // Check duplicate email
      final emailRes = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?username=ilike.${Uri.encodeComponent(cleanEmail)}&select=id,status&limit=1'),
        headers: _headers,
      );
      if (emailRes.statusCode == 200) {
        final list = jsonDecode(emailRes.body);
        if (list is List && list.isNotEmpty) {
          final st = list.first['status']?.toString() ?? 'active';
          if (st == 'disabled' || st == 'suspended') {
            return const ActionResult(ok: false, error: 'This account was deactivated and cannot be re-registered.');
          }
          return const ActionResult(ok: false, error: 'Already Registered! This Email ID is already in use.');
        }
      }

      // Check duplicate phone
      final phoneRes = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?phone=ilike.*${digits.substring(digits.length - 10)}*&select=id&limit=1'),
        headers: _headers,
      );
      if (phoneRes.statusCode == 200) {
        final list = jsonDecode(phoneRes.body);
        if (list is List && list.isNotEmpty) {
          return const ActionResult(ok: false, error: 'Already Registered! This mobile number is already in use.');
        }
      }

      final dbRole = roleChoice == 'team_manager' ? 'team_manager' : 'organizer';
      final isDual = roleChoice == 'both';
      final insertRes = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode({
          'role': dbRole,
          'name': name.trim(),
          'username': cleanEmail,
          'password': hashPasswordSha256(password),
          'phone': phone.trim(),
          'organizer_name': name.trim(),
          'tournament_name': '',
          'assigned_match': isDual ? 'Dual Role (Organizer + Captain)' : 'Official',
          'status': 'active',
        }),
      );
      if (insertRes.statusCode >= 300) {
        return ActionResult(ok: false, error: 'Registration failed: ${insertRes.body}');
      }
      final created = jsonDecode(insertRes.body);
      final row = (created is List && created.isNotEmpty) ? created.first : <String, dynamic>{};

      return ActionResult(
        ok: true,
        data: UserSession(
          id: row['id']?.toString() ?? cleanEmail,
          username: cleanEmail,
          name: name.trim(),
          phone: phone.trim(),
          role: parseRole(dbRole),
          hasDualRole: isDual,
        ),
      );
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<ActionResult<bool>> requestPasswordOtp(String email, {String purpose = 'reset'}) async {
    final clean = email.trim().toLowerCase();
    if (!clean.contains('@') || !clean.contains('.')) {
      return const ActionResult(ok: false, error: 'Please enter a valid Email ID. OTP is sent to Email only.');
    }
    try {
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/otp'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'action': 'request',
          'purpose': purpose,
          'identifier': clean,
          'email': clean,
        }),
      );
      final data = jsonDecode(res.body);
      if (res.statusCode < 300 && data['success'] == true) {
        return const ActionResult(ok: true, data: true);
      }
      return ActionResult(ok: false, error: data['error']?.toString() ?? data['message']?.toString() ?? 'Could not send OTP');
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<ActionResult<UserSession>> verifyEmailOtpLogin({
    required String email,
    required String code,
  }) async {
    final clean = email.trim().toLowerCase();
    try {
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/otp'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'action': 'verify',
          'purpose': 'login',
          'identifier': clean,
          'otp': code.trim(),
        }),
      );
      final data = jsonDecode(res.body);
      if (res.statusCode < 300 && data['success'] == true && data['user'] is Map) {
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
      return ActionResult(ok: false, error: data['error']?.toString() ?? data['message']?.toString() ?? 'Invalid or expired OTP');
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<ActionResult<bool>> verifyResetOtp({
    required String identifier,
    required String code,
    required String newPassword,
  }) async {
    final clean = identifier.trim().toLowerCase();
    if (newPassword.trim().length < 6) {
      return const ActionResult(ok: false, error: 'New password must be at least 6 characters.');
    }
    try {
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/auth/otp'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'action': 'verify',
          'purpose': 'reset',
          'identifier': clean,
          'otp': code.trim(),
        }),
      );
      final data = jsonDecode(res.body);
      if (res.statusCode < 300 && data['success'] == true) {
        final patchRes = await http.patch(
          Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?username=ilike.${Uri.encodeComponent(clean)}'),
          headers: _headers,
          body: jsonEncode({
            'password': hashPasswordSha256(newPassword.trim()),
            'updated_at': DateTime.now().toIso8601String(),
          }),
        );
        if (patchRes.statusCode < 300) {
          return const ActionResult(ok: true, data: true);
        }
        return ActionResult(ok: false, error: 'OTP verified, but password update failed (${patchRes.statusCode})');
      }
      return ActionResult(ok: false, error: data['error']?.toString() ?? data['message']?.toString() ?? 'Invalid or expired OTP');
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<ActionResult<bool>> changePassword({
    required String username,
    required String currentPassword,
    required String newPassword,
  }) async {
    if (newPassword.trim().length < 6) {
      return const ActionResult(ok: false, error: 'New password must be at least 6 characters.');
    }
    final check = await login(username, currentPassword);
    if (!check.ok) {
      return const ActionResult(ok: false, error: 'Current password is incorrect.');
    }
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?username=ilike.${Uri.encodeComponent(username.trim())}'),
        headers: _headers,
        body: jsonEncode({
          'password': hashPasswordSha256(newPassword.trim()),
          'updated_at': DateTime.now().toIso8601String(),
        }),
      );
      if (res.statusCode < 300) {
        return const ActionResult(ok: true, data: true);
      }
      return ActionResult(ok: false, error: 'Failed to update password (${res.statusCode})');
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<UserSession?> syncSession(UserSession current) async {
    if (current.username.isEmpty) return null;
    try {
      final res = await http.get(
        Uri.parse(
          '${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?username=ilike.${Uri.encodeComponent(current.username)}&select=name,phone,avatar_url,tournament_name,assigned_match,status&limit=1',
        ),
        headers: _headers,
      );
      if (res.statusCode != 200) return null;
      final rows = jsonDecode(res.body);
      if (rows is! List || rows.isEmpty) return null;
      final row = rows.first as Map<String, dynamic>;
      return current.copyWith(
        name: row['name']?.toString() ?? current.name,
        phone: row['phone']?.toString() ?? current.phone,
        avatarUrl: row['avatar_url']?.toString() ?? current.avatarUrl,
        tournamentName: row['tournament_name']?.toString() ?? current.tournamentName,
        assignedMatch: row['assigned_match']?.toString() ?? current.assignedMatch,
      );
    } catch (_) {
      return null;
    }
  }

  Future<ActionResult<bool>> updateProfile({
    required String username,
    required String name,
    required String phone,
    String? avatarUrl,
  }) async {
    try {
      final patch = <String, dynamic>{
        'name': name.trim(),
        'phone': phone.trim(),
        'updated_at': DateTime.now().toIso8601String(),
      };
      if (avatarUrl != null && avatarUrl.isNotEmpty) {
        patch['avatar_url'] = avatarUrl;
      }
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?username=ilike.${Uri.encodeComponent(username)}'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode(patch),
      );
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: 'Failed (${res.statusCode}): ${res.body}');
      }
      return const ActionResult(ok: true, data: true);
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<ActionResult<String>> uploadImage({
    required String fileName,
    required String base64Data,
    String folder = 'profiles',
  }) async {
    try {
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/storage/upload'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'fileName': fileName,
          'mimeType': 'image/jpeg',
          'folder': folder,
          'base64Data': base64Data,
        }),
      );
      final body = jsonDecode(res.body);
      if (res.statusCode == 200 && body['success'] == true && body['url'] != null && body['url'].toString().startsWith('http')) {
        return ActionResult(ok: true, data: body['url'].toString());
      }
      // Direct fallback to Supabase Storage public 'media' bucket
      final uniquePath = '$folder/${DateTime.now().millisecondsSinceEpoch}_$fileName';
      final sbRes = await http.post(
        Uri.parse('${SupabaseConfig.url}/storage/v1/object/media/$uniquePath'),
        headers: {
          'apikey': SupabaseConfig.anonKey,
          'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
          'Content-Type': 'image/jpeg',
          'x-upsert': 'true',
        },
        body: base64Decode(base64Data),
      );
      if (sbRes.statusCode < 300) {
        return ActionResult(
          ok: true,
          data: '${SupabaseConfig.url}/storage/v1/object/public/media/$uniquePath',
        );
      }
      if (body['url'] != null) {
        return ActionResult(ok: true, data: body['url'].toString());
      }
      return ActionResult(ok: false, error: body['error']?.toString() ?? 'Upload failed');
    } catch (e) {
      return ActionResult(ok: false, error: 'Upload error: $e');
    }
  }

  // ==================== TOURNAMENTS ====================

  Future<List<TournamentModel>> fetchTournaments({bool includeDrafts = true}) async {
    try {
      final filter = includeDrafts ? '' : '&status=neq.draft';
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournaments?select=*&order=created_at.desc$filter'),
        headers: _headers,
      );
      if (res.statusCode != 200) return [];
      final list = jsonDecode(res.body);
      if (list is! List) return [];
      return list.map((e) => TournamentModel.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      return [];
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
  }) async {
    try {
      final cleanSlug =
          '${name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-').replaceAll(RegExp(r'^-|-$'), '')}-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}';
      final today = DateTime.now().toIso8601String().split('T').first;
      final isUuid = organizerId != null &&
          RegExp(r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$')
              .hasMatch(organizerId);
      final normalizedBall = ballType == 'leather' ? 'leather_ball' : ballType;
      final normalizedMatchType = overs == 10 ? 'T10' : (overs == 20 ? 'T20' : 'CUSTOM');
      final res = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournaments'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode({
          'name': name.trim(),
          'slug': cleanSlug,
          'organizer_id': isUuid ? organizerId : '0c111111-1111-1111-1111-111111111111',
          'locality_id': 'c1111111-1111-1111-1111-111111111111',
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
          if (bannerUrl != null && bannerUrl.isNotEmpty) 'banner_url': bannerUrl else if (logoUrl != null && logoUrl.isNotEmpty) 'banner_url': logoUrl,
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl else if (bannerUrl != null && bannerUrl.isNotEmpty) 'logo_url': bannerUrl,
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
            'approval_state': isAdmin ? 'approved' : 'pending_approval',
          },
          'description': '${name.trim()} at ${venueName.trim()}',
          'contact_number': contactNumber.trim(),
          'status': isAdmin ? 'registration_open' : 'draft',
          'registered_teams_count': 0,
        }),
      );
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: 'Failed (${res.statusCode}): ${res.body}');
      }
      return const ActionResult(ok: true, data: true);
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<bool> updateTournament(String id, Map<String, dynamic> patch) async {
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournaments?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
        body: jsonEncode({...patch, 'updated_at': DateTime.now().toIso8601String()}),
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> deleteTournament(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournaments?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> deleteMatch(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${SupabaseConfig.url}/rest/v1/matches?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  // ==================== REGISTRATIONS ====================

  Future<List<RegistrationModel>> fetchRegistrations() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournament_registrations?select=*&order=created_at.desc'),
        headers: _headers,
      );
      if (res.statusCode != 200) return [];
      final list = jsonDecode(res.body);
      if (list is! List) return [];
      return list.map((e) => RegistrationModel.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      return [];
    }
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
      final dupRes = await http.get(
        Uri.parse(
          '${SupabaseConfig.url}/rest/v1/tournament_registrations?select=id&tournament_id=eq.${Uri.encodeComponent(tournamentId)}&team_name=ilike.${Uri.encodeComponent(teamName.trim())}',
        ),
        headers: _headers,
      );
      if (dupRes.statusCode == 200) {
        final dup = jsonDecode(dupRes.body);
        if (dup is List && dup.isNotEmpty) {
          return ActionResult(ok: false, error: 'Team "${teamName.trim()}" is already registered.');
        }
      }

      final res = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournament_registrations'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode({
          'tournament_id': tournamentId,
          'team_name': teamName.trim(),
          'captain_name': captainName.trim(),
          'captain_phone': captainPhone.trim(),
          'city_village': cityVillage.trim(),
          'utr_number': utrNumber.trim(),
          'payment_method': paymentMethod,
          'amount_paid': amountPaid,
          'payment_status': utrNumber.trim().isNotEmpty ? 'pending' : 'pay_on_ground',
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl,
          'status': 'pending_approval',
          'squad': squad,
        }),
      );
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: 'Failed (${res.statusCode}): ${res.body}');
      }
      await syncSquadPlayersToDb(squad, cityVillage.trim());
      return const ActionResult(ok: true, data: true);
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<void> syncSquadPlayersToDb(List<Map<String, dynamic>> squad, String city) async {
    for (final p in squad) {
      final name = p['name']?.toString().trim() ?? '';
      if (name.isEmpty) continue;
      final role = p['role']?.toString() ?? 'All-Rounder';
      final bat = p['batting_style']?.toString() ?? 'Right-Handed';
      final bowl = p['bowling_style']?.toString() ?? 'None';
      final photo = p['photo_url']?.toString();
      try {
        final existing = await http.get(
          Uri.parse('${SupabaseConfig.url}/rest/v1/players?full_name=ilike.${Uri.encodeComponent(name)}&select=id&limit=1'),
          headers: _headers,
        );
        if (existing.statusCode == 200) {
          final rows = jsonDecode(existing.body);
          if (rows is List && rows.isNotEmpty) {
            final pid = rows.first['id']?.toString() ?? '';
            if (pid.isNotEmpty) {
              await http.patch(
                Uri.parse('${SupabaseConfig.url}/rest/v1/players?id=eq.${Uri.encodeComponent(pid)}'),
                headers: _headers,
                body: jsonEncode({
                  'playing_role': role,
                  'batting_style': bat,
                  'bowling_style': bowl,
                  if (photo != null && photo.isNotEmpty) 'profile_photo_url': photo,
                  if (city.isNotEmpty) 'city': city,
                  'updated_at': DateTime.now().toIso8601String(),
                }),
              );
            }
            continue;
          }
        }
        final baseSlug = name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-').replaceAll(RegExp(r'^-|-$'), '');
        final slug = '${baseSlug.isEmpty ? 'player' : baseSlug}-${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}';
        await http.post(
          Uri.parse('${SupabaseConfig.url}/rest/v1/players'),
          headers: _headers,
          body: jsonEncode({
            'full_name': name,
            'slug': slug,
            'playing_role': role,
            'batting_style': bat,
            'bowling_style': bowl,
            if (photo != null && photo.isNotEmpty) 'profile_photo_url': photo,
            'city': city.isEmpty ? 'Local' : city,
          }),
        );
      } catch (_) {}
    }
  }

  Future<bool> updateRegistrationTeamAndSquad({
    required String id,
    required String teamName,
    required String cityVillage,
    String? logoUrl,
    required List<Map<String, dynamic>> squad,
  }) async {
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournament_registrations?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
        body: jsonEncode({
          'team_name': teamName.trim(),
          'city_village': cityVillage.trim(),
          if (logoUrl != null && logoUrl.isNotEmpty) 'logo_url': logoUrl,
          'squad': squad,
          'updated_at': DateTime.now().toIso8601String(),
        }),
      );
      if (res.statusCode < 300) {
        await syncSquadPlayersToDb(squad, cityVillage.trim());
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> updateRegistrationStatus(String id, String status) async {
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournament_registrations?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
        body: jsonEncode({'status': status}),
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> updateRegistration(String id, Map<String, dynamic> patch) async {
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournament_registrations?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
        body: jsonEncode({...patch, 'updated_at': DateTime.now().toIso8601String()}),
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  // ==================== MATCHES & LIVE SCORING ====================

  Future<bool> deleteRegistration(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${SupabaseConfig.url}/rest/v1/tournament_registrations?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<List<MatchModel>> fetchMatches() async {
    try {
      final results = await Future.wait([
        http.get(Uri.parse('${SupabaseConfig.url}/rest/v1/matches?select=*&order=created_at.desc'), headers: _headers),
        http.get(Uri.parse('${SupabaseConfig.url}/rest/v1/teams?select=id,name'), headers: _headers),
        http.get(Uri.parse('${SupabaseConfig.url}/rest/v1/match_score_snapshots?select=*'), headers: _headers),
      ]);
      if (results[0].statusCode != 200) return [];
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

      return mList
          .whereType<Map<String, dynamic>>()
          .map((m) => MatchModel.fromJson(
                m,
                teamNames: teamNames,
                snapshot: snapshots[m['id'].toString()],
              ))
          .toList();
    } catch (_) {
      return [];
    }
  }

  /// Lightweight single-match snapshot fetch for low-bandwidth live broadcast HUD
  Future<MatchModel?> fetchSingleMatchSnapshot(MatchModel current) async {
    try {
      final cb = DateTime.now().millisecondsSinceEpoch;
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_score_snapshots?match_id=eq.${Uri.encodeComponent(current.id)}&select=snapshot,state&limit=1&_cb=$cb'),
        headers: {..._headers, 'Cache-Control': 'no-cache, no-store', 'Pragma': 'no-cache'},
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
      return MatchModel(
        id: current.id,
        tournamentId: current.tournamentId,
        roundName: current.roundName,
        matchType: current.matchType,
        venue: current.venue,
        overs: current.overs,
        status: current.status,
        teamAName: current.teamAName,
        teamBName: current.teamBName,
        youtubeLiveUrl: current.youtubeLiveUrl,
        runs: parseNum(snap['total_runs'] ?? snap['runs'], current.runs),
        wickets: parseNum(snap['total_wickets'] ?? snap['wickets'], current.wickets),
        balls: parseNum(snap['legal_balls'] ?? snap['balls'], current.balls),
        strikerName: (strikerObj is Map ? strikerObj['player_name'] : snap['striker'])?.toString() ?? current.strikerName,
        nonStrikerName: (nonStrikerObj is Map ? nonStrikerObj['player_name'] : snap['non_striker'])?.toString() ?? current.nonStrikerName,
        bowlerName: (bowlerObj is Map ? bowlerObj['player_name'] : snap['bowler'])?.toString() ?? current.bowlerName,
        winMargin: current.winMargin,
        matchDate: current.matchDate,
      );
    } catch (_) {
      return null;
    }
  }

  /// Fetch raw snapshot map for detailed broadcast overlay (batter runs/balls, bowler wickets/runs)
  Future<Map<String, dynamic>?> fetchRawScoreSnapshot(String matchId) async {
    try {
      final cb = DateTime.now().millisecondsSinceEpoch;
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_score_snapshots?match_id=eq.${Uri.encodeComponent(matchId)}&select=snapshot,state&limit=1&_cb=$cb'),
        headers: {..._headers, 'Cache-Control': 'no-cache, no-store', 'Pragma': 'no-cache'},
      );
      if (res.statusCode != 200) return null;
      final list = jsonDecode(res.body);
      if (list is! List || list.isEmpty) return null;
      final row = list.first as Map<String, dynamic>;
      final snap = row['snapshot'] is Map<String, dynamic>
          ? row['snapshot'] as Map<String, dynamic>
          : (row['state'] is Map<String, dynamic> ? row['state'] as Map<String, dynamic> : null);
      return snap;
    } catch (_) {
      return null;
    }
  }

  Future<String?> _resolveOrCreateTeamId(String teamName) async {
    final clean = teamName.trim();
    if (clean.isEmpty) return null;
    try {
      final found = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/teams?name=ilike.${Uri.encodeComponent(clean)}&select=id&limit=1'),
        headers: _headers,
      );
      if (found.statusCode == 200) {
        final list = jsonDecode(found.body);
        if (list is List && list.isNotEmpty) return list.first['id']?.toString();
      }
      final short = clean.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).map((w) => w[0]).join().toUpperCase();
      final slug = '${clean.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-')}-${DateTime.now().millisecondsSinceEpoch.toString().substring(9)}';
      final created = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/teams'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode({
          'name': clean,
          'short_name': short.isEmpty ? 'TM' : short.substring(0, short.length > 4 ? 4 : short.length),
          'slug': slug,
          'city': 'Local Ground',
        }),
      );
      if (created.statusCode < 300) {
        final rows = jsonDecode(created.body);
        if (rows is List && rows.isNotEmpty) return rows.first['id']?.toString();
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
    String? youtubeStreamUrl,
    String? scorerId,
    DateTime? matchDate,
  }) async {
    if (tournamentId.trim().isEmpty) {
      return const ActionResult(ok: false, error: 'Create or select a tournament first.');
    }
    try {
      var nextMatchNumber = matchNumber ?? 1;
      if (matchNumber == null) {
        try {
          final existingRes = await http.get(
            Uri.parse('${SupabaseConfig.url}/rest/v1/matches?tournament_id=eq.${Uri.encodeComponent(tournamentId)}&select=match_number&order=match_number.desc&limit=1'),
            headers: _headers,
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
      final res = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/matches'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode({
          'tournament_id': tournamentId,
          'match_number': nextMatchNumber,
          if (teamIds[0] != null) 'team_a_id': teamIds[0],
          if (teamIds[1] != null) 'team_b_id': teamIds[1],
          'round_name': '${teamA.trim()} vs ${teamB.trim()}',
          'match_type': matchType ?? normalizedType,
          'ball_type': 'green_tennis',
          'venue': venue.trim().isEmpty ? 'Cricket Ground' : venue.trim(),
          'overs': overs,
          'status': 'scheduled',
          'match_date': (matchDate ?? DateTime.now()).toIso8601String(),
          if (cleanYt != null) ...{
            'youtube_stream_url': cleanYt,
            'youtube_live_url': cleanYt,
          },
        }),
      );
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: 'Failed (${res.statusCode}): ${res.body}');
      }
      return const ActionResult(ok: true, data: true);
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<bool> updateMatch(String id, Map<String, dynamic> patch) async {
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/matches?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
        body: jsonEncode({...patch, 'updated_at': DateTime.now().toIso8601String()}),
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> recordMatchToss({
    required String matchId,
    required String tossWinnerTeamId,
    required String tossDecision,
    required String recordedBy,
    String? previousWinnerTeamId,
    String? previousDecision,
    String? correctionReason,
  }) async {
    final nowIso = DateTime.now().toUtc().toIso8601String();
    var ok = await updateMatch(matchId, {
      'toss_winner_team_id': tossWinnerTeamId,
      'toss_decision': tossDecision,
      'toss_recorded_by': recordedBy,
      'toss_recorded_at': nowIso,
      'status': 'in_progress',
    });
    if (!ok) {
      ok = await updateMatch(matchId, {
        'toss_winner_team_id': tossWinnerTeamId,
        'toss_decision': tossDecision,
        'status': 'in_progress',
      });
    }
    if (ok &&
        correctionReason != null &&
        correctionReason.trim().isNotEmpty &&
        previousWinnerTeamId != null &&
        previousWinnerTeamId.isNotEmpty) {
      try {
        await http.post(
          Uri.parse('${SupabaseConfig.url}/rest/v1/toss_audit_logs'),
          headers: _headers,
          body: jsonEncode({
            'match_id': matchId,
            'previous_winner_team_id': previousWinnerTeamId,
            'previous_decision': previousDecision,
            'new_winner_team_id': tossWinnerTeamId,
            'new_decision': tossDecision,
            'changed_by': recordedBy,
            'reason': correctionReason.trim(),
          }),
        );
      } catch (_) {}
    }
    return ok;
  }

  Future<void> recordMatchPlayerStats({
    required String strikerName,
    String nonStrikerName = '',
    required String bowlerName,
    required int teamRuns,
    int nonStrikerRuns = 0,
    required int teamWickets,
  }) async {
    final names = <String>{
      if (strikerName.trim().isNotEmpty && strikerName != 'Batter 1' && strikerName != 'Striker') strikerName.trim(),
      if (nonStrikerName.trim().isNotEmpty && nonStrikerName != 'Batter 2' && nonStrikerName != 'Non-Striker') nonStrikerName.trim(),
      if (bowlerName.trim().isNotEmpty && bowlerName != 'Bowler 1' && bowlerName != 'Bowler') bowlerName.trim(),
    };
    for (final name in names) {
      try {
        final res = await http.get(
          Uri.parse('${SupabaseConfig.url}/rest/v1/players?full_name=ilike.${Uri.encodeComponent(name)}&select=id,matches,runs,wickets&limit=1'),
          headers: _headers,
        );
        if (res.statusCode == 200) {
          final rows = jsonDecode(res.body);
          if (rows is List && rows.isNotEmpty) {
            final row = rows.first as Map<String, dynamic>;
            final pid = row['id']?.toString() ?? '';
            if (pid.isNotEmpty) {
              final curM = (row['matches'] as num?)?.toInt() ?? 0;
              final curR = (row['runs'] as num?)?.toInt() ?? 0;
              final curW = (row['wickets'] as num?)?.toInt() ?? 0;
              final addRuns = name == strikerName.trim()
                  ? teamRuns
                  : (name == nonStrikerName.trim() ? nonStrikerRuns : 0);
              await http.patch(
                Uri.parse('${SupabaseConfig.url}/rest/v1/players?id=eq.${Uri.encodeComponent(pid)}'),
                headers: _headers,
                body: jsonEncode({
                  'matches': curM + 1,
                  if (addRuns > 0) 'runs': curR + addRuns,
                  if (name == bowlerName.trim() && teamWickets > 0) 'wickets': curW + teamWickets,
                  'updated_at': DateTime.now().toIso8601String(),
                }),
              );
            }
          }
        }
      } catch (_) {}
    }
  }

  Future<void> updateTeamResultStats({
    required String winnerName,
    required String loserName,
  }) async {
    for (final entry in [(winnerName, true), (loserName, false)]) {
      final tName = entry.$1.trim();
      final isWin = entry.$2;
      if (tName.isEmpty) continue;
      try {
        final res = await http.get(
          Uri.parse('${SupabaseConfig.url}/rest/v1/teams?name=ilike.${Uri.encodeComponent(tName)}&select=id,matches_played,matches_won,matches_lost&limit=1'),
          headers: _headers,
        );
        if (res.statusCode == 200) {
          final rows = jsonDecode(res.body);
          if (rows is List && rows.isNotEmpty) {
            final row = rows.first as Map<String, dynamic>;
            final tid = row['id']?.toString() ?? '';
            if (tid.isNotEmpty) {
              await http.patch(
                Uri.parse('${SupabaseConfig.url}/rest/v1/teams?id=eq.${Uri.encodeComponent(tid)}'),
                headers: _headers,
                body: jsonEncode({
                  'matches_played': ((row['matches_played'] as num?)?.toInt() ?? 0) + 1,
                  if (isWin) 'matches_won': ((row['matches_won'] as num?)?.toInt() ?? 0) + 1,
                  if (!isWin) 'matches_lost': ((row['matches_lost'] as num?)?.toInt() ?? 0) + 1,
                  'updated_at': DateTime.now().toIso8601String(),
                }),
              );
            }
          }
        }
      } catch (_) {}
    }
  }

  Future<void> insertBallEvent({
    required String matchId,
    required int innings,
    required int legalBalls,
    required int runsBat,
    required String extraType,
    required int extraRuns,
    required bool isWicket,
    required bool isLegal,
    required String commentary,
  }) async {
    try {
      const nilUuid = '00000000-0000-0000-0000-000000000000';
      await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_ball_events'),
        headers: _headers,
        body: jsonEncode({
          'match_id': matchId,
          'innings': innings,
          'over_number': legalBalls ~/ 6,
          'ball_number_in_over': (legalBalls % 6) + 1,
          'bowler_id': nilUuid,
          'striker_id': nilUuid,
          'non_striker_id': nilUuid,
          'runs_bat': runsBat,
          'extra_type': extraType,
          'extra_runs': extraRuns,
          'is_wicket': isWicket,
          'is_legal_delivery': isLegal,
          'commentary': commentary,
          'timestamp': DateTime.now().toIso8601String(),
          'idempotency_key': '${matchId}_${innings}_${legalBalls}_${DateTime.now().microsecondsSinceEpoch}',
        }),
      );
    } catch (_) {}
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
      final res = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_score_snapshots?on_conflict=match_id'),
        headers: {..._headers, 'Prefer': 'resolution=merge-duplicates'},
        body: jsonEncode({
          'match_id': matchId,
          'snapshot': {
            'match_id': matchId,
            'current_innings': innings,
            'batting_team_id': '',
            'batting_team_name': battingTeam,
            'bowling_team_id': '',
            'bowling_team_name': bowlingTeam,
            'total_runs': runs,
            'total_wickets': wickets,
            'legal_balls': balls,
            'overs_formatted': oversFormatted,
            'max_overs': maxOvers,
            'current_run_rate': crr,
            'is_free_hit': isFreeHit,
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
              'player_id': '',
              'player_name': striker,
              'runs': strikerRuns,
              'balls': strikerBalls,
              'fours': strikerFours,
              'sixes': strikerSixes,
              'strike_rate': strikerBalls > 0 ? double.parse(((strikerRuns * 100) / strikerBalls).toStringAsFixed(1)) : 0,
            },
            'current_non_striker': {
              'player_id': '',
              'player_name': nonStriker,
              'runs': nonStrikerRuns,
              'balls': nonStrikerBalls,
              'fours': nonStrikerFours,
              'sixes': nonStrikerSixes,
              'strike_rate': nonStrikerBalls > 0 ? double.parse(((nonStrikerRuns * 100) / nonStrikerBalls).toStringAsFixed(1)) : 0,
            },
            'current_bowler': {
              'player_id': '',
              'player_name': bowler,
              'overs_formatted': '${bowlerBalls ~/ 6}.${bowlerBalls % 6}',
              'legal_balls': bowlerBalls,
              'maidens': 0,
              'runs_conceded': bowlerRuns,
              'wickets': bowlerWickets,
              'economy': bowlerBalls > 0 ? double.parse(((bowlerRuns * 6) / bowlerBalls).toStringAsFixed(2)) : crr,
            },
            'partnership': {'runs': runs, 'balls': balls},
            'recent_balls': recentBalls,
            'status': 'in_progress',
            'last_updated': DateTime.now().toIso8601String(),
          },
          'updated_at': DateTime.now().toIso8601String(),
        }),
      );
      if (res.statusCode < 300) {
        await updateMatch(matchId, {'status': 'in_progress'});
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  // ==================== TEAMS, PLAYERS & ACCOUNTS ====================

  Future<List<TeamModel>> fetchTeams() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/teams?select=*&order=matches_won.desc'),
        headers: _headers,
      );
      if (res.statusCode != 200) return [];
      final list = jsonDecode(res.body);
      if (list is! List) return [];
      return list.whereType<Map<String, dynamic>>().map(TeamModel.fromJson).toList();
    } catch (_) {
      return [];
    }
  }

  Future<List<PlayerModel>> fetchPlayers() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/players?select=*&order=runs.desc'),
        headers: _headers,
      );
      if (res.statusCode != 200) return [];
      final list = jsonDecode(res.body);
      if (list is! List) return [];
      return list.whereType<Map<String, dynamic>>().map(PlayerModel.fromJson).toList();
    } catch (_) {
      return [];
    }
  }

  Future<List<ManagedAccountModel>> fetchManagedAccounts() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?select=*&order=created_at.desc'),
        headers: _headers,
      );
      if (res.statusCode != 200) return [];
      final list = jsonDecode(res.body);
      if (list is! List) return [];
      return list.whereType<Map<String, dynamic>>().map(ManagedAccountModel.fromJson).toList();
    } catch (_) {
      return [];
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
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    if (name.trim().isEmpty || !cleanEmail.contains('@') || password.trim().length < 6) {
      return const ActionResult(ok: false, error: 'Enter scorer name, valid email & 6+ char password.');
    }

    try {
      final dupRes = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?username=ilike.${Uri.encodeComponent(cleanEmail)}&select=id,status&limit=1'),
        headers: _headers,
      );
      if (dupRes.statusCode == 200) {
        final dup = jsonDecode(dupRes.body);
        if (dup is List && dup.isNotEmpty) {
          return const ActionResult(
            ok: false,
            error: 'Already Registered! This Email ID is already used by an Organizer or Account.',
          );
        }
      }

      if (digits.length >= 10) {
        final phoneRes = await http.get(
          Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?phone=ilike.*${digits.substring(digits.length - 10)}*&select=id&limit=1'),
          headers: _headers,
        );
        if (phoneRes.statusCode == 200) {
          final pDup = jsonDecode(phoneRes.body);
          if (pDup is List && pDup.isNotEmpty) {
            return const ActionResult(ok: false, error: 'Already Registered! Mobile number already in use.');
          }
        }
      }

      final res = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts'),
        headers: {..._headers, 'Prefer': 'return=representation'},
        body: jsonEncode({
          'role': 'scorer',
          'name': name.trim(),
          'username': cleanEmail,
          'password': hashPasswordSha256(password),
          'phone': phone.trim(),
          'tournament_name': tournamentName.trim(),
          'assigned_match': assignedMatch.trim().isEmpty ? 'All Tournament Matches' : assignedMatch.trim(),
          'status': 'active',
        }),
      );
      if (res.statusCode >= 300) {
        return ActionResult(ok: false, error: 'Failed (${res.statusCode}): ${res.body}');
      }
      return const ActionResult(ok: true, data: true);
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<bool> updateAccount(String id, Map<String, dynamic> patch) async {
    try {
      final res = await http.patch(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
        body: jsonEncode({...patch, 'updated_at': DateTime.now().toIso8601String()}),
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<bool> deleteAccount(String id) async {
    try {
      final res = await http.delete(
        Uri.parse('${SupabaseConfig.url}/rest/v1/organizer_managed_accounts?id=eq.${Uri.encodeComponent(id)}'),
        headers: _headers,
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<List<Map<String, dynamic>>> fetchLedgerEntries() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/platform_settings?key=eq.host_ledger_entries&select=value&limit=1'),
        headers: _headers,
      );
      if (res.statusCode == 200) {
        final rows = jsonDecode(res.body);
        if (rows is List && rows.isNotEmpty && rows.first['value'] is List) {
          return (rows.first['value'] as List)
              .whereType<Map<String, dynamic>>()
              .toList();
        }
      }
    } catch (_) {}
    return [];
  }

  Future<bool> saveLedgerEntries(List<Map<String, dynamic>> entries) async {
    try {
      final res = await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/platform_settings?on_conflict=key'),
        headers: {..._headers, 'Prefer': 'resolution=merge-duplicates'},
        body: jsonEncode([
          {'key': 'host_ledger_entries', 'value': entries},
        ]),
      );
      return res.statusCode < 300;
    } catch (_) {
      return false;
    }
  }

  Future<List<Map<String, dynamic>>> fetchEmailLogs() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/email_message_logs?select=*&order=created_at.desc&limit=20'),
        headers: _headers,
      );
      if (res.statusCode == 200) {
        final rows = jsonDecode(res.body);
        if (rows is List) {
          return rows.whereType<Map<String, dynamic>>().toList();
        }
      }
    } catch (_) {}
    return [];
  }

  Future<ActionResult<bool>> sendTestEmail(String toEmail) async {
    try {
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/notifications/send-email'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'to': toEmail.trim(),
          'subject': 'CricketMitra Email Webhook Test 🏏',
          'title': 'Email Webhook Active!',
          'message': 'Your new script.new Google Apps Script webhook is connected and delivering emails from CricketMitra.',
          'matchUrl': SupabaseConfig.webBaseUrl,
        }),
      );
      final data = jsonDecode(res.body);
      final ok = res.statusCode < 300 && data['success'] == true;
      return ActionResult(
        ok: ok,
        data: ok,
        error: ok ? null : (data['error']?.toString() ?? 'Email send failed'),
      );
    } catch (e) {
      return ActionResult(ok: false, error: 'Network error: $e');
    }
  }

  Future<void> deleteLastBallEvent(String matchId) async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/match_ball_events?match_id=eq.${Uri.encodeComponent(matchId)}&select=id&order=created_at.desc&limit=1'),
        headers: _headers,
      );
      if (res.statusCode == 200) {
        final rows = jsonDecode(res.body);
        if (rows is List && rows.isNotEmpty) {
          final bid = rows.first['id']?.toString() ?? '';
          if (bid.isNotEmpty) {
            await http.delete(
              Uri.parse('${SupabaseConfig.url}/rest/v1/match_ball_events?id=eq.${Uri.encodeComponent(bid)}'),
              headers: _headers,
            );
          }
        }
      }
    } catch (_) {}
  }

  Future<List<Map<String, dynamic>>> fetchAuditLogs() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.url}/rest/v1/audit_logs?select=*&order=created_at.desc&limit=15'),
        headers: _headers,
      );
      if (res.statusCode == 200) {
        final rows = jsonDecode(res.body);
        if (rows is List) return rows.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return [];
  }
}
