import 'dart:convert';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import '../core/supabase_config.dart';
import 'supabase_service.dart';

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
    final token = SupabaseService.instance.sessionToken;
    if (token == null || token.isEmpty) return;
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
      final session = SupabaseService.instance.sessionToken;
      if (session == null || session.isEmpty) return;
      await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/notifications/device'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $session',
        },
        body: jsonEncode({'token': token, 'platform': 'android'}),
      );
    } catch (_) {}
  }
}
