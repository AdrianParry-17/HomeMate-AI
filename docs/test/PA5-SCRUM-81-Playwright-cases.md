# SCRUM-81 | Playwright implementation handoff

The four cases below come from the team's [PA4 access, budget and attendance cases](HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx). They are **specified, not yet automated or executed**. The checked baseline `bf1bc5d` contains no web UI, routes, browser test setup, or frontend npm manifest. Keep these cases pending until there is a testable application build; don't replace it with a mock UI and report Pass.

| Case | Fixture and browser action | Required result |
| --- | --- | --- |
| UC-04 main / TC-F01-04 | Sign in as seeded Owner A, open P1 and its expense form, submit one valid expense against a seeded category. | A new record appears exactly once in expense history after reload; project and category totals rise by the exact VND amount. |
| UC-04 invalid / TC-F01-05 | Open the same form, fill otherwise valid data, and use a negative amount. | A visible amount error is shown; no new expense is saved and history/totals are unchanged. |
| UC-09 main / TC-F03-05 | Open attendance for P1, select an active daily worker and a past date, and save Full Day. | After reload, exactly one matching worker/date row remains, with Full Day saved. |
| UC-09 future / TC-F03-08 | Use the same active worker and choose tomorrow in the test timezone. | The form prevents or rejects the future date; there is no saved record for that worker/date after reload. |

## Integration checklist

- Use a disposable test database based on the team's Supabase migrations and a deterministic seed. Reset or isolate fixtures between cases and workers; never target the production database.
- Use the actual login route and accessible roles/labels or agreed stable test IDs. Keep authenticated state, credentials and traces out of Git.
- Fix the test clock or derive tomorrow from the app's configured timezone. Avoid arbitrary sleeps; wait for accessible UI state and assert persistence after reload.
- Add the four browser tests to the real web package and wire the Playwright job to start the application and its dependencies. A passing CI run must show all four cases executed, with none skipped.
