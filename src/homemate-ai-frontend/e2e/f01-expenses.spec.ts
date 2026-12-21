import { expect, test, type Page } from "@playwright/test";
import { isoDay, signIn } from "./helpers";

const category = "Rough Construction";
const total = (page: Page) => page.getByText("TOTAL SPENT", { exact: true }).locator("..");
const history = (page: Page) => page.getByText(/^Expense History \(/);
const number = async (page: Page) => Number((await total(page).innerText()).replace(/\D/g, ""));
const roughCard = (page: Page) => page.getByText(category, { exact: true }).first().locator("../..");
const amounts = (s: string) => [...s.matchAll(/\d{1,3}(?:[.,]\d{3})+|\b\d+\b/g)].map((m) => Number(m[0].replace(/\D/g, "")));
async function open(page: Page) {
  await signIn(page);
  await page.goto("/expenses");
  await expect(history(page)).toBeVisible();
}
async function form(page: Page, name: string, qty: string) {
  await page.getByText("Add Expense", { exact: true }).click();
  const modal = page.getByText("Add New Expense", { exact: true });
  await expect(modal).toBeVisible();
  await page.getByPlaceholder("e.g., Xi măng PCB40").fill(name);
  await page.getByText(category, { exact: true }).last().click();
  await page.getByPlaceholder("e.g., 50 or 0.001").fill(qty);
  await page.getByPlaceholder("e.g., bao, kg, m³").fill("bao");
  await page.getByPlaceholder("e.g., 95,000").fill("95000");
  await page.getByPlaceholder("YYYY-MM-DD or DD/MM/YYYY").fill(isoDay());
  return modal;
}
test("TC-F01-04 saves exactly one expense and updates actual totals", async ({ page }) => {
  const name = "PA5 QA Xi măng PCB40 " + Date.now();
  await open(page);
  const start = await number(page);
  const roughStart = amounts(await roughCard(page).innerText())[0] ?? 0;
  try {
    const modal = await form(page, name, "50");
    await page.getByText("Save Expense", { exact: true }).click();
    await expect(modal).toBeHidden();
    await page.reload();
    await expect(page.getByText(name, { exact: true })).toHaveCount(1);
    await expect.poll(() => number(page)).toBe(start + 4750000);
    const row = page.getByText(name, { exact: true }).locator("../../..");
    await expect(row).toContainText(/4[,.]750[,.]000/);
    await expect.poll(async () => amounts(await roughCard(page).innerText())).toContain(roughStart + 4750000);
    try {
      await page.goto("/dashboard");
      const dashboard = page.getByText("ACTUAL SPENT", { exact: true }).locator("..");
      await expect.poll(async () => amounts(await dashboard.innerText())[0]).toBe(start + 4750000);
      await expect.poll(async () => amounts(await roughCard(page).innerText())[0]).toBe(roughStart + 4750000);
    } finally {
      await page.goto("/expenses");
      await expect(history(page)).toBeVisible();
    }
  } finally {
    const del = page.getByLabel("Delete " + name, { exact: true });
    if (await del.count()) {
      await del.click();
      await page.getByText("Confirm Delete", { exact: true }).click();
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);
    }
  }
});
test("TC-F01-05 rejects negative quantity and leaves data unchanged", async ({ page }) => {
  const name = "PA5 QA âm " + Date.now();
  await open(page);
  const start = await number(page);
  const count = await history(page).innerText();
  const modal = await form(page, name, "-1");
  await page.getByText("Save Expense", { exact: true }).click();
  await expect(modal).toBeVisible();
  await expect(page.getByText(/Quantity must be greater than 0/)).toBeVisible();
  await page.reload();
  await expect(history(page)).toHaveText(count);
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  await expect.poll(() => number(page)).toBe(start);
});
