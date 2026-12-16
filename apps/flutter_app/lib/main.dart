import 'package:flutter/material.dart';

import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'services/auth_service.dart';
import 'services/push_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Future.wait([
    AuthService.instance.hydrate(),
    hydrateThemeMode(),
  ]);
  if (AuthService.instance.isAuthenticated) {
    PushService.init(userId: AuthService.instance.user.id);
  }
  runApp(const CricketMitraApp());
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
        home: const AppShell(),
      ),
    );
  }
}
