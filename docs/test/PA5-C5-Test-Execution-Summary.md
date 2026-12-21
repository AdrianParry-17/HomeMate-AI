# PA5 C5 / SCRUM-83 — Access, Budget and Attendance Test Execution Summary

**Task owner:** Nguyễn Phạm Minh Ngọc (`SCRUM-83` / Epic `SCRUM-67`)  
**Baseline inspected:** `26cfaa7` (`origin/main`, 21 Dec 2026)  
**Test specification:** [HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx](HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx) (27 cases: `TC-ACC-01`–`08`, `TC-F01-01`–`09`, `TC-F03-01`–`10`)  
**Test plan & defect rules:** [HomeMate_T08_PA4A_Test_Plan.docx](HomeMate_T08_PA4A_Test_Plan.docx) · [PA5-Jira-Defect-Logs-N4.md](PA5-Jira-Defect-Logs-N4.md)

**Exit decision: NOT MET.** Every case in the 27-case C5 scope is assigned a `Pass` / `Fail` / `Blocked` status per `SCRUM-83`: **5 Pass · 0 Fail · 22 Blocked · 0 Not Run** (Pass rate across executed E2E cases: 5/5 = 100%; overall exit criteria are not met because 22 Must-have cases remain `Blocked` pending live seeded Supabase + SMTP environment setup).

---

## 1. Execution Summary by Group

| Group | Scope | Pass | Fail | Blocked | Not Run | Supporting Automated Checks (`26cfaa7`) |
|---|---|---:|---:|---:|---:|---|
| **Access (`C1`)** | `TC-ACC-01`–`08` | 0 | 0 | 8 | 0 | `permissions.test.ts` (3/3 Pass), `password.test.ts` (3/3 Pass) |
| **Budget & Expenses (`C2`, `F01`)** | `TC-F01-01`–`09` | 2 | 0 | 7 | 0 | `budgetMetrics.test.ts` (8/8 Pass); C3 Playwright (`TC-F01-04`, `05`) |
| **Workers & Attendance (`C3`, `F03`)** | `TC-F03-01`–`10` | 3 | 0 | 7 | 0 | `wages.test.ts` (53/53 Pass); C3 Playwright (`TC-F03-05`, `07`, `08`) |
| **Total** | **27 cases** | **5** | **0** | **22** | **0** | **Vitest: 4 files, 67/67 Pass** |

---

## 2. Environments & Evidence Sources

1. **Vitest Unit Suite (`26cfaa7`, run locally on 21 Dec 2026):**
   - Command: `npm test` in `src/homemate-ai-frontend` → **4 test files passed, 67/67 tests passed** (`password.test.ts`: 3, `permissions.test.ts`: 3, `budgetMetrics.test.ts`: 8, `wages.test.ts`: 53).
   - Unit tests validate pure TypeScript business rules only (not live browser/Supabase RLS or SMTP).
2. **Isolated Local & CI Playwright E2E ([PA5-SCRUM-81-Playwright-cases.md](PA5-SCRUM-81-Playwright-cases.md)):**
   - [PR #33 CI run (`50628538642`)](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) passed `TC-F01-04`, `TC-F01-05`, `TC-F03-05`, `TC-F03-08`, and `TC-F03-07` against isolated local Supabase with `seed_c.sql` and `seed_d.sql`, without skips.
   - Local screenshots archived under `docs/test/evidence/2026-12-20-home-mate-local/`.
3. **Jira Defect & Blocker Logs ([PA5-Jira-Defect-Logs-N4.md](PA5-Jira-Defect-Logs-N4.md)):**
   - Earlier baseline review (`926f4b1`) logged [`SCRUM-89`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-89), [`SCRUM-90`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-90), [`SCRUM-91`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-91), [`SCRUM-92`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-92), and [`SCRUM-93`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-93).
   - Note: `F03` (`attendance.tsx`) and fixes for `invite-crew` / `password-reset` / `SCRUM-92` were subsequently merged into `main` (`26cfaa7`), and now require end-to-end retest on a live seeded Supabase stack to transition from `Blocked` to `Pass`/`Fail`.

---

## 3. Per-Case Execution Results (27 Cases)

### 3.1 Access (`TC-ACC-01` – `TC-ACC-08`)

| Case ID | Result | Evidence / Blocker Detail |
|---|---|---|
| `TC-ACC-01` | **Blocked** | Requires local Mailpit or custom SMTP mailbox for sign-up verification link (`ENV-01` / `SCRUM-93`). |
| `TC-ACC-02` | **Blocked** | Requires live Supabase Auth session & browser run (`ENV-01` / `SCRUM-93`). |
| `TC-ACC-03` | **Blocked** | Requires reachable test mailbox for password-reset link (`ENV-01` / `SCRUM-93`); earlier defect [`SCRUM-90`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-90) pending live retest; `password.test.ts` (3/3) passed unit checks. |
| `TC-ACC-04` | **Blocked** | Requires live Supabase Auth + `projects_active_limit` trigger run (`ENV-01` / `SCRUM-93`). |
| `TC-ACC-05` | **Blocked** | Requires live `invite-crew` Edge Function + test mailbox (`ENV-01` / `SCRUM-93`); earlier defect [`SCRUM-89`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-89) pending live retest. |
| `TC-ACC-06` | **Blocked** | Live multi-role browser & RLS API probes pending (`ENV-01` / `SCRUM-93`); `permissions.test.ts` (3/3) passed decision table rules `R1`–`R7`; earlier defect [`SCRUM-92`](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-92) pending retest. |
| `TC-ACC-07` | **Blocked** | Requires concurrent `owner1` and `crew2` live sessions (`ENV-01` / `SCRUM-93`). |
| `TC-ACC-08` | **Blocked** | Requires live `owner1` / `owner2` API & UI cross-project isolation run (`ENV-01` / `SCRUM-93`). |

### 3.2 Budget and Expenses (`TC-F01-01` – `TC-F01-09`)

| Case ID | Result | Evidence / Blocker Detail |
|---|---|---|
| `TC-F01-01` | **Blocked** | Live UI + `v_project_financial_summary` check on `Seed C0` pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit logic passed. |
| `TC-F01-02` | **Blocked** | Live UI + DB boundary check pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit validation passed. |
| `TC-F01-03` | **Blocked** | Live UI + DB over-allocation & rename check pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit logic passed. |
| `TC-F01-04` | **Pass** | Verified in [PR #33 CI (`50628538642`)](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) and local screenshots (`TC-F01-04-expense-after-reload.png`, `TC-F01-04-dashboard-total.png`). |
| `TC-F01-05` | **Pass** | Verified in [PR #33 CI (`50628538642`)](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) and local screenshot (`TC-F01-05-invalid-quantity.png`); `budgetMetrics.test.ts` passed. |
| `TC-F01-06` | **Blocked** | Live edit/delete persistence check pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit logic passed. |
| `TC-F01-07` | **Blocked** | Live dashboard zero-expense & multi-category view check pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit logic passed. |
| `TC-F01-08` | **Blocked** | Live 85% / 100% threshold & `v_category_spending` DB check pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit logic passed. |
| `TC-F01-09` | **Blocked** | Live expense history filter check pending (`ENV-01` / `SCRUM-93`); `budgetMetrics.test.ts` unit filter logic passed. |

### 3.3 Workers and Attendance (`TC-F03-01` – `TC-F03-10`)

| Case ID | Result | Evidence / Blocker Detail |
|---|---|---|
| `TC-F03-01` | **Blocked** | Live worker profile CRUD (`Seed D`) pending (`ENV-01` / `SCRUM-93`); `wages.test.ts` unit checks passed. |
| `TC-F03-02` | **Blocked** | Live phone/rate boundary check pending (`ENV-01` / `SCRUM-93`); `wages.test.ts` unit checks passed. |
| `TC-F03-03` | **Blocked** | Live rate-snapshot preservation check pending (`ENV-01` / `SCRUM-93`); `wages.test.ts` unit checks passed. |
| `TC-F03-04` | **Blocked** | Live soft-deactivation check pending (`ENV-01` / `SCRUM-93`); `wages.test.ts` unit checks passed. |
| `TC-F03-05` | **Pass** | Verified in [PR #33 CI (`50628538642`)](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) and local screenshot (`TC-F03-05-full-day-after-reload.png`). |
| `TC-F03-06` | **Blocked** | Live hourly boundary (0.01–24 h) check pending (`ENV-01` / `SCRUM-93`); `wages.test.ts` unit checks passed. |
| `TC-F03-07` | **Pass** | Verified in [PR #33 CI (`50628538642`)](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) and local screenshot (`TC-F03-07-half-day-saved.png`). |
| `TC-F03-08` | **Pass** | Verified in [PR #33 CI (`50628538642`)](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) and local screenshot (`TC-F03-08-future-date-rejected.png`). |
| `TC-F03-09` | **Blocked** | Live period wage summary (`AC-07`, `v_attendance_wages`) pending (`ENV-01` / `SCRUM-93`); `wages.test.ts` unit checks passed. |
| `TC-F03-10` | **Blocked** | Live `crew2` attendance-only UI + network payload check pending (`ENV-01` / `SCRUM-93`). |

---

## 4. Next Run Conditions

To close the 22 `Blocked` cases and retest `SCRUM-89`–`SCRUM-92` on `26cfaa7`:
1. Start local Supabase (`supabase start && supabase db reset`) in `src/`, load `seed_b`, `seed_c`, and `seed_d`, and configure `src/homemate-ai-frontend/.env`.
2. Use Mailpit (`http://127.0.0.1:54324`) for `TC-ACC-01`, `TC-ACC-03`, and `TC-ACC-05`.
3. Execute the remaining browser + API assertions, attach masked screenshots/outputs, and update each `Blocked` row above to `Pass` or `Fail`.
