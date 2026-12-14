import 'dart:async';
import 'package:apivideo_live_stream/apivideo_live_stream.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../services/supabase_service.dart';

class YouTubeLiveCameraScreen extends StatefulWidget {
  final MatchModel match;
  final String rtmpUrl;
  final String streamKey;
  final String watchUrl;

  const YouTubeLiveCameraScreen({
    super.key,
    required this.match,
    required this.rtmpUrl,
    required this.streamKey,
    required this.watchUrl,
  });

  @override
  State<YouTubeLiveCameraScreen> createState() => _YouTubeLiveCameraScreenState();
}

class _YouTubeLiveCameraScreenState extends State<YouTubeLiveCameraScreen> {
  ApiVideoLiveStreamController? _controller;
  bool _ready = false;
  bool _streaming = false;
  bool _muted = false;
  String? _error;
  late MatchModel _liveMatch;
  Timer? _scoreTimer;

  @override
  void initState() {
    super.initState();
    _liveMatch = widget.match;
    _initCamera();
    _scoreTimer = Timer.periodic(const Duration(seconds: 6), (_) => _refreshScore());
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
      initialAudioConfig: AudioConfig(),
      initialVideoConfig: VideoConfig.withDefaultBitrate(resolution: Resolution.RESOLUTION_720),
      onConnectionSuccess: () {
        if (mounted) {
          setState(() => _streaming = true);
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Connected to YouTube Live!')),
          );
        }
      },
      onConnectionFailed: (reason) {
        if (mounted) {
          setState(() => _streaming = false);
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Stream connection failed: $reason')),
          );
        }
      },
      onDisconnection: () {
        if (mounted) setState(() => _streaming = false);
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

  @override
  void dispose() {
    _scoreTimer?.cancel();
    _controller?.dispose();
    super.dispose();
  }

  Future<void> _toggleStream() async {
    final ctrl = _controller;
    if (ctrl == null) return;
    if (_streaming) {
      await ctrl.stopStreaming();
      if (mounted) setState(() => _streaming = false);
    } else {
      if (widget.streamKey.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Missing YouTube Stream Key.')),
        );
        return;
      }
      await ctrl.startStreaming(streamName: widget.streamKey, url: widget.rtmpUrl);
    }
  }

  @override
  Widget build(BuildContext context) {
    final oversDec = _liveMatch.balls / 6.0;
    final crr = oversDec > 0 ? (_liveMatch.runs / oversDec).toStringAsFixed(2) : '0.00';

    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (_error != null)
              Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w700),
                    textAlign: TextAlign.center,
                  ),
                ),
              )
            else if (!_ready || _controller == null)
              const Center(child: CircularProgressIndicator(color: AppColors.gold))
            else
              ApiVideoCameraPreview(controller: _controller!),

            // Top Broadcast Controls Bar
            Positioned(
              top: 12,
              left: 12,
              right: 12,
              child: Row(
                children: [
                  CircleAvatar(
                    backgroundColor: Colors.black54,
                    child: IconButton(
                      icon: const Icon(Icons.arrow_back, color: Colors.white),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: _streaming ? AppColors.danger : Colors.black54,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: _streaming ? Colors.white : AppColors.gold),
                    ),
                    child: Text(
                      _streaming ? '● LIVE ON YOUTUBE' : 'STANDBY',
                      style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w900),
                    ),
                  ),
                  const Spacer(),
                  if (_controller != null) ...[
                    CircleAvatar(
                      backgroundColor: Colors.black54,
                      child: IconButton(
                        icon: Icon(_muted ? Icons.mic_off : Icons.mic, color: Colors.white),
                        onPressed: () async {
                          await _controller!.toggleMute();
                          setState(() => _muted = !_muted);
                        },
                      ),
                    ),
                    const SizedBox(width: 8),
                    CircleAvatar(
                      backgroundColor: Colors.black54,
                      child: IconButton(
                        icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white),
                        onPressed: () => _controller!.switchCamera(),
                      ),
                    ),
                  ],
                ],
              ),
            ),

            // Bottom Live Scoreboard HUD + Stream Action
            Positioned(
              bottom: 14,
              left: 14,
              right: 14,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppColors.emeraldDark.withValues(alpha: 0.92),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.gold, width: 1.5),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${_liveMatch.teamAName} vs ${_liveMatch.teamBName}',
                                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 13),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              Text(
                                '★ ${_liveMatch.strikerName} • 🎯 ${_liveMatch.bowlerName}',
                                style: const TextStyle(color: Colors.white70, fontSize: 10, fontWeight: FontWeight.w600),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ],
                          ),
                        ),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              '${_liveMatch.runs}/${_liveMatch.wickets}',
                              style: const TextStyle(color: AppColors.gold, fontWeight: FontWeight.w900, fontSize: 22),
                            ),
                            Text(
                              '${_liveMatch.oversFormatted}/${_liveMatch.overs} ov • CRR $crr',
                              style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w700),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _streaming ? AppColors.danger : AppColors.emerald,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          onPressed: _ready ? _toggleStream : null,
                          icon: Icon(_streaming ? Icons.stop_circle_outlined : Icons.videocam_rounded),
                          label: Text(_streaming ? 'STOP LIVE STREAM' : 'GO LIVE ON YOUTUBE'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton.filled(
                        style: IconButton.styleFrom(backgroundColor: Colors.black87),
                        tooltip: 'Copy Watch URL',
                        onPressed: () {
                          Clipboard.setData(ClipboardData(text: widget.watchUrl));
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('YouTube Watch URL copied!')),
                          );
                        },
                        icon: const Icon(Icons.share, color: AppColors.gold),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
