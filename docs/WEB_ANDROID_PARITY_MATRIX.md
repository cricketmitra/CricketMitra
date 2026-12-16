> **Historical document:** This reflects an earlier audit/rebuild phase. See [`REMEDIATION_STATUS.md`](REMEDIATION_STATUS.md) for current remediation status and verification limits.

# CricketMitra – Web vs Android Parity Matrix (Phase 1)

**Date:** 2026-12-10

| Feature / Module | Screen Exists (Web / Android) | Same Role Access | Create | Read | Edit | Delete | Search / Filter | Validation | Error Handling | Realtime / Sync |
|---|---|---|---|---|---|---|---|---|---|---|
| Auth (Login / Register / OTP) | Pass / Pass | Pass | Pass | Pass | Pass | N/A | N/A | Pass | Pass | Pass |
| Admin: Overview Dashboard | Pass / Pass | Pass | N/A | Pass | N/A | N/A | N/A | N/A | Pass | Partial (20s poll on Android) |
| Admin: Tournaments Moderation | Pass / Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Partial (Web reload / Android poll) |
| Admin: Teams Management | Pass / Pass | Pass | Pass / Fail | Pass | Pass / Fail | Pass | Pass / Fail | Pass / Fail | Pass | Partial |
| Admin: Players Management | Pass / Pass | Pass | Pass / Fail | Pass | Pass / Partial | Pass | Pass / Fail | Pass / Fail | Pass | Partial |
| Admin: Matches Management | Pass / Pass | Pass | Pass / Partial | Pass | Pass / Fail | Pass | Pass | Pass / Fail | Pass | Partial |
| Admin: Users & Roles | Pass / Pass | Pass | Pass | Pass | Pass | Pass | Pass / Fail | Pass | Pass | Partial |
| Admin: Activity Logs | Pass / Pass | Pass | Pass / Partial | Pass | N/A | N/A | Pass / Fail | N/A | Pass | Partial |
| Admin: Settings & Branding | Pass / Pass | Pass | N/A | Pass | Pass | N/A | N/A | Pass | Pass | Pass |
| Organizer: My Tournaments | Pass / Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Partial |
| Organizer: Team Approvals | Pass / Pass | Pass | N/A | Pass | Pass | Pass | Pass | Pass | Pass | Partial |
| Organizer: Match Schedule | Pass / Pass | Pass | Pass | Pass | Pass / Fail | Pass | Pass | Pass | Pass | Partial |
| Organizer: Ground Scorers | Pass / Pass | Pass | Pass | Pass | Pass / Partial | Pass | Pass / Fail | Pass | Pass | Partial |
| Organizer: Tournament Rules | Pass / Pass | Pass | N/A | Pass | Pass | N/A | N/A | Pass | Pass | Fail (Local only on Web) |
| Organizer: Fees & Expense Ledger | Pass / Pass | Pass | Pass | Pass | Fail | Fail | Fail | Pass | Pass | Fail (Local only) |
| Organizer: Tools (DLS, Toss, WhatsApp, Sponsors, Auction, AI) | Pass / Partial | Pass | Partial | Partial | Partial | Partial | N/A | Partial | Partial | Fail (WhatsApp/Sponsors/Auction missing on Android) |
| Captain: Squad & Playing XI | Pass / Pass | Pass | Pass | Pass | Pass | Pass | Pass / Fail | Pass | Pass | Partial |
| Captain: Team Profile & Matches | Pass / Partial | Pass | N/A | Pass | Pass / Fail | N/A | Pass / Fail | Pass / Fail | Pass | Partial |
| Scorer: Live Scoring & Offline Sync | Pass / Pass | Pass | Pass | Pass | Pass (Undo) | N/A | Pass | Pass | Pass | Pass (Web Realtime + Mobile SQLite) |
| Player: Profile & Career Stats | Pass / Partial | Pass | N/A | Pass | Pass | N/A | Pass | Pass | Pass | Partial |
| Public: Tournaments, Live, Rankings | Pass / Pass | Pass | N/A | Pass | N/A | N/A | Pass | N/A | Pass | Partial |
