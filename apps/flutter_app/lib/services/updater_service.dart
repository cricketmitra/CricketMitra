import 'dart:convert';
import 'dart:io';
import 'package:crypto/crypto.dart';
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
  final String? sha256;

  const RemoteAppVersion({
    required this.versionCode,
    required this.versionName,
    required this.apkUrl,
    this.fileSize = '',
    this.changelog = const [],
    this.sha256,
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
        sha256: (data['sha256']?.toString().trim().isNotEmpty == true)
            ? data['sha256'].toString().trim().toLowerCase()
            : null,
      );
    } catch (_) {
      return null;
    }
  }

  static Future<String?> downloadAndInstall(
    String apkUrl, {
    String? expectedSha256,
    void Function(double progress)? onProgress,
  }) async {
    try {
      final parsed = Uri.tryParse(apkUrl);
      if (parsed == null || parsed.scheme.toLowerCase() != 'https') {
        return 'Update URL must use HTTPS.';
      }
      final client = http.Client();
      try {
        final req = http.Request('GET', parsed);
        final streamed = await client.send(req);
        if (streamed.statusCode >= 400) {
          return 'Download failed (HTTP ${streamed.statusCode})';
        }
        final total = streamed.contentLength ?? 0;
        if (total > 300 * 1024 * 1024) {
          return 'Update package is unexpectedly large.';
        }
        final dir = await getTemporaryDirectory();
        final updatesDir = Directory('${dir.path}/updates');
        if (!await updatesDir.exists()) {
          await updatesDir.create(recursive: true);
        }
        final file = File('${updatesDir.path}/cricketmitra_update.apk');
        final digestSink = _DigestSink();
        final inputSink = sha256.startChunkedConversion(digestSink);
        final sink = file.openWrite();
        var received = 0;

        await for (final chunk in streamed.stream) {
          received += chunk.length;
          if (received > 300 * 1024 * 1024) {
            await sink.close();
            await file.delete();
            return 'Update package exceeds the maximum allowed size.';
          }
          sink.add(chunk);
          inputSink.add(chunk);
          if (total > 0 && onProgress != null) {
            onProgress(received / total);
          }
        }
        await sink.flush();
        await sink.close();
        inputSink.close();
        final digest = digestSink.value.toString().toLowerCase();
        final expected = expectedSha256?.trim().toLowerCase();
        if (expected != null && expected.isNotEmpty && expected != digest) {
          await file.delete();
          return 'Update package checksum verification failed.';
        }

        await _channel.invokeMethod('installApk', {'path': file.path});
        return null;
      } finally {
        client.close();
      }
    } catch (e) {
      return 'Update failed: $e';
    }
  }
}

class _DigestSink implements Sink<Digest> {
  Digest? _value;
  Digest get value => _value!;

  @override
  void add(Digest data) {
    _value = data;
  }

  @override
  void close() {}
}
