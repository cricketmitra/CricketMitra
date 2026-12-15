import 'dart:convert';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import '../core/supabase_config.dart';

@pragma('vm:entry-point')
Future<void> _firebaseBgHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
  } catch (_) {}
}

class PushService {
  static bool _initialized = false;
  static const _notifyChannel = MethodChannel('in.cricketmitra.app/notify');

  static Future<void> showLocalNotification(String title, String body) async {
    try {
      await _notifyChannel.invokeMethod('showLocalNotification', {'title': title, 'body': body});
    } catch (_) {}
  }

  static Future<void> init({String? userId}) async {
    if (_initialized) return;
    _initialized = true;
    try {
      await Firebase.initializeApp();
      FirebaseMessaging.onBackgroundMessage(_firebaseBgHandler);

      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(alert: true, badge: true, sound: true);
      await messaging.subscribeToTopic('all_users');

      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) {
        await _saveTokenToSupabase(token, userId: userId);
      }
      messaging.onTokenRefresh.listen((newToken) {
        _saveTokenToSupabase(newToken, userId: userId);
      });
      FirebaseMessaging.onMessage.listen((msg) {
        final t = msg.notification?.title ?? 'Cricket Mitra';
        final b = msg.notification?.body ?? '';
        if (b.isNotEmpty) showLocalNotification(t, b);
      });
    } catch (e) {
      if (kDebugMode) {
        debugPrint('PushService init skipped: $e');
      }
    }
  }

  static Future<void> _saveTokenToSupabase(String token, {String? userId}) async {
    try {
      await http.post(
        Uri.parse('${SupabaseConfig.url}/rest/v1/user_devices'),
        headers: {
          'apikey': SupabaseConfig.anonKey,
          'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates',
        },
        body: jsonEncode({
          'fcm_token': token,
          'platform': 'android',
          if (userId != null && userId.isNotEmpty) 'user_id': userId,
          'updated_at': DateTime.now().toIso8601String(),
        }),
      );
    } catch (_) {}
  }
}
