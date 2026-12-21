# HomeMate AI — PA5 AI Usage Log (Trần Gia Huy)

| Field | Value |
|---|---|
| Project | HomeMate AI — Team T08 "Không mười điểm thì bị cười" |
| Member | Trần Gia Huy — Developer |
| AI tool | Claude Code (Anthropic), command-line assistant working in the local repository |
| Dates | 12/12/2026, 13/12/2026 and 21/12/2026 (UTC+7) |
| Scope | SCRUM-69 (seed data), the crew-view security fix, SCRUM-95, SCRUM-96, SCRUM-97 |

**About this log.** One row per significant use of AI in PA5. "Written by" says who produced the final text or code. Prompts are
summarised; the working language was Vietnamese.

## 1. Summary of AI use

| # | Date | Task | Purpose | Written by | Result |
|---|---|---|---|---|---|
| 1 | 12/12 | SCRUM-69 | Learn how Supabase migrations, seeds, local containers and RLS work, step by step | Explanations by AI; commands run by Huy | Local Supabase running with the PA3 schema and policies |
| 2 | 12–13/12 | Security fix | Understand and close a write hole in the views `worker_roster` and `attendance_sheet`, reported by the tool's automatic security review | `revoke` statement by Huy; comment and pull request text by AI | PR #21, migration `20261213000003_restrict_crew_views.sql` |
| 3 | 13/12 | SCRUM-69 | Seed data for TD-01–TD-05 and Seeds A–D | `00_accounts.sql`: mostly AI. `10_projects.sql`: Huy, reviewed by AI, then tidied by AI. `20_p3_demo_data.sql`, `variants/`, `load-variant.sh` and `README.md`: AI | PR #20 |
| 4 | 21/12 | SCRUM-95 | Fix the role label without a project (O-2) and the Gmail draft for existing accounts (O-5) | AI | One pull request per fix, plus one for the release notes |
| 5 | 21/12 | SCRUM-96 | Update the PA4C test cases after the C5 run | AI, from the decisions in the C5 summary | Updated `.docx` with revision notes |
| 6 | 21/12 | SCRUM-97 | This log and a draft of the slides on data design and access control | AI, from the repository and the earlier session records | This file; slides sent separately |

## 2. How the output was checked

| # | Check | Result |
|---|---|---|
| 1 | Opened Supabase Studio after `supabase start` / `db reset` | 11 tables and 5 views present |
| 2 | Queried `information_schema.role_table_grants` for the two views | `authenticated` no longer has INSERT, UPDATE or DELETE |
| 2, 3 | Ran the PA3 script `10_verify_design.sql` on the local database | 47/47 passed |
| 3 | Reset the database, then compared row counts and totals with the PA4 test data | 8 accounts, 3 projects, 4 crew memberships; P3 has 100 expenses, Materials = 412,500,000 VND, 600 attendance rows |
| 4 | ESLint, TypeScript, Vitest (4 new tests for the role label) | No errors; all tests passed |
| 4 | Built the web app before and after each fix and ran both in Chrome with a mocked Supabase | O-2 and O-5 reproduced before the fix and gone after it; a new account whose e-mail failed still gets the draft with its link |
| 5 | Compared the full document text before and after the edit | Only the requested lines, the contents entry and the revision notes changed |

## 3. Corrections made to AI output or found during the work

- `10_projects.sql`: the AI review found a misspelled schema name, a budget of 0 that breaks the `> 0` check, and a syntax error; Huy
  corrected them and reset the database again.
- The first commits of PR #20 and PR #21 had the wrong author. Huy noticed it on GitHub and had it corrected.
- SCRUM-95: the ticket suggested reading the role in `loadWorkspace` only. The store passed just the id and e-mail to that function, so
  the role would never have arrived; the store was changed as well.

## 4. Limits

- The SCRUM-95 checks used a mocked backend. The sign-up and invitation steps in the ticket still need a run on the deployed app.
- The AI had no access to the production database and changed nothing there.
