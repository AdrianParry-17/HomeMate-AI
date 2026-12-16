# Release Notes — HomeMate AI

## Version 1.0.0 (PA5 Release) — 2026-12-16

### Summary
First integrated release of **HomeMate AI** combining the Expo React Native (Web & Mobile) frontend, Supabase PostgreSQL schema with Row-Level Security (RLS), and Deno-based Supabase Edge Functions for AI-assisted construction planning and Q&A.

---

### What's New

#### Account & Project Access Control
- Email/password sign-up, verification, sign-in, password reset, and sign-out backed by Supabase Auth (`app/(auth)/login.tsx`).
- Active project limit enforcement (maximum **2 active projects** per Household Owner via database trigger and frontend validation).
- Project switcher, project creation modal, Crew Leader invitation flow, and granular permission toggles (`can_record_attendance`, `can_update_assigned_stages`, and per-stage assignments).
- Role-based route guards (`app/(app)/_layout.tsx`) and Supabase RLS policies (`src/supabase/migrations/20261213000002_rls_policies.sql`).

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
- Editable AI Stage Plan draft modal requiring explicit owner confirmation before persisting via `confirm_stage_plan` RPC.

#### F04 — AI Construction Assistant
- Project-scoped Q&A workspace (`app/(app)/assistant.tsx`) with PII-free project snapshot, 6-turn bounded conversation history, 20-second timeout fallback with retry, structural/legal refusal policy, and persistent engineering safety disclaimer.
- Supabase Edge Functions `ask-assistant` and `generate-stage-plan` with Gemini provider adapter and Deno unit tests.

#### Documentation & CI
- Added root `README.md` (configuration, local Supabase setup, build, run, and test instructions), `docs/user-guide.md`, and `docs/release-notes.md`.
- GitHub Actions workflow (`.github/workflows/pr-checks.yml`) covering Frontend ESLint/build/Vitest, PostgreSQL 16 migration + 47 PA3 checks, and Edge Function Deno format/lint/typecheck/tests.

---

### Known Limitations & Pending Items
- **Attendance Screen (`SCR-05`):** Database schema, `upsert_attendance` RPC, and restricted crew views (`worker_roster`, `attendance_sheet`) are deployed in migrations, while `app/(app)/attendance.tsx` currently contains a placeholder screen pending F03 frontend integration.
- **End-to-End Playwright Suite:** Browser E2E test specifications are documented in `docs/test/PA5-SCRUM-81-Playwright-cases.md` and `docs/test/PA5-Test-Execution-Summary-Tri.md`; full browser execution against a live seeded Supabase instance is tracked separately from unit tests.
