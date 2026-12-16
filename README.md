# CricketMitra (क्रिकेटमित्र)

> **Hindi Tagline:** क्रिकेट का अपना साथी  
> **English Tagline:** Your Cricket, Your Community.  
> **Initial Target Location:** सरोतिया, महागामा, गोड्डा (झारखंड) – 814165 (Nearby Jharkhand & Bihar)

CricketMitra is a local cricket tournament discovery and management platform for organizers, teams, captains, scorers, players and fans. The public website is read-only for tournament, team, match, schedule, toss, live score, points table and result data. All management (admin, organizer, scorer, team/captain, player account) flows live in the authenticated Flutter Android app. The Next.js backend provides signed-session APIs and server-side Supabase service-role operations; browser and mobile clients never receive privileged write access through the public Supabase key.

---

## Repository Layout

```text
CricketMitra/
├── apps/
│   ├── web/                        # Next.js 15 App Router public site + API routes
│   │   ├── src/app/                # Public pages (live scores, tournaments, matches, teams, players, rankings, legal)
│   │   │   └── api/                # Auth, accounts, scoring, entities, tournaments, notifications, admin, YouTube, uploads
│   │   ├── src/components/         # Public scoreboards, toss/status display, overlay, polls, ledger notice
│   │   ├── src/lib/                # Server session, API auth helpers, Supabase clients, notification/email helpers
│   │   └── src/shared/             # Mirror of packages/shared for Next.js bundling (keep in sync)
│   ├── flutter_app/                # Flutter Android app (management + public views)
│   │   ├── lib/                    # Screens, models, services (Bearer session APIs, scoring console, live camera)
│   │   └── android/                # Release signing/shrinking, update verification, native RTMP camera
├── packages/
│   └── shared/                     # Isomorphic cricket engine, types, validation, permissions, password hashing
│       ├── src/
│       └── tests/                  # Node test suites for engine + security contracts
├── supabase/
│   └── migrations/                 # Forward-only SQL migrations (RLS, schema, audit, manual toss, hardening)
├── scripts/
│   └── apply-supabase-migrations.js# Manual migration runner (requires explicit env config; never auto-run in CI)
├── docs/
│   ├── REMEDIATION_STATUS.md       # Finding-by-finding remediation checklist and verification status
│   └── ...                         # Historical audit/inventory documents (see status doc for superseding notes)
├── .github/workflows/              # CI, Android release APK build, Supabase keep-alive
└── .env.example                    # Redacted environment variable template (never commit real secrets)
```

---

## Architecture & Security Model

- **Authentication:** Email/mobile + password or OTP via Next.js `/api/auth/*`. Passwords use salted PBKDF2 with legacy-hash verification support; plaintext stored passwords are rejected. Sessions are HMAC-signed httpOnly cookies / Bearer tokens (8h TTL) using `CRICKETMITRA_SESSION_SECRET` (32+ chars, required). The Flutter app stores the signed session token and validates it against `/api/auth/session` on launch; it never trusts a cached role for authorization. The session endpoint rejects disabled accounts and role changes.
- **Authorization:** Privileged mutations run through Next.js API routes using `SUPABASE_SERVICE_ROLE_KEY` only. Missing/anon-only config fails closed. Roles and ownership are checked server-side (admin, organizer-owned tournaments, scorer-assigned matches, team ownership). RLS remains enabled for public read paths and least-privilege registration inserts.
- **Public registration:** The public web form displays an app-only notice. Registrations are created in the Android app and are always forced to `pending`/`pending` until an authorized organizer/admin approves them. Public tournament views only receive an approved, non-sensitive projection via `/api/public/tournament-registrations` (no captain phone, UTR or pending rows).
- **Manual physical toss:** No random or server-generated toss exists. The scorer records the actual on-ground toss result; a saved toss is required before scoring starts. Toss corrections require a reason and write a `toss_audit_logs` record; failed audit writes roll back the toss change.
- **Scoring:** Ball-by-ball state is saved to `match_score_snapshots` through `/api/scoring` with idempotent event keys (`match_id,idempotency_key` unique index) and server-side completion that updates match result, tournament standings and player career totals. Completed matches reject further snapshot/toss/event/undo mutations (HTTP 409) so results and standings stay consistent. Completion applies best-effort compensating rollback if a standings write fails; a single Postgres RPC transaction is still recommended before high-concurrency production use. Undo removes the latest event. Offline fake sync is disabled: if the server save fails, the scorer console shows that the score was not saved and blocks further scoring until retried. Walkovers are recorded server-side with audit; tied-match point splits and heuristic DLS are deliberately not presented as official (use a Super Over or sanctioned manual process).
- **Broadcast:** YouTube Live OAuth tokens and stream keys stay server-side. `/api/youtube/status?broadcastId=...` verifies actual YouTube lifecycle status before the app shows LIVE; the native camera screen stops the stream if YouTube does not confirm it. Broadcast still requires real Android device + YouTube credentials testing before being considered production-ready.
- **Android:** Release builds require CI-provided keystore/signing secrets (stored outside the repo). `google-services.json` is not committed; CI injects it from a secret. Minification/shrinking is enabled. The updater accepts HTTPS-only APK URLs, enforces a size cap and optional SHA-256 verification, verifies package name/signing certificate/version code in `MainActivity`, and installs only from the app's canonical cache updates directory. Android backup of app data is disabled.
- **Secrets:** No real secrets, keystores, Firebase config or `.env` files are tracked. Configure values via Vercel/GitHub secrets or build-time `--dart-define`. See `.env.example`. Any credentials that previously appeared in git history must be rotated out-of-band (removing a file does not purge history).

---

## Tech Stack

- **Web:** Next.js 15 App Router, React, TypeScript, Tailwind CSS, Supabase JS client (public reads) and server API routes (service role for mutations).
- **Shared:** TypeScript cricket scoring engine, tournament utilities (standings/NRR/bracket), Zod validation, role permission helpers, password hashing.
- **Android:** Flutter (Dart), Material UI, `http`, Firebase Messaging, native Kotlin/Android RTMP burn-in camera and APK updater.
- **Database:** Supabase PostgreSQL with RLS migrations in `supabase/migrations/`.
- **Infrastructure:** Vercel free tier, Supabase free tier, Google Apps Script email webhook, YouTube Data API. An experimental isolated WhatsApp worker exists under `workers/whatsapp-isolated` but is disabled by default (`ENABLE_EXPERIMENTAL_WHATSAPP=false`), is not wired into the web app, and currently only implements job/rate-limit scaffolding without a real WhatsApp transport. Do not treat WhatsApp delivery as implemented or production-ready.

---

## Local Development

### Prerequisites
- Node.js 20+ / 22+ and npm 10+
- Flutter 3.29+ with Android SDK 35 for Android builds (not available in this workspace; see status doc)
- Supabase project and credentials for live integration

### Install & Test (Web / Shared)
```bash
npm install
npm test                     # shared package tests via npm workspaces
npm run lint                 # web typecheck (apps/web tsc --noEmit)
npm run build                # build shared + Next.js web
npm run dev                  # start Next.js on http://localhost:3000
```

Direct test commands used during remediation:
```bash
node node_modules/tsx/dist/cli.mjs --test packages/shared/tests/*.test.ts
node node_modules/typescript/bin/tsc -p packages/shared/tsconfig.json --noEmit
node node_modules/typescript/bin/tsc -p apps/web/tsconfig.json --noEmit --incremental false
```

### Environment
Copy `.env.example` to `.env.local` (Vercel) or configure secrets in your hosting provider. Required production values include:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `CRICKETMITRA_SESSION_SECRET`, `OTP_HMAC_SECRET`, `ADMIN_API_SECRET`, `CRON_SECRET`
- `NEXT_PUBLIC_SITE_URL`, `FROM_EMAIL`, Google Apps Script webhook URL/secret or email provider config
- `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (or `YOUTUBE_*`) for YouTube Live
- Android CI secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `GOOGLE_SERVICES_JSON_BASE64`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`

### Database Migrations
Migrations are forward-only and must be applied manually after review. They are never run automatically by CI or the app. See `scripts/apply-supabase-migrations.js` (requires explicit environment configuration). The latest hardening migration is `supabase/migrations/20261217_security_and_integrity_hardening.sql`; it has not been applied or live-tested in this workspace.

### Flutter Android App
```bash
cd apps/flutter_app
flutter pub get
flutter analyze
flutter test                # if tests are present
flutter build apk --release --target-platform android-arm64 \
  --dart-define=SUPABASE_URL=https://your-project.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=your-publishable-anon-key \
  --dart-define=CRICKETMITRA_WEB_URL=https://your-web-domain
```
No Supabase URL/key, admin email/password or session secret is hardcoded in Dart source. Release builds fail if signing secrets are missing; there is no debug-signing fallback. Runtime configuration is build-time `--dart-define` only.

---

## Public Web vs Android Management

| Capability | Public Web | Authenticated Android App |
|---|---|---|
| Browse tournaments, teams, matches, schedule, points, results, live score | Yes | Yes |
| View toss result and live scorecard/overlay | Yes (read-only) | Yes |
| Register a team / approve registrations | No — app-only notice | Yes (forced pending; authorized admin/organizer approves) |
| Admin dashboard, organizer hub, account management | No — app-only notice / API only | Yes |
| Record physical toss, score balls, undo, complete match, walkover | No | Yes (scorer/admin with server authz + audit) |
| Tournament setup, fixtures, sponsors, ledger, rules | No | Yes (organizer/admin via APIs) |
| Fan poll voting | Yes (rate-limited API; one vote key per browser) | Public views |

---

## Verification Status

See [`docs/REMEDIATION_STATUS.md`](docs/REMEDIATION_STATUS.md) for every remediation finding ID, exact status, technical reasons for pending items and verification commands/results. In summary:
- Shared unit/security tests and TypeScript typechecks for shared/web are runnable in this workspace.
- Flutter/Dart binaries, Android SDK, Supabase/YouTube/Google/Firebase runtime credentials and live network integration are unavailable here, so Flutter analyze/tests, APK build, migration application, RLS runtime tests and live YouTube broadcast tests are **unverified** and must be run in CI/with real credentials before production claims.
