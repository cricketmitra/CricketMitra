import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

final ValueNotifier<ThemeMode> appThemeMode = ValueNotifier<ThemeMode>(ThemeMode.system);

Future<void> hydrateThemeMode() async {
  try {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString('cm_theme_mode');
    if (saved == 'dark') {
      appThemeMode.value = ThemeMode.dark;
    } else if (saved == 'light') {
      appThemeMode.value = ThemeMode.light;
    } else {
      appThemeMode.value = ThemeMode.system;
    }
  } catch (_) {}
}

Future<void> setAppThemeMode(ThemeMode mode) async {
  appThemeMode.value = mode;
  try {
    final prefs = await SharedPreferences.getInstance();
    final key = mode == ThemeMode.dark ? 'dark' : (mode == ThemeMode.light ? 'light' : 'system');
    await prefs.setString('cm_theme_mode', key);
  } catch (_) {}
}

Color adaptiveHeading(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark ? AppColors.gold : AppColors.emeraldDark;
}

/// Semantic muted/body colors that stay readable on both light and dark cards.
Color adaptiveMuted(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFFA7B8B1)
      : AppColors.textMuted;
}

Color adaptiveBodyText(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFFE5EFEA)
      : AppColors.textPrimary;
}

Color adaptiveCardSurface(BuildContext context) {
  return Theme.of(context).cardTheme.color ?? AppColors.surface;
}

Color adaptiveBorder(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFF234B3E)
      : AppColors.border;
}

Color adaptiveEmeraldBg(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFF113227)
      : AppColors.emeraldLight;
}

Color adaptiveEmeraldFg(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFF6EE7B7)
      : AppColors.emeraldDark;
}

Color adaptiveWarningBg(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFF3B2A0C)
      : const Color(0xFFFEF3C7);
}

Color adaptiveWarningFg(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFFFCD34D)
      : const Color(0xFF92400E);
}

Color adaptiveDangerBg(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFF3A1618)
      : const Color(0xFFFEE2E2);
}

Color adaptiveDangerFg(BuildContext context) {
  return Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFFFCA5A5)
      : AppColors.danger;
}

Future<bool> showConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Confirm',
  bool isDanger = false,
}) async {
  final res = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
      content: Text(message, style: const TextStyle(fontSize: 13)),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx, false),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          style: isDanger ? ElevatedButton.styleFrom(backgroundColor: AppColors.danger) : null,
          onPressed: () => Navigator.pop(ctx, true),
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return res == true;
}

/// Requires two sequential explicit confirmations before any permanent delete.
/// Returns true only if the user confirms both Warning 1/2 and Final Warning 2/2.
Future<bool> showDoubleConfirmDeleteDialog(
  BuildContext context, {
  required String title,
  required String message,
  String itemLabel = 'this item',
  String firstConfirmLabel = 'Continue (1/2)',
  String finalConfirmLabel = 'Delete Permanently',
}) async {
  final first = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) => AlertDialog(
      title: Row(
        children: [
          const Icon(Icons.warning_amber_rounded, color: AppColors.warning, size: 22),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              title,
              style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16),
            ),
          ),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'WARNING 1 OF 2',
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w900,
              letterSpacing: 0.8,
              color: AppColors.warning,
            ),
          ),
          const SizedBox(height: 6),
          Text(message, style: const TextStyle(fontSize: 13, height: 1.4)),
          const SizedBox(height: 10),
          Text(
            'Tip: Export a Supabase backup / CSV before permanently deleting live tournament data.',
            style: TextStyle(fontSize: 11, color: adaptiveMuted(ctx), height: 1.35),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx, false),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(backgroundColor: AppColors.warning),
          onPressed: () => Navigator.pop(ctx, true),
          child: Text(firstConfirmLabel),
        ),
      ],
    ),
  );
  if (first != true || !context.mounted) return false;

  final second = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) => AlertDialog(
      title: Row(
        children: [
          const Icon(Icons.delete_forever_rounded, color: AppColors.danger, size: 22),
          const SizedBox(width: 8),
          const Expanded(
            child: Text(
              'Final Confirmation (2/2)',
              style: TextStyle(fontWeight: FontWeight.w900, fontSize: 16, color: AppColors.danger),
            ),
          ),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'WARNING 2 OF 2 — IRREVERSIBLE ACTION',
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w900,
              letterSpacing: 0.8,
              color: AppColors.danger,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Are you absolutely sure you want to permanently delete $itemLabel? This action CANNOT be undone.',
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, height: 1.4),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx, false),
          child: const Text('Cancel (Keep Safe)'),
        ),
        ElevatedButton(
          style: ElevatedButton.styleFrom(backgroundColor: AppColors.danger),
          onPressed: () => Navigator.pop(ctx, true),
          child: Text(finalConfirmLabel),
        ),
      ],
    ),
  );
  return second == true;
}

class AppColors {
  static const Color emeraldDark = Color(0xFF102D24);
  static const Color emerald = Color(0xFF16A36A);
  static const Color emeraldLight = Color(0xFFECFDF5);
  static const Color gold = Color(0xFFF4B942);
  static const Color background = Color(0xFFF4F7F5);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textMuted = Color(0xFF64748B);
  static const Color border = Color(0xFFE2E8F0);
  static const Color danger = Color(0xFFDC2626);
  static const Color warning = Color(0xFFB45309);
  static const Color info = Color(0xFF0369A1);
}

ThemeData buildCricketMitraTheme() {
  return ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.emerald,
      primary: AppColors.emeraldDark,
      secondary: AppColors.emerald,
      tertiary: AppColors.gold,
      surface: AppColors.surface,
    ),
    scaffoldBackgroundColor: AppColors.background,
    dividerColor: AppColors.border,
    textTheme: ThemeData.light().textTheme.apply(
      bodyColor: AppColors.textPrimary,
      displayColor: AppColors.emeraldDark,
    ),
    iconTheme: const IconThemeData(color: AppColors.emeraldDark),
    listTileTheme: const ListTileThemeData(
      textColor: AppColors.textPrimary,
      iconColor: AppColors.emeraldDark,
    ),
    popupMenuTheme: const PopupMenuThemeData(
      color: Colors.white,
      surfaceTintColor: Colors.transparent,
      textStyle: TextStyle(color: AppColors.textPrimary, fontWeight: FontWeight.w600, fontSize: 13),
    ),
    dropdownMenuTheme: const DropdownMenuThemeData(
      menuStyle: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(Colors.white),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      titleTextStyle: const TextStyle(color: AppColors.textPrimary, fontWeight: FontWeight.w900, fontSize: 17, letterSpacing: -0.2),
      contentTextStyle: const TextStyle(color: AppColors.textPrimary, fontSize: 13, height: 1.45),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.emeraldDark,
      contentTextStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 13),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.emeraldDark,
      foregroundColor: Colors.white,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18, letterSpacing: -0.2),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      elevation: 0,
      shadowColor: const Color(0x0D0F172A),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: AppColors.border),
      ),
      margin: EdgeInsets.zero,
    ),
    chipTheme: ChipThemeData(
      backgroundColor: const Color(0xFFF1F5F9),
      selectedColor: AppColors.emeraldLight,
      labelStyle: const TextStyle(color: AppColors.textPrimary, fontWeight: FontWeight.w700, fontSize: 12),
      side: const BorderSide(color: AppColors.border),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
    ),
    dividerTheme: const DividerThemeData(
      color: AppColors.border,
      thickness: 1,
      space: 1,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      labelStyle: const TextStyle(color: AppColors.textMuted, fontWeight: FontWeight.w600, fontSize: 13),
      floatingLabelStyle: const TextStyle(color: AppColors.emeraldDark, fontWeight: FontWeight.w700, fontSize: 13),
      hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppColors.emerald, width: 1.8),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.emerald,
        foregroundColor: Colors.white,
        elevation: 0,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, letterSpacing: 0.15),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.emeraldDark,
        backgroundColor: Colors.transparent,
        minimumSize: const Size(0, 42),
        side: const BorderSide(color: Color(0xFFCBD5E1), width: 1.2),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, letterSpacing: 0.1),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.emeraldDark,
        minimumSize: const Size(0, 38),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.emerald,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, letterSpacing: 0.15),
      ),
    ),
  );
}

ThemeData buildCricketMitraDarkTheme() {
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    colorScheme: ColorScheme.fromSeed(
      brightness: Brightness.dark,
      seedColor: AppColors.emerald,
      primary: AppColors.emerald,
      secondary: AppColors.gold,
      surface: const Color(0xFF0E241C),
    ),
    scaffoldBackgroundColor: const Color(0xFF07120E),
    dividerColor: const Color(0xFF234B3E),
    textTheme: ThemeData.dark().textTheme.apply(
      bodyColor: const Color(0xFFEAF3EF),
      displayColor: Colors.white,
    ),
    dropdownMenuTheme: const DropdownMenuThemeData(
      menuStyle: MenuStyle(
        backgroundColor: WidgetStatePropertyAll(Color(0xFF10241D)),
      ),
    ),
    popupMenuTheme: const PopupMenuThemeData(
      color: Color(0xFF10241D),
      textStyle: TextStyle(color: Colors.white),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: const Color(0xFF14352A),
      contentTextStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 13),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Color(0xFF10241D),
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: const Color(0xFF10241D),
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      titleTextStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 17, letterSpacing: -0.2),
      contentTextStyle: const TextStyle(color: Color(0xFFDCEAE4), fontSize: 13, height: 1.45),
    ),
    listTileTheme: const ListTileThemeData(
      textColor: Colors.white,
      iconColor: AppColors.gold,
    ),
    chipTheme: ChipThemeData(
      backgroundColor: const Color(0xFF132C24),
      selectedColor: AppColors.emerald,
      labelStyle: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12),
      side: const BorderSide(color: Color(0xFF234B3E)),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF0A1B15),
      foregroundColor: Colors.white,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18, letterSpacing: -0.2),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF10241D),
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: Color(0xFF234B3E)),
      ),
      margin: EdgeInsets.zero,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: const Color(0xFF091813),
      labelStyle: const TextStyle(color: Color(0xFFB7C9C2), fontWeight: FontWeight.w600, fontSize: 13),
      floatingLabelStyle: const TextStyle(color: Color(0xFF6EE7B7), fontWeight: FontWeight.w700, fontSize: 12.5),
      hintStyle: const TextStyle(color: Color(0xFF708980), fontSize: 13),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFF234B3E)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFF234B3E)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: AppColors.emerald, width: 1.6),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.emerald,
        foregroundColor: Colors.white,
        elevation: 0,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, letterSpacing: 0.15),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: const Color(0xFFECFDF5),
        backgroundColor: const Color(0xFF132D23),
        minimumSize: const Size(0, 42),
        side: const BorderSide(color: Color(0xFF2B5B4A), width: 1.2),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, letterSpacing: 0.1),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.gold,
        minimumSize: const Size(0, 38),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.emerald,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, letterSpacing: 0.15),
      ),
    ),
  );
}
