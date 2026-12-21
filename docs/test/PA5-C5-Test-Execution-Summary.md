# PA5 C5 / SCRUM-83 — Access, budget and attendance test execution

Task owner: Nguyễn Phạm Minh Ngọc. Executed and written on her behalf by Huỳnh Minh Hùng (team lead), because she could not access the repository at the time.

**Execution:** 21 Dec 2026 (Vietnam time). Cases: the 27 cases of [PA4C Access, F01 and F03](HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx) (TC-ACC-01..08, TC-F01-01..09, TC-F03-01..10). Application code: `main` at `26cfaa7`.

**Exit: NOT MET.** 27 cases: **8 Pass · 15 Partial · 0 Fail · 2 Blocked · 2 Not run**. No defect was found. Partial means the database / API layer passed every step but one or more screen steps were not run; it does not count as Pass.

## How the cases were run

| Layer | Environment | What it covers |
|---|---|---|
| Database / API | PGlite with the real migrations and the repository seeds (`src/supabase/seeds`, variants Seed B, C and D). Each probe runs as the seeded account (`owner1`–`owner3`, `crew1`–`crew4`, `outsider`) or as an anonymous caller, through the same tables, views, RLS policies and RPCs the Web App calls. A fresh database per group of cases. | Every database step of the 27 cases: 77 checks, **77 passed**. |
| Screens | Web build of `26cfaa7` (same code as Vercel) against the production Supabase project, signed in as Owner A (`owner1`) on P1. | TC-F01-01, 02, 05, 06 and parts of 07 / 08. |
| Earlier evidence | Hosted and CI runs already in the repository: [C3 report](PA5-SCRUM-81-Playwright-cases.md) (PR #33 CI) and the 20 Dec production checks of the invitation flow. | TC-F01-04, TC-F03-05/07/08, TC-ACC-05, TC-F03-10. |

The screen run stopped part-way because P1 (Thu Duc 3-floor house) was deleted from the shared `owner1` account by another team member while the run was in progress (a new project was created in its place at 08:20). All C5 test rows written on P1 were removed with it; nothing was left in other projects. The remaining screen steps need P1 to be re-seeded first.

## Results

| Case | Status | Evidence |
|---|---|---|
| TC-ACC-01 | Blocked | Needs a test mailbox. Without custom SMTP, Supabase only sends sign-up mail to project team addresses. |
| TC-ACC-02 | Not run | Needs wrong and correct passwords typed on the sign-in screen; to be run manually. |
| TC-ACC-03 | Blocked | The reset e-mail cannot reach a test mailbox (same SMTP limit). The set-password screen used by the reset link was verified on 20 Dec through the invitation link (password saved, then signed in). |
| TC-ACC-04 | Partial | DB: projects A and B saved with the 4 default categories; a third active project rejected with `ACTIVE_PROJECT_LIMIT` (count stays 2); after A is completed, C is saved (still 2 active). Screen message (step 3) not run. |
| TC-ACC-05 | Partial | Production, 20 Dec: invitation link → set password → banner Accept; `project_members` became `active` with `accepted_at`; the crew leader saw only Dashboard and Worker Attendance. Not run: stage permission with S3, and opening the used link a second time. |
| TC-ACC-06 | Partial | DB: all 35 cells of the decision table match (owner1 5 Allow; crew1 A3–A5; crew2 A3, A5; crew3 A4, A5; crew4 A5; outsider and anonymous all Deny). Row counts changed only for the allowed writes (one stage by owner1, one attendance row). crew1's `worker_roster` has no phone or rate column. Step 5 (crew2 typing the Expenses URL) not run. |
| TC-ACC-07 | Partial | DB: crew2 records W1; owner turns off attendance; crew2's next save for W4 is rejected with `FORBIDDEN` and no W4 row exists; after revoke crew2 reads 0 rows of P1; W1's record is kept. Screen reload step 4 not run. |
| TC-ACC-08 | Partial | DB: owner1 sees only P1 and P3; 0 rows from `projects`, `project_budgets`, `expenses`, `workers`, `attendance_records` of P2; expense insert and budget update on P2 rejected, P2 unchanged; `upsert_attendance` for P2's worker rejected with `FORBIDDEN`. Step 2 (P2 URL) not run. |
| TC-F01-01 | Pass | Screen: saved total 20,000,000 and 10 / 6 / 3 / 1 million; tracker showed planned 20,000,000, allocated 20,000,000, spent 0, remaining 20,000,000, all four Normal. DB: `v_project_financial_summary` 20000000 / 20000000 / 0. |
| TC-F01-02 | Pass | Screen: totals −1, 0, 15000000.5 and abc each showed "Total planned budget must be a whole positive VND amount greater than 0" and the saved total did not change; Contingency −1 showed "Contingency must be a whole VND integer (0 or greater)". DB: total 0 and −1 rejected, 1 accepted; Contingency 0 and 1 accepted; API insert of total 0 for P3 rejected. |
| TC-F01-03 | Partial | DB: Rough Construction 8,000,000 / 9,000,000 → warning; allocations 21,000,000 kept against planned 20,000,000; rename to "Nhân công" saved; rename Contingency to "Finishing" rejected by the unique name rule. Screen steps not run (P1 deleted). |
| TC-F01-04 | Pass | DB: line totals 4,750,000 and 2,220,000; spent 6,970,000; remaining 13,030,000. Screen: [C3 hosted and CI Pass](PA5-SCRUM-81-Playwright-cases.md). |
| TC-F01-05 | Pass | Screen: rows a, c, d, e, g, h, i, j and k each showed an error naming the field (quantity, unit price, item name, category, unit, transaction date); no expense write request was sent and the list stayed empty. Rows b and f saved with line totals 95 and 50 VND. DB: quantity 0, unit price 0 and empty item rejected. |
| TC-F01-06 | Partial | Screen: Delete → Cancel kept the expense; Delete → Confirm Delete removed it and spent returned to 0. DB: quantity 50 → 60 gives 5,700,000 and spent 7,920,000; unit price 0 rejected and the row keeps 60 × 95,000; after deleting expense 2, spent 5,700,000 and 1 row left. Screen edit steps not run. |
| TC-F01-07 | Partial | DB: no expenses → planned 20,000,000, spent 0, every category 0 and normal; with the three expenses spent 14,500,000, remaining 5,500,000, Rough Construction 70% normal, Finishing 100% reached, Labour 50% normal, Contingency 0 normal. Screen: Finishing 6,000,000 / 6,000,000 showed "Reached/Overrun" with 100%; the full set was not completed before P1 was deleted. |
| TC-F01-08 | Partial | DB: `threshold_state` normal, warning, warning, reached, reached for 8,499,999 / 8,500,000 / 9,999,999 / 10,000,000 / 10,000,001; 1 VND on a 0 VND Contingency → reached. Screen: only the Reached/Overrun label was observed (text label next to the colour). |
| TC-F01-09 | Not run | Filtering is in the build (keyword, category, stage, date range), but the run stopped before the four expenses were added. |
| TC-F03-01 | Partial | DB: daily (450,000) and hourly (60,000) workers created and active. Screens not run. |
| TC-F03-02 | Partial | DB: 9-digit phone and rate 0 rejected. Screen checks not run. |
| TC-F03-03 | Partial | DB: W2 8 h = 400,000; after the rate change T−1 keeps 50,000 (5 h = 250,000) and T uses 60,000 (4 h = 240,000), 2 rows. Screens not run. |
| TC-F03-04 | Partial | DB: W3 history 20–21/11 = 600,000; new attendance for W3 rejected (`WORKER_INACTIVE`); W1 with history cannot be deleted. Screens not run. |
| TC-F03-05 | Pass | DB: W1 full day 1, W4 half day 0.5, daily snapshot; daily worker with hourly status rejected. Screen: [C3 CI Pass](PA5-SCRUM-81-Playwright-cases.md). |
| TC-F03-06 | Partial | DB: 0.01 h and 24 h accepted; 0 h and 24.01 h rejected. Screens not run. |
| TC-F03-07 | Pass | DB: crew1's save replaces the owner's record (1 row, half day 0.5, captured 500,000); a second row for the same worker and date is rejected. Screen: [C3 CI Pass](PA5-SCRUM-81-Playwright-cases.md). |
| TC-F03-08 | Pass | DB: T+1 rejected (`FUTURE_DATE`). Screen: [C3 hosted Partial and CI Pass](PA5-SCRUM-81-Playwright-cases.md). |
| TC-F03-09 | Partial | DB wage totals pass (W1 01–05/12 = 2,250,000 as AC-07; W1 30/11–06/12 = 3,250,000; project 01–05/12 = 2,650,000), but the Wages tab was not checked. |
| TC-F03-10 | Pass | DB: crew2 records W1 full day and W2 6 h; roster and sheet have no phone, rate or wage column and hide inactive W3; crew2 reads 0 rows from wages, budgets and workers; outsider rejected with `FORBIDDEN`. Production, 20 Dec: the crew leader saw only Dashboard and Worker Attendance, and budget and expense reads returned no rows. |

## Other observation

On a slow connection the production page logged `Uncaught (in promise) Error: 6000ms timeout exceeded` while the Ionicons font was loading; the page then rendered normally. This is the font loader's timeout, not an application error, but it counts against the "no console errors" check of TC-NFR-09.

## To finish C5

1. Re-seed P1 (Seed A–D) on the production project, or use a separate QA owner, so screen runs do not share data with demo recordings.
2. Run the remaining screen steps: TC-F01-03, 06 (edit), 07, 08, 09 and TC-F03-01..04, 06, 09; TC-ACC-04 step 3, TC-ACC-06 step 5, TC-ACC-07 step 4, TC-ACC-08 step 2.
3. Run TC-ACC-01/02/03 manually with a mailbox the project's SMTP can reach.
