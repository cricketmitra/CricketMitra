> **Status note (2026-12-16):** This is a historical Phase 0/1 audit document. Some items below describe the old Expo app, offline SQLite sync, or pre-remediation gaps that have since been changed. See [`REMEDIATION_STATUS.md`](REMEDIATION_STATUS.md) for the current finding-by-finding status and honest verification limits.

# CricketMitra – Known Issues & Gaps (Phase 0 & 1)

**Date:** 2026-12-10

---

## 1. Critical Architectural & Sync Issues

1. **Duplicated Shared Package (`apps/web/src/shared` vs `packages/shared/src`):**
   - Changes in `packages/shared/src` must currently be mirrored manually into `apps/web/src/shared/`.
2. **Duplicated Data-Access Layer:**
   - `apps/web/src/lib/supabaseClient.ts` uses `@supabase/supabase-js` while `apps/mobile/lib/supabaseMobile.ts` uses raw `fetch` REST calls with different error handling and mapping.
3. **Organizer Scorer Management:**
   - Organizer/host accounts can create, activate/deactivate, and delete ground-scorer accounts. Account operations now use `/api/accounts/manage` with server-session role checks and `SUPABASE_SERVICE_ROLE_KEY`.

4. **Auth vs RLS Split:**
   - Custom auth (`organizer_managed_accounts`) does not populate `auth.uid()`. Writes should use `/api/entities/manage` and `/api/tournaments/manage` with server-session role checks and `SUPABASE_SERVICE_ROLE_KEY`; direct public-key writes should be restricted to read-only/public registration flows.
5. **Realtime fallback remains:**
   - Mobile CMS and role dashboards now subscribe to targeted Supabase Realtime table changes, with a 60-second fallback refresh for connectivity/reconnect safety.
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
