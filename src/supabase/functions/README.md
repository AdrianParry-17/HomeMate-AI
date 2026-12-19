# Edge Functions

Design: ADR-003 to ADR-006 and `docs/design/architecture/component-edge-functions.puml`.

| Function              | Use case   | Request body                                                                                                    | Response                                                                |
| --------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `ask-assistant`       | UC-10, F04 | `{ projectId, question }`                                                                                       | `{ answer, disclaimer, isRefusal, missingRecords }`                     |
| `generate-stage-plan` | UC-06, F02 | `{ projectId, projectType, floorCount?, floorAreaM2?, startDate, milestonesNote? }`                             | `{ drafts: StageDraft[], disclaimer }`                                  |
| `invite-crew`         | UC-02      | `{ project_id, email, full_name?, can_record_attendance, can_update_assigned_stages, stage_ids, redirect_to? }` | `{ memberId, userId, status, emailSent, existingAccount, inviteLink? }` |

Errors: `{ error: { code, message } }` with `UNAUTHORIZED` 401, `FORBIDDEN` 403, `VALIDATION` 400, `TIMEOUT`
504, `AI_UNAVAILABLE` 503 (show a retry button for the last two).

Both functions are owner-only. They run with the caller's JWT, so RLS and the RPC owner checks apply.
`ask-assistant` saves the sanitized question and the answer (with its disclaimer) in `ai_chat_messages`.
`generate-stage-plan` saves nothing; the app saves a confirmed draft with the RPC `confirm_stage_plan`.

`invite-crew` is owner-only too. It checks the project and the stages with the caller's JWT, then uses the
service role key (provided by the Edge Runtime) only for the Auth admin API: it finds the account or sends a
Supabase invitation email. If the email cannot be sent (the default Supabase mailer only delivers to the
project team and a few emails per hour), it creates the invitation without email and returns `inviteLink` for
the owner to share; set up custom SMTP in the Supabase Dashboard to send to any address. An existing,
confirmed account gets no link: the person signs in and accepts the invitation in the app (RPC
`accept_invitation`).

## Deploy (from `src/`)

```bash
npx supabase secrets set GEMINI_API_KEY=<key>
npx supabase secrets set GEMINI_MODEL=gemini-3.5-flash-lite   # optional, this is the default
npx supabase db push                                      # migration 4: expense notes in the AI context
npx supabase functions deploy ask-assistant
npx supabase functions deploy generate-stage-plan
npx supabase functions deploy invite-crew
```

Docker is not needed to deploy. Never commit the Gemini key.

## Tests

```bash
cd src/supabase/functions
deno test        # also: deno fmt --check, deno lint, deno check */index.ts
```

CI runs the same commands (job "Edge Functions" in `.github/workflows/pr-checks.yml`).

### What the tests mock

The unit tests never call Gemini or Supabase.

| Real part                    | Replaced in tests by                         | Content                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Gemini API                   | `MockAIProvider`                             | Fixed answer text or a fixed stage plan; can simulate a timeout or HTTP 503. Records every request so tests can check what would be sent.                                                                                                                                                                                                        |
| Gemini HTTP transport        | fake `fetch` in `GeminiClient_test.ts`       | Canned responses: success, empty answer, HTTP 400 / 429 / 503, a request that never answers (timeout).                                                                                                                                                                                                                                           |
| RPC `get_ai_project_context` | `p3Snapshot()` in `_shared/test_fixtures.ts` | Cut-down P3 "Go Vap renovation" from the team seed: budget 1,850,000,000 VND, 5 categories (Materials spent 412,500,000), 0 stages, 3 recent expenses including the PII note `call 0912 345 678 or tho.test@example.com`, 2 workers as `Worker_01 (Mason)` and `Worker_04 (Plumber)`, 2 chat turns. Some figures are invented to look realistic. |
| `ai_chat_messages` insert    | `FakeAssistantStore`                         | Keeps saved exchanges in memory so tests can check them.                                                                                                                                                                                                                                                                                         |
| Owner check on `projects`    | in-memory store                              | owner1 is the owner; crew1 is not.                                                                                                                                                                                                                                                                                                               |
| JWT check (Supabase Auth)    | `fakeAuth()`                                 | Returns a fixed user, or a 401 error.                                                                                                                                                                                                                                                                                                            |
