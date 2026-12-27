import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../core/theme.dart';

/// Flipped to `true` by HomeScreen once initial live data finishes loading.
final ValueNotifier<bool> appInitialDataReady = ValueNotifier<bool>(false);

/// Branded CricketMitra starting animation overlay featuring the logo and
/// creator credit ("Developed and Designed by Muzaffar Iqbal Ishaati").
/// Plays continuously until HomeScreen initial real data finishes loading,
/// then fades out smoothly.
class AppSplashOverlay extends StatefulWidget {
  final Widget child;

  const AppSplashOverlay({super.key, required this.child});

  @override
  State<AppSplashOverlay> createState() => _AppSplashOverlayState();
}

class _AppSplashOverlayState extends State<AppSplashOverlay>
    with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  bool _visible = true;
  bool _removed = false;
  bool _minElapsed = false;
  Timer? _minTimer;
  Timer? _maxFallbackTimer;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2200),
    )..repeat();

    appInitialDataReady.addListener(_tryDismiss);

    // Ensure the logo and credit animation are clearly visible for at least 1.1s.
    _minTimer = Timer(const Duration(milliseconds: 1100), () {
      _minElapsed = true;
      _tryDismiss();
    });

    // Safety fallback so offline users can never be blocked indefinitely.
    _maxFallbackTimer = Timer(const Duration(seconds: 12), () {
      _dismissNow();
    });
  }

  void _tryDismiss() {
    if (_minElapsed && appInitialDataReady.value) {
      _dismissNow();
    }
  }

  void _dismissNow() {
    if (!mounted || !_visible) return;
    setState(() => _visible = false);
    Timer(const Duration(milliseconds: 500), () {
      if (mounted) setState(() => _removed = true);
    });
  }

  @override
  void dispose() {
    appInitialDataReady.removeListener(_tryDismiss);
    _minTimer?.cancel();
    _maxFallbackTimer?.cancel();
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        widget.child,
        if (!_removed)
          Positioned.fill(
            child: IgnorePointer(
              ignoring: !_visible,
              child: AnimatedOpacity(
                opacity: _visible ? 1.0 : 0.0,
                duration: const Duration(milliseconds: 450),
                curve: Curves.easeOutCubic,
                child: Material(
                  color: const Color(0xFF061B14),
                  child: Container(
                    decoration: const BoxDecoration(
                      gradient: RadialGradient(
                        center: Alignment(0, -0.15),
                        radius: 1.15,
                        colors: [
                          Color(0xFF134E3A),
                          Color(0xFF09251C),
                          Color(0xFF04120D),
                        ],
                      ),
                    ),
                    child: SafeArea(
                      child: AnimatedBuilder(
                        animation: _ctrl,
                        builder: (context, _) {
                          final t = _ctrl.value;
                          final pulse = 0.5 + 0.5 * math.sin(t * 2 * math.pi);
                          final scale = 0.96 + 0.06 * pulse;
                          final ringAngle = t * 2 * math.pi;

                          return Column(
                            children: [
                              const Spacer(flex: 3),

                              // Animated Glowing Logo Ring
                              SizedBox(
                                width: 176,
                                height: 176,
                                child: Stack(
                                  alignment: Alignment.center,
                                  children: [
                                    // Outer soft pulse glow
                                    Container(
                                      width: 158 + 18 * pulse,
                                      height: 158 + 18 * pulse,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        color: AppColors.gold.withValues(
                                          alpha: 0.07 + 0.09 * pulse,
                                        ),
                                      ),
                                    ),
                                    // Rotating gold gradient arc ring
                                    Transform.rotate(
                                      angle: ringAngle,
                                      child: CustomPaint(
                                        size: const Size(156, 156),
                                        painter: _ArcRingPainter(),
                                      ),
                                    ),
                                    // Pulsing CricketMitra Logo
                                    Transform.scale(
                                      scale: scale,
                                      child: Container(
                                        width: 118,
                                        height: 118,
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(28),
                                          border: Border.all(
                                            color: AppColors.gold,
                                            width: 2.5,
                                          ),
                                          boxShadow: [
                                            BoxShadow(
                                              color: Colors.black.withValues(alpha: 0.55),
                                              blurRadius: 20,
                                              offset: const Offset(0, 8),
                                            ),
                                          ],
                                        ),
                                        child: ClipRRect(
                                          borderRadius: BorderRadius.circular(25),
                                          child: Image.asset(
                                            'assets/icon.png',
                                            fit: BoxFit.cover,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),

                              const SizedBox(height: 24),

                              // Brand Title
                              const Text(
                                'CRICKETMITRA',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 30,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 3.0,
                                ),
                              ),
                              const SizedBox(height: 6),
                              const Text(
                                'YOUR CRICKET • YOUR COMMUNITY',
                                style: TextStyle(
                                  color: Color(0xFF6EE7B7),
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 2.0,
                                ),
                              ),

                              const SizedBox(height: 28),

                              // Animated Loading Bar + Status
                              SizedBox(
                                width: 170,
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(999),
                                  child: const LinearProgressIndicator(
                                    minHeight: 4,
                                    backgroundColor: Color(0xFF133A2C),
                                    valueColor: AlwaysStoppedAnimation<Color>(
                                      AppColors.gold,
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 10),
                              Text(
                                'Loading live scores & tournaments...',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.72),
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),

                              const Spacer(flex: 3),

                              // Creator Credit Card
                              Padding(
                                padding: const EdgeInsets.only(
                                  left: 24,
                                  right: 24,
                                  bottom: 26,
                                ),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 20,
                                    vertical: 12,
                                  ),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF0A241B).withValues(alpha: 0.9),
                                    borderRadius: BorderRadius.circular(18),
                                    border: Border.all(
                                      color: AppColors.gold.withValues(alpha: 0.45),
                                      width: 1.2,
                                    ),
                                  ),
                                  child: const Column(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        'Developed and Designed by',
                                        textAlign: TextAlign.center,
                                        style: TextStyle(
                                          color: Color(0xFFA7F3D0),
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                          letterSpacing: 0.6,
                                        ),
                                      ),
                                      SizedBox(height: 3),
                                      Text(
                                        'Muzaffar Iqbal Ishaati',
                                        textAlign: TextAlign.center,
                                        style: TextStyle(
                                          color: AppColors.gold,
                                          fontSize: 15,
                                          fontWeight: FontWeight.w900,
                                          letterSpacing: 0.5,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _ArcRingPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5
      ..strokeCap = StrokeCap.round
      ..shader = const SweepGradient(
        colors: [
          Colors.transparent,
          Color(0xFF16A36A),
          AppColors.gold,
          Colors.white,
        ],
        stops: [0.0, 0.45, 0.8, 1.0],
      ).createShader(rect);
    canvas.drawArc(rect.deflate(4), 0, math.pi * 1.65, false, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
