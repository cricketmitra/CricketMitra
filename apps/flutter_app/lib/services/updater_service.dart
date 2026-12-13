import 'dart:convert';
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import '../core/supabase_config.dart';

class RemoteAppVersion {
  final int versionCode;
  final String versionName;
  final String apkUrl;
  final String fileSize;
  final List<String> changelog;

  const RemoteAppVersion({
    required this.versionCode,
    required this.versionName,
    required this.apkUrl,
    this.fileSize = '',
    this.changelog = const [],
  });
}

class UpdaterService {
  static const _channel = MethodChannel('in.cricketmitra.app/updater');

  static Future<Map<String, dynamic>> getCurrentVersion() async {
    try {
      final res = await _channel.invokeMethod<Map<dynamic, dynamic>>('getVersionInfo');
      if (res != null) {
        return {
          'versionCode': int.tryParse(res['versionCode']?.toString() ?? '200') ?? 200,
          'versionName': res['versionName']?.toString() ?? '2.0.0',
        };
      }
    } catch (_) {}
    return {'versionCode': 200, 'versionName': '2.0.0'};
  }

  static Future<RemoteAppVersion?> checkForUpdate() async {
    try {
      final res = await http.get(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/app/latest?t=${DateTime.now().millisecondsSinceEpoch}'),
      );
      if (res.statusCode != 200) return null;
      final data = jsonDecode(res.body);
      if (data is! Map<String, dynamic>) return null;
      final remoteCode = int.tryParse(data['versionCode']?.toString() ?? '0') ?? 0;
      final apkUrl = data['apkUrl']?.toString() ?? '';
      if (remoteCode <= 0 || apkUrl.isEmpty) return null;

      final current = await getCurrentVersion();
      final currentCode = current['versionCode'] as int;
      if (remoteCode <= currentCode) return null;

      final rawLog = data['changelog'];
      final log = rawLog is List ? rawLog.map((e) => e.toString()).toList() : <String>[];
      return RemoteAppVersion(
        versionCode: remoteCode,
        versionName: data['versionName']?.toString() ?? '2.0.0',
        apkUrl: apkUrl,
        fileSize: data['fileSize']?.toString() ?? '',
        changelog: log,
      );
    } catch (_) {
      return null;
    }
  }

  static Future<String?> downloadAndInstall(
    String apkUrl, {
    void Function(double progress)? onProgress,
  }) async {
    try {
      final client = http.Client();
      final req = http.Request('GET', Uri.parse(apkUrl));
      final streamed = await client.send(req);
      if (streamed.statusCode >= 400) {
        client.close();
        return 'Download failed (HTTP ${streamed.statusCode})';
      }
      final dir = await getTemporaryDirectory();
      final file = File('${dir.path}/cricketmitra_update.apk');
      final sink = file.openWrite();
      final total = streamed.contentLength ?? 0;
      var received = 0;

      await for (final chunk in streamed.stream) {
        sink.add(chunk);
        received += chunk.length;
        if (total > 0 && onProgress != null) {
          onProgress(received / total);
        }
      }
      await sink.flush();
      await sink.close();
      client.close();

      await _channel.invokeMethod('installApk', {'path': file.path});
      return null;
    } catch (e) {
      return 'Update failed: $e';
    }
  }
}
