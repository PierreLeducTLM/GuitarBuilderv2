// pin-sign-in end to end, on the server whose shared account has a PIN (playwright.config.ts).
import { expect, type Page, test } from "@playwright/test";
import { en, fakeSupabase, fr } from "./support";

test.use({ baseURL: "http://127.0.0.1:3101" });
const p = en.auth.pin;

test.beforeEach(async () => {
  await fakeSupabase.reset();
  await fakeSupabase.addUser("bench@example.com", "bench-password");
  await fakeSupabase.seedBuild({ ownerEmail: "bench@example.com", name: "Shared OM" });
});

async function enter(page: Page, pin: string) {
  await page.getByLabel(p.label, { exact: true }).fill(pin);
  await page.getByRole("button", { name: en.auth.signIn, exact: true }).click();
}

test("asks for the PIN once, then again after signing out", async ({ page }) => {
  await page.goto("/you");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fyou$/);
  await expect(page.getByText(p.subtitle)).toBeVisible();
  await expect(page.getByLabel(en.auth.email, { exact: true })).toHaveCount(0);
  expect(await page.content()).not.toContain("2468");

  await enter(page, "1111");
  await expect(page.getByText(p.wrong)).toBeVisible();
  await enter(page, "2468");
  await expect(page).toHaveURL(/\/you$/);
  await page.goto("/builds");
  await expect(page.getByText("Shared OM").first()).toBeVisible();

  // A session without the proof, as on a device signed in before the PIN was set.
  await page.context().clearCookies({ name: "gb-pin" });
  await page.reload();
  await expect(page).toHaveURL(/\/sign-in/);
  await enter(page, "2468");
  await expect(page).toHaveURL(/\/builds$/);

  await page.goto("/you");
  await page.getByRole("button", { name: en.shell.signOut }).click();
  await expect(page.getByText(p.subtitle)).toBeVisible();
  await page.goto("/builds");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("stops after ten attempts, in French on a phone @phone", async ({ page }) => {
  await page
    .context()
    .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3101" }]);
  await page.goto("/builds");
  const pin = page.getByLabel(fr.auth.pin.label, { exact: true });
  const submit = page.getByRole("button", { name: fr.auth.signIn, exact: true });
  await pin.fill("1111");
  await submit.click();
  await expect(page.getByText(fr.auth.pin.wrong)).toBeVisible();
  for (let i = 0; i < 9; i++) {
    await fetch(`${fakeSupabase.url}/rest/v1/rpc/claim_pin_attempt`, { method: "POST" });
  }
  await pin.fill("2468");
  await submit.click();
  await expect(page.getByText(fr.auth.pin.limit)).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);
  if (process.env.LOOK) await page.screenshot({ path: process.env.LOOK });
});
