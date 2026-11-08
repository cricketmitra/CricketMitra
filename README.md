# CricketMitra (क्रिकेटमित्र)

> **Hindi Tagline:** क्रिकेट का अपना साथी  
> **English Tagline:** Your Cricket, Your Community.  
> **Initial Target Location:** सरोतिया, महागामा, गोड्डा (झारखंड) – 814165 (Nearby Jharkhand & Bihar)

---

## 1. Project Overview

**CricketMitra** is a local cricket tournament discovery and management platform connecting organizers, teams, players, scorers, and fans. Built specifically for grassroots and rural cricket with practical features, offline resilience, and affordable infrastructure.

### Brand Identity & Design System

| Token | Hex Code | Purpose |
|---|---|---|
| **Deep Emerald** | `#102D24` | Primary brand background, navigation bar, hero sections |
| **Action Green** | `#16A36A` | Primary CTAs, boundaries, live indicators, active states |
| **Gold** | `#F4B942` | Accents, trophies, awards, toss badges, highlights |
| **Light Background** | `#F4F7F5` | Canvas background, card containers |
| **White** | `#FFFFFF` | Card surfaces, modal sheets |
| **Dark Text** | `#17221D` | High contrast typography (WCAG AAA) |

---

## 2. Monorepo Structure

```text
Cricket Mitra/
├── packages/
│   └── shared/                      # Isomorphic core logic & types
│       ├── src/
│       │   ├── scoring/             # Pure cricket engine (Balls, Wickets, Overs, Strike, NRR)
│       │   ├── types/               # Normalized TypeScript domain types
│       │   ├── validation/          # Zod schemas (Indian phone numbers, tournaments, teams)
│       │   ├── i18n/                # Complete Hindi (Primary) & English dictionaries
│       │   └── constants/           # Brand colors, initial location defaults, enums
│       └── tests/                   # Cricket engine mathematical unit tests
│
├── apps/
│   ├── web/                         # Next.js 15 App Router web application
│   │   ├── src/app/                 # 25 pre-rendered and dynamic routes
│   │   │   ├── page.tsx             # Homepage with Sarotiya spotlight & live match ticker
│   │   │   ├── tournaments/         # Directory, filters (Upcoming, Live, Completed)
│   │   │   ├── tournament/[slug]/   # Tournament overview, prizes, rules, points table
│   │   │   ├── matches/ & live/     # Match fixtures and live scoreboard
│   │   │   ├── match/[slug]/        # Match center, scorecard, recent balls reel
│   │   │   ├── scorer/[id]/         # Dedicated outdoor-friendly field scorer console
│   │   │   ├── teams/ & team/[slug]/# Team profiles and rosters
│   │   │   ├── players/ & player/   # Player career statistics (runs, wickets, avg, SR)
│   │   │   ├── rankings/            # Verified local rankings (Orange cap, Purple cap)
│   │   │   ├── dashboard/           # Organizer management hub & new tournament creator
│   │   │   ├── dashboard/whatsapp/  # WhatsApp linked-device experiment with risk disclosures
│   │   │   ├── admin/               # Coverage geography, moderation, feature flags
│   │   │   └── (legal)/             # Privacy policy, terms, consent, risk disclosures
│   │   └── src/lib/                 # Supabase client, notification engine, mock seed
│   │
│   └── mobile/                      # Expo React Native Android application
│       ├── app/                     # Expo Router tabs (Home, Tournaments, Live, Scorer, Rankings)
│       └── lib/sqliteStore.ts       # Expo SQLite offline event journal & sync engine
│
├── supabase/
│   └── migrations/                  # Complete PostgreSQL schemas + RLS + Seed
│       ├── 001_initial_schema.sql   # Normalized tables, indexes, cost optimizations
│       ├── 002_rls_policies.sql     # Strict Row Level Security policies
│       └── 003_seed_data.sql        # Authentic Sarotiya, Mahagama, Godda teams & matches
│
├── workers/
│   └── whatsapp-isolated/           # Decoupled long-running WhatsApp worker (Experimental)
│       ├── src/sessionManager.ts    # Linked device session manager & credential purger
│       └── README.md                # Isolation & policy documentation
│
└── package.json                     # Workspace root
```

---

## 3. Key Technical Implementations

### Cricket Scoring Engine (`@cricketmitra/shared`)
- **Legal vs Illegal Deliveries:** Accurate extra runs and ball counting for Wides (`wide`), No-balls (`no_ball`), Byes (`bye`), Leg-byes (`leg_bye`), and Penalty runs.
- **Strike Rotation:** Automatic striker and non-striker rotation on odd runs (1, 3) and at over completion.
- **Target & Results:** Chasing target calculation, runs needed, balls remaining, Current Run Rate (CRR), and Required Run Rate (RRR).
- **Net Run Rate (NRR) Formula:**
  $$\text{NRR} = \left(\frac{\text{Runs Scored}}{\text{Overs Faced}}\right) - \left(\frac{\text{Runs Conceded}}{\text{Overs Bowled}}\right)$$
  (Uses full allocated overs if a team is bowled out).

### Offline Scoring & Sync (`apps/mobile/lib/sqliteStore.ts`)
- Local SQLite event journaling.
- Idempotent deduplication using client-generated UUID keys.
- Automatic sync queue and conflict detection on internet restoration.

### Centralized Notification Engine (`apps/web/src/lib/notificationEngine.ts`)
- Event-driven notifications: Tournament published, fixture announced, match reminders, innings breaks, results.
- Recipient resolver with opt-in preference checks.
- Email delivery via SMTP/Resend is completely independent of WhatsApp.

### Experimental WhatsApp Linked-Device Isolation
- As required, the WhatsApp QR Linked Device experiment is **decoupled and isolated** into a standalone worker (`workers/whatsapp-isolated/`), preventing any serverless lifecycle issues on Vercel.
- Protected behind a global feature flag (`ENABLE_EXPERIMENTAL_WHATSAPP: false` by default).
- Mandatory risk disclosure checkbox and instant credential purging on disconnect.

---

## 4. Getting Started

### Prerequisites
- Node.js `v20+` or `v22+`
- npm `10+`

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Cricket Scoring Unit Tests
```bash
npx tsx packages/shared/tests/cricketEngine.test.ts
```

### 3. Run Web Application (Next.js 15)
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build Production Web Application
```bash
npm run build --workspace=@cricketmitra/web
```

### 5. Run Mobile App (Expo)
```bash
cd apps/mobile
npm run start
```
