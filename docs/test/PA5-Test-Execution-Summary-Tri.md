# PA5-C4 / SCRUM-82 — Test execution and defect list

**Run:** 19 Dec 2026 (Asia/Ho_Chi_Minh), Chrome desktop, HomeMate main `01581f2865ff0a2bd646e78e7f2296c6526e3b4a`. Expo at `http://localhost:8081`. Separate local Supabase only, four migrations through `20261216000004`, baseline accounts/P1–P3, Seed C. For F03 there is a separate temporary local integration of main with `f105390` (`8c3aaa0`); results from that build must not be counted as main results.

**Exit decision: NOT MET.** Pass rate is Pass ÷ (Pass + Fail); it is not coverage. This run does not verify all 39 assigned cases or all mandatory UC-01–10 journeys.

| Group | Cases | Pass | Fail | Blocked | Not run |
|---|---:|---:|---:|---:|---:|
| Stage planning | 12 | 1 | 0 | 7 | 4 |
| AI assistant | 12 | 0 | 0 | 12 | 0 |
| Non-functional | 10 | 0 | 0 | 5 | 5 |
| Regression | 5 | 2 | 0 | 3 | 0 |
| Total | 39 | 3 | 0 | 27 | 9 |

| Case | Main result | Actual evidence or missing prerequisite |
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
| TC-F04-10 | Blocked | No approved Gemini key configured in local test; three trials not run. |
| TC-F04-11 | Blocked | No approved Gemini key configured in local test; three trials not run. |
| TC-F04-12 | Blocked | No approved Gemini key configured in local test; three trials not run. |
| TC-NFR-01 | Blocked | No Vercel preview matching the P3 fixture; localhost cannot substitute for the three required samples. |
| TC-NFR-02 | Not run | Production web bundle scan not yet recorded. |
| TC-NFR-03 | Blocked | Full network flow including invite and AI could not be exercised on this setup; no raw HAR shared. |
| TC-NFR-04 | Blocked | Partial history check: 27 remote refs, 102 commits, zero shape matches for Google AI or Supabase secret keys; 3 commits mention service_role and still require classification. Only .env.example tracked on current main. |
| TC-NFR-05 | Not run | Owner 360px probe started; full run timed out at Schedule navigation, without establishing horizontal overflow. Required long-stage fixture was not verified. |
| TC-NFR-06 | Blocked | Main Worker Attendance placeholder prevents the complete crew journey. |
| TC-NFR-07 | Not run | VND three-expense rounding fixture not exercised. |
| TC-NFR-08 | Not run | Large VND budget and balance fixture not exercised. |
| TC-NFR-09 | Not run | Complete Chrome + Edge compatibility run not recorded. |
| TC-NFR-10 | Blocked | Android browser/emulator run not available in this execution. |
| TC-F01-04 | Pass | Real Chrome: +4,750,000 VND once after reload; Dashboard/Tracker match. |
| TC-F01-05 | Pass | Real Chrome: rejected negative quantity, unchanged history count and total. |
| TC-F03-05 | Blocked | F03 is not merged to main; see the separate integration run. |
| TC-F03-07 | Blocked | F03 is not merged to main; see the separate integration run. |
| TC-F03-08 | Blocked | F03 is not merged to main; see the separate integration run. |

## Evidence and known blockers

- `src/homemate-ai-frontend/e2e/`: source for real Chrome tests. Keep raw HAR, screenshots with credentials and trace ZIPs private. TC-F02-09 initially timed out at the cleanup selector; after correcting the selector, the checks passed. The first timeout was a test harness issue, not a product defect.
- **SCRUM-91 / SCRUM-76:** on main, navigate to Worker Attendance as owner of P1. Expected date and attendance controls; actual page shows only the title and project. Reuse the existing ticket. Not a duplicate Jira filing.
- **SCRUM-93:** frontend/local seed prerequisite was resolved for this local run. A staging preview and full approved seed/provider setup are still not confirmed.
- **Potential login routing issue (needs independent confirmation):** using the seeded owner via browser, Auth and workspace reads returned 200 but the browser remained on /login. Visiting the normal /dashboard route on the authenticated session worked. No defect ticket or severity assigned on this evidence alone.
- **Repository scan:** ran across the 27 fetched remote refs (102 reachable commits); searched concrete key shapes, not just names. Literal mentions of `service_role` are not equivalent to credential disclosure; the case remains unclosed pending review. No credential values included in this report.

## Exit review

Coverage incomplete; critical attendance and AI draft cases are not proven on main. Cannot assert zero open S1/S2 or sign-off for remaining S3 findings. Do not advance SCRUM-81/82 to Done on these results alone.

## Separate F03 integration evidence (not rolled into main counts)

Chrome desktop on `8c3aaa0` (main + F03 `f105390`, port 8082), using isolated Seed D:

| Case | Integration result | Observed |
|---|---|---|
| TC-F03-05 | Pass | After browser reload, exactly one W1 Full Day row for 2026-12-18 (owner1; units 1.00). |
| TC-F03-08 | Pass | The browser rejected tomorrow with a future-date message; the database had zero corresponding records. |
| TC-F03-07 | Pass | Separate past day 2026-12-16 to avoid TC-F03-05 collision. Owner recorded Full Day, crew1 changed it to Half Day. Exactly one row; recorded_by crew1, captured rate 500,000 VND, 0.50 units, expected wage 250,000 VND. |

[Draft PR #33](https://github.com/AdrianParry-17/HomeMate-AI/pull/33). No Jira ticket was transitioned to Done.
