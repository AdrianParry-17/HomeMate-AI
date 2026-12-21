# Release Notes — HomeMate AI

## Version 1.0.0 (PA5 Release) — 2026-12-20

### Summary
First integrated release of **HomeMate AI** combining the Expo React Native (Web & Mobile) frontend, Supabase PostgreSQL schema with Row-Level Security (RLS), and Deno-based Supabase Edge Functions for AI-assisted construction planning and Q&A.

- **Live app:** <https://homemateai.vercel.app> — web build from `main` on Vercel ([ADR-010](design/adr/ADR-010-expo-web-on-vercel.md); `src/homemate-ai-frontend/vercel.json`).
- **Edge Functions deployed:** `ask-assistant`, `generate-stage-plan`, `invite-crew`.
- **E-mail:** the production Supabase project sends sign-up, password-reset and invitation e-mails through custom SMTP.

---

### What's New

#### Account & Project Access Control
- Email/password sign-up, verification, sign-in, password reset, and sign-out backed by Supabase Auth (`app/(auth)/login.tsx`).
- **Set-password screen (`app/set-password.tsx`, FR-02):** a password reset link or a crew invitation link signs the user in and opens this screen to choose a password (minimum 8 characters, entered twice) before the workspace; an expired or used link shows a message on the sign-in screen.
- Active project limit enforcement (maximum **2 active projects** per Household Owner via database trigger and frontend validation).
- Project switcher, project creation modal, and granular permission toggles (`can_record_attendance`, `can_update_assigned_stages`, and per-stage assignments). The owner can change the assigned stages of an existing crew leader in the invite modal (SCRUM-92).
- **Crew Leader invitations (`invite-crew` Edge Function, UC-02):** the owner invites by email; the function checks project ownership and stages, sends a Supabase Auth invitation, and creates the `invited` membership with its stage assignments. If the email cannot be sent, the owner gets an invitation link to share (Gmail draft). An existing account accepts the invitation from the banner after signing in (`accept_invitation`).
- Role-based route guards (`app/(app)/_layout.tsx`, including direct URLs opened while signed out) and Supabase RLS policies (`src/supabase/migrations/20261213000002_rls_policies.sql`).

#### F01 — Budget, Categories & Expense Tracking
- **Budget & Category Setup (`SCR-03`):** Whole-VND total planned budget configuration, 4 default categories (`Rough Construction`, `Finishing`, `Labour`, `Contingency`), custom category creation, renaming (with per-project uniqueness validation), deletion guard for categories with existing expenses, and non-blocking over-allocation warnings.
- **Expense CRUD (`SCR-03`):** Add, edit, and delete (with inline confirmation) expenses with input validation (`quantity > 0` up to 3 decimals, whole VND `unitPrice > 0`, flexible `YYYY-MM-DD` / `DD/MM/YYYY` date parsing, optional stage and note) and auto-computed `lineTotal`.
- **Overview Dashboard (`SCR-02`):** Planned budget, allocated total, actual spent, remaining balance, budget alert summary, category breakdown progress bars, and zero-expense safe calculations.
- **Threshold Indicators:** Integer-accurate threshold evaluation matching `v_category_spending`:
  - **Normal** (`< 85%`)
  - **Warning** (`85% – 99.9%`)
  - **Reached/Overrun** (`>= 100%`, or spending on a `0 VND` category)
  - Displayed with both color coding and explicit text labels.
- **Expense History Filtering (FR-12):** Filter by search keyword, category, construction stage (including unassigned), and inclusive date range without altering project KPI totals.

#### F02 — Construction Stage Planning & Progress
- Manual stage CRUD, sequence reordering, and state-machine-validated progress updates (`app/(app)/schedule.tsx`).
- Editable AI Stage Plan draft from the `generate-stage-plan` Edge Function (20-second limit, retry on error), saved only after explicit owner confirmation via the `confirm_stage_plan` RPC.

#### F03 — Worker Profiles, Attendance & Wages
- **Worker Attendance screen (`SCR-05`, `app/(app)/attendance.tsx`):** owner tabs **Workers**, **Daily attendance** and **Wages**; crew leaders with the attendance permission see **Daily attendance** only, without phone numbers, rates or wages.
- Worker profiles with daily or hourly rates, optional 10-digit phone, edit and soft deactivation (history kept).
- Daily attendance for today or past dates (`Full day`, `Half day`, `Absent`, or 0.01–24 hours) saved through the `upsert_attendance` RPC; future dates are blocked; one record per worker and date.
- Wage estimates per worker and project for a chosen period, using the rate captured on each record (`v_attendance_wages`, read page by page).
- Unit tests for the wage and attendance rules (`src/utils/wages.test.ts`).

#### F04 — AI Construction Assistant
- Project-scoped Q&A workspace (`app/(app)/assistant.tsx`) connected to the `ask-assistant` Edge Function ("Live AI" by default; mock modes kept for testing), saved chat history with **New Chat** to clear it, 20-second timeout fallback with retry, structural/legal refusal policy, and persistent engineering safety disclaimer.
- Questions are limited to 2,000 characters (frontend and Edge Function). Each answer lists the project records the server found missing (for example worker attendance), and AI errors are shown without technical status codes.
- The server builds a bounded, PII-free project context (`get_ai_project_context`); totals and category usage are computed in code, and answers use the language of the question.
- Gemini provider adapter with Deno unit tests (mock AI, no network calls).

#### Documentation & CI
- Root `README.md` (configuration, local Supabase setup, deployment, build, run, and test instructions), `docs/user-guide.md`, and `docs/release-notes.md`.
- GitHub Actions workflow (`.github/workflows/pr-checks.yml`) covering Frontend ESLint/build/Vitest, PostgreSQL 16 migration + 47 PA3 checks, and Edge Function Deno format/lint/typecheck/tests.

---

### Known Limitations & Pending Items
- **Declining an invitation:** the schema has no declined status, so **Decline** hides the invitation for that account on that device only; the owner still sees it as invited until revoked.
- **Accounts without a project:** the header and sidebar show "Crew Leader" until the user creates or joins a project.
- **Invitations:** the invitation banner shows the project id instead of its name until the invitation is accepted, and inviting a person who already has an account still opens a Gmail draft.
- **Expired reset links:** opening an expired or used reset link while signed in goes to the dashboard without an expiry message.
- **Project selection:** reloading the page selects the first project again; use the in-app menu to move between screens.
- **AI availability:** the AI provider occasionally answers HTTP 503; the app shows the error with a retry button.
- **Test results:** Playwright tests run in CI on every pull request (SCRUM-81); execution results are in `docs/test/PA5-Test-Execution-Summary-Tri.md` (C3/C4) and `docs/test/PA5-C5-Test-Execution-Summary.md` (C5).
