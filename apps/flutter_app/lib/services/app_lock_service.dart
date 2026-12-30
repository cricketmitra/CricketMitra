import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Native Android Fingerprint / Face / Phone PIN / Pattern app-lock service.
/// Uses Android's built-in KeyguardManager so it works offline with zero extra
/// dependencies and never locks out users whose phone has no screen lock set.
class AppLockService extends ChangeNotifier {
  AppLockService._();
  static final AppLockService instance = AppLockService._();

  static const _channel = MethodChannel('in.cricketmitra.app/security');
  static const _prefKey = 'cm_app_lock_enabled';

  bool _enabled = true; // Default ON for logged-in users as requested
  bool _hydrated = false;

  bool get enabled => _enabled;
  bool get hydrated => _hydrated;

  Future<void> hydrate() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _enabled = prefs.getBool(_prefKey) ?? true;
    } catch (_) {
      _enabled = true;
    }
    _hydrated = true;
    notifyListeners();
  }

  Future<void> setEnabled(bool value) async {
    _enabled = value;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_prefKey, value);
    } catch (_) {}
  }

  Future<bool> isDeviceSecure() async {
    try {
      final res = await _channel.invokeMethod<bool>('isDeviceSecure');
      return res == true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> authenticate({
    String title = 'Unlock Cricket Mitra',
    String subtitle = 'Verify with your Fingerprint, Face or Phone PIN',
  }) async {
    try {
      final res = await _channel.invokeMethod<bool>('authenticateDevice', {
        'title': title,
        'subtitle': subtitle,
      });
      return res == true;
    } catch (_) {
      return true;
    }
  }
}
