# HomeMate-AI
A GitHub repository for a team project for course Introduction to Software Engineering.

**HomeMate AI — AI-assisted coordination for self-managed residential construction.**  
Team **T08** (*Không mười điểm thì bị cười*) — Introduction to Software Engineering (PA5).

HomeMate AI helps Household Owners plan budgets, track material and labour expenses, schedule construction stages, monitor worker attendance, and consult a project-scoped AI Construction Assistant—while enforcing strict role-based data isolation so Crew Leaders only see the schedules and attendance workflows assigned to them.

**Live app:** <https://homemateai.vercel.app> (web build from `main`, deployed on Vercel; see [ADR-010](docs/design/adr/ADR-010-expo-web-on-vercel.md)). Known limitations of this release are listed in [docs/release-notes.md](docs/release-notes.md).

---

## Key Features

- **Account & Role-Based Access Control (FR-01 – FR-04):** Email/password authentication via Supabase Auth, email verification, password reset, active project limit (up to 2 active projects per owner), Crew Leader invitations through the `invite-crew` Edge Function, and database-enforced Row-Level Security (RLS).
- **F01 — Budget & Expense Tracking (FR-05 – FR-12):**
  - Project total planned budget and customizable categories (`Rough Construction`, `Finishing`, `Labour`, `Contingency`, plus owner-added categories) in whole VND (`bigint`).
  - Over-allocation warning when category totals exceed the project budget.
  - Itemized expense CRUD (Create, Edit, Delete with confirmation) with strict input validation (`quantity > 0` up to 3 decimals, whole VND `unitPrice > 0`, auto-computed `lineTotal`).
  - Overview Dashboard (`SCR-02`) and Expense Tracker (`SCR-03`) with threshold indicators: **Normal** (`< 85%`), **Warning** (`85% – 99.9%`), and **Reached/Overrun** (`>= 100%`).
  - Expense history filtering by keyword, category, construction stage, and inclusive date range.
- **F02 — Construction Stage Planning & Progress (FR-13 – FR-16):** Manual stage CRUD, stage reordering, status workflow (`Not Started` → `In Progress` → `Completed`), and AI-assisted draft stage plans requiring explicit owner confirmation before saving.
- **F03 — Worker Profiles & Attendance (FR-17 – FR-20):** Daily and hourly worker profiles, rate-snapshot preservation on attendance records, soft deactivation, and attendance-only access for permitted Crew Leaders without exposing wages or phone numbers.
- **F04 — AI Construction Assistant (FR-21 – FR-23):** Context-aware Q&A scoped to the active project via Supabase Edge Functions (`ask-assistant`, `generate-stage-plan`), PII sanitization, 20s timeout handling with retry fallback, and persistent safety disclaimers.

---

## Repository Structure

```text
HomeMate-AI/
├── .github/workflows/pr-checks.yml   # CI: Frontend lint/build/test, PostgreSQL PA3 checks, Edge Function tests
├── docs/
│   ├── ai-usage/                     # Team AI usage logs & transcripts
│   ├── design/                       # Architecture, ADRs, UML, and PostgreSQL schema/RLS design
│   ├── requirements/                 # SRS, use cases, domain terminology, traceability matrix
│   ├── test/                         # Test plans, test cases (PA4), CI & execution reports
│   ├── user-guide.md                 # End-user guide for Household Owners & Crew Leaders
│   └── release-notes.md              # PA5 release notes
├── pa/                               # Course assignment submissions (PA0–PA4)
└── src/
    ├── homemate-ai-frontend/         # Expo + React Native + Expo Router + NativeWind web/mobile app
    └── supabase/                     # PostgreSQL migrations, RLS policies, seeds, and Deno Edge Functions
```

---

## Prerequisites

- **Node.js** `20+` (CI uses Node `24`) and **npm** `10+`
- **Docker Desktop** + **Supabase CLI v3+** (for local Supabase database & Auth)
- **Deno v2.x** (optional, for running Edge Function checks/tests locally)

---

## Configuration

### 1. Frontend Environment (`src/homemate-ai-frontend/.env`)

Copy the example file and fill in your Supabase project URL and public **anon** key (never commit `.env` or place a service role key in the frontend):

```bash
cd src/homemate-ai-frontend
cp .env.example .env
```

`.env.example`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

For local Supabase (`supabase start`), use the local API URL (`http://127.0.0.1:54321`) and the anon key printed by `supabase start`.

### 2. Local Database & Seed Data (`src/supabase/`)

Start the local Supabase stack and apply all migrations + baseline seeds:

```bash
cd src
supabase start
supabase db reset
```

- **Supabase Studio:** `http://127.0.0.1:54323`
- **Local Test Mailbox (Mailpit):** `http://127.0.0.1:54324`
- **Seeded test accounts** (password: `Test@12345`):
  - Owners: `owner1@test.local`, `owner2@test.local`, `owner3@test.local`
  - Crew Leaders: `crew1@test.local`, `crew2@test.local`, `crew3@test.local`, `crew4@test.local`
  - Outsider: `outsider@test.local`

To load optional P1 test seed variants (`seed_b`, `seed_c`, `seed_d`, `seed_p1_materials`), see [src/supabase/README.md](src/supabase/README.md).

### 3. Edge Functions (`src/supabase/functions/`)

Configure secrets and deploy (from `src/`):

```bash
npx supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
npx supabase secrets set GEMINI_MODEL=gemini-3.5-flash-lite
npx supabase db push
npx supabase functions deploy ask-assistant
npx supabase functions deploy generate-stage-plan
npx supabase functions deploy invite-crew
```

See [src/supabase/functions/README.md](src/supabase/functions/README.md) for API contracts and mock test details. Invitation emails to any address need custom SMTP in the Supabase Dashboard; without it, `invite-crew` returns an invitation link that the owner shares.

### 4. Web deployment (Vercel)

Import the repository in Vercel with **Root Directory** `src/homemate-ai-frontend` and **Framework Preset** `Other`; `vercel.json` sets the build (`expo export --platform web` into `dist`) and the rewrite to `index.html`. Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as environment variables. In Supabase **Authentication → URL Configuration**, set the Site URL to the Vercel URL and add `https://<app>.vercel.app/**` to the redirect URLs so email links open the deployed app.

---

## Install, Run, Build & Test

### Frontend (`src/homemate-ai-frontend`)

```bash
cd src/homemate-ai-frontend

# Install locked dependencies
npm ci

# Run in browser (Expo Web)
npm run web

# Start Expo dev server (choose web, Android, or iOS)
npm start

# Production web build (outputs to dist/)
npm run build

# Code quality & unit tests
npm run lint
npm run typecheck
npm test
```

### Edge Functions (`src/supabase/functions`)

```bash
cd src/supabase/functions
deno fmt --check
deno lint
deno check */index.ts
deno test
```

### CI Pipeline

Pull requests are verified automatically by [`.github/workflows/pr-checks.yml`](.github/workflows/pr-checks.yml):
1. **Frontend:** `npm ci`, `npm run lint`, `npm run build`, and `npm test` (Vitest with coverage summary).
2. **Database:** PostgreSQL 16 + all migrations + 47 schema/RLS verification checks.
3. **Edge Functions:** `deno fmt --check`, `deno lint`, `deno check */index.ts`, and `deno test`.

---

## Documentation

- [User Guide](docs/user-guide.md) — Step-by-step instructions for Household Owners and Crew Leaders.
- [Release Notes](docs/release-notes.md) — PA5 release summary, feature scope, and known items.
- [Supabase Setup & Seeds](src/supabase/README.md) — Local database setup and seed variants.
- [Edge Functions Guide](src/supabase/functions/README.md) — AI assistant, stage planning and crew invitation function details.
- [Test Documentation](docs/test/HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx) — Access, Budget/Expense, and Attendance test cases.
