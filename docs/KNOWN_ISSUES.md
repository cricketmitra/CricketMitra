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
   - `apps/web/src/app/dashboard/page.tsx` stores `rulesPreset` in `localStorage` (`cricketmitra_host_*`), while sponsors and ledger expenses now sync through `platform_settings` (`organizer_sponsors`, `organizer_ledger_expenses`, `organizer_settings`) on both Web and Android. Rule presets still need a shared server record for full parity.

---

## 2. Feature & UI Parity Gaps

1. ~~**Admin Teams / Players / Matches on Android (`cms.tsx`):**~~ **Resolved 2026-12-12**
   - Web `/admin` supports full Create + Edit + Search on Teams, Players, and Matches. Android `cms.tsx` now mirrors Team Create/Edit, Player Create/Full Edit (including batting/bowling style and profile photo upload), Match Create/Edit with scorer assignments, registrations review, backups and database health tools.
2. ~~**Organizer Advanced Tools on Android:**~~ **Resolved 2026-12-12**
   - Web `/dashboard` Sponsor Deck, Prize Kit & Honors, Player Auction Room, AI Match Tools, Rain DLS Calculator, Digital Coin Toss, WhatsApp sharing and Organizer Settings are now available in `cms.tsx` for host accounts.
3. ~~**Captain & Player Dedicated Mobile Views:**~~ **Resolved 2026-12-12**
   - Android now has a dedicated `roleDashboard.tsx` with the full web captain tab set (overview, squad, playing XI, enroll, tournaments, matches, settings) and player tab set (overview, profile + digital ID, performance, honors/Inaam, AI scout, settings).
4. **Routing Architecture:**
   - `apps/mobile` has `expo-router` installed but uses `navStore.ts` state switching inside `App.tsx`, preventing deep-linkable screen routes parity with Next.js App Router.
5. **Optimistic Concurrency & Scoring Idempotency:**
   - `updated_at` conflict detection is not enforced on concurrent Web/Mobile edits, and `match_ball_events` / `match_score_snapshots` offline sync needs explicit idempotency verification.
6. **Residual Demo/Sample Imports:**
   - `SAMPLE_USERS` in `apps/mobile/lib/authStore.ts` and fallback records in `apps/mobile/lib/cricketStore.ts` should be gated strictly to offline/dev fallback and never mixed with live production records.
