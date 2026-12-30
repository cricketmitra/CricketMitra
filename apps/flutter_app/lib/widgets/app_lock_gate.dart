import 'package:flutter/material.dart';
import '../core/theme.dart';
import '../services/app_lock_service.dart';
import '../services/auth_service.dart';

/// Protects logged-in accounts with the phone's own Fingerprint / Face / PIN /
/// Pattern verification when opening the app or returning after 30+ seconds.
class AppLockGate extends StatefulWidget {
  final Widget child;
  const AppLockGate({super.key, required this.child});

  @override
  State<AppLockGate> createState() => _AppLockGateState();
}

class _AppLockGateState extends State<AppLockGate> with WidgetsBindingObserver {
  bool _locked = false;
  bool _authenticating = false;
  bool _checkedInitialLock = false;
  bool _deviceSecure = false;
  DateTime? _backgroundedAt;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    AuthService.instance.addListener(_onAuthOrLockChanged);
    AppLockService.instance.addListener(_onAuthOrLockChanged);
    _checkInitialLock();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    AuthService.instance.removeListener(_onAuthOrLockChanged);
    AppLockService.instance.removeListener(_onAuthOrLockChanged);
    super.dispose();
  }

  void _onAuthOrLockChanged() {
    if (!mounted) return;
    if (!AuthService.instance.isAuthenticated || !AppLockService.instance.enabled) {
      if (_locked) setState(() => _locked = false);
      return;
    }
    if (!_checkedInitialLock) {
      _checkInitialLock();
    }
  }

  Future<void> _checkInitialLock() async {
    if (!AppLockService.instance.hydrated) return;
    if (!AuthService.instance.isAuthenticated || !AppLockService.instance.enabled) {
      return;
    }
    final secure = await AppLockService.instance.isDeviceSecure();
    if (!mounted) return;
    _deviceSecure = secure;
    _checkedInitialLock = true;
    if (!secure) return;
    setState(() => _locked = true);
    WidgetsBinding.instance.addPostFrameCallback((_) => _promptUnlock());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_authenticating) return;
    if (state == AppLifecycleState.paused) {
      _backgroundedAt = DateTime.now();
    } else if (state == AppLifecycleState.resumed) {
      final bg = _backgroundedAt;
      _backgroundedAt = null;
      if (bg == null) return;
      final awaySeconds = DateTime.now().difference(bg).inSeconds;
      if (awaySeconds >= 30 &&
          AuthService.instance.isAuthenticated &&
          AppLockService.instance.enabled &&
          _deviceSecure) {
        setState(() => _locked = true);
        _promptUnlock();
      }
    }
  }

  Future<void> _promptUnlock() async {
    if (_authenticating || !_locked) return;
    _authenticating = true;
    try {
      final ok = await AppLockService.instance.authenticate();
      if (!mounted) return;
      if (ok) {
        setState(() => _locked = false);
      }
    } finally {
      _authenticating = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_locked) return widget.child;
    final user = AuthService.instance.user;
    return Scaffold(
      body: Container(
        width: double.infinity,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF0A241A), Color(0xFF061610)],
          ),
        ),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 32),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 82,
                  height: 82,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.emerald.withValues(alpha: 0.16),
                    border: Border.all(color: AppColors.gold.withValues(alpha: 0.65), width: 2),
                  ),
                  child: const Icon(Icons.fingerprint_rounded, size: 46, color: AppColors.gold),
                ),
                const SizedBox(height: 22),
                const Text(
                  'Cricket Mitra Locked',
                  style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900),
                ),
                const SizedBox(height: 8),
                Text(
                  user.name.isNotEmpty
                      ? 'Verify with Fingerprint or Phone PIN to open ${user.name}'
                      : 'Verify with Fingerprint or Phone PIN to continue',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Color(0xFFA7F3D0), fontSize: 13),
                ),
                const SizedBox(height: 30),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.emerald,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                    onPressed: _promptUnlock,
                    icon: const Icon(Icons.lock_open_rounded),
                    label: const Text(
                      'Unlock with Fingerprint / PIN',
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                TextButton(
                  onPressed: () async {
                    await AuthService.instance.logout();
                    if (mounted) setState(() => _locked = false);
                  },
                  child: const Text(
                    'Switch Account / Logout',
                    style: TextStyle(color: Colors.white70, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
