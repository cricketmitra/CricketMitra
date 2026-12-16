> **Historical document:** This reflects an earlier audit/rebuild phase. See [`REMEDIATION_STATUS.md`](REMEDIATION_STATUS.md) for current remediation status and verification limits.

# CricketMitra – Database & Security Audit (Phase 0)

**Date:** 2026-12-10  
**Supabase Migrations Inspected:** `supabase/migrations/*.sql`

---

## 1. Migration History

1. `001_initial_schema.sql` – Core PostgreSQL enums, 42 tables, and base indexes.
2. `002_rls_policies.sql` – Enables RLS on all 42 tables; defines `is_admin()`, `is_organizer_owner(UUID)`, `is_assigned_scorer(UUID)`; defines public read and `auth.uid()`-scoped write policies.
3. `003_seed_data.sql` – Initial districts, blocks, localities, sample organizer, tournaments, teams, players.
4. `004_cms_and_registrations.sql` – `platform_settings` defaults and registration support.
5. `004_youtube_live_and_realtime.sql` – YouTube live broadcast URL column & realtime publication.
6. `005_crud_policies_and_persistence.sql` – Permissive `"Allow full CRUD for app"` policies (later dropped).
7. `005_organizer_managed_accounts.sql` – `organizer_managed_accounts` table for custom username/password login IDs (`admin`, `organizer`, `scorer`, `team_manager`, `umpire`).
8. `20261205_rls_security_hardening.sql` – Drops wildcard `"Allow full CRUD for app"` policies on `tournaments`, `matches`, `teams`, `players`, `match_score_snapshots`, `localities`, `districts`, `platform_settings`; adds `search_path = public` to `SECURITY DEFINER` functions; prevents self-role escalation on `profiles`.
9. `20261206_accounts_avatar_url.sql` – Adds `avatar_url` to `organizer_managed_accounts`.
10. `20261206_players_phone_column.sql` – Adds `phone` to `players`.
11. `20261209_performance_indexes.sql` – Adds composite indexes on `matches`, `players`, `tournament_registrations`.

---

## 2. Core Tables & Relationships

| Domain | Tables |
|---|---|
| Identity & Access | `profiles`, `user_roles`, `verified_contacts`, `user_preferences`, `user_devices`, `organizer_managed_accounts` |
| Geography & Venues | `districts`, `blocks`, `localities`, `venues` |
| Organizers & Tournaments | `organizer_profiles`, `organizer_verifications`, `tournaments`, `tournament_rules` |
| Teams & Players | `teams`, `players`, `team_players`, `tournament_registrations`, `tournament_teams`, `player_team_history` |
| Matches & Scoring | `matches`, `match_squads`, `match_innings`, `match_ball_events`, `match_score_snapshots`, `match_officials`, `player_match_stats`, `team_tournament_stats` |
| Notifications & Comms | `organizer_whatsapp_connections`, `whatsapp_session_metadata`, `whatsapp_message_logs`, `whatsapp_opt_ins`, `whatsapp_opt_outs`, `email_preferences`, `email_message_logs`, `notification_events`, `notification_jobs`, `notification_delivery_logs`, `notification_subscriptions` |
| Governance & Config | `content_reports`, `audit_logs`, `platform_settings`, `feature_flags` |

---

## 3. Critical Database & Authorization Findings

1. **Auth vs RLS Mismatch (Critical):**
   - `002_rls_policies.sql` and `20261205_rls_security_hardening.sql` rely on `auth.uid()` (`is_admin()`, `is_organizer_owner()`, `is_assigned_scorer()`).
   - However, both Web (`authService.ts` / `adminAuth.ts`) and Mobile (`authStore.ts`) authenticate against `organizer_managed_accounts` (or env credentials), NOT Supabase Auth (`auth.uid()` is `NULL` on client requests).
   - Consequently, direct client-side `UPDATE`/`DELETE` via Supabase `anon` key fails under hardened RLS unless routed through server-side API endpoints using `SUPABASE_SERVICE_ROLE_KEY` (already done for `/api/tournaments/manage`, `/api/auth/login`, `/api/auth/otp`, `/api/admin/digest`).
2. **Hardcoded Organizer & Locality UUIDs:**
   - Tournament creation on Web and Mobile inserts `organizer_id: '0c111111-1111-1111-1111-111111111111'` and `locality_id: 'c1111111-1111-1111-1111-111111111111'`, storing actual organizer ownership (`organizer_login_id`, `organizer_name`, `organizer_phone`) inside `prize_details` JSONB.
3. **`tournament_status` Enum Constraint:**
   - `001_initial_schema.sql` defines `tournament_status` enum as `('draft', 'published', 'registration_open', 'registration_closed', 'ongoing', 'completed', 'postponed', 'cancelled', 'hidden', 'suspended')`.
   - `'pending_approval'` and `'rejected'` are not in the SQL enum; the app maps Pending Approval to `'draft'` (`prize_details.approval_state = 'pending_approval'`) and Rejected to `'cancelled'` (`prize_details.approval_state = 'rejected'`).
4. **Concurrency Control:**
   - `tournaments`, `teams`, `players`, `matches` have `updated_at` timestamps, but optimistic locking (`version` or `updated_at` check on PATCH) is not yet enforced in client/API mutations.
5. **Scoring Idempotency:**
   - `match_ball_events` supports ball-by-ball rows, while `match_score_snapshots` stores the live JSON snapshot. Offline queue in `apps/mobile/lib/sqliteStore.ts` needs explicit event IDs and server-side idempotency checks during sync.
