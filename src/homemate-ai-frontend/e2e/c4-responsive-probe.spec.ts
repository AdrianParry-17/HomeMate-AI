import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("TC-NFR-05 owner workflow fits 360px viewport", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page);
  const findings: string[] = [];
  const screens = [
    ["/dashboard", /ACTUAL SPENT/i],
    ["/expenses", /^Add Expense$/],
    ["/schedule", /^Add New Stage$/],
    ["/assistant", /^AI Construction Assistant$/],
  ] as const;
  for (const [path, target] of screens) {
    await page.goto(path);
    const control = page.getByText(target).last();
    await expect(control).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    findings.push(path + " scrollWidth=" + width);
    expect.soft(width, path).toBeLessThanOrEqual(360);
  }
  await info.attach("viewport-measurements", { body: findings.join("\n"), contentType: "text/plain" });
});
