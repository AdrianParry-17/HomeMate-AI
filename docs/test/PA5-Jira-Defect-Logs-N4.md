# PA5 Jira Defect & Test Execution Logs — Scope N4 (`TC-ACC`, `TC-F01`, `TC-F03`)

Aligned with [T08-PA4.docx](../../pa/PA4/T08-PA4.docx) (Section 2.6 Entry/Exit Criteria, Section 2.7 Defect Management, Section 4.1 Test Cases) and [PA5-Test-Execution-Summary-Tri.md](PA5-Test-Execution-Summary-Tri.md).

> **Scope note:** The Jira defect logs below are derived from **static code inspection + Vitest unit tests** on `main` (`926f4b1` + F01 updates). Live browser/Supabase execution against seeded accounts has not yet been run (`Blocked` by environment setup `ENV-01`), so no live-run `Pass`/`Fail` result is fabricated here.

---

## 1. Jira Defect & Blocker Logs (PA4 Section 2.7 Format)

> PA4 Severity scale: **Critical (`S1`)** · **High (`S2`)** · **Medium (`S3`)** · **Low (`S4`)**.  
> PA4 Defect workflow: `Open` → Developer records fixed build & moves to `Ready for Retest` → Tester retests failed + related cases, attaches masked evidence → `Closed` (or reopens).

### Defect 1 (`SCRUM-89`) — `[BUG][High / S2] Missing invite-crew Edge Function blocks Crew Leader invitation flow (TC-ACC-05)`

| Jira Field | Value |
|---|---|
| **Jira Key** | [SCRUM-89](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-89) |
| **Summary** | `[BUG][High] Missing invite-crew Edge Function blocks Crew Leader invitation flow (TC-ACC-05)` |
| **Issue Type** | Bug |
| **Severity / Priority** | **High (`S2`)** |
| **Test Case ID** | `TC-ACC-05` (`UC-02`, `FR-04`, `BR-03`) |
| **Build** | `main` (`926f4b1` + F01 updates) |
| **Role** | Household Owner (`owner1@test.local`) |
| **Test Data** | Project `P1`, invitee `newcrew@test.local`, permissions `can_record_attendance = true`, `can_update_assigned_stages = true`, stage `S3` |
| **Status** | `To Do (Open)` |
| **Assignee** | Developer (Backend / Edge Functions) |

- **Steps to Reproduce:**
  1. Sign in as `owner1@test.local` and select `P1`.
  2. Open **Crew Leaders & Permissions** ([InviteCrewModal.tsx](../../src/homemate-ai-frontend/src/components/modals/InviteCrewModal.tsx)).
  3. Enter `newcrew@test.local`, toggle both permissions on, select `S3`, and click **+ Send Invitation**.
- **Expected Result:**
  - Backend creates/looks up the invitee account, inserts `project_members` (`status = 'invited'`) + `stage_assignments`, and triggers the Supabase invitation email (arriving in Mailpit).
- **Actual Result & Evidence (Code Inspection):**
  - `inviteCrewLeader` in [useAppStore.tsx (L654–L669)](../../src/homemate-ai-frontend/src/store/useAppStore.tsx#L654-L669) invokes `supabase.functions.invoke("invite-crew", ...)`.
  - [src/supabase/functions/](../../src/supabase/functions/) only contains `ask-assistant`, `generate-stage-plan`, and `_shared`—**`invite-crew` does not exist**. Calls fail with `"Could not send the invitation. The invite-crew service may not be deployed yet."`.
  - Additionally, [InviteCrewModal.tsx (L99)](../../src/homemate-ai-frontend/src/components/modals/InviteCrewModal.tsx#L99) opens a `mail.google.com` compose tab instead of relying solely on the Supabase invite link flow.

---

### Defect 2 (`SCRUM-90`) — `[BUG][High / S2] Password reset flow ignores recovery link PASSWORD_RECOVERY event and displays unused New Password field (TC-ACC-03)`

| Jira Field | Value |
|---|---|
| **Jira Key** | [SCRUM-90](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-90) |
| **Summary** | `[BUG][High] Password reset flow ignores PASSWORD_RECOVERY event and displays unused New Password input (TC-ACC-03)` |
| **Issue Type** | Bug |
| **Severity / Priority** | **High (`S2`)** |
| **Test Case ID** | `TC-ACC-03` (`UC-01 A1`, `FR-02`) |
| **Build** | `main` (`926f4b1` + F01 updates) |
| **Role** | Household Owner (`owner2@test.local`) |
| **Test Data** | Email `owner2@test.local`, new password `New@12345` |
| **Status** | `To Do (Open)` |
| **Assignee** | Developer (Frontend / Auth) |

- **Steps to Reproduce:**
  1. On `SCR-01` ([login.tsx](../../src/homemate-ai-frontend/app/(auth)/login.tsx)), click **Forgot Password?**.
  2. Observe the form fields and submit `owner2@test.local`.
  3. Open the reset link from the test mailbox.
- **Expected Result:**
  - Steps 1–2 ask only for the registered email and send the reset link.
  - Steps 3–4 open a form to enter the new password twice and update it via `supabase.auth.updateUser({ password })`.
- **Actual Result & Evidence (Code Inspection):**
  - [login.tsx (L105–L115, L356–L371)](../../src/homemate-ai-frontend/app/(auth)/login.tsx#L105-L115) renders a `NEW PASSWORD` input during `"forgot"` mode, passes `newPassword` to `resetPassword`, then copies it into the login `password` state and switches back to `"signin"`.
  - `resetPassword` in [useAppStore.tsx (L475–L495)](../../src/homemate-ai-frontend/src/store/useAppStore.tsx#L475-L495) ignores `_newPassword` and only calls `supabase.auth.resetPasswordForEmail`.
  - `onAuthStateChange` ([useAppStore.tsx L245–L265](../../src/homemate-ai-frontend/src/store/useAppStore.tsx#L245-L265)) has no handler for `PASSWORD_RECOVERY` and no UI to enter and confirm a new password after opening the email link.

---

### Defect 3 (`SCRUM-91`) — `[BUG][High / S2] SCR-05 Worker Attendance & Wage screen is a placeholder, blocking TC-F03-01..10`

| Jira Field | Value |
|---|---|
| **Jira Key** | [SCRUM-91](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-91) |
| **Summary** | `[BUG][High] SCR-05 Worker Attendance screen is a placeholder, blocking all TC-F03-01..10 cases` |
| **Issue Type** | Bug |
| **Severity / Priority** | **High (`S2`)** |
| **Test Case ID** | `TC-F03-01`–`TC-F03-10` (`UC-08`, `UC-09`, `FR-17`–`FR-20`, `BR-09`–`BR-11`, `AC-07`, `AC-08`) |
| **Build** | `main` (`926f4b1` + F01 updates) |
| **Role** | Household Owner (`owner1@test.local`) & Crew Leader (`crew1@test.local`, `crew2@test.local`) |
| **Test Data** | `Seed D` (`W1`–`W4`), `TD-03`, `TD-04` |
| **Status** | `To Do (Open)` |
| **Assignee** | Developer (Frontend) |

- **Steps to Reproduce:**
  1. Sign in as `owner1@test.local` or `crew2@test.local` with `P1` selected.
  2. Navigate to **Worker Attendance** (`/(app)/attendance`).
- **Expected Result:**
  - Owners can manage worker profiles (`FR-17`, `FR-18`), record/edit attendance for `<= T` (`FR-19`), and view period wage summaries from `v_attendance_wages` (`FR-20`, `AC-07`).
  - Crew Leaders with attendance permission can call `upsert_attendance` without seeing phone numbers, agreed rates, or wages (`AC-08`).
- **Actual Result & Evidence (Code Inspection):**
  - [attendance.tsx (L1–L18)](../../src/homemate-ai-frontend/app/(app)/attendance.tsx#L1-L18) is an 18-line placeholder showing only `"Worker Attendance"` and `"Project: ..."`.
  - [useAppStore.tsx](../../src/homemate-ai-frontend/src/store/useAppStore.tsx) and [projectRepository.ts](../../src/homemate-ai-frontend/src/services/projectRepository.ts) do not query `workers`, `worker_roster`, `attendance_records`, `attendance_sheet`, or `v_attendance_wages`, nor invoke `upsert_attendance`. (Backend schema, triggers, views, and RPCs already exist in PA3 migrations).

---

### Defect 4 (`SCRUM-92`) — `[BUG][Medium / S3] Existing Crew Leader assigned stages cannot be edited and Decline invitation only hides locally`

| Jira Field | Value |
|---|---|
| **Jira Key** | [SCRUM-92](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-92) |
| **Summary** | `[BUG][Medium] Existing member assignedStageIds cannot be edited in InviteCrewModal and Decline only hides locally` |
| **Issue Type** | Bug |
| **Severity / Priority** | **Medium (`S3`)** |
| **Test Case ID** | `TC-ACC-05`, `TC-ACC-06` (`UC-02`, `FR-04`) |
| **Build** | `main` (`926f4b1` + F01 updates) |
| **Role** | Household Owner (`owner1@test.local`) / Invited Crew Leader |
| **Test Data** | Project `P1` with `Seed B` (`S1`–`S5`), existing active member `crew1` |
| **Status** | `To Do (Open)` |
| **Assignee** | Developer (Frontend / DB) |
| **Target Due Date** | Before PA5 final sign-off (requires PM acceptance if deferred) |

- **Steps to Reproduce:**
  1. Open **Crew Leaders & Permissions** ([InviteCrewModal.tsx](../../src/homemate-ai-frontend/src/components/modals/InviteCrewModal.tsx)) on `P1`.
  2. Attempt to change `assignedStageIds` for an existing member (e.g., assign `S3` or toggle `Stages: ON` for `crew2`).
  3. Or sign in as an invited crew leader and click **Decline** on the banner in [AppShell.tsx](../../src/homemate-ai-frontend/src/components/layout/AppShell.tsx).
- **Expected Result:**
  - Owner can select/update `assignedStageIds` for an existing member (workaround: revoke & re-invite, once `invite-crew` is fixed).
  - Declining an invitation persists across page reloads.
- **Actual Result & Evidence (Code Inspection):**
  - [InviteCrewModal.tsx (L357–L384)](../../src/homemate-ai-frontend/src/components/modals/InviteCrewModal.tsx#L357-L384) toggles `canUpdateAssignedStages` while passing unchanged `member.assignedStageIds`, with no stage selector UI per existing member.
  - `declineInvitation` in [useAppStore.tsx (L682–L689)](../../src/homemate-ai-frontend/src/store/useAppStore.tsx#L682-L689) only stores `membershipId` in in-memory `dismissedInvitationIds`, so reloading shows the banner again.

---

### Blocker Task 5 (`SCRUM-93`) — `[TASK][High / S2] Live Supabase environment, seed variants, and Playwright E2E setup required for N4 execution`

| Jira Field | Value |
|---|---|
| **Jira Key** | [SCRUM-93](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-93) |
| **Summary** | `[TASK][High] Provision live Supabase seed environment & Playwright E2E for TC-ACC, TC-F01, TC-F03 (ENV-01 / SCRUM-81)` |
| **Issue Type** | Task / Blocker |
| **Severity / Priority** | **High (`S2`)** (Links to `ENV-01` in [PA5-Test-Execution-Summary-Tri.md](PA5-Test-Execution-Summary-Tri.md)) |
| **Test Case ID** | `TC-ACC-01`–`08`, `TC-F01-01`–`09`, `TC-F03-01`–`10` |
| **Build** | `main` (`926f4b1` + F01 updates) |
| **Role** | QA (`Võ Thúc Trí` & `Nguyễn Phạm Minh Ngọc`) |
| **Test Data** | Baseline seeds + variants `seed_b`, `seed_c`, `seed_d` |
| **Status** | `To Do (Open)` |

- **Verified Baseline Checks:**
  - Vitest unit tests: **11/11 Pass** (`budgetMetrics.test.ts`: 8 tests covering `TC-F01-01`–`09` rules; `permissions.test.ts`: 3 tests covering `TC-ACC-06` R1–R7).
  - `tsc --noEmit`: **0 errors**. `expo lint`: **0 errors**. `expo export --platform web`: **Exported `dist`**.
- **Remaining Blocker Conditions to Close:**
  1. Create `src/homemate-ai-frontend/.env` pointing to local/staging Supabase (`supabase start && supabase db reset`).
  2. Load `seed_b`, `seed_c`, `seed_d` for P1 test runs.
  3. Add `@playwright/test` to [package.json](../../src/homemate-ai-frontend/package.json) per [PA5-SCRUM-81-Playwright-cases.md](PA5-SCRUM-81-Playwright-cases.md) and record live `Pass`/`Fail` evidence.

---

## 2. Test Execution Matrix for N4 (PA4 Section 2.6 Statuses: `Pass` / `Fail` / `Blocked` / `Not Run`)

| Scope | Test Case ID | Status (Live E2E) | Automated / Unit Check | Defect / Blocker Ref |
|---|---|---|---|---|
| **Access (`C1`)** | `TC-ACC-01`, `02`, `04`, `07`, `08` | `Blocked` | Not unit-tested (Auth/DB) | `ENV-01` ([SCRUM-93](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-93)) |
| **Access (`C1`)** | `TC-ACC-03` | `Blocked` | Code gap verified | [SCRUM-90](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-90) (`High / S2`) |
| **Access (`C1`)** | `TC-ACC-05` | `Blocked` | Code gap verified | [SCRUM-89](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-89) (`High / S2`), [SCRUM-92](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-92) (`Medium / S3`) |
| **Access (`C1`)** | `TC-ACC-06` | `Blocked` | Logic `Pass` (`permissions.test.ts` 3/3) | `ENV-01` ([SCRUM-93](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-93), live RLS probe needed) |
| **Budget & Expense (`C2`, `F01`)** | `TC-F01-01`–`TC-F01-09` | `Blocked` | Logic `Pass` (`budgetMetrics.test.ts` 8/8) | `ENV-01` ([SCRUM-93](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-93), live UI + DB views needed) |
| **Workforce (`C3`, `F03`)** | `TC-F03-01`–`TC-F03-10` | `Blocked` | Not implemented | [SCRUM-91](https://clc-team-dj4m9b5b.atlassian.net/browse/SCRUM-91) (`High / S2`) |
