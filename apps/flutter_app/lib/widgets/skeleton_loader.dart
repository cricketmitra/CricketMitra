import 'package:flutter/material.dart';

class BoxySkeletonList extends StatelessWidget {
  final int count;
  final double height;

  const BoxySkeletonList({super.key, this.count = 4, this.height = 92});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final baseColor = isDark ? const Color(0xFF16352B) : const Color(0xFFE2E8F0);
    final innerColor = isDark ? const Color(0xFF1E4438) : const Color(0xFFF1F5F9);
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: count,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (_, __) => Container(
        height: height,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: baseColor,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Container(height: 14, width: 180, decoration: BoxDecoration(color: innerColor, borderRadius: BorderRadius.circular(6))),
            Container(height: 10, width: 240, decoration: BoxDecoration(color: innerColor, borderRadius: BorderRadius.circular(6))),
            Container(height: 10, width: 120, decoration: BoxDecoration(color: innerColor, borderRadius: BorderRadius.circular(6))),
          ],
        ),
      ),
    );
  }
}
