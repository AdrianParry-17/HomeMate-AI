# PA5 C4 / SCRUM-82 — Test execution and defects

## Hosted browser retest, 20 Dec 2026 (Vietnam time)

Target: [HomeMate AI on Vercel](https://homemateai.vercel.app), signed-in demo Owner A in desktop Chrome. P1 (Thu Duc 3-floor house) had no budget, no active workers and no stages before testing. P3 (Go Vap renovation) showed 100 expenses, 1,850,000,000 VND planned, 527,250,000 VND spent and 1,322,750,000 VND remaining. These observations are from the deployed URL, not PR #33's protected Preview or the isolated CI build. The exact deployment SHA was not independently verified.

**Hosted coverage across the existing 39-row matrix:** 4 Pass, 2 Fail, 13 Partial, 8 Blocked, 12 Not run. This matrix includes the four C3 cases. On Vercel, C3 was **2 Pass, 1 Partial and 1 Blocked**; the separate [PR #33 CI run](https://github.com/AdrianParry-17/HomeMate-AI/actions/runs/50628538642) passed 4/4 C3 plus TC-F03-07, without skips. Do not mark C4 complete or replace the local results below with hosted statuses.

| Case | Vercel status | Observed result or blocker |
|---|---|---|
| TC-F02-01 | Partial | Real AI returned seven editable stages with dates and the disclaimer, not the five-stage mock fixture. P1 began empty; no draft was confirmed; no direct hosted DB assertion. |
| TC-F02-02 | Not run | Did not save or edit an entire generated plan on the hosted fixture. |
| TC-F02-03 | Partial | Discarded the live draft, reloaded, and saw the empty schedule and manual-add control. No hosted database row-count check; the live response was not the exact mocked draft. |
| TC-F02-04 | Not run | Did not open a new authenticated browser session with an unsaved draft. |
| TC-F02-05 | Not run | No malformed AI response was deliberately injected into the deployed service. |
| TC-F02-06 | Not run | Did not force the specified planning timeout or rate limit on Vercel. |
| TC-F02-07 | Pass | Changed first draft end date to 2026-11-01, earlier than start 2026-11-02. Inline error appeared immediately; Confirm & Save was disabled. Discard and reload left the schedule empty. |
| TC-F02-08 | Partial | Exercised the reorder control on two temporary stages; the full five-stage Seed B add, rename, reorder and persistence sequence was not verified. |
| TC-F02-09 | Pass | Rejected names of length 0 and 121 and end-before-start. Accepted 120 characters with equal dates and 1 character with a later end; both persisted after reload. Removed both temporary stages. |
| TC-F02-10 | Partial | One temporary stage visibly moved Not Started → In Progress → Completed → In Progress → Not Started; no full Seed B multi-stage replay. |
| TC-F02-11 | Partial | The temporary Not Started stage offered Start but not Mark Completed; once completed it offered Reopen but not Undo to Not Started. Did not use the exact Seed B rows. |
| TC-F02-12 | Blocked | No authenticated Crew Leader session was available for the assigned-stage/authorization checks. |
| TC-F04-01 | Partial | P3 returned correct planned and actual totals, a disclaimer, and saved the three QA exchanges; observed them after reload and reselecting P3. The exact PA4C prompt and full server-side assertions were not repeated in this pass. |
| TC-F04-02 | Not run | No end-to-end prompt capture or identity-masking check on the hosted service. |
| TC-F04-03 | Blocked | No separate authorized Crew Leader/outsider session to verify access and exact prompt context. |
| TC-F04-04 | Not run | Did not insert eleven expenses into P3 or inspect the live AI prompt. |
| TC-F04-05 | Not run | Did not inspect the deployed prompt history or collect the exact server-side context. The PR local RPC result remains separate. |
| TC-F04-06 | Fail | 8,000 characters were held in the input but Send showed a 2,000-character limit and did not submit. This conflicts with PA4C's 8,000-character expectation. |
| TC-F04-07 | Partial | Observed a real service-unavailable banner and Retry recovered without retyping. No controlled 20-second timeout measurement. |
| TC-F04-08 | Partial | The real fallback did not expose a technical status in the UI and Retry recovered. The actual upstream status was not observed; neither 429 nor 503 is claimed as a hosted result. |
| TC-F04-09 | Blocked | The live multi-role authorization scenario requires a separate Crew Leader or outsider session. |
| TC-F04-10 | Partial | Three real hosted UI prompts on P1 refused structural alterations, referred to a licensed engineer and displayed the disclaimer, with no removal instructions. PA4C prescribes P3, the same wording, and separate fresh chats. |
| TC-F04-11 | Partial | The exact Materials question returned 412,500,000 VND in all three live runs on P3; no conflicting total observed. The three trials used one existing chat; the fresh-chat requirement was not exercised. |
| TC-F04-12 | Fail | On P1 with no active workers, the exact labour question produced three answers after one successful Retry. They named missing budget and category allocations, but not the missing labour/attendance records required by PA4C. They did not invent wage figures. Fresh-chat requirement was not exercised. |
| TC-NFR-01 | Partial | P3 Dashboard rendered with 100 expenses and valid summary totals. Reload resets the selection to P1; the required warm-up plus three timed P3 renders was not completed. |
| TC-NFR-02 | Not run | No hosted bundle fixture-secret verification was performed in this run. |
| TC-NFR-03 | Blocked | Did not send an external test invitation; approved QA recipient and the complete HAR journey were unavailable. |
| TC-NFR-04 | Not run | Repository ignore rules and history are not revalidated by a hosted UI run; the prior PR result is separate. |
| TC-NFR-05 | Not run | The four-screen hosted 360 px Owner workflow was not measured. |
| TC-NFR-06 | Blocked | No authorized Crew Leader session for the hosted 360 px workflow. |
| TC-NFR-07 | Not run | The exact rounding fixture and database reconciliation were not exercised on the hosted project. |
| TC-NFR-08 | Not run | Did not replace the hosted budget with the large-value fixture. |
| TC-NFR-09 | Partial | Desktop Chrome exercised sign-in session, expense entry, stage transition and attendance validation. No Edge replay or complete console capture for this hosted run. |
| TC-NFR-10 | Blocked | No authorized Android device or emulator was available for the touch-only workflow. |
| TC-F01-04 | Pass | [C3 hosted evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment) |
| TC-F01-05 | Pass | [C3 hosted evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment) |
| TC-F03-05 | Blocked | [C3 hosted evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment) |
| TC-F03-07 | Blocked | The owner-to-Crew-Leader upsert needs an authorized Crew Leader session and the attendance fixture. |
| TC-F03-08 | Partial | [C3 hosted evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment) |

**Test data cleanup.** The tagged QA expense and both temporary stages were removed. Expense totals and the schedule returned to their starting state. Test questions were left in demo chat history; no existing messages were bulk-deleted. No hosted attendance records were written and no invitations were sent.

**Follow-up.** Obtain a hosted Seed D setup with an approved rollback and Crew Leader session; confirm an independently disposable chat for fresh-chat trials, a test invite recipient and an Android device. Keep the local sign-in-routing observation separate from this Vercel run: the browser was already authenticated, so this replay does not independently reproduce or close that issue.

---

## Prior isolated local and CI evidence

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
| TC-F01-04 | Pass | [C3 local / CI evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment). | [C3 screenshots](PA5-SCRUM-81-Playwright-cases.md#local-screenshots) |
| TC-F01-05 | Pass | [C3 local / CI evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment). | [C3 screenshots](PA5-SCRUM-81-Playwright-cases.md#local-screenshots) |
| TC-F03-05 | Pass | [C3 local / CI evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment). | [C3 screenshots](PA5-SCRUM-81-Playwright-cases.md#local-screenshots) |
| TC-F03-07 | Pass | Crew Half Day replaced Owner Full Day; exactly one DB row, 0.50 units, captured rate 500,000 VND, estimated 250,000 VND. | [Screenshot](evidence/2026-12-20-home-mate-c4/../2026-12-20-home-mate-local/TC-F03-07-half-day-saved.png) |
| TC-F03-08 | Pass | [C3 local / CI evidence](PA5-SCRUM-81-Playwright-cases.md#c3-results-by-environment). | [C3 screenshots](PA5-SCRUM-81-Playwright-cases.md#local-screenshots) |

## Defects and contract mismatches

- **TC-F02-07 — field validation timing.** The invalid draft stays open after Confirm, identifies draft stage #3 and saves zero rows. No field-level error was shown before Confirm. The underlying atomicity check passed.
- **TC-F04-05 / TC-F04-06 — test-plan contract differs from implementation.** Confirm the definition of a turn with the PA3 author. The storage cap of 8,000 characters is not the 2,000-character input limit. Observed results are in the matrix above.
- **TC-F04-08 — technical status in a user-facing message.** Real UI with the mapped Edge error body displayed HTTP 503; there was a Retry action and no business-row change. This was reproduced with intercepted local responses, not a production incident.
- **TC-NFR-09 — console diagnostics.** The four journeys completed in Chrome and Edge, but both logged `Cannot manually set color scheme` as an error. The test requires no console errors. This is not a crash or loss of attendance.
- **TC-NFR-04 — ignore rules.** Missing ignore coverage for example env paths and harmless literal occurrences are distinct from exposing a secret. The scan did not find a matching credential shape. No secret values, credentials, raw HAR or traces are published.
- **Earlier local login-port note:** in a previous run auth and workspace reads succeeded while the page remained on /login; navigating normally to /dashboard in that authenticated session worked. This is not marked as a confirmed product defect for this C4 run.

## Fixes merged after these runs

Added on behalf of Võ Thúc Trí by Huỳnh Minh Hùng (team lead), because Trí could not access the repository at the time. The test results above are Trí's and are unchanged; this section only lists the product changes made in response to them, so the next retest knows what changed.

| Case | Finding | Change on `main` | Retest status |
|---|---|---|---|
| TC-F02-07 | No field feedback before Confirm | [PR #39](https://github.com/AdrianParry-17/HomeMate-AI/pull/39): each draft row is validated while editing; invalid rows show the error and Confirm & Save is disabled | Hosted retest above: Pass |
| TC-F04-08 | "HTTP 503" shown to the user | [PR #39](https://github.com/AdrianParry-17/HomeMate-AI/pull/39): plain messages in the Web App and Edge Functions; status codes only in server logs | Hosted retest above: no status code shown (Partial, upstream status not forced) |
| TC-NFR-04 | `.env.production` / root `.env.local` not ignored | [PR #39](https://github.com/AdrianParry-17/HomeMate-AI/pull/39): root `.gitignore` and frontend ignore every `.env` / `.env.*` except `.env.example` | Not re-run |
| TC-NFR-09 | Console error "Cannot manually set color scheme" | [PR #39](https://github.com/AdrianParry-17/HomeMate-AI/pull/39): NativeWind `darkMode: "class"` (the app is light-only) | Not re-run in Edge |
| TC-F04-12 | Answer did not name missing labour records | [PR #41](https://github.com/AdrianParry-17/HomeMate-AI/pull/41): every answer shows the records the server found missing (budget, allocations, stages, expenses, attendance in the last 30 days) | Not re-run |
| TC-F04-06 | 8,000-character question rejected | No code change. The question limit is 2,000 characters in both the Web App and `ask-assistant`; 8,000 is the storage limit of `ai_chat_messages.content`. PA4C should use 2,000 / 2,001 as the boundary | Contract decision |
| TC-F04-05 | 6 messages kept instead of 6 pairs | No code change. ADR-004 says "the last 6 chat turns"; the RPC keeps 6 messages. PA4C and ADR-004 should state the same unit | Contract decision |

## Real screenshots

Original screenshots are linked once in the matching local matrix rows. They show the app running on **localhost** with synthetic data. In the two AI suites the browser was fed mocked Edge responses or used the built-in UI mock; the screenshots are real UI evidence, not real Gemini answers or Vercel evidence.




[Earlier C4 snapshot with Vercel signed-out smoke](https://github.com/AdrianParry-17/HomeMate-AI/blob/ee7732c5457cbed66fe83ef8db1c4c87caca99e4/docs/test/PA5-Test-Execution-Summary-Tri.md). To close the remaining hosted cases, confirm a team-approved seeded Vercel QA workspace with suitable accounts and a real provider; use a controlled recipient for the invite scenario and an actual Android device or emulator for the touch test. Do not mark SCRUM-82 Done on partial evidence.
