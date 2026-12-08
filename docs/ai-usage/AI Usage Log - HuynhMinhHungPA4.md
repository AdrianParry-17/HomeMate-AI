# HomeMate AI — PA4 AI Usage Log (Huỳnh Minh Hùng)

| Field | Value |
|---|---|
| Project | HomeMate AI — Team T08 "Không mười điểm thì bị cười" |
| Member | Huỳnh Minh Hùng (24127385) — Team Lead / PM |
| AI tool | Claude Code (Anthropic), desktop app |
| Period | 30/11/2026 16:09 – 06/12/2026 18:38 (UTC+7) |
| Scope | PA4 tasks C4, C5 and C6: analysis of how to design the test cases for stage planning, the AI assistant and the non-functional requirements; drafting the test cases; producing the Markdown and Word versions |

**About this log.** It was generated from the exported session transcript and contains only the part of the session about PA4 tasks C4–C6.
The user's messages and the assistant's replies are verbatim and in order. Each tool action the assistant took (reading files, running
commands, Jira calls, publishing review pages) is listed as a one-line note under "Actions"; raw tool outputs and the assistant's hidden
reasoning are omitted, as they contain repository data and personal details. The analysis and the draft test cases were reviewed by
Huỳnh Minh Hùng before the test case document was produced.

---

## Turn 1 — User (30/11/2026 16:09)

> Change M2 and M3 to M1 and M2 for consistency. Then do the analyze and wrote me a report  on C4, C5 and C6 as an Artifact, and I'm STRICTLY FORBIDDEN you to do any commit or push unless I said so.
>
> Planning test case and other stuff, it's still can be frame as a "problem", do analysis, in great details, assuming the reader don't know for the goddamn sure. Do problem analysis, and you can give some suggestion. You can follow common practices, but don't think I forced you to strictly following it.
>
> How do we even designing test cases for stage, AI assistant, and NFR's,... that's why this is a problem. So treat like one, do details analysis, and explain each step, your explaination will only used for my decision and analysis, so make it an artifact instead of an actual file if you can.

<details><summary>Actions (2)</summary>

- `editJiraIssue` — SCRUM-62
- `editJiraIssue` — SCRUM-63

</details>

**Claude:**

Renamed. Now gathering the PA2/PA3 sources for stage planning, the AI assistant and the NFRs.

<details><summary>Actions (5)</summary>

- `Bash`
- `Bash`
- `Bash`
- `Bash`
- `Bash`

</details>

**Claude:**

Sources collected. Next I'll check how the artifact should be set up, then write the analysis.

<details><summary>Actions (1)</summary>

- `Artifact`

</details>

**Claude:**

Writing the analysis page now.

<details><summary>Actions (3)</summary>

- `Write` — c4-c6-analysis.html
- `Bash`
- `Artifact` — Problem analysis for designing the PA4 test cases for stage planning (C4), the AI assistant (C5) and the NFRs (C6), with proposed cases and open decisions.

</details>

**Claude:**

I renamed the two tasks: SCRUM-62 is now **[PA4-M1]** and SCRUM-63 is **[PA4-M2]**. The C4–C6 analysis is here: https://claude.ai/artifact/HBwPRfrexYpyJApdckyxFK. Nothing was committed or pushed.

It proposes about 34 test cases: 12 for stage planning, 12 for the AI assistant and 10 for the NFRs. These six decisions are yours before anyone writes cases:

1. **Test case ID scheme.** Trí's specs use `TC-F01-01`, but PA3 uses `TC-13` and `NFR-T01`. I suggest `TC-F02-xx`, `TC-F04-xx` and `TC-NFR-xx`. Huy and Ngọc need this before they start.
2. **Mock AI or real Gemini.** Real Gemini answers change every run, so those cases aren't repeatable. I suggest the mock for everything that checks our code, and real Gemini, run 3 times, only for the 3 cases that judge the AI's answers.
3. **Seeing what's sent to the AI.** The privacy cases have to check the exact text sent to Gemini, and nothing in the PA3 design records it. This has to go into the test plan as a requirement for the PA5 developers.
4. **Who covers NFR-03 (access control).** It's already covered by Huy's C1–C3 and the 47 SQL checks from PA3, so C6 should point to those instead of adding more.
5. **Stage-plan input limits.** PA2 never says what values are valid for the stage-plan inputs (floors, area, start date). Quân needs to set them in B1, or the test plan has to record them as untested.
6. **NFR-01 pass rule.** PA2 only says "3 runs". I suggest all 3 runs must be at or under 5 s, after one warm-up load.

Quân's test design (B1–B3) was due 29/11 and is still To Do. The page includes the partitions and tables your cases need, so you aren't blocked on him.

The artifact is private. Huy and Ngọc can't open the link until you share it from the page's Share menu.

## Turn 2 — User (05/12/2026 20:51)

> Okay, do the test case for me, tks you. Oh, as artifiact, don't commit or wrote anything, i need to review.

<details><summary>Actions (5)</summary>

- `Write` — tc_data.py
- `Write` — build_tc.py
- `Write` — tc.css
- `Bash`
- `Artifact` — Draft PA4 test cases for stage planning (C4), the AI assistant (C5) and the NFRs (C6), with seed data, mock setup and traceability, for review.

</details>

**Claude:**

The draft test cases are ready for review: https://claude.ai/artifact/L7YFUxqUEDRJTE5QfbKhQd. Nothing was committed or written to the repo or Jira.

It has 34 cases:
- **12 for stage planning (C4):** `TC-F02-01` to `12`
- **12 for the AI assistant (C5):** `TC-F04-01` to `12`
- **10 for the NFRs (C6):** `TC-NFR-01` to `10`

Each case has its preconditions, test data, and numbered steps, each with an expected result. A shared setup section defines the test accounts, the projects, two versions of the starting stage data (empty, or with 5 saved stages) and how the mock AI behaves. At the end, a table maps each requirement to its test cases, for Ngọc's matrix.

You never answered the six decisions from the analysis page, so I used my suggestions. They're listed at the top of the page for you to confirm, and these are the ones that change the cases most:
- **IDs** use the `TC-F02-xx`, `TC-F04-xx` and `TC-NFR-xx` scheme.
- **Mock AI:** all cases use it except `TC-F04-10` to `12`, which use real Gemini, 3 runs each.
- **Recorded prompt:** the mock keeps the last prompt it received, which `TC-F04-02` to `05` need.
- **Disclaimer:** I used the exact text shown on screen SCR-06.

The page is private until you share it.

## Turn 3 — User (05/12/2026 21:28)

> Okay, seem valid, write test case matching in a markdown file, don't add or commit or do anything with git yet.

<details><summary>Actions (4)</summary>

- `Bash`
- `Write` — build_md.py
- `Bash`
- `Bash`

</details>

**Claude:**

I've written the 34 test cases to [T08-PA4-test-cases-C4-C6.md](PA4/T08-PA4-test-cases-C4-C6.md), with the same content as the artifact you reviewed. Git wasn't touched: the file isn't in the repo, and nothing was staged or committed.

If you want to keep this work, I can move this session to a folder you choose.

## Turn 4 — User (06/12/2026 17:59)

> Okay now write to a docx and commit to terminal, I check them all, it's... should be fine.
>
> For AI chatlog, put only those related to this chat into it (I think it only 2-4 messages, maybe more idk).

<details><summary>Actions (6)</summary>

- `Bash`
- `Bash`
- `Bash`
- `Write` — build_tc_docx.py
- `PowerShell`
- `Bash`

</details>

**Claude:**

The test case docx is built (24 pages). Now checking its layout before writing the chat log.

<details><summary>Actions (8)</summary>

- `Read` — pg-01.png
- `Read` — pg-06.png
- `Read` — pg-08.png
- `Bash`
- `Bash`
- `Bash`
- `Bash`
- `Read` — AI Usage Log - HuynhMinhHungPA4.md

</details>

**Claude:**

Writing the chat log. Fixing how file paths show in it, then committing.

<details><summary>Actions (10)</summary>

- `Bash`
- `Read` — pa4_transcript_to_md.py
- `Edit` — pa4_transcript_to_md.py
- `Bash`
- `Bash`
- `Bash`
- `Bash`
- `Bash`
- `Bash`
- `Bash`

</details>

**Claude:**

Committed. Rebuilding the review artifact so it matches the committed version.

<details><summary>Actions (2)</summary>

- `Bash`
- `Artifact` — https://claude.ai/artifact/L7YFUxqUEDRJTE5QfbKhQd

</details>

**Claude:**

Both files are committed on a new local branch, `pa4-minhhung`, made from `main`. There are 2 commits under your account, with no Claude in them, and nothing is pushed.

- **Test cases:** `docs/test/HomeMate_T08_PA4C_Test_Cases_F02_F04_NFR.docx`. It's in the PA2 style (cover, table of contents), 24 pages, all 34 cases, and named like Trí's `HomeMate_T08_PA4A_Test_Plan.docx`.
- **AI usage log:** `docs/ai-usage/AI Usage Log - HuynhMinhHungPA4.md`. It contains only the 4 messages about C4–C6, from "Change M2 and M3…" to this one, and stops before this reply.

There's one mismatch you need to decide on. When you edited one of your earlier messages, the version you replaced had already done two things:
- **It renamed the test projects to match Trí's test data set TD-01**, where Owner B owns P2. In that version, Owner A's demo project is P3 and Owner B's is P2.
- **It republished the review page with that change.**

Your edit undid the rename in my files, so the Markdown and the committed docx use the original names: Owner A's demo project is P2 and Owner B's is P4. The review page still shows the renamed version. Matching Trí's TD-01 avoids a conflict when the PA4 sections are combined in M1. Since nothing is pushed, either choice is a quick fix.

## Turn 5 — User (06/12/2026 18:37)

> Match Trí's TD-01

<details><summary>Actions (1)</summary>

- `Bash`

</details>

**Claude:**

The review page already matches TD-01 exactly. Rebuilding the Markdown and docx from the same data.

<details><summary>Actions (1)</summary>

- `PowerShell`

</details>

**Claude:**

Docx and Markdown rebuilt with TD-01 (24 pages). Now refreshing the AI log and redoing the two local commits.

<details><summary>Actions (1)</summary>

- `Bash`

</details>

