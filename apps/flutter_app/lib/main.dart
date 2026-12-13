import 'package:flutter/material.dart';

import 'core/theme.dart';
import 'screens/app_shell.dart';
import 'services/auth_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await AuthService.instance.hydrate();
  runApp(const CricketMitraApp());
}

class CricketMitraApp extends StatelessWidget {
  const CricketMitraApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Cricket Mitra',
      debugShowCheckedModeBanner: false,
      theme: buildCricketMitraTheme(),
      home: const AppShell(),
    );
  }
}
