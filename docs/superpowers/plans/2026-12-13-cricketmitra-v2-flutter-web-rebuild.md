# CricketMitra v2.0 Clean Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild CricketMitra's Web App (Public Portal, Users Dashboard, Admin Dashboard) and Android App (from Expo/RN to native Flutter) from scratch with modern UI/UX, 100% shared Supabase database parity, zero demo/placeholder data, and automated Vercel + GitHub Actions APK CI/CD.

**Architecture:** Preserve the existing live Supabase PostgreSQL database, migrations (`supabase/`), environment config, and `@cricketmitra/shared` domain engine/tests. Replace `apps/mobile` (React Native/Expo) with `apps/flutter_app` (Flutter Material 3 + Supabase REST/Realtime + SharedPreferences + In-App APK Updater), and rebuild `apps/web` UI/UX cleanly on Next.js 15 App Router with `revalidate = 0` and Supabase Realtime.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, `@supabase/supabase-js`, Flutter 3 (Material 3, Dart), `http`, `shared_preferences`, `image_picker`, `url_launcher`, `share_plus`.

## Global Constraints
- Preserve existing Supabase database, tables, and live data (`tournaments`, `tournament_registrations`, `matches`, `match_score_snapshots`, `teams`, `players`, `organizer_managed_accounts`, `platform_settings`, `audit_logs`).
- Web & Flutter App must share the exact same Supabase database and stay 2-way synced.
- Zero hardcoded demo players, fake teams, or pre-filled prize/fee numbers.
- Web deploys to `cricketmitra.vercel.app` via GitHub `main`; Flutter APK builds via `.github/workflows/android-apk.yml` and publishes to Supabase Storage (`apk-releases`) + `platform_settings.mobile_app_latest`.
- Every UI screen in Flutter must keep the persistent App Header & Bottom Navigation visible (inline navigation, no full-screen modal overlays hiding navigation).

---

### Task 1: Verify Flutter SDK & Shared Database Contract
- [ ] Confirm `/home/muzaffarishaati/flutter/bin/flutter --version` works locally.
- [ ] Keep `packages/shared` and `supabase/` intact and verify `npm test` passes (22/22 tests).

### Task 2: Cleanly Rebuild Flutter Android App (`apps/flutter_app`)
- [ ] Remove legacy `apps/mobile` directory.
- [ ] Scaffold `apps/flutter_app` (`in.cricketmitra.app`, `minSdk 24`, `targetSdk 35`, `INTERNET`, `REQUEST_INSTALL_PACKAGES`, `FileProvider` for APK updates, `AppUpdater` MethodChannel in `MainActivity.kt`).
- [ ] Implement `lib/core/theme.dart` (Emerald `#102D24` / `#16A36A` + Gold `#F4B942` Material 3 theme) and `lib/core/supabase_config.dart`.
- [ ] Implement `lib/services/supabase_service.dart` (full CRUD + 2-way sync for `tournaments`, `tournament_registrations`, `matches`, `match_score_snapshots`, `teams`, `players`, `organizer_managed_accounts`, `platform_settings`, `audit_logs`, SHA-256 auth, duplicate email/phone checks) and `lib/services/auth_service.dart` (persistent session + auto-refresh from Supabase).
- [ ] Implement `lib/services/updater_service.dart` & `lib/widgets/update_dialog.dart` (checks `/api/app/latest`, downloads APK with progress, installs via Android FileProvider).
- [ ] Implement clean screens:
  - `lib/screens/app_shell.dart` (Persistent Header + Bottom Tabs + Smooth Scrollable Role-Aware Drawer)
  - `lib/screens/home_screen.dart` (Live matches, Tournaments, Quick Actions)
  - `lib/screens/tournaments_screen.dart` (Directory, Filters, Inline Details, Bilingual Rules, Team Join)
  - `lib/screens/live_screen.dart` (Live Scorecards & Match Center)
  - `lib/screens/rankings_screen.dart` (Orange Cap, Purple Cap, MVP, Teams)
  - `lib/screens/profile_screen.dart` (Login, Register, Forgot Password OTP, Digital Pass, Edit Profile)
  - `lib/screens/organizer_hub_screen.dart` (Overview, My Tournaments + Host Form, Team Approvals, Match Schedule, Ground Scorers, Tournament Rules, Fees & Ledger)
  - `lib/screens/scorer_console_screen.dart` (Ball-by-Ball Live Scoring Console)
  - `lib/screens/captain_hub_screen.dart` (Squad, Playing XI, Registrations)
  - `lib/screens/admin_hub_screen.dart` (Tournaments, Teams, Players, Matches, Users & Roles, Audit Logs, Settings)
- [ ] Run `flutter analyze` and `flutter test` — verify 0 errors.

### Task 3: Cleanly Polish & Verify Web App (`apps/web`)
- [ ] Ensure `apps/web` has clean, consistent Emerald-Gold UI/UX across `/`, `/tournaments`, `/live`, `/matches`, `/teams`, `/players`, `/rankings`, `/download`, `/login`, `/register`, `/dashboard/*`, and `/admin`.
- [ ] Ensure `/api/app/latest` and `/download` work cleanly with zero `outputFileTracingRoot` issues.
- [ ] Run `npm test && npm run lint && npm run build`.

### Task 4: Update CI/CD (`.github/workflows/android-apk.yml`) & Deploy
- [ ] Update `.github/workflows/android-apk.yml` to build `apps/flutter_app` with `subosito/flutter-action@v2`, upload `Cricket Mitra.apk` to Supabase Storage (`apk-releases`), and update `platform_settings.mobile_app_latest`.
- [ ] Commit and push to `main` and `repair/stabilization`.
- [ ] Verify live Vercel endpoints (`/`, `/download`, `/api/app/latest`) return HTTP 200.
