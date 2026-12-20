# PA5-C3 / SCRUM-81 — Playwright 2×2

**Evidence as of 20 Dec 2026 (Asia/Ho_Chi_Minh).** The first local run was on main 01581f2, before F03 was merged. The later [PR #33 CI run](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50466803212) tested 9969279 with F03 from main and **passed all four C3 cases, zero skipped**, using isolated seeded Supabase. This is not a Vercel run.

| ID | Isolated result | Observed evidence |
|---|---|---|
| TC-F01-04 | Pass | On Chrome, one 50 × 95,000 VND expense remained after reload; actual project and Rough Construction category spending rose by 4,750,000 VND. Dashboard and Expense Tracker agreed. The QA expense was removed. |
| TC-F01-05 | Pass | The form rejected quantity -1; after reload, project total and history count did not change. |
| TC-F03-05 | Pass in PR CI | With Seed D, saved one past-date Full Day attendance record and checked persistence after reload. |
| TC-F03-08 | Pass in PR CI | Rejected tomorrow and found no corresponding record. |

F03 shipped to main in [PR #32](https://github.com/AdrianParry-17/HomeMate-AI/pull/32). Results from temporary local integration 8c3aaa0 are retained below as historical evidence.

## Reproduction

1. Start a **local** Supabase stack from `src/` with the repository migrations/seeds. Load `seed_c.sql` and `seed_d.sql` on a fresh local baseline. Configure Expo with only the local URL and local public key. Do not run the seeds on a hosted project.
2. In `src/homemate-ai-frontend`, run `npm ci`, `npx playwright install chromium`, and `npm run web -- --localhost --port 8081`. Set `PA5_DEMO_PASSWORD` privately using the documented seed account. Set `PW_CHANNEL=chrome` when using installed Chrome rather than bundled Chromium.
3. Run `npx playwright test --grep 'TC-F01-0[45]|TC-F03-0[58]'`. See `e2e/f01-expenses.spec.ts`, `e2e/f03-attendance.spec.ts`, and `playwright.config.ts`. HTML report, traces and test results stay out of Git. CI publishes the HTML report without raw traces.
4. The preflight authenticates through the real form. When Auth and the workspace read returned HTTP 200 but the page stayed on /login, the runner explicitly opened /dashboard using the authenticated session. These results do not verify automatic login redirection.

**CI C3 gate: MET on 9969279, 4/4 and zero skips.** SCRUM-81 is not closed by evidence alone; PR review/merge is separate.

### Separate local integration: main + F03

Chrome executed TC-F03-05, TC-F03-08 and TC-F03-07 on the temporary F03 integration against local Seed D. The four-case CI run also covers TC-F03-05/08 but does not include TC-F03-07.

[PR #33](https://github.com/AdrianParry-17/HomeMate-AI/pull/33).

## Vercel retest — 20 Dec 2026

On the [deployed site](https://homemateai.vercel.app), the browser was already signed in as the demo Owner A. P1 had an empty expense list and no active workers. P3 had active workers and 100 expenses. These are hosted observations, not the Playwright CI gate.

| ID | Vercel status | Result |
|---|---|---|
| TC-F01-04 | Pass | Saved one tagged 50 × 95,000 VND row on P1. Dashboard and Expense Tracker showed 4,750,000 VND; the row remained after reload. Removed only the tagged QA row and verified the total returned to 0. |
| TC-F01-05 | Pass | With a selected category the form rejected quantity −1. After reload the attempted QA row was absent and spent stayed 0. |
| TC-F03-05 | Blocked | P1 displayed no active workers. The exact Seed D worker/date and a safe teardown for a hosted attendance write were unavailable. No attendance row was created. |
| TC-F03-08 | Partial | Vercel P1 and P3 rejected tomorrow; on P3 with active workers the date reset to today without saving. Exact P1 Seed D worker and the separate DB absence assertion were unavailable. |

**Vercel: 2 Pass, 1 Partial, 1 Blocked.** The hosted run did not overwrite existing attendance or create a test record that could not be cleaned up. The signed-out smoke check separately confirmed that direct dashboard navigation returns to sign-in.

## Local replay — 20 Dec 2026, Asia/Ho_Chi_Minh

Chrome on c601bd5 (local Expo and isolated Supabase, no Vercel writes): all four C3 tests passed again, with no skips. The separate C4 regression TC-F03-07 also passed; it is not counted in the CI four-case gate. TC-F02-09 passed in the combined local run. The responsive probe's original title selector failed; see the C4 report for the separate smoke measurement and remaining NFR prerequisites.

### Screenshot evidence — local Chrome, 20 Dec 2026

Original screenshots from HomeMate on the Windows QA machine at localhost:8081 (app code from 7dbb02a), using isolated Supabase and synthetic seed data. The screenshot replay passed all six exercised functional cases; these images are **not from Vercel**.

**TC-F01-04.** After reloading Expense Tracker, the saved QA expense appears once (50 × 95,000 VND). The dashboard independently shows 4,750,000 VND spent. The temporary expense was removed after capture.

![TC-F01-04 — expense persists after reload](evidence/2026-12-20-home-mate-local/TC-F01-04-expense-after-reload.png)

![TC-F01-04 — dashboard shows 4,750,000 VND](evidence/2026-12-20-home-mate-local/TC-F01-04-dashboard-total.png)

**TC-F01-05.** The form rejects quantity −1; the replay separately checked that the history and total did not change.

![TC-F01-05 — invalid quantity is rejected](evidence/2026-12-20-home-mate-local/TC-F01-05-invalid-quantity.png)

**TC-F03-05.** The Full Day record is still marked saved after reloading the selected past date. A separate read verified that exactly one row was stored.

![TC-F03-05 — Full Day remains saved after reload](evidence/2026-12-20-home-mate-local/TC-F03-05-full-day-after-reload.png)

**TC-F03-08.** Entering tomorrow displays the future-date validation message and restores the valid date. A separate read found no record for tomorrow.

![TC-F03-08 — future date rejected](evidence/2026-12-20-home-mate-local/TC-F03-08-future-date-rejected.png)

## Expanded CI coverage

The previous verified run on ee7732c covered four C3 cases. The updated workflow also selects TC-F03-07 (the C4 attendance upsert regression), requiring five executed passes and zero skips, failures or flakes. The [verified expanded CI run](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) passed all five cases at fa7d268: four C3 cases plus the separate C4 attendance regression, with zero skips. C3 still consists of the original four cases. The full C4 follow-up and screenshots are in the [39-case execution report](PA5-Test-Execution-Summary-Tri.md).
