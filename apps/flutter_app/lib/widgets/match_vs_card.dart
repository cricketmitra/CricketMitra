import 'dart:async';
import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../models/models.dart';

class MatchVsHeader extends StatelessWidget {
  final MatchModel match;

  const MatchVsHeader({super.key, required this.match});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF132D23) : const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isDark ? const Color(0xFF234D3D) : const Color(0xFFE2E8F0),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                CircleAvatar(
                  radius: 15,
                  backgroundColor: AppColors.emerald,
                  child: Text(
                    match.teamAName.isNotEmpty ? match.teamAName[0].toUpperCase() : 'A',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 12),
                  ),
                ),
                const SizedBox(width: 7),
                Expanded(
                  child: Text(
                    match.teamAName,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 13, color: adaptiveHeading(context)),
                  ),
                ),
              ],
            ),
          ),
          Container(
            margin: const EdgeInsets.symmetric(horizontal: 6),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: AppColors.gold,
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Text(
              'VS',
              style: TextStyle(color: AppColors.emeraldDark, fontWeight: FontWeight.w900, fontSize: 10),
            ),
          ),
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                Expanded(
                  child: Text(
                    match.teamBName,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.right,
                    style: TextStyle(fontWeight: FontWeight.w900, fontSize: 13, color: adaptiveHeading(context)),
                  ),
                ),
                const SizedBox(width: 7),
                CircleAvatar(
                  radius: 15,
                  backgroundColor: const Color(0xFF1E3A8A),
                  child: Text(
                    match.teamBName.isNotEmpty ? match.teamBName[0].toUpperCase() : 'B',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 12),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class MatchCountdownBadge extends StatefulWidget {
  final MatchModel match;

  const MatchCountdownBadge({super.key, required this.match});

  @override
  State<MatchCountdownBadge> createState() => _MatchCountdownBadgeState();
}

class _MatchCountdownBadgeState extends State<MatchCountdownBadge> {
  Timer? _timer;
  Duration _remaining = Duration.zero;

  @override
  void initState() {
    super.initState();
    _recalc();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) _recalc();
    });
  }

  void _recalc() {
    final dt = widget.match.matchDateTime;
    if (dt == null) return;
    final diff = dt.difference(DateTime.now());
    setState(() {
      _remaining = diff.isNegative ? Duration.zero : diff;
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dtText = widget.match.formattedDateTime;
    final st = widget.match.status.toLowerCase();
    final isLive = st == 'in_progress' || st == 'live';
    final isDone = st == 'completed';

    String countdown = '';
    if (!isLive && !isDone && widget.match.matchDateTime != null) {
      if (_remaining.inSeconds > 0) {
        final d = _remaining.inDays;
        final h = (_remaining.inHours % 24).toString().padLeft(2, '0');
        final m = (_remaining.inMinutes % 60).toString().padLeft(2, '0');
        final s = (_remaining.inSeconds % 60).toString().padLeft(2, '0');
        countdown = d > 0 ? 'Starts in ${d}d ${h}h ${m}m' : 'Starts in ${h}h ${m}m ${s}s';
      } else {
        countdown = 'Starting Soon';
      }
    }

    if (dtText.isEmpty && countdown.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Wrap(
        spacing: 8,
        runSpacing: 4,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          if (dtText.isNotEmpty)
            Text(
              '📅 $dtText',
              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: AppColors.textMuted),
            ),
          if (countdown.isNotEmpty)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Text(
                '⏱ $countdown',
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: Color(0xFF92400E)),
              ),
            ),
        ],
      ),
    );
  }
}
