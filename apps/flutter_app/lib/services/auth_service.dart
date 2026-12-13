import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';
import 'supabase_service.dart';

class AuthService extends ChangeNotifier {
  AuthService._();
  static final AuthService instance = AuthService._();

  static const _storageKey = 'cricketmitra_flutter_session';
  UserSession _user = UserSession.guest();
  UserSession get user => _user;

  bool get isAuthenticated => _user.role != UserRole.spectator;

  Future<void> hydrate() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_storageKey);
      if (raw != null && raw.isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          _user = UserSession.fromJson(decoded);
          notifyListeners();
          if (_user.username.isNotEmpty && _user.role != UserRole.spectator) {
            final fresh = await SupabaseService.instance.syncSession(_user);
            if (fresh != null) {
              await setUser(fresh);
            }
          }
        }
      }
    } catch (_) {
      // Keep guest state on storage read errors
    }
  }

  Future<void> setUser(UserSession session) async {
    _user = session;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_storageKey, jsonEncode(session.toJson()));
    } catch (_) {}
  }

  Future<void> switchDualRole() async {
    if (!_user.hasDualRole) return;
    final nextRole =
        _user.role == UserRole.organizer ? UserRole.captain : UserRole.organizer;
    await setUser(_user.copyWith(role: nextRole));
  }

  Future<void> logout() async {
    _user = UserSession.guest();
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_storageKey);
    } catch (_) {}
  }
}
