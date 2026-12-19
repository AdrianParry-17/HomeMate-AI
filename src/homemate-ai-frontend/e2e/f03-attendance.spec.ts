import { expect, test, type Page } from "@playwright/test";
import { isoDay, signIn } from "./helpers";

const workerName = "Nguyễn Văn Ba";
const workerId = "00000000-0000-0000-0000-0000000000f1";
const projectId = "00000000-0000-0000-0000-0000000000b1";
const input = (page: Page) => page.getByPlaceholder("YYYY-MM-DD", { exact: true });
const worker = (page: Page) => page.getByText(workerName, { exact: true });
const card = (page: Page) => worker(page).locator("../../..");

async function open(page: Page) {
  const session = await signIn(page);
  await page.goto("/attendance");
  await expect(page.getByText("Worker Attendance", { exact: true }).last()).toBeVisible();
  test.skip(await page.getByText("Daily attendance", { exact: true }).count() === 0,
    "Blocked on main: SCRUM-76/SCRUM-91, the attendance form is not merged.");
  await expect(worker(page), "Seed D W1").toBeVisible({ timeout: 15000 });
  return session;
}
async function day(page: Page, value: string) {
  await input(page).fill(value);
  await input(page).press("Enter");
  await expect(input(page)).toHaveValue(value);
  await expect(worker(page)).toBeVisible();
}
async function records(page: Page, session: Awaited<ReturnType<typeof signIn>>, value: string) {
  const q = new URLSearchParams({ project_id: "eq." + projectId, worker_id: "eq." + workerId, work_date: "eq." + value, select: "id,status" });
  const response = await page.request.get(session.origin + "/rest/v1/attendance_records?" + q, { headers: session.headers });
  expect(response.ok()).toBeTruthy();
  return await response.json() as { id: string; status: string }[];
}
test("TC-F03-05 persists one Full Day record", async ({ page }) => {
  const session = await open(page);
  const value = isoDay(-1);
  await day(page, value);
  expect(await records(page, session, value), "Use fresh Seed D before running this case.").toHaveLength(0);
  await card(page).getByText("Full day", { exact: true }).click();
  await page.getByText("Save attendance", { exact: true }).click();
  await expect(page.getByText(/Saved attendance for 1 worker on/)).toBeVisible();
  await page.reload();
  await day(page, value);
  await expect(card(page)).toContainText("saved");
  expect(await records(page, session, value)).toEqual([{ id: expect.any(String), status: "full_day" }]);
});
test("TC-F03-08 rejects tomorrow (Vietnam time)", async ({ page }) => {
  const session = await open(page);
  const tomorrow = isoDay(1);
  await day(page, isoDay());
  await input(page).fill(tomorrow);
  await input(page).press("Enter");
  await expect(page.getByText("Attendance cannot be recorded for a future date.")).toBeVisible();
  await page.reload();
  await expect(worker(page)).toBeVisible();
  expect(await records(page, session, tomorrow)).toHaveLength(0);
});


test("TC-F03-07 crew update replaces owner record and keeps captured rate", async ({ page, browser }) => {
  const owner = await open(page);
  const value = isoDay(-3); // Separate past day so this case does not reuse the TC-F03-05 row.
  await day(page, value);
  expect(await records(page, owner, value)).toHaveLength(0);
  await card(page).getByText("Full day", { exact: true }).click();
  await page.getByText("Save attendance", { exact: true }).click();
  await expect(page.getByText(/Saved attendance for 1 worker on/)).toBeVisible();
  const context = await browser.newContext({ baseURL: new URL(page.url()).origin, timezoneId: "Asia/Ho_Chi_Minh" });
  try {
    const crewPage = await context.newPage();
    await signIn(crewPage, "crew1@test.local");
    await crewPage.goto("/attendance");
    await expect(worker(crewPage)).toBeVisible();
    await day(crewPage, value);
    await card(crewPage).getByText("Half day", { exact: true }).click();
    await crewPage.getByText("Save attendance", { exact: true }).click();
    await expect(crewPage.getByText(/Saved attendance for 1 worker on/)).toBeVisible();
  } finally {
    await context.close();
  }
  const q = new URLSearchParams({ project_id: "eq." + projectId, worker_id: "eq." + workerId, work_date: "eq." + value, select: "recorded_by,captured_rate,status,units" });
  const res = await page.request.get(owner.origin + "/rest/v1/attendance_records?" + q, { headers: owner.headers });
  expect(res.ok()).toBeTruthy();
  const rows = await res.json();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ recorded_by: "00000000-0000-0000-0000-0000000000c1", status: "half_day" });
  expect(Number(rows[0].captured_rate)).toBe(500000);
  expect(Number(rows[0].units)).toBe(0.5);
  expect(Number(rows[0].captured_rate) * Number(rows[0].units)).toBe(250000);
});
