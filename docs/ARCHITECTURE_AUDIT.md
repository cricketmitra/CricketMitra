> **Historical document:** This reflects an earlier audit/rebuild phase. See [`REMEDIATION_STATUS.md`](REMEDIATION_STATUS.md) for current remediation status and verification limits.

# CricketMitra – Architecture Audit (Phase 0)

**Date:** 2026-12-10  
**Branch:** `refactor/unified-architecture`  
**Repository:** `https://github.com/cricketmitra/CricketMitra.git`

---

## 1. Current Frameworks & Versions

| Workspace | Framework / Runtime | Key Dependencies |
|---|---|---|
| Root (`cricket-mitra`) | npm workspaces | `tsx ^4.23.15` |
| Web (`@cricketmitra/web`) | Next.js `^15.1.7`, React `^19.0.0`, TypeScript `^5.5.4` | `@supabase/supabase-js ^2.48.1`, `@supabase/ssr ^0.5.2`, `tailwindcss ^3.4.17`, `lucide-react ^0.475.0`, `zod ^3.23.8` |
| Mobile (`@cricketmitra/mobile`) | Expo `~52.0.0`, React Native `0.76.9`, React `18.3.1`, TypeScript `^5.3.3` | `expo-router ~4.0.0`, `expo-sqlite ~15.1.4`, `expo-notifications ~0.29.14`, `expo-image-picker ~16.0.6`, `@expo/vector-icons ~14.0.4` |
| Shared (`@cricketmitra/shared`) | TypeScript `^5.5.4` | `zod ^3.23.8` |
| Worker (`workers/whatsapp-isolated`) | Node.js WhatsApp isolated worker | Standalone worker |

---

## 2. Web Entry Points & Routes (`apps/web/src/app`)

### Public Website Routes
- `/` (`page.tsx`) – Home / Hero / Live & Featured Tournaments
- `/tournaments` (`tournaments/page.tsx`), `/tournaments/live`, `/tournaments/upcoming`, `/tournaments/completed`
- `/tournament/[slug]` (`tournament/[slug]/page.tsx`) – Public tournament details, approved teams, standings, schedule
- `/tournament/[slug]/register` – Team registration form (UPI UTR + squad details)
- `/live`, `/matches`, `/match/[slug]`, `/match/[slug]/overlay`
- `/teams`, `/team/[slug]`, `/players`, `/player/[slug]`, `/rankings`, `/organizers`
- `/about`, `/contact`, `/download`, `/privacy-policy`, `/terms-and-conditions`, `/whatsapp-disclosure`, `/notifications/consent`

### Auth Routes
- `/login`, `/register`, `/forgot-password`

### Role-Based Dashboards
- **Platform Admin:** `/admin` (`apps/web/src/app/admin/page.tsx`)
- **Tournament Organizer:** `/dashboard` (`apps/web/src/app/dashboard/page.tsx`), `/dashboard/tournaments/new`, `/dashboard/whatsapp`
- **Team Manager / Captain:** `/dashboard/team` (`apps/web/src/app/dashboard/team/page.tsx`)
- **Ground Scorer:** `/dashboard/scorer`, `/scorer/[id]`
- **Player:** `/dashboard/player`

### Next.js API Routes (`apps/web/src/app/api`)
- `/api/auth/login`, `/api/auth/otp`
- `/api/tournaments/manage` (server-side tournament CRUD & approval using `SUPABASE_SERVICE_ROLE_KEY`)
- `/api/admin/digest`, `/api/admin/health`, `/api/admin/schema-check`
- `/api/app/latest` (reads `platform_settings.mobile_app_latest` for Android in-app updater)
- `/api/notifications/match-reminders`, `/api/notifications/send-email`
- `/api/storage/upload` (Google Drive / media upload proxy)

---

## 3. Android Application Structure & Navigation (`apps/mobile`)

- **Entry & Shell:** `apps/mobile/App.tsx` renders header, hamburger drawer, role-based bottom tab bar (`getTabsForRole`), toast host, notifications modal, and `InAppUpdaterModal`.
- **Navigation Mechanism:** State-based router in `apps/mobile/lib/navStore.ts` (even though `expo-router ~4.0.0` is installed in `package.json`, `App.tsx` switches on `MobileRoute` directly).
- **Screens (`apps/mobile/app/`):**
  - `index.tsx` (Home)
  - `tournaments.tsx` (Discovery, Details, Team Registration, Host/Edit)
  - `live.tsx` (Live Scorecards)
  - `rankings.tsx` (Leaderboards)
  - `players.tsx` (Player Career Analytics)
  - `scorer.tsx` (Offline-capable Ground Scorer Console using `expo-sqlite`)
  - `cms.tsx` (Unified Admin & Organizer Dashboard sections: `dashboard`, `tournaments`, `teams`, `players`, `matches`, `registrations`, `accounts`, `settings`, `audit`, `rules`, `ledger`, `edit_profile`)
  - `profile.tsx` (Profile ID Card, Login/Register, Scorer/Match/Captain modals, App Update check)
- **Local Stores (`apps/mobile/lib/`):** `authStore.ts`, `navStore.ts`, `cricketStore.ts`, `sqliteStore.ts`, `supabaseMobile.ts`, `notificationStore.ts`, `toastStore.ts`.

---

## 4. Duplicate Components & Business Logic

1. **Duplicated Shared Package:** `apps/web/src/shared/` duplicates `packages/shared/src/` (`constants`, `i18n`, `scoring`, `types`, `validation`).
2. **Duplicated Data Clients:** Web uses `apps/web/src/lib/supabaseClient.ts` (`@supabase/supabase-js`) while Mobile uses `apps/mobile/lib/supabaseMobile.ts` (raw `fetch` against PostgREST).
3. **Duplicated Auth Logic:** `apps/web/src/lib/authService.ts` + `adminAuth.ts` vs `apps/mobile/lib/authStore.ts` + `supabaseMobile.ts`.
4. **Duplicated UI Forms & Dashboards:** Admin, Organizer, Captain, and Scorer screens are implemented independently in React DOM (`apps/web/src/app/*`) and React Native (`apps/mobile/app/*`).

---

## 5. Realtime, Local-Only & Deployment Configuration

- **Supabase Realtime Subscriptions:**
  - Web has 3 `.channel(...)` subscriptions: `organizer-dashboard-live` (`apps/web/src/app/dashboard/page.tsx`), `overlay-${match.id}` (`BroadcastOverlayTicker.tsx`), and `match-center-${match.id}` (`MatchCenterTabs.tsx`).
  - Mobile CMS and role dashboards use targeted Supabase Realtime table subscriptions, with fallback refreshes for reconnect safety.
- **Local-Only State:**
  - Web Organizer rules, ground expenses, and sponsors (`cricketmitra_host_rules`, `cricketmitra_host_expenses`, `cricketmitra_host_sponsors`) are persisted in `localStorage` only.
  - Mobile `cms.tsx` `ledgerExpenses` is local React state (not synced to Supabase).
  - Mobile `cricketStore.ts` and `authStore.ts` (`SAMPLE_USERS`) contain fallback/seed data.
- **Deployment & CI/CD:**
  - Web: Vercel (`apps/web/next.config.mjs`).
  - Android APK: GitHub Actions (`.github/workflows/android-apk.yml`) builds release APK via Gradle, uploads artifact, uploads to Google Drive, and upserts `platform_settings.mobile_app_latest` in Supabase.
  - CI: `.github/workflows/ci.yml`, `.github/workflows/supabase-keepalive.yml`.
