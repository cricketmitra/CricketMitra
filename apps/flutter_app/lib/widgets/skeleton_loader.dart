import 'package:flutter/material.dart';

/// Smooth pulsing skeleton card used across CricketMitra while real data loads.
/// Zero external packages, 60fps native AnimationController, works in Light & Dark mode.
class BoxySkeletonCard extends StatefulWidget {
  final double height;
  final double? width;
  final BorderRadius? borderRadius;

  const BoxySkeletonCard({
    super.key,
    this.height = 92,
    this.width,
    this.borderRadius,
  });

  @override
  State<BoxySkeletonCard> createState() => _BoxySkeletonCardState();
}

class _BoxySkeletonCardState extends State<BoxySkeletonCard> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  late final Animation<double> _pulse;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);
    _pulse = CurvedAnimation(parent: _ctrl, curve: Curves.easeInOut);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final baseColor = isDark ? const Color(0xFF133026) : const Color(0xFFE2E8F0);
    final innerColor = isDark ? const Color(0xFF1E4A3B) : const Color(0xFFF8FAFC);

    return FadeTransition(
      opacity: Tween<double>(begin: 0.55, end: 1.0).animate(_pulse),
      child: Container(
        height: widget.height,
        width: widget.width,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: baseColor,
          borderRadius: widget.borderRadius ?? BorderRadius.circular(16),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Container(
              height: 14,
              width: 160,
              decoration: BoxDecoration(color: innerColor, borderRadius: BorderRadius.circular(6)),
            ),
            Container(
              height: 10,
              width: double.infinity,
              decoration: BoxDecoration(color: innerColor, borderRadius: BorderRadius.circular(6)),
            ),
            Container(
              height: 10,
              width: 110,
              decoration: BoxDecoration(color: innerColor, borderRadius: BorderRadius.circular(6)),
            ),
          ],
        ),
      ),
    );
  }
}

class BoxySkeletonList extends StatelessWidget {
  final int count;
  final double height;
  final bool shrinkWrap;
  final ScrollPhysics? physics;

  const BoxySkeletonList({
    super.key,
    this.count = 4,
    this.height = 92,
    this.shrinkWrap = false,
    this.physics,
  });

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      shrinkWrap: shrinkWrap,
      physics: physics,
      padding: shrinkWrap ? EdgeInsets.zero : const EdgeInsets.all(16),
      itemCount: count,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (_, __) => BoxySkeletonCard(height: height),
    );
  }
}
