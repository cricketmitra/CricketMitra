import 'package:flutter/material.dart';
import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:image_picker/image_picker.dart';
import '../core/theme.dart';

/// Free, offline, on-device OCR scanner that extracts UPPERCASE player names
/// from a photo of a handwritten or printed team list.
class PlayerListScanner {
  static final RegExp _leadingIndex = RegExp(r'^[\s\d]+[.)\-:]?\s*');
  static final RegExp _noiseWords = RegExp(
    r'^(player\s*list|team\s*name|team|squad|captain|vice\s*captain|vc|name|sr\.?\s*no|s\.?\s*no|sl\.?\s*no|mobile|phone|contact|date|venue|signature|total|coach|manager|playing\s*xi|xi|extra|extras)$',
    caseSensitive: false,
  );

  /// Opens Camera/Gallery picker, runs on-device OCR, lets user review/toggle
  /// detected names, and returns confirmed UPPERCASE player names.
  static Future<List<String>> scanAndPickNames(
    BuildContext context, {
    Set<String> existingNames = const {},
  }) async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Scan Player List Photo',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 4),
              const Text(
                'Take a clear photo of the team list to extract & add all players in 1 tap (works offline!).',
                style: TextStyle(fontSize: 12, color: AppColors.textMuted),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: const Icon(Icons.camera_alt_rounded, color: AppColors.emerald),
                title: const Text('Take Photo (Camera)', style: TextStyle(fontWeight: FontWeight.w800)),
                onTap: () => Navigator.pop(ctx, ImageSource.camera),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_rounded, color: AppColors.emerald),
                title: const Text('Pick from Gallery', style: TextStyle(fontWeight: FontWeight.w800)),
                onTap: () => Navigator.pop(ctx, ImageSource.gallery),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null || !context.mounted) return [];

    XFile? picked;
    try {
      picked = await ImagePicker().pickImage(
        source: source,
        imageQuality: 92,
        maxWidth: 1600,
      );
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Camera/Gallery permission denied or unavailable.')),
        );
      }
      return [];
    }
    if (picked == null || !context.mounted) return [];

    // Show brief loading indicator while on-device OCR runs
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const PopScope(
        canPop: false,
        child: Center(
          child: Card(
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: 24, vertical: 18),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.5)),
                  SizedBox(width: 14),
                  Text('Scanning player names...', style: TextStyle(fontWeight: FontWeight.w700)),
                ],
              ),
            ),
          ),
        ),
      ),
    );

    final recognizer = TextRecognizer(script: TextRecognitionScript.latin);
    List<String> extracted = [];
    try {
      final inputImage = InputImage.fromFilePath(picked.path);
      final recognized = await recognizer.processImage(inputImage);
      extracted = _extractPlayerNames(recognized.text, existingNames: existingNames);
    } catch (_) {
      if (context.mounted) {
        Navigator.of(context, rootNavigator: true).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not read text from this photo. Try a clearer, well-lit image.')),
        );
      }
      return [];
    } finally {
      await recognizer.close();
    }

    if (!context.mounted) return [];
    Navigator.of(context, rootNavigator: true).pop();
    if (extracted.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No player names detected in this photo. Try zooming closer to the list.')),
      );
      return [];
    }

    final selected = List<bool>.filled(extracted.length, true);
    final result = await showDialog<List<String>>(
      context: context,
      builder: (dCtx) => StatefulBuilder(
        builder: (dCtx, setDlg) {
          final count = selected.where((e) => e).length;
          return AlertDialog(
            title: Text(
              'Scanned Players (${extracted.length})',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
            ),
            content: SizedBox(
              width: 320,
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: extracted.length,
                itemBuilder: (_, idx) => CheckboxListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  value: selected[idx],
                  title: Text(
                    extracted[idx],
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                  ),
                  onChanged: (v) => setDlg(() => selected[idx] = v == true),
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dCtx, <String>[]),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: count == 0
                    ? null
                    : () {
                        final out = <String>[];
                        for (var i = 0; i < extracted.length; i++) {
                          if (selected[i]) out.add(extracted[i]);
                        }
                        Navigator.pop(dCtx, out);
                      },
                child: Text('Add Selected ($count)'),
              ),
            ],
          );
        },
      ),
    );
    return result ?? [];
  }

  static String _normalizeForDup(String input) =>
      input.replaceAll(RegExp(r'[^A-Za-z0-9\s]'), ' ').replaceAll(RegExp(r'\s+'), ' ').trim().toLowerCase();

  static List<String> _extractPlayerNames(
    String rawText, {
    Set<String> existingNames = const {},
  }) {
    final existingNorm = existingNames.map(_normalizeForDup).where((e) => e.isNotEmpty).toSet();
    final seen = <String>{};
    final out = <String>[];

    for (final line in rawText.split(RegExp(r'[\r\n]+'))) {
      var clean = line.trim();
      if (clean.isEmpty) continue;
      // Remove phone numbers and common role tags like (C), (VC), (WK), - BATSMAN
      clean = clean.replaceAll(RegExp(r'\b\d{10,12}\b'), '');
      clean = clean.replaceAll(RegExp(r'^[•*·\-–—.]+\s*'), '');
      clean = clean.replaceFirst(_leadingIndex, '');
      clean = clean.replaceAll(RegExp(r'^\((c|vc|wk|capt|captain)\)\s*', caseSensitive: false), '');
      clean = clean.replaceAll(RegExp(r'\s*(\((c|vc|wk|capt|captain)\)\s*)+$', caseSensitive: false), '');
      clean = clean.replaceAll(RegExp(r'\s*[-–—]\s*(batsman|batter|bowler|all\s*rounder|wk|keeper|captain|vc|c)\s*$', caseSensitive: false), '');
      clean = clean.replaceAll(RegExp(r"[^A-Za-z\s.'-]"), ' ');
      clean = clean.replaceAll(RegExp(r'^[\s.\-]+|[\s.\-]+$'), '');
      clean = clean.replaceAll(RegExp(r'\s+'), ' ').trim().toUpperCase();
      final letterCount = clean.replaceAll(RegExp(r'[^A-Z]'), '').length;
      if (letterCount < 2 || clean.length > 32) continue;
      if (_noiseWords.hasMatch(clean)) continue;
      final norm = _normalizeForDup(clean);
      if (norm.isEmpty || existingNorm.contains(norm) || seen.contains(norm)) continue;
      seen.add(norm);
      out.add(clean);
    }
    return out;
  }
}
