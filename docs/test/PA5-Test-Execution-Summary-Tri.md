# PA5-C4 / SCRUM-82 — Test execution and defect list

**Evidence updated 20 Dec 2026 (Asia/Ho_Chi_Minh).** The initial Chrome run was on main 01581f2 with isolated local Supabase and Seed C. This matrix includes the later [PR #33 run on 9969279](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50466803212), which had F03 from main and passed 4/4 C3 cases with no skips. Vercel smoke and temporary integration evidence are tracked separately; neither is counted as full Vercel coverage.

**Exit decision: NOT MET.** Pass rate is Pass ÷ (Pass + Fail); it is not coverage. This run does not verify all 39 assigned cases or all mandatory UC-01–10 journeys.

| Group | Cases | Pass | Fail | Blocked | Not run |
|---|---:|---:|---:|---:|---:|
| Stage planning | 12 | 1 | 0 | 7 | 4 |
| AI assistant | 12 | 0 | 0 | 12 | 0 |
| Non-functional | 10 | 0 | 0 | 4 | 6 |
| Regression | 5 | 5 | 0 | 0 | 0 |
| Total | 39 | 6 | 0 | 23 | 10 |

| Case | Isolated result | Actual evidence or missing prerequisite |
|---|---|---|
| TC-F02-01 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-02 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-03 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-04 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-05 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-06 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-07 | Blocked | No configured server-side deterministic AI mode/prompt-log capture for this case. Local UI mocks are not equivalent. |
| TC-F02-08 | Not run | Remaining stage-management journey was not completed. |
| TC-F02-09 | Pass | Chrome rejected name lengths 0/121 and end before start; accepted length 120 with equal dates and length 1 with later end. Both valid rows persisted after reload and were removed. Boundary fixture used two temporary P1 stages. |
| TC-F02-10 | Not run | Remaining stage-management journey was not completed. |
| TC-F02-11 | Not run | Remaining stage-management journey was not completed. |
| TC-F02-12 | Not run | Remaining stage-management journey was not completed. |
| TC-F04-01 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-02 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-03 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-04 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-05 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-06 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-07 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-08 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-09 | Blocked | Required deterministic server-side AI mode, prompt evidence and/or fixture not verified. |
| TC-F04-10 | Blocked | Live UI available; authorized hosted QA account and required fixture not confirmed. Three real-provider trials not run. |
| TC-F04-11 | Blocked | Live UI available; authorized hosted QA account and required fixture not confirmed. Three real-provider trials not run. |
| TC-F04-12 | Blocked | Live UI available; authorized hosted QA account and required fixture not confirmed. Three real-provider trials not run. |
| TC-NFR-01 | Blocked | Vercel sign-in rendered, but P3 access/seed was not confirmed. No dashboard warm-up or three timed samples. |
| TC-NFR-02 | Not run | Production web bundle scan not yet recorded. |
| TC-NFR-03 | Blocked | Full network flow including invite and AI could not be exercised on this setup; no raw HAR shared. |
| TC-NFR-04 | Blocked | Partial history check: 27 remote refs, 102 commits, zero shape matches for Google AI or Supabase secret keys; 3 commits mention service_role and still require classification. Only .env.example tracked on current main. |
| TC-NFR-05 | Not run | Partial local smoke: all four pages were 360 px wide at a 360 px viewport after using the current assistant title. The P3 / long-stage fixtures and full action sequence were not exercised. |
| TC-NFR-06 | Not run | Worker Attendance is on main after PR #32. Full Crew Leader journey has not been replayed on the integrated build. |
| TC-NFR-07 | Not run | VND three-expense rounding fixture not exercised. |
| TC-NFR-08 | Not run | Large VND budget and balance fixture not exercised. |
| TC-NFR-09 | Not run | Complete Chrome + Edge compatibility run not recorded. |
| TC-NFR-10 | Blocked | Android browser/emulator run not available in this execution. |
| TC-F01-04 | Pass | Real Chrome: +4,750,000 VND once after reload; Dashboard/Tracker match. |
| TC-F01-05 | Pass | Real Chrome: rejected negative quantity, unchanged history count and total. |
| TC-F03-05 | Pass | Included in PR #33 CI on 9969279: valid past-date Full Day record persists after reload. |
| TC-F03-07 | Pass | Chrome local on c601bd5 with Seed D: Owner Full Day replaced by Crew Half Day, one record, captured rate 500,000 VND and 0.50 units. Not part of the four-case CI job. |
| TC-F03-08 | Pass | Included in PR #33 CI on 9969279: tomorrow rejected and no corresponding record created. |

## Evidence and known blockers

- `src/homemate-ai-frontend/e2e/`: source for real Chrome tests. Keep raw HAR, screenshots with credentials and trace ZIPs private. TC-F02-09 initially timed out at the cleanup selector; after correcting the selector, the checks passed. The first timeout was a test harness issue, not a product defect.
- **SCRUM-91 / SCRUM-76:** The old placeholder on 01581f2 was superseded by [PR #32](https://github.com/AdrianParry-17/HomeMate-AI/pull/32). Isolated CI verified two F03 cases after the merge; this does not verify the full hosted attendance journey.
- **SCRUM-93:** Local fixtures are available for isolated runs. An authorized hosted QA account/project and equivalent fixtures still need confirmation; do not seed the public deployment.
- **Potential login routing issue (needs independent confirmation):** using the seeded owner via browser, Auth and workspace reads returned 200 but the browser remained on /login. Visiting the normal /dashboard route on the authenticated session worked. No defect ticket or severity assigned on this evidence alone.
- **Repository scan:** ran across the 27 fetched remote refs (102 reachable commits); searched concrete key shapes, not just names. Literal mentions of `service_role` are not equivalent to credential disclosure; the case remains unclosed pending review. No credential values included in this report.

## Exit review

Coverage remains incomplete: all five regression cases have isolated browser evidence, but the full crew, AI and performance journeys remain unverified. No claim of zero open S1/S2 or signed-off S3 findings. Do not move SCRUM-82 to Done on this evidence.

## Separate F03 integration evidence (not rolled into main counts)

Chrome desktop on `8c3aaa0` (main + F03 `f105390`, port 8082), using isolated Seed D:

| Case | Integration result | Observed |
|---|---|---|
| TC-F03-05 | Pass | After browser reload, exactly one W1 Full Day row for 2026-12-18 (owner1; units 1.00). |
| TC-F03-08 | Pass | The browser rejected tomorrow with a future-date message; the database had zero corresponding records. |
| TC-F03-07 | Pass | Separate past day 2026-12-16 to avoid TC-F03-05 collision. Owner recorded Full Day, crew1 changed it to Half Day. Exactly one row; recorded_by crew1, captured rate 500,000 VND, 0.50 units, expected wage 250,000 VND. |

[Draft PR #33](https://github.com/AdrianParry-17/HomeMate-AI/pull/33). No Jira ticket was transitioned to Done.

## Vercel retest — 20 Dec 2026

| Scope | Result on Vercel | Evidence |
|---|---|---|
| Signed-out entry and navigation | Smoke check passed | Opening the public URL displayed the HomeMate AI sign-in form. Opening /dashboard without a session redirected to /login. This does not test signed-in redirection, RLS, or a complete TC-ACC case. |
| Expense and attendance cases | Blocked on Vercel | No authorized hosted test account/project with C/D fixtures confirmed. No hosted records created, edited or deleted. |
| AI cases and P3 dashboard timing | Blocked on Vercel | No approved seeded project verified. No AI requests sent and no authenticated timings collected. |

The team [release notes](https://github.com/AdrianParry-17/HomeMate-AI/blob/4782883/docs/release-notes.md) identify the public Vercel app. The exact deployed commit was not verified in this smoke check.

## Local replay — 20 Dec 2026, Asia/Ho_Chi_Minh

On c601bd5, local Chrome with the existing isolated Supabase fixtures, the combined suite produced six passes: TC-F01-04/05, TC-F03-05/07/08, and TC-F02-09. No cases were skipped. The seventh automation stopped at the stale /AI Assistant/ selector: the page was rendered under the title AI Construction Assistant. This is a test-harness mismatch, not an observed product failure.

A separate read-only Chrome measurement with that title confirmed document width = viewport width = 360 px on Dashboard, Expenses, Schedule and Assistant. That confirms no page-level horizontal overflow in the checked screens, not all of TC-NFR-05. No real-Gemini trial or hosted test was part of this local replay.

### Screenshot evidence — local Chrome, 20 Dec 2026

These are original local browser captures using the repository's synthetic seed data. See the [C3 report](PA5-SCRUM-81-Playwright-cases.md#screenshot-evidence--local-chrome-20-dec-2026) for the four C3 regression cases. No screenshot is presented as evidence for a case that was blocked or not run.

**TC-F02-09.** The form rejects a 121-character name. The valid 120-character and one-character stage names are both present after reload. Both test stages were removed afterward.

![TC-F02-09 — 121-character name rejected](evidence/2026-12-20-home-mate-local/TC-F02-09-121-character-rejected.png)

![TC-F02-09 — two valid stage names after reload](evidence/2026-12-20-home-mate-local/TC-F02-09-valid-stages-after-reload.png)

**TC-F03-07.** After Crew Leader changed Full Day to Half Day, the refreshed Owner view shows Half Day saved and an estimated 250,000 VND. The separate database-backed assertion verified that only one record remained, with 0.50 units and a captured rate of 500,000 VND.

![TC-F03-07 — Half Day saved, estimated 250,000 VND](evidence/2026-12-20-home-mate-local/TC-F03-07-half-day-saved.png)
