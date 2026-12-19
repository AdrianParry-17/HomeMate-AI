import { expect, type Page } from "@playwright/test";

export async function signIn(page: Page, email = "owner1@test.local") {
  const password = process.env.PA5_DEMO_PASSWORD;
  if (!password) throw new Error("Set PA5_DEMO_PASSWORD from src/supabase/README.md (local seed only).");
  // Fail closed if a loopback frontend was accidentally configured with cloud Auth.
  await page.route("**/auth/v1/**", async function blockNonLocalAuth(route) {
    if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(route.request().url()).hostname))
      await route.abort();
    else
      await route.continue();
  });
  await page.goto("/login");
  if (email.startsWith("crew")) await page.getByText("Crew Leader", { exact: true }).click();
  await page.getByPlaceholder("Enter your email or phone").fill(email);
  await page.getByPlaceholder("Enter your password").fill(password);
  const auth = page.waitForResponse((res) => new URL(res.url()).pathname === "/auth/v1/token", { timeout: 20000 });
  const workspace = page.waitForResponse((res) => new URL(res.url()).pathname === "/rest/v1/projects", { timeout: 20000 });
  await page.getByPlaceholder("Enter your password").press("Enter");
  const authResponse = await auth;
  const origin = new URL(authResponse.url()).origin;
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname)) throw new Error("Supabase is not local.");
  expect(authResponse.status(), "Local auth response").toBe(200);
  const token = ((await authResponse.json()) as { access_token: string }).access_token;
  const apikey = await authResponse.request().headerValue("apikey");
  if (!token || !apikey) throw new Error("Test session not available.");

  expect((await workspace).status(), "Workspace read").toBe(200);
  // Use the normal authenticated route to isolate the expenditure tests from login routing.
  if (new URL(page.url()).pathname === "/login") await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard(?:[?#]|$)/, { timeout: 25000 });
  await expect(page.getByText("Thu Duc 3-floor house", { exact: true }).first()).toBeVisible();
  return { origin, headers: { apikey, Authorization: "Bearer " + token } };
}

export function isoDay(offset = 0) {
  const current = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const date = new Date(current + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
