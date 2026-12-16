> **Historical document:** This reflects an earlier audit/rebuild phase. See [`REMEDIATION_STATUS.md`](REMEDIATION_STATUS.md) for current remediation status and verification limits.

# CricketMitra – Unified Architecture Migration Plan (Phases 2–15)

**Date:** 2026-12-10  
**Branch:** `refactor/unified-architecture`

---

## Target Monorepo Structure (Adapted Safely to Existing Repo)

Without breaking existing Vercel (`apps/web`) or Gradle/Expo (`apps/mobile`) builds:

- `packages/shared/` – Single source of truth for:
  - `types/` (Domain interfaces)
  - `constants/` & `design-system/` (Brand tokens: `#102D24`, `#16A36A`, `#F4B942`, `#F4F7F5`, `#FFFFFF`, `#17221D`, spacing, typography, status colors)
  - `permissions/` (Shared RBAC permission matrix for `admin`, `host`/`organizer`, `scorer`, `captain`/`team_manager`, `player`, `spectator`)
  - `validation/` (Shared Zod schemas for tournaments, teams, players, matches, registrations)
  - `scoring/` (Cricket engine, DLS, MVP, analytics, tournament utils)
  - `data-access/` (Unified Supabase/API repository functions for tournaments, teams, players, matches, registrations, audit logs, platform settings, organizer ledger/rules)
- `apps/web/` – Imports directly from `@cricketmitra/shared` (eliminating `apps/web/src/shared/` duplication) + Next.js App Router + `/api/*` server authorization routes.
- `apps/mobile/` – Imports directly from `@cricketmitra/shared` + shared RN/Expo UI components + SQLite offline scoring queue + targeted Supabase Realtime listeners.

---

## Gradual Migration Order (One Module at a Time)

### Step 1: Shared Foundation (Design System, Permissions, Validation, Deduplication)
1. Add `packages/shared/src/design-system/tokens.ts` and `packages/shared/src/permissions/index.ts`.
2. Remove duplicated `apps/web/src/shared/` imports in favor of `@cricketmitra/shared` (verified via `tsc` + `next build`).
3. Add unit tests for RBAC permissions and validation schemas in `packages/shared/tests/`.

### Step 2: Unified Server Authorization & Data-Access Layer
1. Expand server-side API endpoints (`/api/manage/entity` or entity-specific routes for `teams`, `players`, `matches`, `registrations`, `ledger`, `rules`, `audit`) using `SUPABASE_SERVICE_ROLE_KEY` with role verification so hardened RLS never blocks authorized Admin/Organizer/Captain/Scorer writes.
2. Centralize repository calls in `packages/shared/src/data-access/` used by both Web and Android, including `updated_at` concurrency checks.

### Step 3: Realtime Sync & Persistence Migration
1. Migrate Organizer **Rules**, **Ground Expense Ledger**, and **Sponsors** from `localStorage`/React state into Supabase (`platform_settings` / `tournaments.prize_details`) so Web and Android stay 100% synced.
2. Add scoped Supabase Realtime subscriptions in Android (`cms.tsx`, `tournaments.tsx`, `live.tsx`) with clean unsubscribe on unmount and reconnect re-fetch.

### Step 4: Module-by-Module UI & Feature Parity
1. **Authentication & Profile** (unified session & password/OTP handling).
2. **Role-Based Navigation** (same menu items & permissions on Web and Mobile).
3. **Admin & Organizer Dashboards:**
   - Add Team Create/Edit, Player Create/Edit, and Match Create/Edit in Mobile `cms.tsx` matching Web `/admin` & `/dashboard`.
   - Add Organizer Sponsor Deck, Prize Kit, Auction Room, and WhatsApp Alert tools on Mobile matching Web `/dashboard`.
4. **Captain & Player Dashboards:**
   - Unify Captain's 7 tabs (`Overview`, `My Squad`, `Playing XI & Toss`, `Enroll Player`, `Joined Tournaments`, `Team Matches`, `Team Profile`) and Player's Dashboard (`Profile`, `Stats`, `Team History`) into Mobile views accessible from the Hamburger Menu.
5. **Scorer & Offline Sync Hardening:**
   - Verify idempotent ball event IDs between `sqliteStore.ts` (`expo-sqlite`), `match_ball_events`, and `match_score_snapshots`.

### Step 5: Cross-Platform Verification & Production Deployment
1. Run `npm test`, `tsc --noEmit` (shared, web, mobile), `npm run build` (web), and Android release APK workflow.
2. Execute the 10 mandatory cross-platform test scenarios and update `docs/WEB_ANDROID_PARITY_MATRIX.md` to 100% Pass before merging `refactor/unified-architecture` into `main`.
