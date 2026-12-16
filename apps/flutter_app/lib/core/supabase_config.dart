/// CricketMitra runtime configuration.
///
/// No project URL, publishable/anon key or administrator email is hardcoded in
/// source control. Pass the public Supabase URL and publishable key at build
/// time, for example:
///
///   flutter build apk --dart-define=SUPABASE_URL=... \
///     --dart-define=SUPABASE_ANON_KEY=...
///
/// The app refuses privileged operations when these values are missing.
class SupabaseConfig {
  static const String url = String.fromEnvironment('SUPABASE_URL');

  static const String anonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  static const String webBaseUrl = String.fromEnvironment(
    'CRICKETMITRA_WEB_URL',
    defaultValue: 'https://cricketmitra.vercel.app',
  );

  static const String supportEmail = String.fromEnvironment(
    'CRICKETMITRA_SUPPORT_EMAIL',
    defaultValue: 'cricketmitraofficial@gmail.com',
  );

  static bool get isConfigured => url.isNotEmpty && anonKey.isNotEmpty;
}
