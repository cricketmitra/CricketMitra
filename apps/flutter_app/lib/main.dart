import 'dart:async';
import 'dart:ui';

import 'package:flutter/material.dart';

import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'services/app_lock_service.dart';
import 'services/auth_service.dart';
import 'services/push_service.dart';
import 'widgets/app_lock_gate.dart';
import 'widgets/app_splash_overlay.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  FlutterError.onError = (details) {
    FlutterError.presentError(details);
    debugPrint('FlutterError: ${details.exceptionAsString()}');
  };
  PlatformDispatcher.instance.onError = (error, stack) {
    debugPrint('Uncaught error: $error\n$stack');
    return true;
  };
  try {
    await hydrateThemeMode();
  } catch (e) {
    debugPrint('hydrateThemeMode failed: $e');
  }
  try {
    await AppLockService.instance.hydrate();
  } catch (e) {
    debugPrint('AppLockService hydrate failed: $e');
  }
  runApp(const CricketMitraApp());
  unawaited(
    AuthService.instance.hydrate().then((_) {
      if (AuthService.instance.isAuthenticated) {
        PushService.init(userId: AuthService.instance.user.id);
      }
    }).catchError((Object e) {
      debugPrint('Auth hydrate failed: $e');
    }),
  );
}

class CricketMitraApp extends StatelessWidget {
  const CricketMitraApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: appThemeMode,
      builder: (_, mode, __) => MaterialApp(
        title: 'Cricket Mitra',
        debugShowCheckedModeBanner: false,
        theme: buildCricketMitraTheme(),
        darkTheme: buildCricketMitraDarkTheme(),
        themeMode: mode,
        home: const AppSplashOverlay(child: AppLockGate(child: AppShell())),
      ),
    );
  }
}
