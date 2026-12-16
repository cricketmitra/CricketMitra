> **Historical document:** This reflects an earlier audit/rebuild phase. See [`REMEDIATION_STATUS.md`](REMEDIATION_STATUS.md) for current remediation status and verification limits.

# CricketMitra – Complete Feature Inventory (Phase 1)

**Date:** 2026-12-10  
**Status Legend:** `Working` | `Partially Working` | `Broken` | `Missing` | `Needs Migration` | `Needs Testing`

---

## A. Platform Admin

| Feature | Web Route | Android Screen | DB Tables | Status | Notes |
|---|---|---|---|---|---|
| Admin Dashboard Overview | `/admin` (`overview`) | `cms.tsx` (`dashboard`) | `tournaments`, `teams`, `players`, `matches`, `organizer_managed_accounts`, `tournament_registrations` | Working | Web has extra charts/digest trigger; Android has KPI cards |
| Tournament Moderation (Approve/Reject/Edit/Delete) | `/admin` (`tournaments`) | `cms.tsx` (`tournaments`) | `tournaments` | Working | Uses `/api/tournaments/manage`; approved tournaments show only Edit & Delete |
| User & Role Management | `/admin` (`users`) | `cms.tsx` (`accounts`) | `organizer_managed_accounts` | Working | Create, role switch (`organizer`/`scorer`/`team_manager`), enable/disable, delete |
| Team & Player CRUD | `/admin` (`teams`, `players`) | `cms.tsx` (`teams`, `players`) | `teams`, `players` | Partially Working | Web supports create/edit/delete; Android `teams`/`players` lack full create/edit modals |
| Match Management | `/admin` (`matches`) | `cms.tsx` (`matches`) | `matches` | Partially Working | Web has full fixture edit/create; Android has Set Live/Complete/Delete |
| Platform Settings & Feature Flags | `/admin` (`settings` -> `general`) | `cms.tsx` (`settings` -> `general`) | `platform_settings`, `feature_flags` | Working | Registrations Open & Maintenance toggles |
| Branding & CMS | `/admin` (`settings` -> `branding`) | `cms.tsx` (`settings` -> `branding`) | `platform_settings` | Working | Site name, support email/phone, Drive media browser |
| System & Integration Health | `/admin` (`settings` -> `database`) | `cms.tsx` (`settings` -> `database`) | `platform_settings`, `/api/admin/health` | Working | Checks DB, storage, email service |
| Activity Logs / Audit Trail | `/admin` (`audit`) | `cms.tsx` (`audit`) | `audit_logs` | Partially Working | Web reads/writes `audit_logs` + local; Android reads `audit_logs` but some mutations skip `logMobileAuditEvent` |
| Location Management (Districts/Blocks/Localities) | `/admin` (implicit) | Missing | `districts`, `blocks`, `localities` | Missing | Localities exist in SQL seed; no dedicated Admin CRUD screen on either platform |
| Content Reports Moderation | Missing | Missing | `content_reports` | Missing | Table exists in SQL; no active moderation UI |

---

## B. Tournament Organizer (`organizer` / `host`)

| Feature | Web Route | Android Screen | DB Tables | Status | Notes |
|---|---|---|---|---|---|
| Organizer Overview | `/dashboard` (`overview`) | `cms.tsx` (`dashboard`) | `tournaments`, `tournament_registrations`, `matches`, `organizer_managed_accounts` | Working | 4 KPI cards (Tournaments, Approvals, Matches, Scorers) |
| Host New Tournament | `/dashboard/tournaments/new` | `TournamentFormModal` (`tournaments.tsx` / `cms.tsx`) | `tournaments` | Working | Includes Winner Trophy, Man of the Series, UPI, bilingual rules, pending approval (`draft`) |
| Edit / Delete / Status Tournament | `/dashboard` (`tournaments`) + `TournamentEditModal` | `cms.tsx` (`tournaments`) + `TournamentFormModal` | `tournaments` | Working | Full-field edit + `My Hosted` / `All` toggle |
| Team Approvals (Approve/Reject/Edit/Delete) | `/dashboard` (`teams`) | `cms.tsx` (`registrations`) | `tournament_registrations`, `teams` | Working | Only `approved` teams appear in public/mobile tournament team lists |
| Match Schedule & Fixtures | `/dashboard` (`fixtures`) | `cms.tsx` (`matches`) + `profile.tsx` (`showMatchModal`) | `matches` | Partially Working | Web has bulk importer & fixture editor; Android schedule modal is basic |
| Ground Scorer Assignment | `/dashboard` (`scorers`) | `cms.tsx` (`accounts` scoped to `scorer`) | `organizer_managed_accounts` | Working | Includes hosted tournament picker; Web also has WhatsApp/Email credential share |
| Tournament Rules | `/dashboard` (`rules`) | `cms.tsx` (`rules`) | `localStorage` (Web), `platform_settings` (Mobile) | Needs Migration | Needs unified Supabase persistence per tournament |
| Fees & Expense Ledger | `/dashboard` (`budget`) | `cms.tsx` (`ledger`) | `tournament_registrations`, `localStorage` (Web), React state (Mobile) | Needs Migration | Expenses are local-only; need Supabase persistence for 2-way sync |
| Organizer Tools (DLS, Coin Toss, WhatsApp, Sponsors, Auction, AI) | `/dashboard` (`whatsapp`, `dls`, `toss_room`, `sponsors`, `prize_kit`, `auction`, `ai_tools`) & `/dashboard/whatsapp` | `cms.tsx` (`settings` has DLS & Coin Toss) | `organizer_whatsapp_connections`, `tournaments` | Partially Working | Android has DLS + Coin Toss; lacks Sponsor Deck, Auction Room, AI Tools, WhatsApp QR manager |

---

## C. Scorer (`scorer`)

| Feature | Web Route | Android Screen | DB Tables | Status | Notes |
|---|---|---|---|---|---|
| Assigned Matches List | `/dashboard/scorer` | `scorer.tsx` | `matches`, `organizer_managed_accounts` | Working | Lists live/upcoming matches |
| Match Setup, Toss & Playing XI | `/scorer/[id]` (`ScoringConsole`) | `scorer.tsx` | `matches`, `match_squads` | Working | Toss winner, choice, openers |
| Ball-by-Ball Scoring (Runs, Extras, Wickets, Undo) | `/scorer/[id]` | `scorer.tsx` | `match_score_snapshots`, `match_ball_events` | Working | Mobile persists offline queue in `expo-sqlite` |
| Innings Switch & Match Completion | `/scorer/[id]` | `scorer.tsx` | `matches`, `match_score_snapshots`, `team_tournament_stats` | Working | Updates match result & winner |
| Offline Queue & Sync Status | Browser memory / Supabase | `sqliteStore.ts` (`expo-sqlite`) | `match_score_snapshots` | Needs Testing | Needs idempotency key verification for offline-to-online sync |

---

## D. Team Manager / Captain (`team_manager` / `captain`)

| Feature | Web Route | Android Screen | DB Tables | Status | Notes |
|---|---|---|---|---|---|
| Team Overview | `/dashboard/team` (`overview`) | `profile.tsx` (`showCaptainModal`) | `teams`, `tournament_registrations`, `matches` | Partially Working | Web has full dedicated dashboard; Android uses modal from hamburger menu |
| My Squad & Enroll Player | `/dashboard/team` (`squad`, `enroll`) | `profile.tsx` (`showCaptainModal`) | `players`, `team_players` | Partially Working | Syncs to `players` table |
| Playing XI & Toss | `/dashboard/team` (`playing_xi`) | `profile.tsx` (`showCaptainModal`) | `match_squads`, `platform_settings` | Working | Saves 11-player XI |
| Tournament Registration | `/tournament/[slug]/register` | `tournaments.tsx` (`showRegisterModal`) | `tournament_registrations` | Working | UPI UTR + squad details |
| Team Matches & Team Profile Edit | `/dashboard/team` (`matches`, `settings`) | `profile.tsx` (`edit_profile`) | `teams`, `matches` | Partially Working | Web has dedicated team profile editor; Android edits user profile |

---

## E. Player (`player`)

| Feature | Web Route | Android Screen | DB Tables | Status | Notes |
|---|---|---|---|---|---|
| Player Dashboard & Profile Edit | `/dashboard/player` | `cms.tsx` (`edit_profile`) | `players`, `organizer_managed_accounts` | Partially Working | Web has dedicated player dashboard with career stats & team history; Android has basic profile edit |
| Public Player Career Analytics | `/player/[slug]`, `/players` | `players.tsx` | `players`, `player_match_stats` | Working | Batting/bowling stats & search |

---

## F. Public Visitor (`spectator` / guest)

| Feature | Web Route | Android Screen | DB Tables | Status | Notes |
|---|---|---|---|---|---|
| Home & Featured Discovery | `/` | `index.tsx` | `tournaments`, `matches` | Working | Live matches & tournaments |
| Tournament Discovery & Filters | `/tournaments`, `/tournaments/live`, `/tournaments/upcoming`, `/tournaments/completed` | `tournaments.tsx` | `tournaments` | Working | Excludes `draft` & `cancelled` |
| Tournament Detail & Approved Teams | `/tournament/[slug]` | `tournaments.tsx` (detail view) | `tournaments`, `tournament_registrations` | Working | Shows only `approved` teams, Winner Trophy, Man of the Series |
| Live Matches & Scorecards | `/live`, `/matches`, `/match/[slug]` | `live.tsx` | `matches`, `match_score_snapshots` | Working | Scorecard, commentary |
| Rankings & Leaderboards | `/rankings` | `rankings.tsx` | `players`, `teams` | Working | Top batters, bowlers, teams |
