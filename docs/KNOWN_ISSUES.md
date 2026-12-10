# CricketMitra – Known Issues & Gaps (Phase 0 & 1)

**Date:** 2026-12-10

---

## 1. Critical Architectural & Sync Issues

1. **Duplicated Shared Package (`apps/web/src/shared` vs `packages/shared/src`):**
   - Changes in `packages/shared/src` must currently be mirrored manually into `apps/web/src/shared/`.
2. **Duplicated Data-Access Layer:**
   - `apps/web/src/lib/supabaseClient.ts` uses `@supabase/supabase-js` while `apps/mobile/lib/supabaseMobile.ts` uses raw `fetch` REST calls with different error handling and mapping.
3. **Auth vs RLS Split:**
   - Custom auth (`organizer_managed_accounts`) does not populate `auth.uid()`, so client-side `UPDATE`/`DELETE` calls fail under `20261205_rls_security_hardening.sql` unless routed through `/api/*` endpoints using `SUPABASE_SERVICE_ROLE_KEY`. Currently `/api/tournaments/manage` handles tournaments, but `teams`, `players`, `matches`, and `tournament_registrations` still need unified server-backed or RLS-safe endpoints.
4. **Zero Realtime Subscriptions on Mobile:**
   - `apps/mobile/app/cms.tsx` polls every 20 seconds instead of subscribing to targeted Supabase Realtime channels, causing delayed cross-platform updates and unnecessary polling requests.
5. **Local-Only Organizer Data:**
   - `apps/web/src/app/dashboard/page.tsx` stores `rulesPreset`, `expensesList`, and `sponsorList` in `localStorage` (`cricketmitra_host_*`), and `apps/mobile/app/cms.tsx` keeps `ledgerExpenses` in React state only — so expenses, sponsors, and rules do not sync between Web and Android.

---

## 2. Feature & UI Parity Gaps

1. **Admin Teams / Players / Matches on Android (`cms.tsx`):**
   - Web `/admin` supports full Create + Edit + Search on Teams, Players, and Matches. Android `cms.tsx` lacks Team Create/Edit, Player Create/Full Edit, and Match Edit forms.
2. **Organizer Advanced Tools on Android:**
   - Web `/dashboard` includes Sponsor Deck, Prize Kit & Honors, Player Auction Room, AI Match Tools, and WhatsApp QR Manager (`HostWhatsAppManager`). Android currently only has Digital Coin Toss and Rain DLS Calculator in `cms_settings`.
3. **Captain & Player Dedicated Mobile Views:**
   - Web has `/dashboard/team` (7 tabs including Team Profile edit & Team Matches) and `/dashboard/player` (career stats & team history). Android handles Captain via a modal in `profile.tsx` and lacks a dedicated Player Dashboard screen.
4. **Routing Architecture:**
   - `apps/mobile` has `expo-router` installed but uses `navStore.ts` state switching inside `App.tsx`, preventing deep-linkable screen routes parity with Next.js App Router.
5. **Optimistic Concurrency & Scoring Idempotency:**
   - `updated_at` conflict detection is not enforced on concurrent Web/Mobile edits, and `match_ball_events` / `match_score_snapshots` offline sync needs explicit idempotency verification.
6. **Residual Demo/Sample Imports:**
   - `SAMPLE_USERS` in `apps/mobile/lib/authStore.ts` and fallback records in `apps/mobile/lib/cricketStore.ts` should be gated strictly to offline/dev fallback and never mixed with live production records.
