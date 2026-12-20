# PA5-C3 / SCRUM-81 — Playwright 2×2

## C3 results by environment

**CI:** [PR #33 run on fa7d268](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) passed all four C3 cases without skips, plus the separate C4 regression TC-F03-07. It used isolated local Supabase, not Vercel. F03 was already on main after [PR #32](https://github.com/AdrianParry-17/HomeMate-AI/pull/32). The [earlier four-case CI run](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50466803212) remains historical evidence.

**Vercel, 20 Dec 2026 (Vietnam time): 2 Pass, 1 Partial, 1 Blocked.** Chrome was already signed in as demo Owner A on the [deployed site](https://homemateai.vercel.app). The signed-out smoke check separately confirmed that direct dashboard navigation returns to sign-in.

| Case | Vercel result and evidence | Local / CI result and evidence |
|---|---|---|
| TC-F01-04 | Pass: Saved one tagged 50 × 95,000 VND row on P1. Dashboard and Expense Tracker showed 4,750,000 VND; the row remained after reload. Removed only the tagged QA row and verified the total returned to 0. | Pass; one saved row, category and dashboard totals matched, and the QA row was removed. |
| TC-F01-05 | Pass: With a selected category the form rejected quantity −1. After reload the attempted QA row was absent and spent stayed 0. | Pass; the history count and total stayed unchanged after reload. |
| TC-F03-05 | Blocked: P1 displayed no active workers. The exact Seed D worker/date and a safe teardown for a hosted attendance write were unavailable. No attendance row was created. | Pass with local Seed D; the Full Day row survived reload and exactly one row was verified. |
| TC-F03-08 | Partial: Vercel P1 and P3 rejected tomorrow; on P3 with active workers the date reset to today without saving. Exact P1 Seed D worker and the separate DB absence assertion were unavailable. | Pass; tomorrow was rejected and a database read found no future-date row. |

The hosted run made no attendance writes. The CI gate is met; review/merge of [PR #33](https://github.com/AdrianParry-17/HomeMate-AI/pull/33) and closure of SCRUM-81 are separate. See the [C4 execution matrix](PA5-Test-Execution-Summary-Tri.md) for the remaining cases and fixtures.

## Reproduction

1. Start a **local** Supabase stack from `src/` with the repository migrations/seeds. Load `seed_c.sql` and `seed_d.sql` on a fresh local baseline. Configure Expo with only the local URL and local public key. Do not run the seeds on a hosted project.
2. In `src/homemate-ai-frontend`, run `npm ci`, `npx playwright install chromium`, and `npm run web -- --localhost --port 8081`. Set `PA5_DEMO_PASSWORD` privately using the documented seed account. Set `PW_CHANNEL=chrome` when using installed Chrome rather than bundled Chromium.
3. Run `npx playwright test --grep 'TC-F01-0[45]|TC-F03-0[58]'`. See `e2e/f01-expenses.spec.ts`, `e2e/f03-attendance.spec.ts`, and `playwright.config.ts`. HTML report, traces and test results stay out of Git. CI publishes the HTML report without raw traces.
4. The preflight authenticates through the real form. When Auth and the workspace read returned HTTP 200 but the page stayed on /login, the runner explicitly opened /dashboard using the authenticated session. These results do not verify automatic login redirection.

Historical local replays: the temporary integration 8c3aaa0 exercised TC-F03-05/07/08, and the c601bd5 replay passed all four C3 cases and the separate TC-F03-07 regression.

## Local screenshots

Original screenshots from HomeMate on the Windows QA machine at localhost:8081 (app code from 7dbb02a), using isolated Supabase and synthetic seed data. The screenshot replay passed all six exercised functional cases; these images are **not from Vercel**.

![TC-F01-04 — expense persists after reload](evidence/2026-12-20-home-mate-local/TC-F01-04-expense-after-reload.png)

![TC-F01-04 — dashboard shows 4,750,000 VND](evidence/2026-12-20-home-mate-local/TC-F01-04-dashboard-total.png)

![TC-F01-05 — invalid quantity is rejected](evidence/2026-12-20-home-mate-local/TC-F01-05-invalid-quantity.png)

![TC-F03-05 — Full Day remains saved after reload](evidence/2026-12-20-home-mate-local/TC-F03-05-full-day-after-reload.png)

![TC-F03-08 — future date rejected](evidence/2026-12-20-home-mate-local/TC-F03-08-future-date-rejected.png)
