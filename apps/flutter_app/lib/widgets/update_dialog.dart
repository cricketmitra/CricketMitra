import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../core/theme.dart';
import '../services/updater_service.dart';

class UpdateDialog extends StatefulWidget {
  final RemoteAppVersion version;

  const UpdateDialog({super.key, required this.version});

  @override
  State<UpdateDialog> createState() => _UpdateDialogState();
}

class _UpdateDialogState extends State<UpdateDialog> {
  bool _downloading = false;
  double _progress = 0;
  String? _error;

  Future<void> _startUpdate() async {
    setState(() {
      _downloading = true;
      _error = null;
      _progress = 0;
    });
    final err = await UpdaterService.downloadAndInstall(
      widget.version.apkUrl,
      expectedSha256: widget.version.sha256,
      onProgress: (p) {
        if (mounted) setState(() => _progress = p);
      },
    );
    if (mounted) {
      setState(() {
        _downloading = false;
        _error = err;
      });
      if (err == null) Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      title: Row(
        children: [
          const Icon(Icons.system_update, color: AppColors.emerald),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Update Available (v${widget.version.versionName})',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
            ),
          ),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (widget.version.fileSize.isNotEmpty)
            Text(
              'Size: ${widget.version.fileSize} • Build #${widget.version.versionCode}',
              style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
            ),
          const SizedBox(height: 10),
          ...widget.version.changelog.map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text('• $item', style: const TextStyle(fontSize: 12)),
            ),
          ),
          if (_downloading) ...[
            const SizedBox(height: 14),
            LinearProgressIndicator(
              value: _progress > 0 ? _progress : null,
              color: AppColors.emerald,
            ),
            const SizedBox(height: 6),
            Text(
              'Downloading... ${(_progress * 100).toStringAsFixed(0)}%',
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: const TextStyle(fontSize: 12, color: AppColors.danger)),
          ],
        ],
      ),
      actions: [
        if (!_downloading)
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Later'),
          ),
        if (!_downloading)
          TextButton(
            onPressed: () async {
              final uri = Uri.tryParse(widget.version.apkUrl);
              if (uri != null) {
                await launchUrl(uri, mode: LaunchMode.externalApplication);
              }
            },
            child: const Text('Browser'),
          ),
        ElevatedButton(
          onPressed: _downloading ? null : _startUpdate,
          child: Text(_downloading ? 'Updating...' : 'Update Now'),
        ),
      ],
    );
  }
}
