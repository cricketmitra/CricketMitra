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
  bool _is1080p = true;
  bool _clarityFilterOn = true;
  bool _realtimeConnected = false;
  String _telemetryText = '1080p';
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
  int _celebrationSeq = 0;
  String _celebrationLabel = '';
  String _creditBannerText = '';
  String _activeFlash = '';
  String _activeCredit = '';
  String _tournamentName = '';
  int _prizeFirst = 0;
  int _prizeSecond = 0;
  bool _hideResultCard = false;
  Map<String, dynamic> _lastBurnPayload = {};
  Timer? _celebrationTimer;
  Timer? _creditTimer;
  Timer? _summaryHideTimer;
  bool _showSummaryCard = false;
  int _summarySeq = 0;
  String _lastSummaryOverKey = '';
  Timer? _inningsPauseTimer;
  Timer? _matchEndTimer;
  int _inningsPauseCountdown = 0;
  int _matchEndCountdown = 0;
  bool _inningsAutoPauseTriggered = false;
  bool _matchAutoEndTriggered = false;
  bool _inningsBreakCardActive = false;
  int _inningsCompletedRuns = 0;
  int _inningsCompletedWickets = 0;
  String _inningsCompletedOvers = '0.0';
  String _inningsCompletedTeam = '';
  String _motmName = '';
  String _motsName = '';
  String _latestBallTag = '';
  bool _lastBurnFreeHit = false;
  double _currentZoom = 1.0;
  double _maxZoom = 4.0;
  int _sRuns = 0;
  int _sBalls = 0;
  int _nsRuns = 0;
  int _nsBalls = 0;
  int _partnershipRuns = 0;
  int _partnershipBalls = 0;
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
    _loadTournamentName();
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

  Future<void> _loadTournamentName() async {
    final tid = widget.match.tournamentId.trim();
    if (tid.isEmpty) return;
    try {
      final list = await SupabaseService.instance.fetchTournaments();
      for (final t in list) {
        if (t.id == tid && t.name.trim().isNotEmpty) {
          if (mounted) {
            setState(() {
              _tournamentName = t.name.trim();
              _prizeFirst = t.prizeFirst;
              _prizeSecond = t.prizeSecond;
            });
          } else {
            _tournamentName = t.name.trim();
            _prizeFirst = t.prizeFirst;
            _prizeSecond = t.prizeSecond;
          }
          _pushScoreToBurnIn();
          break;
        }
      }
    } catch (_) {}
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
      // Also subscribe to Supabase Realtime Broadcast channel (<200ms push, zero extra GET queries)
      ws.add(jsonEncode({
        'topic': 'realtime:match:${widget.match.id}',
        'event': 'phx_join',
        'payload': {
          'config': {
            'broadcast': {'self': false},
          }
        },
        'ref': '2',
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
              if (msg['event'] == 'phx_reply' && (msg['ref'] == '1' || msg['ref'] == '2' || msg['ref'] == 'hb')) {
                final ok = msg['payload'] is Map && msg['payload']['status'] == 'ok';
                if (ok) {
                  if (msg['ref'] != 'hb' && mounted) setState(() => _realtimeConnected = true);
                  _lastRealtimeAt = DateTime.now();
                } else if (msg['ref'] == '1' && !_realtimeConnected && mounted) {
                  setState(() => _realtimeConnected = false);
                }
              } else if (msg['event'] == 'broadcast') {
                final outerPayload = msg['payload'];
                if (outerPayload is Map && outerPayload['event'] == 'score_update') {
                  final snap = outerPayload['payload'];
                  if (snap is Map) {
                    _lastRealtimeAt = DateTime.now();
                    _applyBroadcastSnapshot(snap);
                    return;
                  }
                }
                _lastRealtimeAt = DateTime.now();
                _refreshScore();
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

  void _applyBroadcastSnapshot(Map raw) {
    if (!mounted) return;
    int pInt(dynamic v, [int fb = 0]) => v is num ? v.toInt() : (int.tryParse(v?.toString() ?? '') ?? fb);
    final sObj = raw['current_striker'] is Map ? raw['current_striker'] as Map : null;
    final nsObj = raw['current_non_striker'] is Map ? raw['current_non_striker'] as Map : null;
    final bObj = raw['current_bowler'] is Map ? raw['current_bowler'] as Map : null;
    final pObj = raw['partnership'] is Map ? raw['partnership'] as Map : null;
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
      winnerTeamId: current.winnerTeamId,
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
    _partnershipRuns = pInt(pObj?['runs'], _sRuns + _nsRuns);
    _partnershipBalls = pInt(pObj?['balls'], _sBalls + _nsBalls);
    _bWkts = pInt(bObj?['wickets']);
    _bRuns = pInt(bObj?['runs_conceded'] ?? bObj?['runs']);
    _bOvers = bObj?['overs_formatted']?.toString() ?? '';
    _battingTeamName = raw['batting_team_name']?.toString() ?? _battingTeamName;
    _bowlingTeamName = raw['bowling_team_name']?.toString() ?? _bowlingTeamName;
    _isFreeHit = raw['is_free_hit'] == true;
    final innVal = pInt(raw['current_innings'] ?? raw['innings']);
    if (innVal > 0) _innings = innVal;
    final tVal = pInt(raw['target_runs'] ?? raw['target']);
    if (tVal > 0) _targetRuns = tVal;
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
    _pushScoreToBurnIn();
    if (mounted) setState(() {});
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

  String _matchYearText(MatchModel m) {
    final raw = (m.matchDate ?? '').trim();
    final match = RegExp(r'\b(20\d{2})\b').firstMatch(raw);
    if (match != null) return match.group(1)!;
    return DateTime.now().year.toString();
  }

  String _stageWithYear(MatchModel m) {
    final stage = m.roundName.trim().isNotEmpty ? m.roundName.trim().toUpperCase() : 'LIVE MATCH';
    final tName = _tournamentName.trim().toUpperCase();
    if (tName.isNotEmpty) {
      return '$tName • $stage';
    }
    final yr = _matchYearText(m);
    if (stage.contains(yr)) return stage;
    return '$stage • $yr';
  }

  void _triggerFlashAnimation(
    String flash, {
    bool showCreditAfter = false,
    bool showSummaryAfter = false,
  }) {
    const creditText = 'Designed & Developed by Muzaffar Iqbal Ishaati';
    _celebrationTimer?.cancel();
    _activeFlash = flash;
    _celebrationSeq++;
    if (mounted) {
      setState(() => _celebrationLabel = flash);
    }
    _repushLastPayload();
    _celebrationTimer = Timer(const Duration(seconds: 3), () {
      _activeFlash = '';
      if (mounted) setState(() => _celebrationLabel = '');
      if (showCreditAfter) {
        _triggerCreditBanner(creditText, showSummaryAfter: showSummaryAfter);
      } else if (showSummaryAfter) {
        _triggerSummaryCard(duration: const Duration(seconds: 15));
      } else {
        _repushLastPayload();
      }
    });
  }

  void _triggerCreditBanner(String creditText, {bool showSummaryAfter = false}) {
    _creditTimer?.cancel();
    _activeCredit = creditText;
    if (mounted) {
      setState(() => _creditBannerText = creditText);
    }
    _repushLastPayload();
    _creditTimer = Timer(const Duration(seconds: 4), () {
      _activeCredit = '';
      if (mounted) setState(() => _creditBannerText = '');
      if (showSummaryAfter) {
        _triggerSummaryCard(duration: const Duration(seconds: 15));
      } else {
        _repushLastPayload();
      }
    });
  }

  void _triggerSummaryCard({Duration duration = const Duration(seconds: 15)}) {
    _summaryHideTimer?.cancel();
    _summarySeq++;
    if (mounted) {
      setState(() => _showSummaryCard = true);
    } else {
      _showSummaryCard = true;
    }
    _repushLastPayload();
    _summaryHideTimer = Timer(duration, () {
      if (mounted) {
        setState(() => _showSummaryCard = false);
      } else {
        _showSummaryCard = false;
      }
      _repushLastPayload();
    });
  }

  void _repushLastPayload() {
    if (_lastBurnPayload.isEmpty) return;
    final next = {
      ..._lastBurnPayload,
      'flash': _activeFlash,
      'credit': _activeCredit,
      'showSummary': _showSummaryCard && _activeFlash.isEmpty && _activeCredit.isEmpty,
      'summarySeq': _summarySeq,
      'summaryDurationMs': 15000,
    };
    _lastBurnPayload = next;
    _cameraChannel.invokeMethod('updateScoreboard', next).catchError((_) {});
  }

  void _startInningsBreakAutoPauseCountdown() {
    if (_inningsPauseTimer != null || _inningsAutoPauseTriggered) return;
    if (!_streaming || _paused) return;
    _inningsPauseCountdown = 60;
    if (mounted) setState(() {});
    _inningsPauseTimer = Timer.periodic(const Duration(seconds: 1), (timer) async {
      if (!mounted || !_streaming || _paused || !_inningsBreakCardActive) {
        timer.cancel();
        _inningsPauseTimer = null;
        if (mounted) setState(() => _inningsPauseCountdown = 0);
        return;
      }
      if (_inningsPauseCountdown <= 1) {
        timer.cancel();
        _inningsPauseTimer = null;
        _inningsAutoPauseTriggered = true;
        if (mounted) {
          setState(() {
            _inningsPauseCountdown = 0;
            _paused = true;
          });
        }
        try {
          await _cameraChannel.invokeMethod('pauseStream');
        } catch (_) {}
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Innings break: Stream auto-paused. It will auto-resume when 2nd innings starts.'),
            ),
          );
        }
      } else {
        if (mounted) {
          setState(() => _inningsPauseCountdown--);
        }
      }
    });
  }

  void _cancelInningsAutoPause() {
    _inningsPauseTimer?.cancel();
    _inningsPauseTimer = null;
    if (mounted) setState(() => _inningsPauseCountdown = 0);
  }

  bool _isFinalMatch(MatchModel m) {
    final rLow = m.roundName.toLowerCase();
    return rLow.contains('final') && !rLow.contains('semi') && !rLow.contains('quarter');
  }

  String _formatInr(int amount) {
    if (amount <= 0) return '';
    final digits = amount.toString();
    if (digits.length <= 3) return '₹$digits';
    final last3 = digits.substring(digits.length - 3);
    final rest = digits.substring(0, digits.length - 3);
    final buf = StringBuffer();
    for (var i = 0; i < rest.length; i++) {
      if (i > 0 && (rest.length - i) % 2 == 0) buf.write(',');
      buf.write(rest[i]);
    }
    return '₹$buf,$last3';
  }

  void _startMatchEndAutoStopCountdown() {
    if (_matchEndTimer != null || _matchAutoEndTriggered) return;
    if (!_streaming) return;
    // Never auto-end a Final match — keep live ON for Prize Distribution Ceremony!
    if (_isFinalMatch(_liveMatch)) {
      _pushScoreToBurnIn();
      if (mounted) setState(() {});
      return;
    }
    _matchEndCountdown = 60;
    _pushScoreToBurnIn();
    if (mounted) setState(() {});
    _matchEndTimer = Timer.periodic(const Duration(seconds: 1), (timer) async {
      if (!mounted || !_streaming) {
        timer.cancel();
        _matchEndTimer = null;
        if (mounted) setState(() => _matchEndCountdown = 0);
        return;
      }
      if (_matchEndCountdown <= 1) {
        timer.cancel();
        _matchEndTimer = null;
        _matchAutoEndTriggered = true;
        if (mounted) setState(() => _matchEndCountdown = 0);
        await _endStreamAndBroadcast();
      } else {
        if (mounted) {
          setState(() => _matchEndCountdown--);
        }
      }
    });
  }

  void _cancelMatchEndAutoStop() {
    _matchEndTimer?.cancel();
    _matchEndTimer = null;
    if (mounted) setState(() => _matchEndCountdown = 0);
  }

  Future<void> _endStreamAndBroadcast() async {
    _userStopped = true;
    try {
      await _cameraChannel.invokeMethod('stopStream');
    } catch (_) {}
    _durationTimer?.cancel();
    await _toggleDndMode(false, promptIfDenied: false);
    if (widget.broadcastId.isNotEmpty) {
      try {
        await http
            .post(
              Uri.parse('${SupabaseConfig.webBaseUrl}/api/youtube/stop'),
              headers: SupabaseService.instance.apiHeaders,
              body: jsonEncode({'broadcastId': widget.broadcastId}),
            )
            .timeout(const Duration(seconds: 10));
      } catch (_) {}
    }
    if (mounted) {
      setState(() {
        _streaming = false;
        _paused = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Match complete: YouTube Live stream ended automatically.')),
      );
    }
  }

  Future<void> _pushScoreToBurnIn() async {
    final m = _liveMatch;
    final crr = _crrText(m);
    final maxBalls = (m.overs > 0 ? m.overs : 10) * 6;
    final statusLower = m.status.toLowerCase();
    final isMatchCompleted = statusLower == 'completed';
    final isInnings1Complete = !isMatchCompleted &&
        _innings == 1 &&
        (statusLower == 'innings_break' ||
            (m.balls > 0 && m.balls >= maxBalls) ||
            m.wickets >= 10);
    final isSecondInningsStarted =
        _innings >= 2 && (m.balls > 0 || m.runs > 0 || m.wickets > 0);

    if (isInnings1Complete) {
      _inningsCompletedRuns = m.runs;
      _inningsCompletedWickets = m.wickets;
      _inningsCompletedOvers = m.oversFormatted;
      _inningsCompletedTeam = _battingTeamName.isNotEmpty ? _battingTeamName : m.teamAName;
      if (!_inningsBreakCardActive && mounted) {
        setState(() => _inningsBreakCardActive = true);
      } else {
        _inningsBreakCardActive = true;
      }
      _startInningsBreakAutoPauseCountdown();
    } else if (isSecondInningsStarted || isMatchCompleted) {
      if (_inningsBreakCardActive) {
        if (mounted) {
          setState(() => _inningsBreakCardActive = false);
        } else {
          _inningsBreakCardActive = false;
        }
      }
      _cancelInningsAutoPause();
      if (isSecondInningsStarted && _paused && _streaming && _inningsAutoPauseTriggered) {
        _inningsAutoPauseTriggered = false;
        if (mounted) setState(() => _paused = false);
        _cameraChannel.invokeMethod('resumeStream').catchError((_) {});
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('2nd innings started — Stream auto-resumed!')),
          );
        }
      }
    }

    if (isMatchCompleted) {
      _startMatchEndAutoStopCountdown();
    } else {
      _cancelMatchEndAutoStop();
      _matchAutoEndTriggered = false;
    }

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
    if (_hasInitialBurnSync && !isMatchCompleted && !isInnings1Complete) {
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
    final completedTwoOverBlock = m.balls >= 12 ? (m.balls ~/ 12) : 0;
    final twoOverKey = '${_innings}_$completedTwoOverBlock';
    final twoOversJustCompleted =
        !isMatchCompleted &&
        !isInnings1Complete &&
        completedTwoOverBlock > 0 &&
        _lastSummaryOverKey != twoOverKey &&
        (m.balls % 12 == 0 || m.balls % 12 == 1 || (overJustCompleted && m.balls % 12 == 0));
    if (twoOversJustCompleted) {
      _lastSummaryOverKey = twoOverKey;
    }
    if (flash.isNotEmpty) {
      _triggerFlashAnimation(
        flash,
        showCreditAfter: overJustCompleted,
        showSummaryAfter: twoOversJustCompleted,
      );
    } else if (overJustCompleted) {
      _triggerCreditBanner(
        creditText,
        showSummaryAfter: twoOversJustCompleted,
      );
    } else if (twoOversJustCompleted) {
      _triggerSummaryCard(duration: const Duration(seconds: 15));
    }

    final isPp = m.balls < (m.overs <= 10 ? 18 : 36);
    final roundParts = <String>[
      _stageWithYear(m),
      if (isPp && !isMatchCompleted && !isInnings1Complete) 'P1',
      if (_isFreeHit && !isMatchCompleted && !isInnings1Complete) 'FREE HIT',
    ];
    final roundTag = roundParts.join(' • ');
    final teamsLabel = (_battingTeamName.isNotEmpty && _bowlingTeamName.isNotEmpty)
        ? '$_battingTeamName vs $_bowlingTeamName'
        : '${m.teamAName} vs ${m.teamBName}';
    bool isPlaceholder(String name) {
      final low = name.trim().toLowerCase();
      return low.isEmpty ||
          low == 'striker' ||
          low == 'non-striker' ||
          low == 'non striker' ||
          low == 'bowler' ||
          low == 'batter' ||
          low == 'batsman' ||
          low == 'tbd';
    }

    final hasStriker = !isPlaceholder(m.strikerName);
    final hasNonStriker = !isPlaceholder(m.nonStrikerName);
    final hasBowler = !isPlaceholder(m.bowlerName);
    final preMatch = !isMatchCompleted &&
        !isInnings1Complete &&
        _innings <= 1 &&
        m.runs == 0 &&
        m.balls == 0 &&
        m.wickets == 0 &&
        (!hasStriker && !hasNonStriker && !hasBowler);

    final String sLabel;
    final String nsLabel;
    final String bowlerPart;
    final bowlerOversPart = _bOvers.isNotEmpty ? ' ($_bOvers)' : '';

    if (preMatch) {
      sLabel = 'MATCH STARTING SOON';
      nsLabel = m.hasRecordedToss
          ? 'TOSS DONE • PLAYERS TO COME'
          : 'TOSS & LINEUP UPDATING...';
      bowlerPart = 'SCORECARD UPDATING...';
    } else {
      sLabel = hasStriker
          ? '${m.strikerName}* $_sRuns ($_sBalls)'
          : (m.runs == 0 && m.balls == 0 ? 'STRIKER UPDATING...' : 'NEXT BATTER TO COME');
      nsLabel = hasNonStriker
          ? '${m.nonStrikerName} $_nsRuns ($_nsBalls)'
          : (m.runs == 0 && m.balls == 0 ? 'NON-STRIKER UPDATING...' : '');
      bowlerPart = hasBowler
          ? '${m.bowlerName} $_bWkts-$_bRuns$bowlerOversPart'
          : 'BOWLER UPDATING...';
    }

    final battersPart = [sLabel, nsLabel].where((e) => e.isNotEmpty).join(' • ');
    final inningsBreakSummary = _inningsBreakCardActive
        ? '$_inningsCompletedTeam $_inningsCompletedRuns/$_inningsCompletedWickets ($_inningsCompletedOvers) • TARGET ${_inningsCompletedRuns + 1}'
        : '';

    final isFinalMatch = _isFinalMatch(m);
    final motmFromMargin = RegExp(r'motm\s*:\s*([^•|\n]+)', caseSensitive: false).firstMatch(m.winMargin)?.group(1)?.trim() ?? '';
    final effectiveMotm = _motmName.isNotEmpty ? _motmName : motmFromMargin;
    String winnerTeam = '';
    String loserTeam = '';
    if (isMatchCompleted) {
      if (m.winnerTeamId != null && m.winnerTeamId!.isNotEmpty) {
        if (m.winnerTeamId == m.teamAId) {
          winnerTeam = m.teamAName;
          loserTeam = m.teamBName;
        } else if (m.winnerTeamId == m.teamBId) {
          winnerTeam = m.teamBName;
          loserTeam = m.teamAName;
        }
      }
      if (winnerTeam.isEmpty && m.winMargin.isNotEmpty) {
        final wmLow = m.winMargin.toLowerCase();
        if (wmLow.contains(m.teamAName.toLowerCase())) {
          winnerTeam = m.teamAName;
          loserTeam = m.teamBName;
        } else if (wmLow.contains(m.teamBName.toLowerCase())) {
          winnerTeam = m.teamBName;
          loserTeam = m.teamAName;
        }
      }
    }
    final payload = {
      'round': roundTag,
      'teams': teamsLabel,
      'score': '${m.runs}/${m.wickets}',
      'overs': '(${m.oversFormatted}/${m.overs} ov)',
      'crr': 'CRR $crr',
      'proj': proj,
      'chase': chase,
      'recentBalls': _recentBallsText,
      'strikerLine': sLabel,
      'nonStrikerLine': nsLabel,
      'bowlerLine': bowlerPart,
      'toss': m.hasRecordedToss ? m.tossSummary : '',
      'inningsBreak': inningsBreakSummary,
      'result': isMatchCompleted
          ? (m.winMargin.isNotEmpty ? m.winMargin : 'MATCH COMPLETE')
          : '',
      'motm': isMatchCompleted ? effectiveMotm : '',
      'mots': (isMatchCompleted && isFinalMatch) ? _motsName : '',
      'isFinal': isFinalMatch,
      'hideResultCard': _hideResultCard,
      'winnerTeam': winnerTeam,
      'loserTeam': loserTeam,
      'prizeFirst': isFinalMatch ? _formatInr(_prizeFirst) : '',
      'prizeSecond': isFinalMatch ? _formatInr(_prizeSecond) : '',
      'crease': '$battersPart  |  $bowlerPart',
      'flash': _activeFlash,
      'credit': _activeCredit,
      'partnership': _partnershipBalls > 0 || _partnershipRuns > 0
          ? '$_partnershipRuns ($_partnershipBalls)'
          : '',
      'showSummary': _showSummaryCard && _activeFlash.isEmpty && _activeCredit.isEmpty && !isMatchCompleted && !isInnings1Complete,
      'summarySeq': _summarySeq,
      'summaryDurationMs': 15000,
    };
    _lastBurnPayload = payload;
    try {
      await _cameraChannel.invokeMethod('updateScoreboard', payload);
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
      String? tossWinnerId = current.tossWinnerTeamId;
      String? tossDecision = current.tossDecision;
      if ((tossWinnerId == null || tossWinnerId.isEmpty) && SupabaseConfig.isConfigured) {
        try {
          final mRes = await http
              .get(
                Uri.parse('${SupabaseConfig.url}/rest/v1/matches?id=eq.${Uri.encodeComponent(current.id)}&select=toss_winner_team_id,toss_decision,status,win_margin&limit=1'),
                headers: {
                  'apikey': SupabaseConfig.anonKey,
                  'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
                },
              )
              .timeout(const Duration(seconds: 4));
          if (mRes.statusCode == 200) {
            final rows = jsonDecode(mRes.body);
            if (rows is List && rows.isNotEmpty) {
              final row = rows.first as Map;
              final tw = row['toss_winner_team_id']?.toString();
              final td = row['toss_decision']?.toString();
              if (tw != null && tw.isNotEmpty) tossWinnerId = tw;
              if (td != null && td.isNotEmpty) tossDecision = td;
            }
          }
        } catch (_) {}
      }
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
        tossWinnerTeamId: tossWinnerId,
        tossDecision: tossDecision,
        tossRecordedBy: current.tossRecordedBy,
        tossRecordedAt: current.tossRecordedAt,
        youtubeLiveUrl: current.youtubeLiveUrl,
        winnerTeamId: current.winnerTeamId,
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
      final pObj = raw['partnership'] is Map ? raw['partnership'] as Map : null;
      _partnershipRuns = pInt(pObj?['runs'], _sRuns + _nsRuns);
      _partnershipBalls = pInt(pObj?['balls'], _sBalls + _nsBalls);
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
      if (_liveMatch.status.toLowerCase() == 'completed' && SupabaseConfig.isConfigured) {
        final rLow = _liveMatch.roundName.toLowerCase();
        final isFinalMatch = rLow.contains('final') && !rLow.contains('semi') && !rLow.contains('quarter');
        final rawMotm = (raw['player_of_the_match_name'] ?? raw['motm'] ?? raw['man_of_the_match'])?.toString().trim() ?? '';
        if (rawMotm.isNotEmpty) {
          _motmName = rawMotm;
        } else if (_motmName.isEmpty) {
          final parsed = RegExp(r'motm\s*:\s*([^•|\n]+)', caseSensitive: false).firstMatch(_liveMatch.winMargin)?.group(1)?.trim() ?? '';
          if (parsed.isNotEmpty) _motmName = parsed;
        }
        try {
          final awRes = await http
              .get(
                Uri.parse(
                  '${SupabaseConfig.url}/rest/v1/awards?tournament_id=eq.${Uri.encodeComponent(_liveMatch.tournamentId)}&status=eq.confirmed&select=category,match_id,player_id&limit=50',
                ),
                headers: {
                  'apikey': SupabaseConfig.anonKey,
                  'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
                },
              )
              .timeout(const Duration(seconds: 4));
          if (awRes.statusCode == 200) {
            final rows = jsonDecode(awRes.body);
            if (rows is List && rows.isNotEmpty) {
              String? motmId;
              String? motsId;
              for (final r in rows) {
                if (r is Map) {
                  final cat = r['category']?.toString() ?? '';
                  if (cat == 'player_of_the_match' && r['match_id']?.toString() == _liveMatch.id) {
                    motmId = r['player_id']?.toString();
                  } else if (isFinalMatch && (cat == 'player_of_the_series' || cat == 'man_of_the_series')) {
                    motsId = r['player_id']?.toString();
                  }
                }
              }
              final pIds = [if (motmId != null && motmId.isNotEmpty) motmId, if (motsId != null && motsId.isNotEmpty) motsId];
              if (pIds.isNotEmpty) {
                final pRes = await http
                    .get(
                      Uri.parse('${SupabaseConfig.url}/rest/v1/players?id=in.(${pIds.map(Uri.encodeComponent).join(",")})&select=id,full_name'),
                      headers: {
                        'apikey': SupabaseConfig.anonKey,
                        'Authorization': 'Bearer ${SupabaseConfig.anonKey}',
                      },
                    )
                    .timeout(const Duration(seconds: 4));
                if (pRes.statusCode == 200) {
                  final pRows = jsonDecode(pRes.body);
                  if (pRows is List) {
                    for (final pr in pRows) {
                      if (pr is Map) {
                        final id = pr['id']?.toString();
                        final nm = pr['full_name']?.toString().trim() ?? '';
                        if (id == motmId && nm.isNotEmpty) _motmName = nm;
                        if (id == motsId && nm.isNotEmpty) _motsName = nm;
                      }
                    }
                  }
                }
              }
            }
          }
        } catch (_) {}
        if (mounted) setState(() {});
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
        'bitrate': _is1080p ? 5500000 : 3200000,
        'portrait': false,
      });
      if (res is Map && mounted) {
        final actualRes = (res['resolution'] ?? '1080p').toString();
        final actualAudio = (res['audio'] ?? '48kHz').toString();
        setState(() => _telemetryText = '$actualRes • $actualAudio');
        if (_is1080p && !actualRes.contains('1080')) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Device hardware fell back to $actualRes (1080p encoder unsupported on this phone).')),
          );
        }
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
    final next1080 = !_is1080p;
    setState(() {
      _is1080p = next1080;
      _telemetryText = next1080 ? '1080p' : '720p';
    });
    try {
      await _cameraChannel.invokeMethod('setPreviewQuality', {
        'width': next1080 ? 1920 : 1280,
        'height': next1080 ? 1080 : 720,
      });
    } catch (_) {}
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Video quality set to ${next1080 ? "1080p Full HD (5.5 Mbps)" : "720p HD (3.2 Mbps)"}')),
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
    _celebrationTimer?.cancel();
    _creditTimer?.cancel();
    _summaryHideTimer?.cancel();
    _inningsPauseTimer?.cancel();
    _matchEndTimer?.cancel();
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

    final yr = _matchYearText(_liveMatch);
    final stageLabel = _stageWithYear(_liveMatch);

    // 1. Deep stadium night-to-turf gradient background
    final bgPaint = Paint()
      ..shader = const RadialGradient(
        center: Alignment(0, 0.25),
        radius: 1.05,
        colors: [
          Color(0xFF14532D), // rich stadium turf center
          Color(0xFF0C3323),
          Color(0xFF051811), // deep night edges
        ],
      ).createShader(rect);
    canvas.drawRect(rect, bgPaint);

    // 2. Subtle stadium floodlight cones from top corners
    final leftLight = Paint()
      ..shader = RadialGradient(
        center: Alignment.center,
        radius: 0.65,
        colors: [
          const Color(0xFFFEF08A).withValues(alpha: 0.22),
          const Color(0xFF6EE7B7).withValues(alpha: 0.05),
          Colors.transparent,
        ],
      ).createShader(const Rect.fromLTWH(-200, -180, 620, 520));
    canvas.drawOval(const Rect.fromLTWH(-200, -180, 620, 520), leftLight);

    final rightLight = Paint()
      ..shader = RadialGradient(
        center: Alignment.center,
        radius: 0.65,
        colors: [
          const Color(0xFFFEF08A).withValues(alpha: 0.22),
          const Color(0xFF6EE7B7).withValues(alpha: 0.05),
          Colors.transparent,
        ],
      ).createShader(const Rect.fromLTWH(w - 420, -180, 620, 520));
    canvas.drawOval(const Rect.fromLTWH(w - 420, -180, 620, 520), rightLight);

    // 3. Mow stripes / subtle cricket outfield oval rings
    final ringPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3
      ..color = Colors.white.withValues(alpha: 0.09);
    canvas.drawOval(const Rect.fromLTWH(90, 90, w - 180, h - 180), ringPaint);
    canvas.drawOval(const Rect.fromLTWH(280, 175, w - 560, h - 350), ringPaint);

    // 4. Center 22-yard cricket pitch strip
    final pitchRect = RRect.fromRectAndRadius(
      const Rect.fromLTWH(515, 195, 250, 390),
      const Radius.circular(18),
    );
    canvas.drawRRect(
      pitchRect,
      Paint()..color = const Color(0xFFD6B98C).withValues(alpha: 0.20),
    );
    canvas.drawRRect(
      pitchRect,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = Colors.white.withValues(alpha: 0.22),
    );
    // Popping creases
    final creasePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.35)
      ..strokeWidth = 3;
    canvas.drawLine(const Offset(530, 232), const Offset(750, 232), creasePaint);
    canvas.drawLine(const Offset(530, 548), const Offset(750, 548), creasePaint);

    // 5. Left & Right wooden cricket stumps + bails silhouettes
    void drawStumps(double baseX, double baseY, double scale) {
      final stumpPaint = Paint()
        ..color = const Color(0xFFFDE68A).withValues(alpha: 0.36)
        ..strokeWidth = 6 * scale
        ..strokeCap = StrokeCap.round;
      final bailPaint = Paint()
        ..color = const Color(0xFFF4B942).withValues(alpha: 0.55)
        ..strokeWidth = 5 * scale
        ..strokeCap = StrokeCap.round;
      final hS = 115 * scale;
      final gap = 20 * scale;
      canvas.drawLine(Offset(baseX - gap, baseY), Offset(baseX - gap, baseY - hS), stumpPaint);
      canvas.drawLine(Offset(baseX, baseY), Offset(baseX, baseY - hS), stumpPaint);
      canvas.drawLine(Offset(baseX + gap, baseY), Offset(baseX + gap, baseY - hS), stumpPaint);
      // bails
      canvas.drawLine(Offset(baseX - gap - 2, baseY - hS - 3), Offset(baseX - 2, baseY - hS - 3), bailPaint);
      canvas.drawLine(Offset(baseX + 2, baseY - hS - 3), Offset(baseX + gap + 2, baseY - hS - 3), bailPaint);
    }
    drawStumps(110, 620, 1.35);
    drawStumps(w - 110, 620, 1.35);

    // 6. Decorative red leather cricket ball with stitched white seam (bottom-left accent)
    void drawCricketBall(Offset center, double r) {
      final ballPaint = Paint()
        ..shader = const RadialGradient(
          center: Alignment(-0.35, -0.35),
          radius: 0.9,
          colors: [Color(0xFFEF4444), Color(0xFFB91C1C), Color(0xFF7F1D1D)],
        ).createShader(Rect.fromCircle(center: center, radius: r));
      canvas.drawCircle(center, r, ballPaint);
      // Gloss highlight
      canvas.drawCircle(
        Offset(center.dx - r * 0.28, center.dy - r * 0.30),
        r * 0.22,
        Paint()..color = Colors.white.withValues(alpha: 0.18),
      );
      // Diagonal white seam
      final seamPaint = Paint()
        ..color = Colors.white.withValues(alpha: 0.85)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.0;
      canvas.save();
      canvas.translate(center.dx, center.dy);
      canvas.rotate(-0.55);
      canvas.drawLine(Offset(-r * 0.92, -3), Offset(r * 0.92, -3), seamPaint);
      canvas.drawLine(Offset(-r * 0.92, 3), Offset(r * 0.92, 3), seamPaint);
      canvas.restore();
    }
    drawCricketBall(const Offset(104, 212), 42);
    drawCricketBall(const Offset(w - 104, 212), 42);

    // 7. Gold top & bottom broadcast accent bars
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
        const Rect.fromLTWH(56, 36, 76, 76),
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
        fontSize: 34,
        fontWeight: FontWeight.w900,
        letterSpacing: 1.4,
      ),
    );
    brandTp.paint(canvas, const Offset(148, 54));

    // Header: LIVE CRICKET • YEAR pill (right)
    final liveText = 'LIVE NOW • $yr';
    final liveTp = makeTP(
      liveText,
      const TextStyle(color: Colors.white, fontSize: 26, fontWeight: FontWeight.w900, letterSpacing: 1.2),
    );
    final livePillW = liveTp.width + 78;
    final liveLeft = w - livePillW - 48;
    final livePill = RRect.fromRectAndRadius(
      Rect.fromLTWH(liveLeft, 38, livePillW, 64),
      const Radius.circular(32),
    );
    canvas.drawRRect(livePill, Paint()..color = const Color(0xFFDC2626));
    canvas.drawRRect(
      livePill,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5
        ..color = const Color(0xFFFDE047),
    );
    canvas.drawCircle(Offset(liveLeft + 32, 70), 9.5, Paint()..color = Colors.white);
    liveTp.paint(canvas, Offset(liveLeft + 54, 38 + (64 - liveTp.height) / 2));

    // Prominent high-contrast Stage / Round Banner centered near top
    final stageTp = makeTP(
      stageLabel.toUpperCase(),
      const TextStyle(
        color: Color(0xFF051811),
        fontSize: 30,
        fontWeight: FontWeight.w900,
        letterSpacing: 1.5,
      ),
      maxWidth: 960,
      ellipsis: true,
    );
    final stageW = stageTp.width + 84;
    final stageRect = RRect.fromRectAndRadius(
      Rect.fromLTWH((w - stageW) / 2, 126, stageW, 58),
      const Radius.circular(29),
    );
    canvas.drawRRect(stageRect, Paint()..color = const Color(0xFFFDE047));
    canvas.drawRRect(
      stageRect,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..color = Colors.white,
    );
    stageTp.paint(canvas, Offset((w - stageTp.width) / 2, 126 + (58 - stageTp.height) / 2));

    // Subtle glowing center energy slash behind VS
    final clashGlow = Paint()
      ..shader = RadialGradient(
        center: Alignment.center,
        radius: 0.55,
        colors: [
          const Color(0xFFFDE047).withValues(alpha: 0.35),
          const Color(0xFFF59E0B).withValues(alpha: 0.12),
          Colors.transparent,
        ],
      ).createShader(const Rect.fromLTWH(280, 175, 720, 440));
    canvas.drawOval(const Rect.fromLTWH(280, 175, 720, 440), clashGlow);

    void drawTeamPanel(String rawName, double top, Color bgTop, Color bgBottom, Color edgeColor) {
      final plateRect = Rect.fromLTWH(106, top, w - 212, 146);
      final panel = RRect.fromRectAndRadius(plateRect, const Radius.circular(28));
      // Drop shadow for crisp separation
      canvas.drawRRect(
        panel.shift(const Offset(0, 8)),
        Paint()..color = Colors.black.withValues(alpha: 0.55),
      );
      canvas.drawRRect(
        panel,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [bgTop, bgBottom],
          ).createShader(plateRect),
      );
      canvas.drawRRect(
        panel,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 5
          ..color = edgeColor,
      );

      final upper = (rawName.trim().isEmpty ? 'TEAM' : rawName.trim()).toUpperCase();
      const maxW = w - 276;
      double size = 82;
      late TextPainter tp;
      while (true) {
        tp = makeTP(
          upper,
          TextStyle(
            color: Colors.white,
            fontSize: size,
            fontWeight: FontWeight.w900,
            letterSpacing: 1.0,
            shadows: const [
              Shadow(color: Colors.black, blurRadius: 12, offset: Offset(0, 4)),
            ],
          ),
        );
        if (tp.width <= maxW || size <= 36) break;
        size -= 4;
      }
      if (tp.width > maxW) {
        tp = makeTP(
          upper,
          TextStyle(
            color: Colors.white,
            fontSize: size,
            fontWeight: FontWeight.w900,
            letterSpacing: 1.0,
            shadows: const [
              Shadow(color: Colors.black, blurRadius: 12, offset: Offset(0, 4)),
            ],
          ),
          maxWidth: maxW,
          ellipsis: true,
        );
      }
      tp.paint(canvas, Offset((w - tp.width) / 2, top + (146 - tp.height) / 2));
    }

    // Royal Navy/Emerald Team A plate + Crimson/Gold-trimmed Team B plate
    drawTeamPanel(
      _liveMatch.teamAName,
      210,
      const Color(0xFF0A4D3C),
      const Color(0xFF04221A),
      const Color(0xFF34D399),
    );

    // Bold glowing VS clash badge
    const vsCenter = Offset(640, 396);
    canvas.drawCircle(vsCenter, 58, Paint()..color = const Color(0xFFFDE047).withValues(alpha: 0.35));
    canvas.drawCircle(vsCenter, 50, Paint()..color = const Color(0xFF051811));
    canvas.drawCircle(vsCenter, 44, Paint()..color = const Color(0xFFF59E0B));
    final vsTp = makeTP(
      'VS',
      const TextStyle(color: Color(0xFF051811), fontSize: 38, fontWeight: FontWeight.w900, letterSpacing: 1.2),
    );
    vsTp.paint(canvas, Offset(vsCenter.dx - vsTp.width / 2, vsCenter.dy - vsTp.height / 2));

    drawTeamPanel(
      _liveMatch.teamBName,
      436,
      const Color(0xFF1E3A8A),
      const Color(0xFF0C1B44),
      const Color(0xFFFDE047),
    );

    // High-visibility footer strip
    final metaParts = <String>[];
    if (_liveMatch.overs > 0) metaParts.add('${_liveMatch.overs} OVERS');
    final venue = _liveMatch.venue.trim();
    if (venue.isNotEmpty) metaParts.add(venue.toUpperCase());
    metaParts.add('CRICKETMITRA.IN');
    final meta = metaParts.join('  •  ');
    final tp = makeTP(
      meta,
      const TextStyle(
        color: Color(0xFFFEF08A),
        fontSize: 25,
        fontWeight: FontWeight.w900,
        letterSpacing: 1.0,
      ),
      maxWidth: 1120,
      ellipsis: true,
    );
    final pillW = tp.width + 72;
    final pill = RRect.fromRectAndRadius(
      Rect.fromLTWH((w - pillW) / 2, 612, pillW, 60),
      const Radius.circular(30),
    );
    canvas.drawRRect(pill, Paint()..color = const Color(0xFF04140F).withValues(alpha: 0.96));
    canvas.drawRRect(
      pill,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..color = const Color(0xFF34D399),
    );
    tp.paint(canvas, Offset((w - tp.width) / 2, 612 + (60 - tp.height) / 2));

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

          // Full-screen IPL-style centered event-themed celebration animation (FOUR / SIX / WICKET / FREE HIT)
          if (_celebrationLabel.isNotEmpty)
            IgnorePointer(
              child: TweenAnimationBuilder<double>(
                key: ValueKey('cel_$_celebrationLabel$_celebrationSeq'),
                tween: Tween(begin: 0.45, end: 1.0),
                duration: const Duration(milliseconds: 420),
                curve: Curves.elasticOut,
                builder: (_, scale, child) {
                  final upper = _celebrationLabel.toUpperCase();
                  final isSix = upper.contains('SIX');
                  final isFour = upper.contains('FOUR');
                  final isFreeHitAnim = upper.contains('FREE HIT') && !isSix && !isFour;
                  final gradColors = isFreeHitAnim
                      ? const [Color(0xFFB45309), Color(0xFFF59E0B)]
                      : isSix
                          ? const [Color(0xFF581C87), Color(0xFFA855F7)]
                          : isFour
                              ? const [Color(0xFF1D4ED8), Color(0xFF0EA5E9)]
                              : const [Color(0xFF9F1239), Color(0xFFE11D48)];
                  final headingText = isFreeHitAnim
                      ? 'CRICKETMITRA • NO BALL'
                      : isSix
                          ? 'CRICKETMITRA • MAXIMUM'
                          : isFour
                              ? 'CRICKETMITRA • BOUNDARY'
                              : 'CRICKETMITRA • HOWZZAT!';
                  final heroIcon = isFreeHitAnim
                      ? Icons.bolt_rounded
                      : isSix
                          ? Icons.local_fire_department_rounded
                          : isFour
                              ? Icons.sports_cricket_rounded
                              : Icons.sports_baseball_rounded;
                  final heroNumber = isSix ? '6' : (isFour ? '4' : '');
                  final iplGold = const Color(0xFFFFC700);
                  final fontSize = upper.length > 16 ? 28.0 : (upper.length > 10 ? 34.0 : 40.0);
                  return Container(
                    decoration: BoxDecoration(
                      gradient: RadialGradient(
                        radius: 0.95,
                        colors: [
                          gradColors.last.withValues(alpha: 0.14),
                          gradColors.first.withValues(alpha: 0.04),
                          Colors.transparent,
                        ],
                      ),
                    ),
                    child: Center(
                      child: Transform.scale(
                        scale: scale,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 34, vertical: 20),
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: [
                                gradColors.first.withValues(alpha: 0.56),
                                gradColors.last.withValues(alpha: 0.48),
                              ],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                            borderRadius: BorderRadius.circular(28),
                            border: Border.all(color: iplGold, width: 3.5),
                            boxShadow: [
                              BoxShadow(
                                color: gradColors.last.withValues(alpha: 0.35),
                                blurRadius: 24,
                                spreadRadius: 4,
                              ),
                            ],
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              // Left Hero Circle Badge (4 / 6 / Event Icon)
                              Container(
                                width: 76,
                                height: 76,
                                decoration: BoxDecoration(
                                  color: const Color(0xFF091436).withValues(alpha: 0.72),
                                  shape: BoxShape.circle,
                                  border: Border.all(color: iplGold, width: 3.5),
                                ),
                                alignment: Alignment.center,
                                child: heroNumber.isNotEmpty
                                    ? Text(
                                        heroNumber,
                                        style: TextStyle(
                                          color: iplGold,
                                          fontSize: 44,
                                          fontWeight: FontWeight.w900,
                                          height: 1,
                                        ),
                                      )
                                    : Icon(heroIcon, color: iplGold, size: 40),
                              ),
                              const SizedBox(width: 18),
                              Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(heroIcon, color: iplGold, size: 15),
                                      const SizedBox(width: 5),
                                      Text(
                                        headingText,
                                        style: TextStyle(
                                          color: iplGold,
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w900,
                                          letterSpacing: 1.6,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    upper,
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: fontSize,
                                      fontWeight: FontWeight.w900,
                                      letterSpacing: 1.2,
                                      height: 1.05,
                                    ),
                                  ),
                                ],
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

          // End-of-over CricketMitra Developer Credit Banner with smooth IPL IN & OUT animation
          Positioned(
            left: 24,
            right: 24,
            bottom: 72,
            child: IgnorePointer(
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 420),
                reverseDuration: const Duration(milliseconds: 380),
                switchInCurve: Curves.easeOutCubic,
                switchOutCurve: Curves.easeInCubic,
                transitionBuilder: (child, anim) => FadeTransition(
                  opacity: anim,
                  child: SlideTransition(
                    position: Tween<Offset>(
                      begin: const Offset(0, 0.35),
                      end: Offset.zero,
                    ).animate(anim),
                    child: child,
                  ),
                ),
                child: (_creditBannerText.isNotEmpty && _celebrationLabel.isEmpty)
                    ? Center(
                        key: ValueKey('credit_$_creditBannerText'),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFF0B241C).withValues(alpha: 0.78),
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
                      )
                    : const SizedBox.shrink(key: ValueKey('credit_none')),
              ),
            ),
          ),

          // Clear Innings Complete Summary Card + 60s Auto-Pause Countdown
          if (_inningsBreakCardActive && _liveMatch.status.toLowerCase() != 'completed')
            Center(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 40),
                padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 20),
                decoration: BoxDecoration(
                  color: const Color(0xFF071A14).withValues(alpha: 0.94),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.gold, width: 3),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.55),
                      blurRadius: 24,
                      spreadRadius: 4,
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'INNINGS COMPLETE • ${_stageWithYear(_liveMatch)}',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppColors.gold,
                        fontSize: 12,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.4,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${_inningsCompletedTeam.toUpperCase()}  $_inningsCompletedRuns/$_inningsCompletedWickets  ($_inningsCompletedOvers ov)',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'TARGET ${_inningsCompletedRuns + 1} IN ${_liveMatch.overs} OVERS',
                      style: const TextStyle(
                        color: Color(0xFF6EE7B7),
                        fontSize: 15,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.8,
                      ),
                    ),
                    if (_inningsPauseCountdown > 0 && _streaming && !_paused) ...[
                      const SizedBox(height: 12),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Stream auto-pauses in ${_inningsPauseCountdown}s',
                            style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(width: 10),
                          TextButton(
                            onPressed: _cancelInningsAutoPause,
                            style: TextButton.styleFrom(
                              backgroundColor: Colors.white12,
                              foregroundColor: AppColors.gold,
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: const Text('Cancel', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                          ),
                        ],
                      ),
                    ] else if (_paused && _inningsAutoPauseTriggered) ...[
                      const SizedBox(height: 10),
                      const Text(
                        'Stream paused — auto-resumes when 2nd innings scoring starts',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w800),
                      ),
                    ],
                  ],
                ),
              ),
            ),

          // Clear Match Complete Winner Card + 60s Auto-End Countdown (No auto-end on Final for Prize Ceremony)
          if (_liveMatch.status.toLowerCase() == 'completed' && !_hideResultCard)
            Center(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 40),
                padding: const EdgeInsets.symmetric(horizontal: 30, vertical: 22),
                decoration: BoxDecoration(
                  color: const Color(0xFF071A14).withValues(alpha: 0.95),
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: AppColors.gold, width: 3.5),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.gold.withValues(alpha: 0.25),
                      blurRadius: 28,
                      spreadRadius: 4,
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.emoji_events_rounded, color: AppColors.gold, size: 40),
                    const SizedBox(height: 6),
                    Text(
                      _isFinalMatch(_liveMatch)
                          ? 'GRAND FINAL • CHAMPION & PRIZES'
                          : 'MATCH COMPLETE • ${_stageWithYear(_liveMatch)}',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppColors.gold,
                        fontSize: 12,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.4,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      (_liveMatch.winMargin.isNotEmpty ? _liveMatch.winMargin : 'MATCH COMPLETE').toUpperCase(),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    if (_isFinalMatch(_liveMatch) && (_prizeFirst > 0 || _prizeSecond > 0)) ...[
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        alignment: WrapAlignment.center,
                        children: [
                          if (_prizeFirst > 0)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                              decoration: BoxDecoration(
                                color: AppColors.gold.withValues(alpha: 0.22),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: AppColors.gold),
                              ),
                              child: Text(
                                '🥇 1ST PRIZE: ${_formatInr(_prizeFirst)}',
                                style: const TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w900),
                              ),
                            ),
                          if (_prizeSecond > 0)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                              decoration: BoxDecoration(
                                color: Colors.white12,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: const Color(0xFF38BDF8)),
                              ),
                              child: Text(
                                '🥈 2ND PRIZE: ${_formatInr(_prizeSecond)}',
                                style: const TextStyle(color: Color(0xFFBAE6FD), fontSize: 12, fontWeight: FontWeight.w900),
                              ),
                            ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 6),
                    Text(
                      '${_liveMatch.teamAName} vs ${_liveMatch.teamBName}  •  FINAL ${_liveMatch.runs}/${_liveMatch.wickets} (${_liveMatch.oversFormatted} ov)',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Color(0xFFA7F3D0),
                        fontSize: 12.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    if (_motmName.isNotEmpty || _motsName.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        alignment: WrapAlignment.center,
                        children: [
                          if (_motmName.isNotEmpty)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                              decoration: BoxDecoration(
                                color: AppColors.gold.withValues(alpha: 0.18),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: AppColors.gold, width: 1.5),
                              ),
                              child: Text(
                                '🏅 MAN OF THE MATCH: ${_motmName.toUpperCase()}',
                                style: const TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w900),
                              ),
                            ),
                          if (_motsName.isNotEmpty && _isFinalMatch(_liveMatch))
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                              decoration: BoxDecoration(
                                color: const Color(0xFF0EA5E9).withValues(alpha: 0.22),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: const Color(0xFF38BDF8), width: 1.5),
                              ),
                              child: Text(
                                '🌟 MAN OF THE SERIES: ${_motsName.toUpperCase()}',
                                style: const TextStyle(color: Color(0xFFBAE6FD), fontSize: 12, fontWeight: FontWeight.w900),
                              ),
                            ),
                        ],
                      ),
                    ],
                    if (_isFinalMatch(_liveMatch) && _streaming) ...[
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 10,
                        runSpacing: 6,
                        alignment: WrapAlignment.center,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          const Text(
                            '🏆 Live stays ON for Prize Ceremony',
                            style: TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w800),
                          ),
                          TextButton(
                            onPressed: () {
                              setState(() => _hideResultCard = true);
                              _pushScoreToBurnIn();
                            },
                            style: TextButton.styleFrom(
                              backgroundColor: Colors.white12,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: const Text('Hide Card', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                          ),
                        ],
                      ),
                    ] else if (_matchEndCountdown > 0 && _streaming) ...[
                      const SizedBox(height: 12),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Stream auto-ends in ${_matchEndCountdown}s',
                            style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(width: 10),
                          TextButton(
                            onPressed: _cancelMatchEndAutoStop,
                            style: TextButton.styleFrom(
                              backgroundColor: Colors.white12,
                              foregroundColor: AppColors.gold,
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: const Text('Keep Live', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                          ),
                        ],
                      ),
                    ] else if (!_streaming && _matchAutoEndTriggered) ...[
                      const SizedBox(height: 10),
                      const Text(
                        'YouTube Live stream ended automatically',
                        style: TextStyle(color: AppColors.gold, fontSize: 12, fontWeight: FontWeight.w800),
                      ),
                    ],
                  ],
                ),
              ),
            ),

          // Top Broadcast Toolbar
          Positioned(
            top: 10,
            left: 14,
            right: 14,
            child: SafeArea(
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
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
                  const SizedBox(width: 6),
                  _pillBtn(
                    label: _clarityFilterOn ? 'HD+' : 'RAW',
                    icon: Icons.auto_fix_high_rounded,
                    active: _clarityFilterOn,
                    onTap: () async {
                      final next = !_clarityFilterOn;
                      setState(() => _clarityFilterOn = next);
                      try {
                        await _cameraChannel.invokeMethod('setClarityFilter', {'enabled': next});
                      } catch (_) {}
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(next ? 'HD+ Video Clarity Filter ON' : 'HD+ Video Clarity Filter OFF')),
                        );
                      }
                    },
                  ),
                  const SizedBox(width: 6),
                  _pillBtn(
                    label: _liveMatch.status.toLowerCase() == 'completed'
                        ? (_hideResultCard
                            ? (_isFinalMatch(_liveMatch) ? 'SHOW PRIZE' : 'SHOW RESULT')
                            : (_isFinalMatch(_liveMatch) ? 'HIDE PRIZE' : 'HIDE RESULT'))
                        : 'CARD',
                    icon: _liveMatch.status.toLowerCase() == 'completed'
                        ? Icons.emoji_events_rounded
                        : Icons.scoreboard_rounded,
                    active: _liveMatch.status.toLowerCase() == 'completed'
                        ? !_hideResultCard
                        : _showSummaryCard,
                    onTap: () {
                      if (_liveMatch.status.toLowerCase() == 'completed') {
                        setState(() => _hideResultCard = !_hideResultCard);
                        _pushScoreToBurnIn();
                      } else if (_showSummaryCard) {
                        _summaryHideTimer?.cancel();
                        setState(() => _showSummaryCard = false);
                        _repushLastPayload();
                      } else {
                        _triggerSummaryCard(duration: const Duration(seconds: 15));
                      }
                    },
                  ),
                  const SizedBox(width: 12),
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
