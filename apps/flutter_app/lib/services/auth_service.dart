import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';
import 'supabase_service.dart';

class AuthService extends ChangeNotifier {
  AuthService._();
  static final AuthService instance = AuthService._();

  static const _storageKey = 'cricketmitra_flutter_session';
  static const _tokenKey = 'cricketmitra_flutter_session_token';
  UserSession _user = UserSession.guest();
  UserSession get user => _user;

  bool get isAuthenticated => _user.role != UserRole.spectator;

  Future<void> hydrate() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_tokenKey);
      if (token == null || token.isEmpty) {
        await prefs.remove(_storageKey);
        return;
      }
      SupabaseService.instance.setSessionToken(token);

      final raw = prefs.getString(_storageKey);
      UserSession? stored;
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          stored = UserSession.fromJson(decoded);
        }
      }
      if (stored == null) {
        await _clearLocal(prefs);
        return;
      }

      // Restore local session immediately so weak ground networks never cause
      // false auto-logouts, then validate/refresh in the background with server.
      _user = stored;
      notifyListeners();

      final result = await SupabaseService.instance.syncSession(stored);
      if (result.unauthorized) {
        await _clearLocal(prefs);
        _user = UserSession.guest();
        notifyListeners();
        return;
      }
      if (result.session != null) {
        final activeToken = SupabaseService.instance.sessionToken ?? token;
        await _persist(prefs, result.session!, activeToken);
        _user = result.session!;
        notifyListeners();
      }
    } catch (_) {
      // Keep current session state on unexpected transient error.
    }
  }

  Future<void> _clearLocal(SharedPreferences prefs) async {
    SupabaseService.instance.setSessionToken(null);
    await prefs.remove(_storageKey);
    await prefs.remove(_tokenKey);
  }

  Future<void> _persist(SharedPreferences prefs, UserSession session, String token) async {
    await prefs.setString(_storageKey, jsonEncode(session.toJson()));
    await prefs.setString(_tokenKey, token);
  }

  Future<void> setUser(UserSession session) async {
    _user = session;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = SupabaseService.instance.sessionToken;
      if (token != null && token.isNotEmpty) {
        await _persist(prefs, session, token);
      } else {
        await prefs.remove(_storageKey);
        await prefs.remove(_tokenKey);
      }
    } catch (_) {}
  }

  Future<void> switchDualRole() async {
    if (!_user.hasDualRole) return;
    final nextRole =
        _user.role == UserRole.organizer ? UserRole.captain : UserRole.organizer;
    await setUser(_user.copyWith(role: nextRole));
  }

  Future<void> logout() async {
    await SupabaseService.instance.logout();
    _user = UserSession.guest();
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await _clearLocal(prefs);
    } catch (_) {}
  }
}
