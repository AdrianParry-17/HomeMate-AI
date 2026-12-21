# PA5 C5 / SCRUM-83 — Access, Budget and Attendance Test Execution Summary

**Task owner:** Nguyễn Phạm Minh Ngọc (`SCRUM-83` / Epic `SCRUM-67`)  
**Retest executed on her behalf by:** Huỳnh Minh Hùng (team lead), 21 Dec 2026, because the live environment was not available to her. The cases, structure and evidence sources of her first summary are kept; the results below replace the earlier `Blocked` statuses.  
**Build:** `26cfaa7` (`origin/main`). Screens: web build of `26cfaa7` (same code as [Vercel](https://homemateai.vercel.app)) and the Vercel site itself, against the production Supabase project.  
**Test specification:** [HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx](HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx) (27 cases: `TC-ACC-01`–`08`, `TC-F01-01`–`09`, `TC-F03-01`–`10`)  
**Test plan & defect rules:** [HomeMate_T08_PA4A_Test_Plan.docx](HomeMate_T08_PA4A_Test_Plan.docx) · [PA5-Jira-Defect-Logs-N4.md](PA5-Jira-Defect-Logs-N4.md)

**Exit decision: NOT MET.** 27 cases: **22 Pass · 1 Fail · 2 Partial · 2 Blocked · 0 Not Run**. Pass rate Pass / (Pass + Fail) = 22 / 23 = 95.7%. The exit criteria are not met because two Must-have cases (`TC-ACC-01`, `TC-ACC-03`) remain `Blocked` by the missing test mailbox. The one failure is Low severity (C5-01). No Critical or High defect is open.

---

## 1. Execution Summary by Group

| Group | Scope | Pass | Fail | Partial | Blocked | Not Run |
|---|---|---:|---:|---:|---:|---:|
| **Access (`C1`)** | `TC-ACC-01`–`08` | 4 | 0 | 2 | 2 | 0 |
| **Budget & Expenses (`C2`, `F01`)** | `TC-F01-01`–`09` | 9 | 0 | 0 | 0 | 0 |
| **Workers & Attendance (`C3`, `F03`)** | `TC-F03-01`–`10` | 9 | 1 | 0 | 0 | 0 |
| **Total** | **27 cases** | **22** | **1** | **2** | **2** | **0** |

Partial means some steps passed and the rest could not be observed; it does not count as Pass.

---

## 2. Environments & Evidence Sources

1. **Production retest (21 Dec 2026):**
   - Project P1 was re-created from the repository seeds (`10_projects.sql` P1 part, `seed_b`, `seed_d`; Seed C0 budget state) because it had been deleted from the shared `owner1` account. Go Vap (P3) was set to Completed to stay within the two-active-project limit.
   - Each role signed in on its own session: `owner1`, `owner3`, `crew1`, `crew2`, `crew3`, `crew4`, `outsider`; the anonymous role used the public key only. Every screen step was performed on the web app; database and API steps used the same tables, views and RPCs with that account’s session, and amounts were compared with `v_project_financial_summary`, `v_category_spending` and `v_attendance_wages`.
   - After the run, all test rows were removed and P1 was returned to its seeded state (no budget, 4 categories at 0, stages S1–S5, workers W1–W4, W3’s two history records, crew1–4). `owner3`’s three test projects were deleted.
2. **Database checks on the real migrations (PGlite, 21 Dec 2026):** 77/77 checks passed for the database steps of all 27 cases, run as each seeded account (`owner1`–`owner3`, `crew1`–`crew4`, `outsider`, anonymous).
3. **Vitest Unit Suite (`26cfaa7`):** 4 files, 67/67 tests passed (`password.test.ts` 3, `permissions.test.ts` 3, `budgetMetrics.test.ts` 8, `wages.test.ts` 53).
4. **Isolated CI Playwright E2E ([PA5-SCRUM-81-Playwright-cases.md](PA5-SCRUM-81-Playwright-cases.md)):** [PR #33 CI](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) passed `TC-F01-04`, `TC-F01-05`, `TC-F03-05`, `TC-F03-07` and `TC-F03-08` on isolated Supabase.

---

## 3. Per-Case Execution Results (27 Cases)

### 3.1 Access (`TC-ACC-01` – `TC-ACC-08`)

| Case ID | Result | Evidence |
|---|---|---|
| `TC-ACC-01` | **Blocked** | Needs a test mailbox: without custom SMTP, Supabase only sends sign-up mail to project team addresses (`ENV-01` / `SCRUM-93`). |
| `TC-ACC-02` | **Partial** | Run by Huỳnh Minh Hùng on the Vercel sign-in screen: the wrong password and the unknown e-mail gave the same general message; `owner1@test` and the empty password showed inline errors; the correct password then signed in (account not locked). Not observed: whether steps 3–4 sent a request (network log not captured). |
| `TC-ACC-03` | **Blocked** | The reset e-mail cannot reach a test mailbox. The set-password screen used by the reset link was verified on 20 Dec through the invitation link ([SCRUM-90](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-90), PR #37). |
| `TC-ACC-04` | **Pass** | `owner3` (0 projects): project A saved with the 4 default categories; B saved (2/2); creating C showed “Active Project Limit Reached … up to 2 active projects” and nothing was saved; API insert of C returned `ACTIVE_PROJECT_LIMIT` with 2 active; after A was marked Completed, C was saved and 2 projects stayed active. |
| `TC-ACC-05` | **Partial** | Production, 20 Dec: invitation by link fallback, set password, Accept; the membership became `active` with `accepted_at`; the crew leader saw only Dashboard and Worker Attendance ([SCRUM-89](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-89), PR #35). Not run: the e-mail itself, the S3 stage assignment, and reopening a used link. |
| `TC-ACC-06` | **Pass** | All 35 cells match the decision table: `owner1` A1–A5 Allow; `crew1` A3, A4, A5; `crew2` A3, A5; `crew3` A4, A5; `crew4` A5; `outsider` and anonymous all Deny (403 / 401 / 0 rows). Only allowed writes changed rows (one owner stage removed again, progress notes by owner/crew1 on S2 and crew3 on S3, attendance for W1). `worker_roster` returns only `id, project_id, full_name, trade, rate_type, is_active`. Typing `/expenses` as `crew2` redirected to the dashboard with no amounts. |
| `TC-ACC-07` | **Pass** | `crew2` saved W1 Full day for T; the owner switched Attendance off (DB `can_record_attendance = false`); `crew2`, without reloading, saved W4 and got “You do not have permission to do this.”, no W4 row; after reload the Attendance menu was gone; after Revoke, P1 disappeared from `crew2`’s project list and an API read of P1 returned 0 rows; W1’s record for T remained. `crew2` was restored afterwards. |
| `TC-ACC-08` | **Pass** | `owner1`’s switcher lists only `owner1`’s projects; 0 rows from `projects`, `project_budgets`, `expenses`, `workers`, `attendance_records` and `budget_categories` of P2; expense insert into P2 rejected by RLS (403); budget update on P2 changed 0 rows; `upsert_attendance` for P2 rejected with `FORBIDDEN`. Step 2 does not apply: the app has no per-project URL, so P2 cannot be opened by id. |

### 3.2 Budget and Expenses (`TC-F01-01` – `TC-F01-09`)

| Case ID | Result | Evidence |
|---|---|---|
| `TC-F01-01` | **Pass** | Seed C0 showed 4 categories at 0; saving 20,000,000 and 10 / 6 / 3 / 1 million showed “Budget and categories saved.”; dashboard planned 20,000,000, allocated 20,000,000, spent 0, remaining 20,000,000, all four Normal; `v_project_financial_summary` 20000000 / 20000000 / 0. |
| `TC-F01-02` | **Pass** | Totals −1, 0, 15000000.5 and abc each showed “Total planned budget must be a whole positive VND amount greater than 0” and no `project_budgets` row was created; total 1 saved; Contingency −1 rejected (“must be a whole VND integer (0 or greater)”) and stayed 0; 0 and 1 saved; API update of P3’s total to 0 rejected by the check constraint. |
| `TC-F01-03` | **Pass** | With one 8,000,000 expense, Rough Construction 10 → 9 million showed 8,000,000 / 9,000,000 (88.9%) Warning without reload; Finishing 6 → 8 million showed “Category allocations (21,000,000 VND) exceed the total planned budget (20,000,000 VND) by 1,000,000 VND” and was kept; view allocated 21000000 / planned 20000000; rename to “Nhân công” saved; rename Contingency to “Finishing” rejected (“already exists in this project”). |
| `TC-F01-04` | **Pass** | Expense 1 (S2, note “Đợt 1”) 4,750,000: spent 4,750,000, remaining 15,250,000, Rough Construction 47.5% Normal; expense 2 without stage or note 2,220,000: spent 6,970,000, remaining 13,030,000, 69.7% Normal; DB line totals 4750000 and 2220000, stage and note stored only for expense 1. Also CI Pass (PR #33). |
| `TC-F01-05` | **Pass** | Rows a, c, d, e, g, h, i, j and k each showed an error naming the field (quantity, unit price, item name, category, unit, transaction date); no expense write request was sent and no row was created. Rows b and f saved with line totals 95 and 50 VND. API insert with quantity 0 rejected (`expenses_quantity_check`). |
| `TC-F01-06` | **Pass** | Quantity 50 → 60: preview and line total 5,700,000, spent 7,920,000, remaining 12,080,000; unit price 0 rejected and the row kept 60 × 95,000; Delete → Cancel kept expense 2; Delete → Confirm removed it: spent 5,700,000, remaining 14,300,000, 1 row. |
| `TC-F01-07` | **Pass** | No expenses: planned 20,000,000, spent 0, remaining 20,000,000, “Every category currently stands at 0 VND and Normal status”, no NaN or blank cards. After 7,000,000 / 6,000,000 / 1,500,000: spent 14,500,000, remaining 5,500,000; Rough Construction 70% Normal, Finishing 100% Reached/Overrun, Labour 50% Normal, Contingency 0 Normal; same figures in both views. |
| `TC-F01-08` | **Pass** | 8,499,999 Normal · 8,500,000 Warning · 9,999,999 Warning · 10,000,000 Reached/Overrun · 10,000,001 Reached/Overrun (“Overrun by 1 VND”); `threshold_state` normal, warning, warning, reached, reached; each state shows a text label. 1 VND on a 0 VND Contingency: Reached/Overrun. Observation O-1 below. |
| `TC-F01-09` | **Pass** | With E1–E4: category Rough Construction → E1, E2; dates 02/12–05/12 → E2, E3 (both ends included); stage S2 → E1, E4; Rough Construction + S2 → E1; cleared → all four (“2 of 4”, “1 of 4” counters); total spent unchanged while filtering. |

### 3.3 Workers and Attendance (`TC-F03-01` – `TC-F03-10`)

| Case ID | Result | Evidence |
|---|---|---|
| `TC-F03-01` | **Pass** | W5 listed “Carpenter · 450,000 VND/day”, W6 “Painter · 60,000 VND/hour”; DB daily 450000 / hourly 60000, both active; the attendance form offers Full day / Half day / Absent for W5 and an hours field with Absent for W6. |
| `TC-F03-02` | **Fail** | Phones of 9 and 11 digits, without a leading 0 and with a letter were rejected (“Phone must be 10 digits starting with 0”); rate 0 rejected; empty name and trade rejected; no write request for these. Accepted: 10-digit phone, empty phone, rate 1. API insert with a 9-digit phone rejected (`workers_phone_check`). **Defect C5-01:** typing −50,000 as the rate drops the minus sign; the form shows 50,000 and saves the worker with 50,000 instead of showing an error. |
| `TC-F03-03` | **Pass** | W2 8 h on T−1 = 400,000; changed to 4 h = 200,000 (one record); rate changed to 60,000 (“Updated Trần Thị Bốn.”); Wages for T−1 still 200,000; 4 h on T = 240,000; T−1 changed to 5 h = 250,000; DB 2 rows with captured rate 50000 (T−1) and 60000 (T). |
| `TC-F03-04` | **Pass** | Wages 20–21/11: W3 (inactive) 2 records, 600,000; W3 not in T’s form; API `upsert_attendance` for W3 rejected with `WORKER_INACTIVE`, no row; deactivating W1 asks for confirmation, W1 leaves T’s form, Wages for T−1 still show W1 (inactive) 500,000; the screen offers only Edit / Reactivate (no delete); API delete of W1 rejected by the attendance foreign key (409), W1 and its record remain. |
| `TC-F03-05` | **Pass** | “Mark all full day” set W1 and W4; W2 (hourly) stayed empty; W4 changed to Half day; saved for 2 workers; preview 650,000 (500,000 + 150,000); W1 Absent on T−1 saved with wage 0; DB full_day 1 / half_day 0.5 / absent 0, all `rate_type_snapshot` daily; API hourly record for W1 rejected by the status/rate check. |
| `TC-F03-06` | **Pass** | Hours −1, 0, 24.01, 25 and abc each showed an inline error (“0 hours is not allowed. Choose Absent instead.”, “Hours must be between 0.01 and 24.”, “Hours must be a number with at most 2 decimals.”); no request and no T−1 record; 0.01 h on T−2 = 500; 24 h on T−3 = 1,200,000; API 24.01 h and 0 h rejected by the check constraint. |
| `TC-F03-07` | **Pass** | Owner recorded W1 Full day on T−1; `crew1` changed it to Half day on the Vercel site; DB 1 row, half_day 0.5, `recorded_by` = crew1, captured rate 500000; owner insert of a second row rejected (`attendance_one_per_day_uq`); Wages for T−1: W1 250,000. |
| `TC-F03-08` | **Pass** | W1 Full day on T−1 and W4 Full day on T saved; choosing T+1 showed “Attendance cannot be recorded for a future date.” and the date returned to T; API for T+1 rejected with `FUTURE_DATE`, no row. |
| `TC-F03-09` | **Pass** | With the case’s records: W1 01/12–05/12 = 2,250,000 (AC-07); 30/11–06/12 = 3,250,000; project total 01/12–05/12 = 2,650,000 (W1 2,250,000 + W2 400,000); `v_attendance_wages` sum for W1 = 2250000. |
| `TC-F03-10` | **Pass** | `crew2` in P1 sees only Dashboard and Worker Attendance; saved W2 6 h for T (W1 already Full day); no rates, wages or phones on screen; `worker_roster` and `attendance_sheet` return no `agreed_rate`, `captured_rate`, `phone` or wage field; `/expenses` redirects to the dashboard; `project_budgets` and `v_attendance_wages` return 0 rows. |

---

## 4. Defects and Observations

| ID | Summary | Severity | Found by | Status |
|---|---|---|---|---|
| C5-01 | Worker form: a negative agreed rate loses its minus sign and is saved as a positive rate (−50,000 → 50,000) instead of showing an error | Low | `TC-F03-02` | Open (to be logged in Jira) |
| O-1 | 8,499,999 / 10,000,000 shows “85%” next to the Normal label (84.99999% rounded); the label and the database state are correct | Low (observation) | `TC-F01-08` | Open |

Test-run note: during `TC-F03-04` a scripted click first targeted the wrong row, so W1 had no history and the API delete removed it. W1 was re-created with its seeded id and values, and the case was run again from its preconditions; the result above is from the repeated run.

---

## 5. Remaining Conditions

1. `TC-ACC-01` and `TC-ACC-03`: configure custom SMTP (or run on a local stack with Mailpit) and repeat sign-up and reset with a reachable mailbox.
2. `TC-ACC-02`: repeat steps 3–4 with the browser network panel open to confirm that no sign-in request is sent.
3. `TC-ACC-05`: repeat with a new invitee address that can receive e-mail, both permissions and stage S3, and reopen the used link.
4. Fix C5-01 and retest `TC-F03-02`.
