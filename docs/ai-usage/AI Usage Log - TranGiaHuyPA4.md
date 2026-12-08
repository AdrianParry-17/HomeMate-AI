# HomeMate AI — PA4 AI Usage Log (Trần Gia Huy)

| Field | Value |
|---|---|
| Project | HomeMate AI — Team T08 "Không mười điểm thì bị cười" |
| Member | Trần Gia Huy — Developer |
| AI tool | Claude (Anthropic), claude.ai |
| Date | 08/12/2026 (UTC+7) |
| Scope | PA4 tasks C1, C2 and C3 (SCRUM-53, SCRUM-54, SCRUM-55): test cases for sign-in and project access, budget and expenses (F01), workers and attendance (F03) |
| Output | `docs/test/HomeMate_T08_PA4C_Test_Cases_Access_F01_F03.docx` (27 test cases, traceability table, open items) |

**About this log.** It covers only this PA4 session. The user's messages are verbatim. The assistant's work is summarised as a list of
actions; raw tool outputs are omitted because they contain repository data and personal details.

---

## Turn 1 — User (08/12/2026 18:02)

> hôm nay, tôi muốn bạn cùng tôi thiết kế và viết tài liệu cho PA4 - Test plan & test cases. tôi có đính kèm ở PA4. đây là link jira của nhóm: https://docs.google.com/document/d/1jfJ_CmWJWCGB37cxOFF0pchRTlWjrmAo/edit?usp=sharing&ouid=103803438510021818093&rtpof=true&sd=true. hãy check các task được giao cho Trần Gia Huy và lên kế hoạch thực hiện, viết tài liệu và dựa trên các PA trước đó của nhóm trên github: https://github.com/AdrianParry-17/HomeMate-AI. lưu ý: không over-engineering và trình bày rõ ràng, dễ hiểu, giọng văn tự nhiên

**What the AI did**

- Read the PA4 template (the first link turned out to be a copy of it, not the Jira board), the T08-PA2 requirements (FR-01–FR-20, BR-01–BR-11, AC-01–AC-08), the PA3-C schema and RLS policies, Trí's test plan (PA4-A), Quân's test design (PA4-B, tables 3.2.1 and 3.2.2) and Hùng's C4–C6 test cases from the repository.
- Proposed a plan: reuse Hùng's test accounts and seed data, reuse Quân's partitions and decision tables, use the per-feature ID scheme (TC-ACC-xx, TC-F01-xx, TC-F03-xx), and skip VND rounding cases already covered by TC-NFR-07/08.
- Drafted 27 test cases (8 access, 9 budget/expense, 10 worker/attendance) with preconditions, test data, steps and expected results, plus a traceability table that maps each requirement to the new IDs and to the old TC-01–TC-23 list.

## Turn 2 — User (08/12/2026 18:09)

> https://clc-team-dj4m9b5b.atlassian.net/jira/software/projects/SCRUM/boards/1?filter=&groupBy=none. đây mới là link jira của nhóm. hãy làm lại

**What the AI did**

- Read the team board and confirmed the assigned tasks: SCRUM-53 [PA4-C1] sign-in and project access, SCRUM-54 [PA4-C2] budget and expenses (F01), SCRUM-55 [PA4-C3] workers and attendance (F03). They matched the plan, so the content was kept.
- Built the .docx with the same cover, header and styles as Hùng's C4–C6 document, rendered it and checked the layout and page numbers.
- Listed four open items for the team: old vs new test case IDs, 0-hour hourly attendance (TD-04 vs the PA3 schema), allocation above the total budget (warning vs block), and the new test accounts.

## Turn 3 — User (08/12/2026 18:13)

> dựa vào hướng dẫn này, cũng như lịch sử PR trước đó của tôi, hãy tạo PR để đưa bài làm của tôi lên trên github

**What the AI did**

- Wrote this log and prepared the branch `pa4-giahuy` and the pull request.

---

## How the output was verified and changed

The AI re-calculated every expected amount (line totals, dashboard totals, the 85% / 100% thresholds, rate-snapshot wages and the AC-07 total of 2,250,000 VND) and checked each expected result against the PA3 schema, RLS policies and RPCs.

[Huy: ghi lại những gì bạn đã tự kiểm tra và chỉnh sửa trước khi nộp.]
