# PA5-C3 / SCRUM-81 — Playwright 2×2

**Base under review:** team main `01581f2865ff0a2bd646e78e7f2296c6526e3b4a`. Run date: 19 Dec 2026 (Asia/Ho_Chi_Minh). Test web: `http://localhost:8081` against an isolated, seeded local Supabase at `127.0.0.1:54321`. Seed C was loaded for the expense cases. No cloud project was modified.

| ID | Main result | Observed evidence |
|---|---|---|
| TC-F01-04 | Pass | On Chrome, one 50 × 95,000 VND expense remained after reload; actual project and Rough Construction category spending rose by 4,750,000 VND. Dashboard and Expense Tracker agreed. The QA expense was removed. |
| TC-F01-05 | Pass | The form rejected quantity -1; after reload, project total and history count did not change. |
| TC-F03-05 | Blocked | The Worker Attendance route on main contains no entry form. |
| TC-F03-08 | Blocked | The Worker Attendance route on main contains no date validation control. |

Local integration build `8c3aaa0` is main plus F03 `f105390` on a **temporary local branch only**. Its results are not results for main. F03 is tracked by [SCRUM-76](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-76) and [SCRUM-91](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-91).

## Reproduction

1. Start a **local** Supabase stack from `src/` with the repository migrations/seeds. Load `seed_c.sql` and `seed_d.sql` on a fresh local baseline. Configure Expo with only the local URL and local public key. Do not run the seeds on a hosted project.
2. In `src/homemate-ai-frontend`, run `npm ci`, `npx playwright install chromium`, and `npm run web -- --localhost --port 8081`. Set `PA5_DEMO_PASSWORD` privately using the documented seed account. Set `PW_CHANNEL=chrome` when using installed Chrome rather than bundled Chromium.
3. Run `npx playwright test --grep 'TC-F01-0[45]|TC-F03-0[58]'`. See `e2e/f01-expenses.spec.ts`, `e2e/f03-attendance.spec.ts`, and `playwright.config.ts`. HTML report, traces and test results stay out of Git. CI publishes the HTML report without raw traces.
4. The preflight authenticates through the real form. When Auth and the workspace read returned HTTP 200 but the page stayed on /login, the runner explicitly opened /dashboard using the authenticated session. These results do not verify automatic login redirection.

**CI / exit criterion: NOT MET on main.** A separate PR job requires 4 executed passes, without skipped tests. The existing frontend, database and Edge jobs are unchanged. Do not claim a green CI run until GitHub reports it.

### Separate local integration: main + F03

Chrome executed **TC-F03-05 and TC-F03-08: 2 Pass**, on `8c3aaa0` (F03 head `f105390`), local Expo port 8082 and Seed D. After reload the past-date Full Day row appeared once in the UI and the database; tomorrow showed the future-date rejection and had zero rows. These passes do not remove the two Blocked results on main. The follow-up C4 regression TC-F03-07 also passed on this integration build.

[Draft PR #33](https://github.com/AdrianParry-17/HomeMate-AI/pull/33). The PR does not merge F03 into main.
