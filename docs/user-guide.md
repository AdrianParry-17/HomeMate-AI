# HomeMate AI — User Guide

This guide explains how **Household Owners** and **Crew Leaders** use HomeMate AI to manage residential construction projects.

---

## 1. Accounts & Sign-In (`SCR-01`)

1. Open the app to reach the **Sign In / Sign Up** screen.
2. **Create an account (Sign Up):**
   - Select **Household Owner** or **Crew Leader**.
   - Enter your **Full Name**, **Email**, and a **Password** (minimum 8 characters), then select **CREATE ACCOUNT**.
   - Open the verification link sent to your email (in local development, check Mailpit at `http://127.0.0.1:54324`).
3. **Sign In:** Enter your registered email and password and click **LOG IN**.
4. **Forgot Password:** Click **Forgot Password?**, enter your email address, and open the reset link from your inbox to set a new password.
5. **Sign Out:** Click **Sign Out** at the bottom of the workspace sidebar.

---

## 2. Managing Projects & Crew Access (Household Owner)

- **Create a Project:** Click the project switcher in the top bar and select **+ Create Project** (or use the empty-state button). Enter project name, type (`New Build` or `Renovation`), optional floors/area, start date (`YYYY-MM-DD`), and initial planned budget in whole VND.
  - *Rule:* Each Household Owner can have up to **2 active projects** at a time. Mark an older project as completed or delete it before creating a third active project.
- **Invite Crew Leaders:** Click **Invite Crew Leader** in the sidebar, enter the invitee's email, and independently toggle:
  - **Record Worker Attendance**
  - **Update Assigned Stages** (select one or more construction stages)
  - Click **Send Invitation**. HomeMate AI emails the invitation when it can. If the email cannot be sent, a Gmail draft opens with an invitation link for you to send; if the person already has an account, they simply sign in.
- **Crew Leader Acceptance:** When an invited Crew Leader signs in, an invitation banner appears at the top of the workspace with **Accept Invitation** and **Decline** buttons.
- **Change Permissions:** In **Crew Leaders & Permissions**, tap a crew leader's permission buttons to switch attendance or stage updates on or off, and tap stage names to change which stages they may update.
- **Revoke Access:** In **Crew Leaders & Permissions**, revoke a crew leader to remove their access; invite them again to restore it.

---

## 3. Overview Dashboard (`SCR-02`)

### Household Owner View
- **KPI Summary Cards:** Displays **Planned Budget**, **Total Allocated**, **Actual Spent**, **Remaining Balance**, and **Budget Alert Status**.
- **Category Spending & Thresholds:** Each budget category displays spent vs. planned VND, percentage used, a color-coded progress bar, and a text badge:
  - **Normal** (`< 85%`)
  - **Warning** (`85% – 99.9%`)
  - **Reached/Overrun** (`>= 100%`, or any spending on a `0 VND` category)
- **Construction & Crew Summary:** Displays completed vs. total stages, the current in-progress stage, and active/pending Crew Leaders.
- **Recent Expenses:** Shows the 5 most recent expense entries with a shortcut to **Expense Tracker**.

### Crew Leader View
- Crew Leaders only see the project name, their role, and shortcuts to tabs they have permission to access (**Construction Schedule** and/or **Worker Attendance**). All budgets, expenses, and AI features are hidden and blocked at the database level.

---

## 4. Budget & Expense Tracker (`SCR-03`, Household Owner Only)

### Setting Up Budget & Categories
1. Open **Expense Tracker** from the sidebar.
2. If your project does not have a budget yet, the **Budget & Category Setup** panel opens automatically (or click **Budget & Categories** to toggle it).
3. Enter the **Total Planned Budget (VND)** (whole positive integer `> 0`) and planned amounts (`>= 0` whole VND) for the default categories (`Rough Construction`, `Finishing`, `Labour`, `Contingency`).
4. Click **Save Budget & Categories**.
   - If the sum of category allocations exceeds the total planned budget, HomeMate AI keeps your values so you can reconcile them and displays a **Warning** banner showing the over-allocated amount.
5. **Add, Rename, or Delete Categories:**
   - Click **Add Category** to add a custom category with a unique name.
   - Click **Rename** beside any category to update its name (duplicate names within the same project are rejected).
   - Click the trash icon to delete a category that has no recorded expenses.

### Recording, Editing, and Deleting Expenses
1. Click **+ Add Expense**.
2. Fill in the required fields:
   - **Item Name** (1–200 characters)
   - **Category** (select one category)
   - **Quantity** (`> 0`, up to 3 decimal places, e.g., `50` or `0.001`)
   - **Unit** (e.g., `bao`, `kg`, `m³`)
   - **Unit Price (VND)** (whole integer `> 0`)
   - **Transaction Date** (`YYYY-MM-DD` or `DD/MM/YYYY`)
   - **Construction Stage** and **Note** are optional.
3. Verify the live **Computed Line Total** (`round(Quantity × Unit Price)`) and click **Save Expense**.
4. **Edit / Delete:** On any expense card in **Expense History**, click **Edit** to update fields or **Delete** (followed by **Confirm Delete** or **Cancel**).

### Filtering Expense History
- Filter by **keyword** (item name, unit, or note), **Category**, **Construction Stage** (including `Unassigned`), and **From Date / To Date** (inclusive).
- Filtering updates the visible list and filtered subtotal without changing the project's overall KPI totals. Click **Clear Filters** to reset.

---

## 5. Construction Schedule (`SCR-04`)

- **Owner Actions:**
  - Click **AI Stage Plan** to generate an editable draft schedule from project parameters. Edit, add, remove, or reorder draft stages before clicking **Confirm & Save** (nothing is saved until confirmed).
  - Click **Add New Stage** to create a stage manually (`Not Started` by default), **Edit** to change names or dates, arrow buttons to reorder, or trash icon to delete.
- **Progress Updates (Owner & Assigned Crew Leaders):**
  - Click **Update Progress** on a stage card to transition status (`Not Started` → `In Progress` → `Completed`; only Owners can reopen `Completed` → `In Progress`), enter actual dates, and save progress notes.

---

## 6. Worker Attendance (`SCR-05`)

- **Workers tab (Owner):** add and edit worker profiles (trade, daily or hourly rate, optional 10-digit Vietnamese phone number) and deactivate workers who leave; their past attendance is kept. A rate change applies only to attendance recorded afterwards.
- **Daily attendance tab (Owner and Crew Leaders with Record Worker Attendance):** pick today or a past date, choose `Full day`, `Half day` or `Absent` (daily workers) or enter hours from 0.01 to 24 (hourly workers), then click **Save attendance**. **Mark all full day** fills every daily worker. Future dates are blocked, and saving again for the same date corrects the record.
- **Wages tab (Owner):** choose a period and click **Show** to see estimated wages per worker and for the project, calculated with the rate saved on each record.
- Crew Leaders never see worker phone numbers, wage rates, or wage totals.

---

## 7. AI Construction Assistant (`SCR-06`, Household Owner Only)

1. Open **AI Assistant** from the sidebar.
2. Review the **Project Snapshot** panel showing the PII-free project context (budget, stage progress, missing records). Worker names and phone numbers are never sent to the AI.
3. Type a question or click a **Suggested Prompt**, then click **Send**.
4. If the AI service times out (20s limit) or is unavailable, use the **Retry** banner. Always review the persistent safety disclaimer and verify structural or legal decisions with a licensed engineer.
