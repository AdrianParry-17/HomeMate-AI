import { expect, test } from "@playwright/test";
import { isoDay, signIn } from "./helpers";

test("TC-F02-09 manual stage name and date boundaries", async ({ page }, info) => {
  await signIn(page);
  await page.goto("/schedule");
  const title = page.getByText("Add New Stage", { exact: true });
  const formName = page.getByPlaceholder("e.g., Foundation & Basement");
  const dates = page.getByPlaceholder("YYYY-MM-DD or DD/MM/YYYY");
  const save = page.getByText("Add Stage", { exact: true });
  const suffix = " PA5 " + Date.now();
  const maxName = "Q".repeat(120 - suffix.length) + suffix;
  const start = isoDay(1);
  async function begin() {
    await title.first().click();
    await expect(formName).toBeVisible();
    await dates.nth(0).fill(start);
  }
  await begin();
  await dates.nth(1).fill(start);
  await save.click();
  await expect(page.getByText(/Stage name must be between 1 and 120/)).toBeVisible();
  await formName.fill(maxName + "X");
  await save.click();
  await expect(page.getByText(/currently 121/)).toBeVisible();
  await formName.fill(maxName);
  await dates.nth(1).fill(isoDay());
  await save.click();
  await expect(page.getByText(/Planned end date cannot be earlier/)).toBeVisible();
  await dates.nth(1).fill(start);
  await save.click();
  await expect(formName).toBeHidden();
  await expect(page.getByText(maxName, { exact: true })).toHaveCount(1);
  // Use a one-character name on a fresh form; validate later date allows saving.
  const minName = "Ｑ";
  await expect(page.getByText(minName, { exact: true })).toHaveCount(0);
  await begin();
  await formName.fill(minName);
  await dates.nth(1).fill(isoDay(2));
  await save.click();
  await expect(formName).toBeHidden();
  await page.reload();
  for (const name of [maxName, minName]) {
    const stage = page.getByText(name, { exact: true });
    await expect(stage).toHaveCount(1);
    await page.getByLabel("Delete " + name, { exact: true }).click();
    await page.getByText("Confirm Delete", { exact: true }).click();
    await expect(stage).toHaveCount(0);
  }
  await info.attach("observations", { body: "Rejected 0/121 and earlier end; persisted 120/equal and 1/later; removed both test rows.", contentType: "text/plain" });
});
