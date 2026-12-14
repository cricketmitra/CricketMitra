import 'dart:async';
import 'dart:convert';
import 'package:apivideo_live_stream/apivideo_live_stream.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:share_plus/share_plus.dart';
import '../core/supabase_config.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';

class YouTubeLiveCameraScreen extends StatefulWidget {
  final MatchModel match;
  final String broadcastId;
  final String rtmpUrl;
  final String streamKey;
  final String watchUrl;

  const YouTubeLiveCameraScreen({
    super.key,
    required this.match,
    this.broadcastId = '',
    required this.rtmpUrl,
    required this.streamKey,
    required this.watchUrl,
  });

  @override
  State<YouTubeLiveCameraScreen> createState() => _YouTubeLiveCameraScreenState();
}

class _YouTubeLiveCameraScreenState extends State<YouTubeLiveCameraScreen> {
  static const _broadcastChannel = MethodChannel('in.cricketmitra.app/broadcast');

  ApiVideoLiveStreamController? _controller;
  bool _ready = false;
  bool _streaming = false;
  bool _muted = false;
  bool _isLandscape = true;
  bool _is1080p = true;
  bool _showScoreOverlay = true;
  bool _dndActive = false;
  bool _uploadingThumb = false;
  Uint8List? _thumbPreview;
  String? _error;
  String _netLabel = 'Checking Net...';
  bool _netGood = true;

  late MatchModel _liveMatch;
  Timer? _scoreTimer;
  Timer? _durationTimer;
  int _elapsedSeconds = 0;

  @override
  void initState() {
    super.initState();
    _liveMatch = widget.match;
    _applyLandscapeMode(true);
    _setKeepScreenOn(true);
    _initCamera();
    _runSpeedCheck();
    _scoreTimer = Timer.periodic(const Duration(seconds: 4), (_) => _refreshScore());
  }

  Future<void> _runSpeedCheck() async {
    if (mounted) setState(() => _netLabel = 'Checking Net...');
    final sw = Stopwatch()..start();
    try {
      await http.get(Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/status')).timeout(const Duration(seconds: 4));
      sw.stop();
      final ms = sw.elapsedMilliseconds;
      final weak = ms > 1200;
      if (mounted) {
        setState(() {
          _netGood = !weak;
          _netLabel = weak ? 'Slow Net (${ms}ms) • 720p' : 'Fast Net (${ms}ms)';
        });
        if (weak && _is1080p && _controller != null) {
          await _controller!.setVideoConfig(VideoConfig(bitrate: 2500000, resolution: Resolution.RESOLUTION_720, fps: 30));
          if (mounted) setState(() => _is1080p = false);
        }
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _netGood = false;
          _netLabel = 'Weak Net';
        });
      }
    }
  }

  Future<void> _applyLandscapeMode(bool landscape) async {
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    if (landscape) {
      await SystemChrome.setPreferredOrientations([
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
    } else {
      await SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
        DeviceOrientation.portraitDown,
      ]);
    }
    if (mounted) setState(() => _isLandscape = landscape);
  }

  Future<void> _setKeepScreenOn(bool enabled) async {
    try {
      await _broadcastChannel.invokeMethod('setKeepScreenOn', {'enabled': enabled});
    } catch (_) {}
  }

  Future<bool> _toggleDndMode(bool enable, {bool promptIfDenied = true}) async {
    try {
      final granted = await _broadcastChannel.invokeMethod<bool>('isDndPermissionGranted') ?? false;
      if (!granted) {
        if (promptIfDenied && mounted && enable) {
          final go = await showDialog<bool>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Silence Calls & SMS During Live?'),
              content: const Text(
                'Allow Do Not Disturb access for CricketMitra so incoming calls and SMS notifications stay silent while you are broadcasting live.',
              ),
              actions: [
                TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Later')),
                ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Allow DND')),
              ],
            ),
          );
          if (go == true) {
            await _broadcastChannel.invokeMethod('openDndSettings');
          }
        }
        return false;
      }
      final ok = await _broadcastChannel.invokeMethod<bool>('setDndMode', {'enabled': enable}) ?? false;
      if (mounted) setState(() => _dndActive = enable && ok);
      return ok;
    } catch (_) {
      return false;
    }
  }

  Future<void> _refreshScore() async {
    final rows = await SupabaseService.instance.fetchMatches();
    if (!mounted) return;
    final found = rows.where((m) => m.id == widget.match.id).firstOrNull;
    if (found != null) {
      setState(() => _liveMatch = found);
    }
  }

  Future<void> _initCamera() async {
    final cam = await Permission.camera.request();
    final mic = await Permission.microphone.request();
    if (!cam.isGranted || !mic.isGranted) {
      if (mounted) {
        setState(() => _error = 'Camera and Microphone permissions are required to broadcast live.');
      }
      return;
    }

    final ctrl = ApiVideoLiveStreamController(
      initialAudioConfig: AudioConfig(
        bitrate: 192000,
        channel: Channel.stereo,
        sampleRate: SampleRate.kHz_44_1,
        enableEchoCanceler: true,
        enableNoiseSuppressor: true,
      ),
      initialVideoConfig: VideoConfig(
        bitrate: 4500000,
        resolution: Resolution.RESOLUTION_1080,
        fps: 30,
      ),
      onConnectionSuccess: () {
        if (mounted) {
          setState(() {
            _streaming = true;
            _elapsedSeconds = 0;
          });
          _durationTimer?.cancel();
          _durationTimer = Timer.periodic(const Duration(seconds: 1), (_) {
            if (mounted && _streaming) setState(() => _elapsedSeconds++);
          });
          _toggleDndMode(true, promptIfDenied: true);
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Connected to YouTube Live! Screen will stay awake.')),
          );
        }
      },
      onConnectionFailed: (reason) {
        if (mounted) {
          _durationTimer?.cancel();
          setState(() => _streaming = false);
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Stream connection failed: $reason')),
          );
        }
      },
      onDisconnection: () {
        if (mounted) {
          _durationTimer?.cancel();
          setState(() => _streaming = false);
          _toggleDndMode(false, promptIfDenied: false);
        }
      },
    );

    try {
      await ctrl.initialize();
      if (!mounted) {
        ctrl.dispose();
        return;
      }
      setState(() {
        _controller = ctrl;
        _ready = true;
      });
    } catch (e) {
      if (mounted) setState(() => _error = 'Camera init failed: $e');
    }
  }

  Future<void> _toggleStream() async {
    final ctrl = _controller;
    if (ctrl == null) return;
    if (_streaming) {
      await ctrl.stopStreaming();
      _durationTimer?.cancel();
      await _toggleDndMode(false, promptIfDenied: false);
      if (mounted) setState(() => _streaming = false);
    } else {
      if (widget.streamKey.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Missing YouTube Stream Key.')),
        );
        return;
      }
      await ctrl.startStreaming(streamKey: widget.streamKey, url: widget.rtmpUrl);
    }
  }

  Future<void> _toggleQuality() async {
    final ctrl = _controller;
    if (ctrl == null) return;
    final next1080 = !_is1080p;
    try {
      await ctrl.setVideoConfig(
        next1080
            ? VideoConfig(bitrate: 4500000, resolution: Resolution.RESOLUTION_1080, fps: 30)
            : VideoConfig(bitrate: 2500000, resolution: Resolution.RESOLUTION_720, fps: 30),
      );
      if (mounted) {
        setState(() => _is1080p = next1080);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Video quality switched to ${next1080 ? "1080p Full HD (4.5 Mbps)" : "720p HD (2.5 Mbps)"}')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Quality switch failed: $e')));
      }
    }
  }

  Future<void> _pickAndUploadThumbnail() async {
    if (widget.broadcastId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Broadcast ID missing. Start 1-Tap YouTube Live from Match Scorer first.')),
      );
      return;
    }
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1280,
      maxHeight: 720,
      imageQuality: 90,
    );
    if (picked == null) return;

    final bytes = await picked.readAsBytes();
    if (!mounted) return;
    setState(() {
      _thumbPreview = bytes;
      _uploadingThumb = true;
    });

    try {
      final mime = picked.path.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      final res = await http.post(
        Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/thumbnail'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'broadcastId': widget.broadcastId,
          'imageBase64': base64Encode(bytes),
          'mimeType': mime,
        }),
      );
      final data = jsonDecode(res.body);
      if (!mounted) return;
      if (res.statusCode < 300 && data['success'] == true) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('YouTube Live Thumbnail updated!')),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(data['error']?.toString() ?? 'Thumbnail upload failed')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Thumbnail upload error: $e')));
      }
    } finally {
      if (mounted) setState(() => _uploadingThumb = false);
    }
  }

  String _formatDuration(int totalSeconds) {
    final h = (totalSeconds ~/ 3600).toString().padLeft(2, '0');
    final m = ((totalSeconds % 3600) ~/ 60).toString().padLeft(2, '0');
    final s = (totalSeconds % 60).toString().padLeft(2, '0');
    return h == '00' ? '$m:$s' : '$h:$m:$s';
  }

  String _crrText() {
    if (_liveMatch.balls <= 0) return '0.00';
    final overs = _liveMatch.balls / 6.0;
    return (_liveMatch.runs / overs).toStringAsFixed(2);
  }

  @override
  void dispose() {
    _scoreTimer?.cancel();
    _durationTimer?.cancel();
    _setKeepScreenOn(false);
    _toggleDndMode(false, promptIfDenied: false);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.portraitUp,
      DeviceOrientation.portraitDown,
    ]);
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        fit: StackFit.expand,
        children: [
          if (_error != null)
            Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Text(_error!, style: const TextStyle(color: Colors.white, fontSize: 15), textAlign: TextAlign.center),
              ),
            )
          else if (!_ready || _controller == null)
            const Center(child: CircularProgressIndicator(color: AppColors.emerald))
          else
            ApiVideoCameraPreview(controller: _controller!),

          // Top Broadcast Toolbar
          Positioned(
            top: 12,
            left: 14,
            right: 14,
            child: SafeArea(
              child: Row(
                children: [
                  _topIconBtn(
                    icon: Icons.arrow_back_rounded,
                    tooltip: 'Exit Broadcast',
                    onTap: () => Navigator.pop(context),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: _streaming ? AppColors.danger : Colors.black.withValues(alpha: 0.65),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: Colors.white24),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.circle, size: 10, color: _streaming ? Colors.white : Colors.white54),
                        const SizedBox(width: 6),
                        Text(
                          _streaming ? 'LIVE ${_formatDuration(_elapsedSeconds)}' : 'PREVIEW',
                          style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w900),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  _pillBtn(
                    label: _is1080p ? '1080p HD' : '720p',
                    icon: Icons.hd_rounded,
                    active: _is1080p,
                    onTap: _toggleQuality,
                  ),
                  const SizedBox(width: 6),
                  _pillBtn(
                    label: _netLabel,
                    icon: _netGood ? Icons.network_check_rounded : Icons.signal_cellular_alt_1_bar_rounded,
                    active: _netGood,
                    onTap: _runSpeedCheck,
                  ),
                  const Spacer(),
                  _topIconBtn(
                    icon: _showScoreOverlay ? Icons.scoreboard_rounded : Icons.scoreboard_outlined,
                    tooltip: 'Toggle Score Overlay',
                    active: _showScoreOverlay,
                    onTap: () => setState(() => _showScoreOverlay = !_showScoreOverlay),
                  ),
                  const SizedBox(width: 6),
                  _topIconBtn(
                    icon: _dndActive ? Icons.notifications_off_rounded : Icons.notifications_active_outlined,
                    tooltip: _dndActive ? 'Calls/SMS Silenced (DND On)' : 'Silence Calls & SMS',
                    active: _dndActive,
                    onTap: () => _toggleDndMode(!_dndActive, promptIfDenied: true),
                  ),
                  const SizedBox(width: 6),
                  _topIconBtn(
                    icon: _isLandscape ? Icons.screen_rotation_rounded : Icons.stay_current_landscape_rounded,
                    tooltip: _isLandscape ? 'Switch to Portrait' : 'Switch to Landscape',
                    onTap: () => _applyLandscapeMode(!_isLandscape),
                  ),
                  const SizedBox(width: 6),
                  _topIconBtn(
                    icon: _uploadingThumb ? Icons.hourglass_top_rounded : Icons.image_rounded,
                    tooltip: 'Set YouTube Thumbnail',
                    onTap: _uploadingThumb ? null : _pickAndUploadThumbnail,
                  ),
                  if (widget.watchUrl.isNotEmpty) ...[
                    const SizedBox(width: 6),
                    _topIconBtn(
                      icon: Icons.share_rounded,
                      tooltip: 'Share Live Link',
                      onTap: () => Share.share('Watch ${_liveMatch.teamAName} vs ${_liveMatch.teamBName} LIVE on CricketMitra:\n${widget.watchUrl}'),
                    ),
                  ],
                ],
              ),
            ),
          ),

          // Selected Thumbnail Mini Badge (top-right under toolbar)
          if (_thumbPreview != null)
            Positioned(
              top: 66,
              right: 16,
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: Colors.black87,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: AppColors.emerald, width: 1.5),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(6),
                      child: Image.memory(_thumbPreview!, width: 48, height: 28, fit: BoxFit.cover),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      _uploadingThumb ? 'Uploading...' : 'Thumb Set',
                      style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(width: 4),
                  ],
                ),
              ),
            ),

          // Broadcast Live Scoreboard Overlay + Bottom Controls
          Positioned(
            left: 14,
            right: 14,
            bottom: 14,
            child: SafeArea(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  if (_showScoreOverlay)
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              const Color(0xFF062C1E).withValues(alpha: 0.92),
                              const Color(0xFF0B4631).withValues(alpha: 0.92),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AppColors.emerald.withValues(alpha: 0.7), width: 1.5),
                          boxShadow: [
                            BoxShadow(color: Colors.black.withValues(alpha: 0.5), blurRadius: 12),
                          ],
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFF59E0B),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Text(
                                    _liveMatch.roundName.isNotEmpty ? _liveMatch.roundName.toUpperCase() : 'LIVE CRICKET',
                                    style: const TextStyle(color: Colors.black, fontSize: 9, fontWeight: FontWeight.w900),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    '${_liveMatch.teamAName} vs ${_liveMatch.teamBName}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 5),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.baseline,
                              textBaseline: TextBaseline.alphabetic,
                              children: [
                                Text(
                                  '${_liveMatch.runs}/${_liveMatch.wickets}',
                                  style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  '(${_liveMatch.oversFormatted}/${_liveMatch.overs} ov)',
                                  style: const TextStyle(color: Colors.white70, fontSize: 13, fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(width: 10),
                                Text(
                                  'CRR ${_crrText()}',
                                  style: const TextStyle(color: Color(0xFF6EE7B7), fontSize: 11, fontWeight: FontWeight.w800),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '🏏 ${_liveMatch.strikerName}* • ${_liveMatch.nonStrikerName}   |   ⚾ ${_liveMatch.bowlerName}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    const Spacer(),
                  const SizedBox(width: 12),
                  // Camera, Mic & Go Live Controls
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.72),
                      borderRadius: BorderRadius.circular(28),
                      border: Border.all(color: Colors.white24),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: _muted ? 'Unmute Mic' : 'Mute Mic',
                          onPressed: () async {
                            await _controller?.toggleMute();
                            if (mounted) setState(() => _muted = !_muted);
                          },
                          icon: Icon(_muted ? Icons.mic_off_rounded : Icons.mic_rounded, color: _muted ? AppColors.danger : Colors.white),
                        ),
                        const SizedBox(width: 4),
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _streaming ? AppColors.danger : AppColors.emerald,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
                          ),
                          onPressed: _toggleStream,
                          icon: Icon(_streaming ? Icons.stop_rounded : Icons.podcasts_rounded, size: 20),
                          label: Text(_streaming ? 'STOP LIVE' : 'GO LIVE', style: const TextStyle(fontWeight: FontWeight.w900)),
                        ),
                        const SizedBox(width: 4),
                        IconButton(
                          tooltip: 'Switch Camera',
                          onPressed: () => _controller?.switchCamera(),
                          icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _topIconBtn({
    required IconData icon,
    required String tooltip,
    VoidCallback? onTap,
    bool active = false,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: active ? AppColors.emerald.withValues(alpha: 0.85) : Colors.black.withValues(alpha: 0.6),
            shape: BoxShape.circle,
            border: Border.all(color: active ? AppColors.emerald : Colors.white24),
          ),
          child: Icon(icon, color: Colors.white, size: 19),
        ),
      ),
    );
  }

  Widget _pillBtn({
    required String label,
    required IconData icon,
    required bool active,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: active ? AppColors.emerald.withValues(alpha: 0.85) : Colors.black.withValues(alpha: 0.6),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: active ? AppColors.emerald : Colors.white24),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: Colors.white, size: 15),
            const SizedBox(width: 4),
            Text(label, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)),
          ],
        ),
      ),
    );
  }
}
