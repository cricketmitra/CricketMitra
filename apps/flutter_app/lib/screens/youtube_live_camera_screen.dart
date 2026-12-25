import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;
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

class _YouTubeLiveCameraScreenState extends State<YouTubeLiveCameraScreen> with WidgetsBindingObserver {
  static const _broadcastChannel = MethodChannel('in.cricketmitra.app/broadcast');
  static const _cameraChannel = MethodChannel('in.cricketmitra.app/burnin_camera');

  bool _ready = false;
  bool _streaming = false;
  bool _paused = false;
  bool _connectingYouTube = false;
  bool _muted = false;
  bool _lanternOn = false;
  bool _is1080p = false;
  bool _realtimeConnected = false;
  String _telemetryText = '720p';
  int _innings = 1;
  int? _targetRuns;
  String _recentBallsText = '';
  bool _hasInitialBurnSync = false;
  bool _showScoreOverlay = true;
  bool _dndActive = false;
  bool _uploadingThumb = false;
  bool _autoThumbDone = false;
  bool _autoThumbInFlight = false;
  int _autoThumbAttempts = 0;
  int _thumbUploadSeq = 0;
  String _thumbStatus = '';
  Timer? _autoThumbTimer;
  bool _touchLocked = false;
  bool _userStopped = false;
  int _reconnectAttempts = 0;
  int _lastBurnRuns = 0;
  int _lastBurnWickets = 0;
  int _lastBurnBalls = 0;
  int _consecutiveBurnWickets = 0;
  int _burnUpdateSeq = 0;
  String _celebrationLabel = '';
  String _creditBannerText = '';
  String _latestBallTag = '';
  bool _lastBurnFreeHit = false;
  double _currentZoom = 1.0;
  double _maxZoom = 4.0;
  int _sRuns = 0;
  int _sBalls = 0;
  int _nsRuns = 0;
  int _nsBalls = 0;
  int _bWkts = 0;
  int _bRuns = 0;
  String _bOvers = '';
  String _battingTeamName = '';
  String _bowlingTeamName = '';
  bool _isFreeHit = false;
  Uint8List? _thumbPreview;
  bool _manualThumbRequested = false;
  String? _error;
  String _netLabel = 'Checking Net...';
  bool _netGood = true;

  bool _interruptedByCallOrBackground = false;
  late MatchModel _liveMatch;
  final ValueNotifier<int> _elapsedNotifier = ValueNotifier<int>(0);
  Timer? _scoreTimer;
  Timer? _durationTimer;
  Timer? _rtHeartbeatTimer;
  WebSocket? _rtSocket;
  DateTime _lastRealtimeAt = DateTime.fromMillisecondsSinceEpoch(0);
  bool _refreshingScore = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _liveMatch = widget.match;
    _lastBurnRuns = _liveMatch.runs;
    _lastBurnWickets = _liveMatch.wickets;
    _lastBurnBalls = _liveMatch.balls;
    _cameraChannel.setMethodCallHandler(_handleNativeCameraEvent);
    _applyLandscapeMode(true);
    _setKeepScreenOn(true);
    _requestPermissions();
    _runSpeedCheck();
    _refreshScore();
    _connectSupabaseRealtime();
    // Automatically set a "Team A vs Team B" YouTube thumbnail as soon as the
    // broadcast starts. Manual camera/gallery photo can still replace it later.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && widget.broadcastId.isNotEmpty) {
        _autoUploadMatchThumbnail();
      }
    });
    // Guaranteed live overlay sync: instant via Supabase Realtime, plus a
    // lightweight 4s fallback whenever Realtime isn't verified or hasn't ticked recently.
    _scoreTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      final staleRt = DateTime.now().difference(_lastRealtimeAt).inSeconds >= 5;
      if (!_realtimeConnected || staleRt) {
        _refreshScore();
      }
    });
  }

  Future<void> _connectSupabaseRealtime() async {
    if (!SupabaseConfig.isConfigured) return;
    try {
      final host = Uri.parse(SupabaseConfig.url).host;
      final wsUrl = 'wss://$host/realtime/v1/websocket?apikey=${Uri.encodeComponent(SupabaseConfig.anonKey)}&vsn=1.0.0';
      _rtSocket?.close();
      final ws = await WebSocket.connect(wsUrl).timeout(const Duration(seconds: 6));
      if (!mounted) {
        ws.close();
        return;
      }
      _rtSocket = ws;
      // Only mark _realtimeConnected = true AFTER Supabase confirms phx_reply status == 'ok'!
      ws.add(jsonEncode({
        'topic': 'realtime:public:match_score_snapshots:match_id=eq.${widget.match.id}',
        'event': 'phx_join',
        'payload': {
          'config': {
            'postgres_changes': [
              {
                'event': '*',
                'schema': 'public',
                'table': 'match_score_snapshots',
                'filter': 'match_id=eq.${widget.match.id}',
              },
              {
                'event': 'UPDATE',
                'schema': 'public',
                'table': 'matches',
                'filter': 'id=eq.${widget.match.id}',
              },
            ]
          }
        },
        'ref': '1',
      }));
      _rtHeartbeatTimer?.cancel();
      _rtHeartbeatTimer = Timer.periodic(const Duration(seconds: 25), (_) {
        try {
          _rtSocket?.add(jsonEncode({'topic': 'phoenix', 'event': 'heartbeat', 'payload': {}, 'ref': 'hb'}));
        } catch (_) {}
      });
      ws.listen(
        (rawMsg) {
          try {
            final msg = jsonDecode(rawMsg.toString());
            if (msg is Map) {
              if (msg['event'] == 'phx_reply' && msg['ref'] == '1') {
                final ok = msg['payload'] is Map && msg['payload']['status'] == 'ok';
                if (mounted) setState(() => _realtimeConnected = ok);
                if (ok) _lastRealtimeAt = DateTime.now();
              } else if (msg['event'] == 'postgres_changes') {
                _lastRealtimeAt = DateTime.now();
                _refreshScore();
              }
            }
          } catch (_) {}
        },
        onDone: () {
          if (mounted) setState(() => _realtimeConnected = false);
          Future.delayed(const Duration(seconds: 5), () {
            if (mounted) _connectSupabaseRealtime();
          });
        },
        onError: (_) {
          if (mounted) setState(() => _realtimeConnected = false);
        },
      );
    } catch (_) {
      if (mounted) setState(() => _realtimeConnected = false);
    }
  }

  Future<dynamic> _handleNativeCameraEvent(MethodCall call) async {
    if (!mounted) return;
    switch (call.method) {
      case 'onZoomChanged':
        final args = call.arguments as Map?;
        final z = (args?['zoom'] as num?)?.toDouble();
        final mz = (args?['maxZoom'] as num?)?.toDouble();
        if (mounted && z != null) {
          setState(() {
            _currentZoom = z;
            if (mz != null && mz >= 1.0) _maxZoom = mz;
          });
        }
        break;
      case 'onConnectionSuccess':
        _reconnectAttempts = 0;
        _elapsedNotifier.value = 0;
        _paused = false;
        if (widget.broadcastId.isNotEmpty) {
          setState(() => _connectingYouTube = true);
          final confirmed = await _waitForYouTubeLive();
          if (!confirmed && mounted) {
            _userStopped = true;
            try {
              await _cameraChannel.invokeMethod('stopStream');
            } catch (_) {}
            if (mounted) {
              setState(() {
                _connectingYouTube = false;
                _streaming = false;
                _error = 'Stream connected to YouTube ingest, but YouTube did not confirm LIVE status after retries. Stream stopped to avoid a false LIVE indicator.';
              });
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('YouTube did not confirm LIVE status. Stream stopped.')),
              );
            }
          }
        } else {
          _markLiveActive(confirmed: false);
        }
        break;
      case 'onConnectionFailed':
        final reason = (call.arguments as Map?)?['reason']?.toString() ?? 'Connection failed';
        _durationTimer?.cancel();
        setState(() => _streaming = false);
        _attemptAutoReconnect(reason);
        break;
      case 'onStreamTelemetry':
        final args = call.arguments as Map?;
        if (args != null && mounted) {
          final res = args['resolution'] ?? (_is1080p ? '1080p' : '720p');
          final kbps = args['bitrateKbps'] ?? '';
          setState(() => _telemetryText = '$res • ${kbps}k');
        }
        break;
      case 'onDisconnection':
        _durationTimer?.cancel();
        setState(() => _streaming = false);
        if (!_userStopped) {
          _attemptAutoReconnect('Network dropped');
        } else {
          _toggleDndMode(false, promptIfDenied: false);
        }
        break;
    }
  }

  void _markLiveActive({bool confirmed = true}) {
    if (!mounted) return;
    setState(() {
      _connectingYouTube = false;
      _streaming = true;
    });
    _durationTimer?.cancel();
    _durationTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _streaming && !_paused) {
        _elapsedNotifier.value = _elapsedNotifier.value + 1;
      }
    });
    _toggleDndMode(true, promptIfDenied: true);
    _refreshScore();
    if (!_autoThumbDone && !_autoThumbInFlight) {
      _autoUploadMatchThumbnail();
    }
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          confirmed
              ? 'YouTube confirmed LIVE with Burn-In Scoreboard!'
              : 'Stream started. Confirm LIVE status in YouTube Studio (not yet confirmed by API).',
        ),
      ),
    );
  }

  Future<bool> _waitForYouTubeLive() async {
    for (int i = 0; i < 10; i++) {
      if (!mounted || _userStopped) return false;
      try {
        final res = await http
            .get(
              Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/status?broadcastId=${Uri.encodeComponent(widget.broadcastId)}'),
              headers: SupabaseService.instance.apiHeaders,
            )
            .timeout(const Duration(seconds: 4));
        if (res.statusCode == 200) {
          final data = jsonDecode(res.body);
          final status = (data['lifeCycleStatus'] ?? '').toString().toLowerCase();
          if (status == 'live') {
            _markLiveActive(confirmed: true);
            return true;
          }
        }
      } catch (_) {
        // Retry until attempts are exhausted; operator sees failure below.
      }
      await Future.delayed(const Duration(seconds: 2));
    }
    return false;
  }

  Future<void> _requestPermissions() async {
    final cam = await Permission.camera.request();
    final mic = await Permission.microphone.request();
    if (!mounted) return;
    if (!cam.isGranted || !mic.isGranted) {
      setState(() => _error = 'Camera and Microphone permissions are required to broadcast live.');
      return;
    }
    setState(() => _ready = true);
    Future.delayed(const Duration(milliseconds: 500), _pushScoreToBurnIn);
  }

  Future<void> _pushScoreToBurnIn() async {
    final m = _liveMatch;
    final crr = _crrText(m);
    final maxBalls = (m.overs > 0 ? m.overs : 10) * 6;
    final proj = _innings == 1 && m.balls > 0
        ? 'Proj ${(m.runs / (m.balls / 6.0) * m.overs).round()}'
        : '';
    String chase = '';
    if (_innings >= 2 && _targetRuns != null && _targetRuns! > 0) {
      final need = (_targetRuns! - m.runs).clamp(0, 999);
      final left = (maxBalls - m.balls).clamp(0, 999);
      final rrr = left > 0 ? ((need * 6.0) / left).toStringAsFixed(2) : '0.00';
      chase = need == 0 ? 'CHASED!' : 'NEED $need IN $left • RRR $rrr';
    }
    final runsDelta = m.runs - _lastBurnRuns;
    final wktDelta = m.wickets - _lastBurnWickets;
    final ballsDelta = m.balls - _lastBurnBalls;
    if (_hasInitialBurnSync) {
      if (wktDelta > 0) {
        _consecutiveBurnWickets += wktDelta;
      } else if (ballsDelta > 0) {
        _consecutiveBurnWickets = 0;
      }
    }
    String flash = '';
    bool overJustCompleted = false;
    if (_hasInitialBurnSync) {
      if (wktDelta > 0) {
        String howOut = '';
        final match = RegExp(r'\(([^)]+)\)').firstMatch(_latestBallTag);
        if (match != null) {
          howOut = (match.group(1) ?? '').trim().toUpperCase();
        }
        final baseWkt = _consecutiveBurnWickets >= 3 ? 'HAT-TRICK!' : 'WICKET!';
        flash = howOut.isNotEmpty ? '$baseWkt $howOut' : baseWkt;
      } else if (ballsDelta == 0 && runsDelta == 7) {
        flash = _isFreeHit ? 'SIX! NB • FREE HIT' : 'SIX! (NB/EX)';
      } else if (ballsDelta == 0 && runsDelta == 5) {
        flash = _isFreeHit ? 'FOUR! NB • FREE HIT' : 'FOUR! (EX)';
      } else if (ballsDelta >= 0 && ballsDelta <= 1 && runsDelta == 6) {
        flash = 'SIX! 6';
      } else if (ballsDelta >= 0 && ballsDelta <= 1 && runsDelta == 4) {
        flash = 'FOUR! 4';
      } else if (_isFreeHit && !_lastBurnFreeHit) {
        flash = 'NO BALL • FREE HIT!';
      }
      if (ballsDelta > 0 && m.balls > 0 && m.balls % 6 == 0) {
        overJustCompleted = true;
      }
    }
    _hasInitialBurnSync = true;
    _lastBurnRuns = m.runs;
    _lastBurnWickets = m.wickets;
    _lastBurnBalls = m.balls;
    _lastBurnFreeHit = _isFreeHit;
    const creditText = 'Designed & Developed by Muzaffar Iqbal Ishaati';
    final isPp = m.balls < (m.overs <= 10 ? 18 : 36);
    final roundParts = <String>[
      m.roundName.isNotEmpty ? m.roundName : 'LIVE',
      if (isPp) 'P1',
      if (_isFreeHit) 'FREE HIT',
    ];
    final roundTag = roundParts.join(' • ');
    final teamsLabel = (_battingTeamName.isNotEmpty && _bowlingTeamName.isNotEmpty)
        ? '$_battingTeamName vs $_bowlingTeamName'
        : '${m.teamAName} vs ${m.teamBName}';
    final sLabel = m.strikerName.isNotEmpty ? '${m.strikerName}* $_sRuns($_sBalls)' : '';
    final nsLabel = m.nonStrikerName.isNotEmpty ? '${m.nonStrikerName} $_nsRuns($_nsBalls)' : '';
    final battersPart = [sLabel, nsLabel].where((e) => e.isNotEmpty).join(' • ');
    final bowlerOversPart = _bOvers.isNotEmpty ? ' ($_bOvers)' : '';
    final bowlerPart = m.bowlerName.isNotEmpty ? '${m.bowlerName} $_bWkts-$_bRuns$bowlerOversPart' : '';
    final showCreditNow = overJustCompleted && flash.isEmpty;
    final payload = {
      'round': roundTag,
      'teams': teamsLabel,
      'score': '${m.runs}/${m.wickets}',
      'overs': '(${m.oversFormatted}/${m.overs} ov)',
      'crr': 'CRR $crr',
      'proj': proj,
      'chase': chase,
      'recentBalls': _recentBallsText,
      'toss': m.hasRecordedToss ? m.tossSummary : '',
      'result': m.status.toLowerCase() == 'completed'
          ? (m.winMargin.isNotEmpty ? m.winMargin : 'MATCH COMPLETE')
          : '',
      'crease': '$battersPart  |  $bowlerPart',
      'flash': flash,
      'credit': showCreditNow ? creditText : '',
    };
    final mySeq = ++_burnUpdateSeq;
    if (flash.isNotEmpty && mounted) {
      setState(() => _celebrationLabel = flash);
    }
    if (showCreditNow && mounted) {
      setState(() => _creditBannerText = creditText);
    }
    try {
      await _cameraChannel.invokeMethod('updateScoreboard', payload);
      if (flash.isNotEmpty) {
        Future.delayed(const Duration(seconds: 3), () {
          if (!mounted || _burnUpdateSeq != mySeq) return;
          setState(() => _celebrationLabel = '');
          if (overJustCompleted) {
            setState(() => _creditBannerText = creditText);
            _cameraChannel.invokeMethod('updateScoreboard', {
              ...payload,
              'flash': '',
              'credit': creditText,
            }).catchError((_) {});
            Future.delayed(const Duration(seconds: 5), () {
              if (!mounted || _burnUpdateSeq != mySeq) return;
              setState(() => _creditBannerText = '');
              _cameraChannel.invokeMethod('updateScoreboard', {
                ...payload,
                'flash': '',
                'credit': '',
              }).catchError((_) {});
            });
          } else {
            _cameraChannel.invokeMethod('updateScoreboard', {
              ...payload,
              'flash': '',
              'credit': '',
            }).catchError((_) {});
          }
        });
      } else if (showCreditNow) {
        Future.delayed(const Duration(seconds: 5), () {
          if (!mounted || _burnUpdateSeq != mySeq) return;
          setState(() => _creditBannerText = '');
          _cameraChannel.invokeMethod('updateScoreboard', {
            ...payload,
            'credit': '',
          }).catchError((_) {});
        });
      }
    } catch (_) {}
  }

  Future<void> _runSpeedCheck() async {
    if (mounted) setState(() => _netLabel = 'Checking Net...');
    final sw = Stopwatch()..start();
    try {
      await http.get(Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/status'), headers: SupabaseService.instance.apiHeaders).timeout(const Duration(seconds: 4));
      sw.stop();
      final ms = sw.elapsedMilliseconds;
      final weak = ms > 1200;
      if (mounted) {
        setState(() {
          _netGood = !weak;
          _netLabel = weak ? 'Slow Net (${ms}ms)' : 'Good Net (${ms}ms)';
        });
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

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!_streaming) return;
    if (state == AppLifecycleState.paused || state == AppLifecycleState.inactive) {
      if (!_interruptedByCallOrBackground) {
        _interruptedByCallOrBackground = true;
        if (!_muted) {
          _cameraChannel.invokeMethod('setMuted', {'muted': true}).catchError((_) {});
        }
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Audio paused temporarily due to call/background. Return to resume.')),
          );
        }
      }
    } else if (state == AppLifecycleState.resumed) {
      if (_interruptedByCallOrBackground) {
        _interruptedByCallOrBackground = false;
        if (!_muted && !_paused) {
          _cameraChannel.invokeMethod('setMuted', {'muted': false}).catchError((_) {});
        }
      }
    }
  }

  Future<void> _applyLandscapeMode(bool landscape) async {
    // Landscape-only broadcast policy: always lock to Landscape Left / Right.
    await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    await SystemChrome.setPreferredOrientations([
      DeviceOrientation.landscapeLeft,
      DeviceOrientation.landscapeRight,
    ]);
    try {
      await _cameraChannel.invokeMethod('setOrientationMode', {'portrait': false});
    } catch (_) {}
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
    if (_refreshingScore) return;
    _refreshingScore = true;
    try {
      final raw = await SupabaseService.instance.fetchRawScoreSnapshot(_liveMatch.id);
      if (!mounted || raw == null) return;
      int pInt(dynamic v, [int fb = 0]) => v is num ? v.toInt() : (int.tryParse(v?.toString() ?? '') ?? fb);
      final sObj = raw['current_striker'] is Map ? raw['current_striker'] as Map : null;
      final nsObj = raw['current_non_striker'] is Map ? raw['current_non_striker'] as Map : null;
      final bObj = raw['current_bowler'] is Map ? raw['current_bowler'] as Map : null;
      final current = _liveMatch;
      final snapStatus = raw['status']?.toString();
      final snapMargin = raw['result_text']?.toString() ?? raw['win_margin']?.toString();
      final snapOvers = pInt(raw['max_overs'], current.overs);
      _liveMatch = MatchModel(
        id: current.id,
        tournamentId: current.tournamentId,
        roundName: current.roundName,
        matchType: current.matchType,
        venue: current.venue,
        overs: snapOvers > 0 ? snapOvers : current.overs,
        status: (snapStatus != null && snapStatus.isNotEmpty) ? snapStatus : current.status,
        scorerId: current.scorerId,
        teamAId: current.teamAId,
        teamBId: current.teamBId,
        teamAName: current.teamAName,
        teamBName: current.teamBName,
        tossWinnerTeamId: current.tossWinnerTeamId,
        tossDecision: current.tossDecision,
        tossRecordedBy: current.tossRecordedBy,
        tossRecordedAt: current.tossRecordedAt,
        youtubeLiveUrl: current.youtubeLiveUrl,
        runs: pInt(raw['total_runs'] ?? raw['runs'], current.runs),
        wickets: pInt(raw['total_wickets'] ?? raw['wickets'], current.wickets),
        balls: pInt(raw['legal_balls'] ?? raw['balls'], current.balls),
        strikerName: (sObj?['player_name'] ?? raw['striker'])?.toString() ?? current.strikerName,
        nonStrikerName: (nsObj?['player_name'] ?? raw['non_striker'])?.toString() ?? current.nonStrikerName,
        bowlerName: (bObj?['player_name'] ?? raw['bowler'])?.toString() ?? current.bowlerName,
        winMargin: (snapMargin != null && snapMargin.isNotEmpty) ? snapMargin : current.winMargin,
        matchDate: current.matchDate,
      );
      _sRuns = pInt(sObj?['runs']);
      _sBalls = pInt(sObj?['balls']);
      _nsRuns = pInt(nsObj?['runs']);
      _nsBalls = pInt(nsObj?['balls']);
      _bWkts = pInt(bObj?['wickets']);
      _bRuns = pInt(bObj?['runs_conceded'] ?? bObj?['runs']);
      _bOvers = bObj?['overs_formatted']?.toString() ?? '';
      _battingTeamName = raw['batting_team_name']?.toString() ?? '';
      _bowlingTeamName = raw['bowling_team_name']?.toString() ?? '';
      _isFreeHit = raw['is_free_hit'] == true;
      final innVal = pInt(raw['current_innings'] ?? raw['innings']);
      _innings = innVal > 0 ? innVal : 1;
      final tVal = pInt(raw['target_runs'] ?? raw['target']);
      _targetRuns = tVal > 0 ? tVal : null;
      final rb = raw['recent_balls'];
      if (rb is List && rb.isNotEmpty) {
        final isAsc = raw['recent_balls_order']?.toString() == 'asc';
        final lastSix = isAsc
            ? (rb.length > 6 ? rb.sublist(rb.length - 6) : rb)
            : rb.take(6).toList().reversed.toList();
        _latestBallTag = lastSix.isNotEmpty ? lastSix.last.toString().trim() : '';
        _recentBallsText = lastSix
            .map((e) {
              final s = e.toString().trim();
              return s == '0' ? '•' : s;
            })
            .join(' ');
      }
      await _pushScoreToBurnIn();
    } finally {
      _refreshingScore = false;
    }
  }

  void _attemptAutoReconnect(String reason) {
    if (_userStopped || _reconnectAttempts >= 3 || widget.streamKey.isEmpty) {
      _toggleDndMode(false, promptIfDenied: false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(reason)));
      }
      return;
    }
    _reconnectAttempts++;
    final attempt = _reconnectAttempts;
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$reason — Auto-reconnecting ($attempt/3)...')),
      );
    }
    Future.delayed(const Duration(seconds: 3), () async {
      if (!mounted || _userStopped || _streaming) return;
      await _startNativeStream();
    });
  }

  Future<void> _startNativeStream() async {
    try {
      await _pushScoreToBurnIn();
      final res = await _cameraChannel.invokeMethod('startStream', {
        'rtmpUrl': widget.rtmpUrl,
        'streamKey': widget.streamKey,
        'width': _is1080p ? 1920 : 1280,
        'height': _is1080p ? 1080 : 720,
        'bitrate': _is1080p ? 3500000 : 2500000,
        'portrait': false,
      });
      if (res is Map && mounted) {
        setState(() => _telemetryText = '${res['resolution'] ?? '1080p'} • ${res['audio'] ?? '48kHz'}');
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Stream start error: $e')));
      }
    }
  }

  Future<void> _toggleStream() async {
    if (_streaming) {
      _userStopped = true;
      try {
        await _cameraChannel.invokeMethod('stopStream');
      } catch (_) {}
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
      _userStopped = false;
      _reconnectAttempts = 0;
      await _startNativeStream();
    }
  }

  Future<void> _toggleQuality() async {
    if (_streaming) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Stop stream first before changing resolution.')),
      );
      return;
    }
    setState(() => _is1080p = !_is1080p);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Video quality set to ${_is1080p ? "1080p Full HD (3.8 Mbps)" : "720p HD (2.8 Mbps)"}')),
    );
  }

  Future<void> _pickAndUploadThumbnail() async {
    if (widget.broadcastId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Broadcast ID missing. Start 1-Tap YouTube Live from Match Scorer first.')),
      );
      return;
    }
    if (_uploadingThumb) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Thumbnail upload in progress...')),
      );
      return;
    }
    final action = await showModalBottomSheet<String>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(18))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Set YouTube Live Thumbnail', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
              const SizedBox(height: 4),
              Text(
                '${_liveMatch.teamAName} vs ${_liveMatch.teamBName}',
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.gold),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 10),
              ListTile(
                leading: const Icon(Icons.auto_awesome_rounded, color: AppColors.gold),
                title: const Text('Auto-Generate Match Thumbnail', style: TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${_liveMatch.teamAName} vs ${_liveMatch.teamBName} • ${_liveMatch.overs} Ov', style: const TextStyle(fontSize: 11)),
                onTap: () => Navigator.pop(ctx, 'auto'),
              ),
              ListTile(
                leading: const Icon(Icons.camera_alt_rounded, color: AppColors.emerald),
                title: const Text('Click Photo with Camera', style: TextStyle(fontWeight: FontWeight.w700)),
                subtitle: const Text('Take a new photo and set it on YouTube', style: TextStyle(fontSize: 11)),
                onTap: () => Navigator.pop(ctx, 'camera'),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_rounded, color: AppColors.emerald),
                title: const Text('Choose from Gallery', style: TextStyle(fontWeight: FontWeight.w700)),
                subtitle: const Text('Pick an existing photo for YouTube thumbnail', style: TextStyle(fontSize: 11)),
                onTap: () => Navigator.pop(ctx, 'gallery'),
              ),
            ],
          ),
        ),
      ),
    );
    if (action == null) return;
    _manualThumbRequested = true;
    _autoThumbDone = true;
    _autoThumbTimer?.cancel();

    Uint8List bytes;
    String mime = 'image/jpeg';
    if (action == 'auto') {
      bytes = await _buildAutoMatchThumbnailBytes();
      mime = 'image/png';
    } else {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: action == 'camera' ? ImageSource.camera : ImageSource.gallery,
        maxWidth: 1280,
        maxHeight: 720,
        imageQuality: 90,
      );
      if (picked == null) return;
      bytes = await picked.readAsBytes();
      final lowerPath = picked.path.toLowerCase();
      if (lowerPath.endsWith('.png')) mime = 'image/png';
    }

    await _uploadThumbnailBytes(bytes, mime, isAuto: false);
  }

  Future<bool> _uploadThumbnailBytes(Uint8List bytes, String mime, {required bool isAuto}) async {
    if (!mounted) return false;
    final seq = ++_thumbUploadSeq;
    setState(() {
      _thumbPreview = bytes;
      _uploadingThumb = true;
      _thumbStatus = isAuto ? 'Auto Thumb...' : 'Uploading...';
    });

    try {
      final res = await http
          .post(
            Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/thumbnail'),
            headers: SupabaseService.instance.apiHeaders,
            body: jsonEncode({
              'broadcastId': widget.broadcastId,
              'imageBase64': base64Encode(bytes),
              'mimeType': mime,
            }),
          )
          .timeout(const Duration(seconds: 45));
      Map<String, dynamic> data = {};
      try {
        final parsed = jsonDecode(res.body);
        if (parsed is Map) data = Map<String, dynamic>.from(parsed);
      } catch (_) {}
      if (!mounted || seq != _thumbUploadSeq) return false;
      final ok = res.statusCode < 300 && data['success'] == true;
      if (ok) {
        final label = isAuto ? 'Auto Thumb Set' : 'Thumb Set';
        setState(() => _thumbStatus = label);
        if (!_manualThumbRequested || !isAuto) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                isAuto ? 'Match thumbnail automatically set on YouTube!' : 'YouTube Live Thumbnail updated!',
              ),
            ),
          );
        }
      } else {
        setState(() => _thumbStatus = 'Thumb failed');
        if (!isAuto || _manualThumbRequested) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(data['error']?.toString() ?? 'Thumbnail upload failed')),
          );
        }
      }
      return ok;
    } catch (e) {
      if (mounted && seq == _thumbUploadSeq) {
        setState(() => _thumbStatus = 'Thumb failed');
        if (!isAuto || _manualThumbRequested) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Thumbnail upload error: $e')));
        }
      }
      return false;
    } finally {
      if (mounted && seq == _thumbUploadSeq) {
        setState(() => _uploadingThumb = false);
      }
    }
  }

  Future<void> _autoUploadMatchThumbnail() async {
    if (!mounted || widget.broadcastId.isEmpty) return;
    if (_manualThumbRequested || _autoThumbDone || _autoThumbInFlight) return;
    if (_autoThumbAttempts >= 4) return;
    _autoThumbAttempts++;
    _autoThumbInFlight = true;
    _autoThumbTimer?.cancel();
    try {
      final bytes = await _buildAutoMatchThumbnailBytes();
      if (!mounted || _manualThumbRequested || _autoThumbDone) return;
      final ok = await _uploadThumbnailBytes(bytes, 'image/png', isAuto: true);
      if (ok) {
        _autoThumbDone = true;
        return;
      }
    } catch (_) {
      // Retry below while broadcast is starting up.
    } finally {
      _autoThumbInFlight = false;
    }
    if (!mounted || _manualThumbRequested || _autoThumbDone) return;
    if (_autoThumbAttempts < 4) {
      _autoThumbTimer?.cancel();
      _autoThumbTimer = Timer(const Duration(seconds: 6), () {
        if (mounted && !_autoThumbDone) _autoUploadMatchThumbnail();
      });
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Auto thumbnail could not be set. Tap the thumbnail icon to set it manually.')),
      );
    }
  }

  String _formatDuration(int totalSeconds) {
    final h = (totalSeconds ~/ 3600).toString().padLeft(2, '0');
    final m = ((totalSeconds % 3600) ~/ 60).toString().padLeft(2, '0');
    final s = (totalSeconds % 60).toString().padLeft(2, '0');
    return h == '00' ? '$m:$s' : '$h:$m:$s';
  }

  String _crrText(MatchModel m) {
    if (m.balls <= 0) return '0.00';
    final overs = m.balls / 6.0;
    return (m.runs / overs).toStringAsFixed(2);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _cameraChannel.setMethodCallHandler(null);
    _autoThumbTimer?.cancel();
    _scoreTimer?.cancel();
    _durationTimer?.cancel();
    _rtHeartbeatTimer?.cancel();
    _rtSocket?.close();
    _elapsedNotifier.dispose();
    _setKeepScreenOn(false);
    _toggleDndMode(false, promptIfDenied: false);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.portraitUp,
      DeviceOrientation.portraitDown,
    ]);
    super.dispose();
  }

  Future<Uint8List> _buildAutoMatchThumbnailBytes() async {
    const w = 1280.0;
    const h = 720.0;
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder, const Rect.fromLTWH(0, 0, w, h));
    const rect = Rect.fromLTWH(0, 0, w, h);

    // Branded dark-emerald gradient background
    final bgPaint = Paint()
      ..shader = const LinearGradient(
        colors: [Color(0xFF091E16), Color(0xFF102D24), Color(0xFF16382E)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ).createShader(rect);
    canvas.drawRect(rect, bgPaint);

    // Subtle cricket field rings
    final arcPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..color = const Color(0xFF6EE7B7).withValues(alpha: 0.12);
    for (final r in [210.0, 320.0, 450.0]) {
      canvas.drawCircle(const Offset(640, 360), r, arcPaint);
    }

    // Gold top/bottom accent bars
    final accent = Paint()..color = const Color(0xFFF4B942);
    canvas.drawRect(const Rect.fromLTWH(0, 0, w, 12), accent);
    canvas.drawRect(const Rect.fromLTWH(0, h - 12, w, 12), accent);

    // App icon
    try {
      final data = await rootBundle.load('assets/icon.png');
      final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
      final frame = await codec.getNextFrame();
      final icon = frame.image;
      canvas.drawImageRect(
        icon,
        Rect.fromLTWH(0, 0, icon.width.toDouble(), icon.height.toDouble()),
        const Rect.fromLTWH(64, 42, 88, 88),
        Paint()..filterQuality = FilterQuality.high,
      );
      icon.dispose();
    } catch (_) {}

    TextPainter makeTP(
      String text,
      TextStyle style, {
      double? maxWidth,
      bool ellipsis = false,
    }) {
      return TextPainter(
        text: TextSpan(text: text, style: style),
        textDirection: TextDirection.ltr,
        maxLines: 1,
        ellipsis: ellipsis ? '…' : null,
      )..layout(maxWidth: maxWidth ?? double.infinity);
    }

    // Header: CricketMitra wordmark
    final brandTp = makeTP(
      'CRICKETMITRA',
      const TextStyle(
        color: Color(0xFFF4B942),
        fontSize: 36,
        fontWeight: FontWeight.w900,
        letterSpacing: 1.0,
      ),
    );
    brandTp.paint(canvas, const Offset(170, 64));

    // Header: LIVE pill (right)
    final livePill = RRect.fromRectAndRadius(
      const Rect.fromLTWH(1024, 48, 192, 62),
      const Radius.circular(31),
    );
    canvas.drawRRect(livePill, Paint()..color = const Color(0xFFDC2626));
    canvas.drawCircle(const Offset(1062, 79), 8, Paint()..color = Colors.white);
    final liveTp = makeTP(
      'LIVE',
      const TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w900, letterSpacing: 1.5),
    );
    liveTp.paint(canvas, const Offset(1082, 58));

    void drawTeamPanel(String rawName, double top) {
      final panel = RRect.fromRectAndRadius(
        Rect.fromLTWH(92, top, w - 184, 112),
        const Radius.circular(26),
      );
      canvas.drawRRect(panel, Paint()..color = Colors.white.withValues(alpha: 0.07));
      canvas.drawRRect(
        panel,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5
          ..color = Colors.white.withValues(alpha: 0.14),
      );

      final upper = (rawName.trim().isEmpty ? 'TEAM' : rawName.trim()).toUpperCase();
      const maxW = w - 260;
      double size = 76;
      late TextPainter tp;
      while (true) {
        tp = makeTP(
          upper,
          TextStyle(color: Colors.white, fontSize: size, fontWeight: FontWeight.w900, letterSpacing: 0.5),
        );
        if (tp.width <= maxW || size <= 34) break;
        size -= 4;
      }
      if (tp.width > maxW) {
        tp = makeTP(
          upper,
          TextStyle(color: Colors.white, fontSize: size, fontWeight: FontWeight.w900, letterSpacing: 0.5),
          maxWidth: maxW,
          ellipsis: true,
        );
      }
      tp.paint(canvas, Offset((w - tp.width) / 2, top + (112 - tp.height) / 2));
    }

    drawTeamPanel(_liveMatch.teamAName, 160);

    // VS badge
    const vsCenter = Offset(640, 360);
    canvas.drawCircle(vsCenter, 38, Paint()..color = const Color(0xFFF4B942));
    final vsTp = makeTP(
      'VS',
      const TextStyle(color: Color(0xFF102D24), fontSize: 30, fontWeight: FontWeight.w900),
    );
    vsTp.paint(canvas, Offset(vsCenter.dx - vsTp.width / 2, vsCenter.dy - vsTp.height / 2));

    drawTeamPanel(_liveMatch.teamBName, 448);

    // Footer meta: overs + venue
    final metaParts = <String>[];
    if (_liveMatch.overs > 0) metaParts.add('${_liveMatch.overs} OVERS');
    final venue = _liveMatch.venue.trim();
    if (venue.isNotEmpty) metaParts.add(venue.toUpperCase());
    final meta = metaParts.join('  •  ');
    if (meta.isNotEmpty) {
      final tp = makeTP(
        meta,
        const TextStyle(
          color: Color(0xFFD1FAE5),
          fontSize: 28,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.8,
        ),
        maxWidth: 920,
        ellipsis: true,
      );
      final pillW = tp.width + 72;
      final pill = RRect.fromRectAndRadius(
        Rect.fromLTWH((w - pillW) / 2, 604, pillW, 64),
        const Radius.circular(32),
      );
      canvas.drawRRect(pill, Paint()..color = const Color(0xFF102D24).withValues(alpha: 0.9));
      canvas.drawRRect(
        pill,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = const Color(0xFF16A36A),
      );
      tp.paint(canvas, Offset((w - tp.width) / 2, 604 + (64 - tp.height) / 2));
    }

    final img = await recorder.endRecording().toImage(w.toInt(), h.toInt());
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    return data!.buffer.asUint8List();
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
          else if (!_ready)
            const Center(child: CircularProgressIndicator(color: AppColors.emerald))
          else
            const RepaintBoundary(
              key: ValueKey('yt_burnin_cam'),
              child: AndroidView(
                viewType: 'in.cricketmitra.app/burnin_camera_view',
              ),
            ),

          // Full-screen animated FOUR / SIX / WICKET celebration overlay
          if (_celebrationLabel.isNotEmpty)
            IgnorePointer(
              child: TweenAnimationBuilder<double>(
                key: ValueKey('cel_$_celebrationLabel$_burnUpdateSeq'),
                tween: Tween(begin: 0.6, end: 1.0),
                duration: const Duration(milliseconds: 350),
                curve: Curves.elasticOut,
                builder: (_, scale, child) {
                  final upper = _celebrationLabel.toUpperCase();
                  final isSix = upper.contains('SIX');
                  final isFour = upper.contains('FOUR');
                  final isFreeHitAnim = upper.contains('FREE HIT') && !isSix && !isFour;
                  final baseColor = isFreeHitAnim
                      ? const Color(0xFFD97706)
                      : isSix
                          ? const Color(0xFF7E22CE)
                          : isFour
                              ? const Color(0xFF2563EB)
                              : AppColors.danger;
                  final headingText = isFreeHitAnim
                      ? 'CRICKETMITRA • NO BALL'
                      : isSix
                          ? 'CRICKETMITRA • MAXIMUM'
                          : isFour
                              ? 'CRICKETMITRA • BOUNDARY'
                              : 'CRICKETMITRA • OUT';
                  final fontSize = upper.length > 16 ? 34.0 : (upper.length > 10 ? 40.0 : 48.0);
                  return Container(
                    decoration: BoxDecoration(
                      gradient: RadialGradient(
                        radius: 0.95,
                        colors: [
                          baseColor.withValues(alpha: 0.65),
                          baseColor.withValues(alpha: 0.25),
                          Colors.transparent,
                        ],
                      ),
                    ),
                    child: Center(
                      child: Transform.scale(
                        scale: scale,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 36, vertical: 18),
                          decoration: BoxDecoration(
                            color: baseColor.withValues(alpha: 0.92),
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(color: AppColors.gold, width: 4),
                            boxShadow: [
                              BoxShadow(
                                color: baseColor.withValues(alpha: 0.7),
                                blurRadius: 32,
                                spreadRadius: 6,
                              ),
                            ],
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                headingText,
                                style: const TextStyle(
                                  color: AppColors.gold,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 1.8,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                upper,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: fontSize,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 1.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),

          // End-of-over CricketMitra Developer Credit Banner
          if (_creditBannerText.isNotEmpty && _celebrationLabel.isEmpty)
            Positioned(
              left: 24,
              right: 24,
              bottom: 72,
              child: IgnorePointer(
                child: Center(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0B241C).withValues(alpha: 0.92),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.gold, width: 2),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Text(
                          'CRICKETMITRA • LIVE BROADCAST',
                          style: TextStyle(color: AppColors.gold, fontSize: 10.5, fontWeight: FontWeight.w900, letterSpacing: 1.2),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          _creditBannerText,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w900),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),

          // Top Broadcast Toolbar
          Positioned(
            top: 10,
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
                  ValueListenableBuilder<int>(
                    valueListenable: _elapsedNotifier,
                    builder: (_, elapsed, __) => Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: _streaming ? AppColors.danger : Colors.black.withValues(alpha: 0.5),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: Colors.white24),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.circle, size: 10, color: _streaming ? Colors.white : Colors.white54),
                          const SizedBox(width: 6),
                          Text(
                            _streaming
                                ? (_paused ? 'PAUSED' : 'LIVE ${_formatDuration(elapsed)}')
                                : (_connectingYouTube ? 'GOING LIVE...' : 'PREVIEW'),
                            style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w900),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  _pillBtn(
                    label: '${_is1080p ? '1080p' : '720p'} • ${_realtimeConnected ? 'RT' : 'Poll'}',
                    icon: Icons.hd_rounded,
                    active: _is1080p,
                    onTap: _toggleQuality,
                  ),
                  const SizedBox(width: 6),
                  _pillBtn(
                    label: _streaming ? _telemetryText : _netLabel,
                    icon: _netGood ? Icons.network_check_rounded : Icons.signal_cellular_alt_1_bar_rounded,
                    active: _netGood,
                    onTap: _runSpeedCheck,
                  ),
                  const SizedBox(width: 6),
                  _pillBtn(
                    label: '${_currentZoom.toStringAsFixed(1)}x',
                    icon: Icons.zoom_in_rounded,
                    active: _currentZoom > 1.05,
                    onTap: () async {
                      try {
                        if (_maxZoom <= 1.05) return;
                        double target;
                        if (_currentZoom < 1.5 && _maxZoom >= 1.5) {
                          target = _maxZoom >= 2.0 ? 2.0 : _maxZoom;
                        } else if (_currentZoom < 2.5 && _maxZoom >= 2.5) {
                          target = _maxZoom >= 3.0 ? 3.0 : _maxZoom;
                        } else {
                          await _cameraChannel.invokeMethod('resetZoom');
                          return;
                        }
                        await _cameraChannel.invokeMethod('setZoom', {'zoom': target});
                      } catch (_) {}
                    },
                  ),
                  const Spacer(),
                  _topIconBtn(
                    icon: _lanternOn ? Icons.flash_on_rounded : Icons.flash_off_rounded,
                    tooltip: _lanternOn ? 'Turn Off Flashlight' : 'Turn On Flashlight',
                    active: _lanternOn,
                    onTap: () async {
                      try {
                        final on = await _cameraChannel.invokeMethod<bool>('toggleLantern') ?? false;
                        if (mounted) setState(() => _lanternOn = on);
                      } catch (_) {}
                    },
                  ),
                  const SizedBox(width: 6),
                  _topIconBtn(
                    icon: _touchLocked ? Icons.lock_rounded : Icons.lock_open_rounded,
                    tooltip: _touchLocked ? 'Unlock Touch Controls' : 'Lock Screen Touches',
                    active: _touchLocked,
                    onTap: () => setState(() => _touchLocked = !_touchLocked),
                  ),
                  if (!_touchLocked) ...[
                    const SizedBox(width: 6),
                    _topIconBtn(
                      icon: _showScoreOverlay ? Icons.scoreboard_rounded : Icons.scoreboard_outlined,
                      tooltip: 'Toggle Burn-In Score Overlay',
                      active: _showScoreOverlay,
                      onTap: () async {
                        final next = !_showScoreOverlay;
                        setState(() => _showScoreOverlay = next);
                        try {
                          await _cameraChannel.invokeMethod('setOverlayVisible', {'visible': next});
                        } catch (_) {}
                      },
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
                ],
              ),
            ),
          ),

          // Selected Thumbnail Mini Badge (tap to change photo / auto thumbnail)
          if (_thumbPreview != null)
            Positioned(
              top: 64,
              right: 16,
              child: InkWell(
                onTap: _uploadingThumb ? null : _pickAndUploadThumbnail,
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    color: Colors.black54,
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
                        _uploadingThumb
                            ? 'Uploading...'
                            : (_thumbStatus.isNotEmpty ? _thumbStatus : 'Thumb Set'),
                        style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(width: 4),
                      if (!_uploadingThumb)
                        const Icon(Icons.edit_rounded, color: Colors.white70, size: 12),
                      const SizedBox(width: 2),
                    ],
                  ),
                ),
              ),
            ),

          // Rotate instruction if device is physically held upright (Landscape-only mode)
          if (MediaQuery.of(context).orientation == Orientation.portrait)
            Positioned.fill(
              child: Container(
                color: Colors.black.withValues(alpha: 0.88),
                alignment: Alignment.center,
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: const [
                    Icon(Icons.screen_rotation_rounded, color: AppColors.gold, size: 54),
                    SizedBox(height: 14),
                    Text(
                      'Rotate Phone to Landscape',
                      style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900),
                      textAlign: TextAlign.center,
                    ),
                    SizedBox(height: 6),
                    Text(
                      'CricketMitra Live Studio broadcasts in 16:9 Landscape only for proper YouTube Live playback and scoreboard overlay.',
                      style: TextStyle(color: Colors.white70, fontSize: 12),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),

          // Compact Floating Camera / Mic / Go Live Controls (Right Side)
          if (!_touchLocked)
            Positioned(
              right: 12,
              bottom: 78,
              child: SafeArea(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.45),
                    borderRadius: BorderRadius.circular(28),
                    border: Border.all(color: Colors.white24),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        tooltip: 'Switch Camera',
                        onPressed: () {
                          _cameraChannel.invokeMethod('switchCamera').catchError((_) {});
                        },
                        icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white, size: 20),
                      ),
                      IconButton(
                        tooltip: _muted ? 'Unmute Mic' : 'Mute Mic',
                        onPressed: () async {
                          final nextMuted = !_muted;
                          setState(() => _muted = nextMuted);
                          try {
                            await _cameraChannel.invokeMethod('setMuted', {'muted': nextMuted});
                          } catch (_) {}
                        },
                        icon: Icon(_muted ? Icons.mic_off_rounded : Icons.mic_rounded, color: _muted ? AppColors.danger : Colors.white, size: 20),
                      ),
                      if (_streaming)
                        IconButton(
                          tooltip: _paused ? 'Resume Stream' : 'Pause Stream',
                          onPressed: () async {
                            final nextPaused = !_paused;
                            setState(() => _paused = nextPaused);
                            try {
                              await _cameraChannel.invokeMethod(nextPaused ? 'pauseStream' : 'resumeStream');
                            } catch (_) {}
                          },
                          icon: Icon(_paused ? Icons.play_arrow_rounded : Icons.pause_rounded, color: _paused ? AppColors.gold : Colors.white, size: 22),
                        ),
                      const SizedBox(height: 4),
                      ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: _streaming ? AppColors.danger : AppColors.emerald,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
                        ),
                        onPressed: _toggleStream,
                        child: Text(_streaming ? 'STOP' : 'LIVE', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w900)),
                      ),
                    ],
                  ),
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
            color: active ? AppColors.emerald.withValues(alpha: 0.85) : Colors.black.withValues(alpha: 0.48),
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
          color: active ? AppColors.emerald.withValues(alpha: 0.85) : Colors.black.withValues(alpha: 0.48),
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
