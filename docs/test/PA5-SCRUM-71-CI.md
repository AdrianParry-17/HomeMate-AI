# SCRUM-71 | Pull request checks

- **Frontend:** If no frontend is found, detection emits a notice and the frontend job is skipped. This is not evidence of a frontend pass. If a candidate is found but misconfigured, detection fails. When configured, the job runs npm ci, ESLint, build and Vitest, and uploads the coverage summary. Use a green run with the frontend job executed as the Jira acceptance evidence.
- **Database:** On each PR, the database job provisions a fresh PostgreSQL 16 service, applies the PA3 Auth shim and all Supabase migrations in filename order, and runs the 47 checks from docs/design/data/tests against that migrated schema. A SQL error or anything other than 47 PASS results fails the job. The shim is for the isolated CI database only. Never run it on Supabase.
- Playwright system tests belong to SCRUM-81 and are not part of this workflow.
