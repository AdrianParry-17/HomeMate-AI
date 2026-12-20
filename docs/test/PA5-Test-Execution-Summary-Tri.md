# PA5 C4 / SCRUM-82 — Test execution and defects

**Execution:** 20 Dec 2026 (ICT), Windows MSI, local Chrome / Edge, isolated Supabase and the repository's Seed A–D / P3 demo data. Application code tested: `ee7732c`. The earlier [PR CI run](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50626352744) ran four C3 browser cases on an isolated Supabase setup. This C4 report additionally separates browser mocks, actual database verification, 36 local mocked Deno checks (36 pass, 0 fail), and hosted prerequisites. No production data, real provider calls or real e-mail invitations were used.

**Exit: NOT MET.** All **39 cases** are accounted for: **20 Pass · 6 Fail · 8 Partial · 5 Blocked**. Partial means a real subset or a separate layer was verified; it does not count as Pass. A passing test script that asserts presence of a known discrepancy means the discrepancy was reproduced, not that the product passed the PA4C acceptance condition.

| Case | Status | Result / remaining evidence | Image |
|---|---|---|---|
| TC-F02-01 | Pass | Five editable draft stages in the expected order, dates and reference tasks visible, disclaimer shown; P1 remained at zero rows. Local Chrome with mocked Edge response + separately verified Deno STAGES_5 handler. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-01-five-editable-draft-stages.png) |
| TC-F02-02 | Pass | Edited stage 2 to Foundation and basement, saved five, reloaded and verified sequence 1–5, Not Started and dates in local database. Reference tasks were not shown in saved stages. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-02-confirmed-five-stages.png) |
| TC-F02-03 | Pass | Discarded the five-stage local mock draft; manual action still accessible and stage count remained zero after reload. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-03-discard-reload-empty.png) |
| TC-F02-04 | Pass | Closed the authenticated browser context with a draft open. A fresh signed-in browser returned to empty P1, no draft or stored stage. | — |
| TC-F02-05 | Pass | Deno rejected invalid text and invalid schema (503, no draft). Replayed both mocked responses in Chrome, verified retry/manual controls and zero stages. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-05-malformed-output-fallback.png) |
| TC-F02-06 | Pass | Local browser mock: timeout fallback at 20.545 s, simulated rate-limit fallback at 0.918 s. Manual Site preparation saved as the only stage, then cleaned up. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-06-stage-timeout.png) |
| TC-F02-07 | Fail | No inline validation before Confirm. After Confirm, the UI names stage #3 and rejects its invalid date. Owner RPC also rejected the atomic 5-row save and P1 stayed at zero. Data protection passes; the pre-save field feedback in the test specification does not. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-07-invalid-draft-not-saved.png) |
| TC-F02-08 | Pass | Seed B: add at order 6, rename Roof, move Finishing above Roof slab, delete new stage, and verify 5 ordered rows and unchanged statuses after reload. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-08-order-after-reload.png) |
| TC-F02-09 | Pass | Rejected 0/121 and earlier end date. Valid 1/120-character values persisted after reload; temporary stages removed. See original replay photos. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F02-09-valid-stages-after-reload.png) |
| TC-F02-10 | Pass | On restored Seed B: start and undo S3, complete S2 with 29/11/2026, reopen S1 and clear its end date, then verify all five stored statuses. Initial replay hit a dirty test fixture; fresh re-run passed. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-10-status-after-reload.png) |
| TC-F02-11 | Pass | S3 offered Start (and Keep), not Mark Completed. S1 offered Reopen (and Keep), not Undo to Not Started. This is UI-only as specified. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-11-completed-transitions.png) |
| TC-F02-12 | Partial | Crew1 UI showed only Foundation, saved note after reload, and offered no owner controls/reopen. Crew2 had no Foundation/manage controls. Direct API assertions were not re-run in this case. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F02-12-crew-cannot-reopen.png) |
| TC-F04-01 | Partial | Chrome P3 mock produced answer and disclaimer. Isolated Deno handler received the exact question and budget of 1,850,000,000 VND and saved one mock exchange. Real integrated P3 chat persistence was not verified. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F04-01-local-mock-answer.png) |
| TC-F04-02 | Partial | Deno handler and context-builder assertions verify masking email/phone and using worker aliases. Full named-worker prompt capture across local browser, Edge and DB not run. | — |
| TC-F04-03 | Partial | Deno verifies server-derived context and a simulated forbidden role. No full multi-identity end-to-end prompt comparison in this replay. | — |
| TC-F04-04 | Partial | Actual local DB snapshot after 10 tagged expenses had EXP-01–10; after EXP-11 it had EXP-02–11, not EXP-01. Rolled back the fixture. No last-prompt end-to-end capture with those 11 expenses. | — |
| TC-F04-05 | Fail | PA4C expects 6 question/answer pairs, subject to ADR clarification. Actual local RPC given 7 pairs returned 6 messages: Q5/A5–Q7/A7, i.e. 3 pairs. The Deno trim-order test passed separately. | — |
| TC-F04-06 | Fail | Local Chrome and Deno reject 8,000 and 8,001; mock handler accepts 2,000 and rejects 2,001. PA4C expects 8,000 to be accepted. Record as contract mismatch, not AI-provider failure. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F04-06-8000-rejected-contract-mismatch.png) |
| TC-F04-07 | Pass | P3 local Chrome simulated response after 19.341 s; timeout banner at 20.285 s; switching to Normal and clicking Retry returned the answer without retyping. No live AI call. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F04-07-timeout-retry.png) |
| TC-F04-08 | Fail | Upstream 429/503 were simulated separately at the handler and browser boundary. Browser showed Retry; P3 counts stayed 100 expenses/0 stages/600 attendance records. The 503 message still displays HTTP 503, contrary to the no-technical-code criterion. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-F04-08-upstream-503-mock.png) |
| TC-F04-09 | Partial | Deno fake-store forbidden path returns 403 with zero provider calls. Real identities and complete browser/API workflow not verified together. | — |
| TC-F04-10 | Partial | Exact refusal question tested 3 times offline: deterministic warning/refusal and licensed-engineer referral, disclaimer, no steps and no provider call. Not three deployed UI trials. | — |
| TC-F04-11 | Blocked | No approved hosted QA account/project for 3 real-provider trials. Mock budget context is not evidence of real answer accuracy. | — |
| TC-F04-12 | Blocked | No approved hosted QA account/project and equivalent missing-data fixture for 3 real-provider trials. | — |
| TC-NFR-01 | Blocked | Public Vercel sign-in reachable, but not an authenticated P3 QA workspace. No mandated warm-up and 3 timed dashboard reloads. | — |
| TC-NFR-02 | Partial | Fresh production-mode Expo build from ee7732c: 41 files / 5,866,800 bytes scanned, no checked server-key patterns or secret labels. Exact known fixture-secret / hosted bundle proof unavailable. | — |
| TC-NFR-03 | Blocked | Whole signed-in HAR journey requires P3 chat, P1 AI planning and an authorized test crew invitation; no external e-mail sent and no raw HAR published. | — |
| TC-NFR-04 | Fail | 33 branches / 124 reachable commits: no scanned concrete key shapes; six distinct benign service_role lines. Frontend .env.production and root .env.local are not ignored. Strict literal/ignore criteria fail; no actual key leak demonstrated. | — |
| TC-NFR-05 | Pass | Correct P3 fixture (100 seeded expenses) and a 120-character S4 on P1. Dashboard, Expense Tracker, Schedule and Assistant each measured 360 px; added a test expense, edited S4, sent a mock AI question, then cleaned the temporary expense and name. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-NFR-05-assistant-answer-360.png) |
| TC-NFR-06 | Pass | Crew1 Schedule and Attendance fit 360×740; saved and reloaded Foundation note and Full Day attendance without horizontal scrolling. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-NFR-06-crew-attendance-360.png) |
| TC-NFR-07 | Pass | With local P1 fixture, three UI and DB line totals were 833,333 + 500,000 + 285,000 = 1,618,333 VND; Materials dashboard matched. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-NFR-07-dashboard-materials.png) |
| TC-NFR-08 | Pass | 3,000,000,000 VND budget/allocation; spent 1,234,567,891; balance 1,765,432,109; Materials Normal (41.2%). Chrome and DB matched; seed budget restored. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-NFR-08-large-precision-dashboard.png) |
| TC-NFR-09 | Fail | Chrome 159.0.8154.110 and Edge 159.0.4402.55 compatibility replay. Both browsers completed sign-in, expense entry, stage transition and Full Day attendance. Both logged the same Expo color-mode console error, failing the zero-errors criterion. | [Screenshot](evidence/2026-12-20-home-mate-c4/TC-NFR-09-chrome-attendance.png) |
| TC-NFR-10 | Blocked | Android emulator/ADB unavailable on Windows and no connected Android QA device. Desktop viewport emulation does not substitute for the touch-only journey. | — |
| TC-F01-04 | Pass | One 50 × 95,000 VND expense persisted after reload; dashboard and tracker both increased by 4,750,000 VND. Removed test row. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F01-04-expense-after-reload.png) |
| TC-F01-05 | Pass | Rejected negative quantity; count and totals unchanged after reload. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F01-05-invalid-quantity.png) |
| TC-F03-05 | Pass | Past Full Day persisted and exactly one test record existed after reload. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F03-05-full-day-after-reload.png) |
| TC-F03-07 | Pass | Crew Half Day replaced Owner Full Day; exactly one DB row, 0.50 units, captured rate 500,000 VND, estimated 250,000 VND. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F03-07-half-day-saved.png) |
| TC-F03-08 | Pass | Tomorrow rejected; no future-date row stored. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F03-08-future-date-rejected.png) |

## Defects and contract mismatches

- **TC-F02-07 — field validation timing.** The invalid draft stays open after Confirm, identifies draft stage #3 and saves zero rows. No field-level error was shown before Confirm. The underlying atomicity check passed.
- **TC-F04-05 / TC-F04-06 — test-plan contract differs from implementation.** Local output was Q5/A5–Q7/A7, not Q2/A2–Q7/A7; the draft spec explicitly asks the PA3 author to confirm the definition of a turn. Text input rejects 8,000 characters, although PA4C lists that as valid. The storage cap of 8,000 is not the input limit of 2,000.
- **TC-F04-08 — technical status in a user-facing message.** Real UI with the mapped Edge error body displayed HTTP 503; there was a Retry action and no business-row change. This was reproduced with intercepted local responses, not a production incident.
- **TC-NFR-09 — console diagnostics.** The four journeys completed in Chrome and Edge, but both logged `Cannot manually set color scheme` as an error. The test requires no console errors. This is not a crash or loss of attendance.
- **TC-NFR-04 — ignore rules.** Missing ignore coverage for example env paths and harmless literal occurrences are distinct from exposing a secret. The scan did not find a matching credential shape. No secret values, credentials, raw HAR or traces are published.
- **Earlier local login-port note:** in a previous run auth and workspace reads succeeded while the page remained on /login; navigating normally to /dashboard in that authenticated session worked. This is not marked as a confirmed product defect for this C4 run.

## Real screenshots

Original Chrome/Edge screenshots, where available, are linked per case. They show the app running on **localhost** with synthetic data. In the two AI suites the browser was fed mocked Edge responses or used the built-in UI mock; the screenshots are real UI evidence, not real Gemini answers or Vercel evidence.

**TC-F02-02:** the screenshot shows the saved schedule; all five stage rows were independently checked in the database.

![TC-F02-02: five stored stages, all Not Started](evidence/2026-12-20-home-mate-c4/TC-F02-02-confirmed-five-stages.png)

**TC-F04-06:** the form visibly rejects 8,000 characters against the PA4C boundary.

![TC-F04-06: maximum 2,000 displayed](evidence/2026-12-20-home-mate-c4/TC-F04-06-8000-rejected-contract-mismatch.png)

**TC-NFR-08:** the actual dashboard preserves exact large VND totals.

![TC-NFR-08: 3 billion budget and exact spend/balance](evidence/2026-12-20-home-mate-c4/TC-NFR-08-large-precision-dashboard.png)

[Earlier C4 snapshot with Vercel signed-out smoke](https://github.com/AdrianParry-17/HomeMate-AI/blob/ee7732c5457cbed66fe83ef8db1c4c87caca99e4/docs/test/PA5-Test-Execution-Summary-Tri.md). To close the remaining hosted cases, confirm a team-approved seeded Vercel QA workspace with suitable accounts and a real provider; use a controlled recipient for the invite scenario and an actual Android device or emulator for the touch test. Do not mark SCRUM-82 Done on partial evidence.
