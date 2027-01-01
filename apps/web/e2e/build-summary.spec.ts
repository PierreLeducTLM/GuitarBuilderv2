// build-summary-cards end to end: writing with the fake AI service, editing, the pictures,
// what other people get, and the failures that keep the page.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { ADMIN, en, errorToast, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const s = en.summary;
const SHARE = "5f0c4f0e-4f6a-4c8e-9f6e-0f5d1c2b3a49";

test.beforeEach(async () => {
  await seedAccounts();
});

const role = (frequency: number, decayQ: number | null) => ({
  frequency,
  level: -20,
  spectralQ: 30,
  decayQ,
  origin: "auto",
});
function measurement(timestamp: number, top: number, q: number) {
  const frequencies = Array.from({ length: 400 }, (_, i) => i + 1);
  const shape = frequencies.map((f) =>
    [100.4, top, 221.9].reduce((sum, p) => sum + 1 / (1 + ((f - p) / 4) ** 2), 0.003),
  );
  return {
    id: `m${timestamp}`,
    timestamp,
    description: "",
    frequency: top,
    spectrum: {
      frequencies,
      magnitudes: shape,
      magnitudesDb: shape.map((value) => 20 * Math.log10(value)),
      sampleRate: 48_000,
      fftSize: 48_000,
      binWidth: 1,
    },
    roles: { top: role(top, q), back: role(221.9, null), air: role(100.4, null) },
  };
}

/** A build with a design, a top from a measured panel, a record and two measurements. */
async function seedBuild(extra = {}) {
  const panel = await fakeSupabase.seedWoodPanel({ ownerEmail: LUTHIER.email, name: "Spruce 12" });
  const part = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    name: "Top from Marie",
    category: "top",
    species: "spruce",
    wood_panel_id: panel.id,
  });
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "Marie's design",
    body_shape: "orchestra",
    top_part_id: part.id,
  });
  return fakeSupabase.seedBuild({
    ownerEmail: LUTHIER.email,
    name: "Marie's OM",
    guitar_type: "steel_string",
    share_token: SHARE,
    share_locale: "en",
    design_id: design.id,
    sequence_state: [
      {
        key: "PlaneThickness",
        completed: true,
        notes: "Stopped early, still ringing.",
        photos: [],
        measurements: [],
        record: { values: { thicknessCentre: 2.7 }, others: [], remarks: "" },
      },
      {
        key: "TapTest",
        completed: true,
        notes: "",
        photos: [],
        measurements: [measurement(100, 182.3, 52), measurement(200, 197.7, 86)],
      },
    ],
    ...extra,
  });
}

const write = (page: Page) => page.getByRole("button", { name: s.page.write, exact: true });
const card = (page: Page, number: number) =>
  page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: s.edit.card.replace("{number}", String(number)) }),
  });
const pictures = (page: Page) => page.getByRole("main").getByRole("img");
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("writes, edits, reloads and downloads a summary", async ({ page }) => {
  const build = await seedBuild();
  await signIn(page, LUTHIER);
  await page.goto(`/builds/${build.id}/overview`);
  const section = page.getByRole("region", { name: s.section.title });
  await expect(section.getByText(s.section.none)).toBeVisible();
  await section.getByRole("link", { name: s.section.create }).click();
  await expect(page).toHaveURL(`/builds/${build.id}/summary`);
  await expect(page.getByText(s.page.notice)).toBeVisible();

  await fakeSupabase.configure({ aiDelayMs: 500 });
  await write(page).click();
  await expect(page.getByRole("button", { name: s.page.writing })).toBeDisabled();
  await expect(page.getByRole("button", { name: s.page.writeAgain })).toBeVisible();
  await expect(pictures(page)).toHaveCount(7);
  await expect(page.getByRole("img", { name: /^2\.70 mm: / })).toBeVisible();

  // Nothing that names the build, its people or its links is sent.
  const [request] = await fakeSupabase.aiRequests();
  const sent = JSON.stringify(request);
  expect(sent).toContain("Stopped early, still ringing.");
  expect(sent).not.toMatch(/Marie|luthier@|https?:/);
  expect(request).toMatchObject({ model: "gemini-3.8-flash", store: false });

  // One's own target, a new order and one card less.
  await card(page, 2).getByLabel(s.edit.box).fill("My target is 2.6 to 2.8 mm.");
  await page.getByRole("button", { name: "Move card 2 down" }).click();
  await expect(card(page, 3).getByLabel(s.edit.box)).toHaveValue("My target is 2.6 to 2.8 mm.");
  await page.getByRole("button", { name: "Remove card 6" }).click();
  await page.getByLabel(s.edit.workshop).fill("Maple Lane");
  await expect(page.getByRole("button", { name: s.pictures.downloadAll })).toBeDisabled();
  await expect(page.getByText(s.pictures.saveFirst)).toBeVisible();

  // Leaving asks first.
  await page.getByRole("link", { name: en.builds.views.map, exact: true }).click();
  await expect(page.getByText(s.discard.message)).toBeVisible();
  await page.getByRole("button", { name: s.discard.cancel }).click();

  await page.getByRole("button", { name: s.edit.save, exact: true }).click();
  await expect(page.getByText(s.edit.unsaved)).toBeHidden();
  await expect(pictures(page)).toHaveCount(6);
  await page.reload();
  await expect(card(page, 3).getByLabel(s.edit.box)).toHaveValue("My target is 2.6 to 2.8 mm.");
  await expect(page.getByLabel(s.edit.workshop)).toHaveValue("Maple Lane");

  const all = page.getByRole("button", { name: s.pictures.downloadAll });
  await expect(all).toBeEnabled();
  const names: string[] = [];
  page.on("download", (download) => names.push(download.suggestedFilename()));
  const first = page.waitForEvent("download");
  await all.click();
  const png = readFileSync(await (await first).path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  await expect.poll(() => names.length).toBe(6);
  expect(names.sort()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `Marie's OM-0${n}.png`));

  await page.goto(`/builds/${build.id}/overview`);
  await expect(section.getByText("An OM, as measured")).toBeVisible();
  await expect(section.getByRole("link", { name: s.section.open })).toBeVisible();
});

test("writes in French and shares from a phone @phone", async ({ page }) => {
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) => {
        shared.push(...files.map((file) => file.name));
      },
    });
  });
  const build = await seedBuild();
  await signIn(page, LUTHIER);
  await page.goto(`/builds/${build.id}/summary`);
  await page.getByText(en.language.frName, { exact: true }).click();
  await write(page).click();
  await expect(page.getByRole("img", { name: /^2,70 mm: / })).toBeVisible();
  const [request] = await fakeSupabase.aiRequests();
  expect(String(request?.system_instruction)).toContain("French");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  const share = page.getByRole("button", { name: s.pictures.share, exact: true });
  await expect(share).toBeEnabled();
  await share.click();
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual(
    [1, 2, 3, 4, 5, 6, 7].map((n) => `Marie's OM-0${n}.png`),
  );
});

test("keeps the summary when writing or saving fails", async ({ page }) => {
  const build = await seedBuild();
  await signIn(page, LUTHIER);
  await page.goto(`/builds/${build.id}/summary`);
  const problem = page.getByRole("main").getByRole("alert");

  // An invented number is refused twice, then the page says so and nothing is stored.
  await fakeSupabase.configure({ ai: "number" });
  await write(page).click();
  await expect(problem).toHaveText(s.errors.failed);
  expect(await fakeSupabase.aiRequests()).toHaveLength(2);

  // An overloaded model is asked again.
  await fakeSupabase.configure({ ai: "busyOnce" });
  await write(page).click();
  await expect(pictures(page)).toHaveCount(7);
  expect(await fakeSupabase.aiRequests()).toHaveLength(4);

  await fakeSupabase.configure({ ai: "error" });
  await page.getByRole("button", { name: s.page.writeAgain }).click();
  await page.getByRole("button", { name: s.page.replaceConfirm }).click();
  await expect(problem).toHaveText(s.errors.failed);
  await expect(pictures(page)).toHaveCount(7);

  await fakeSupabase.configure({ failSummaryUpdate: true });
  await page.getByLabel(s.edit.post).fill("My words");
  await page.getByRole("button", { name: s.edit.save, exact: true }).click();
  await expect(errorToast(page)).toContainText(s.errors.save);
  await expect(page.getByLabel(s.edit.post)).toHaveValue("My words");
});

test("stops at the daily limit", async ({ page }) => {
  const build = await seedBuild();
  await signIn(page, LUTHIER);
  await page.goto(`/builds/${build.id}/summary`);
  await fakeSupabase.configure({ ai: "error" });
  const statuses = await page.evaluate(async (url) => {
    const seen: number[] = [];
    for (let i = 0; i < 20; i++) {
      const response = await fetch(url, { method: "POST", body: JSON.stringify({ locale: "en" }) });
      seen.push(response.status);
    }
    return seen;
  }, `/builds/${build.id}/summary/write`);
  expect(new Set(statuses)).toEqual(new Set([502]));
  const before = (await fakeSupabase.aiRequests()).length;
  await write(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(s.errors.limit);
  expect(await fakeSupabase.aiRequests()).toHaveLength(before);
});

test("says what is missing on a new build", async ({ page }) => {
  const build = await fakeSupabase.seedBuild({ ownerEmail: LUTHIER.email, name: "New" });
  await signIn(page, LUTHIER);
  await page.goto(`/builds/${build.id}/summary`);
  await expect(page.getByText(s.missing.title)).toBeVisible();
  for (const kind of ["records", "measurement", "design", "panel"] as const) {
    await expect(page.getByText(s.missing[kind])).toBeVisible();
  }
  await expect(write(page)).toBeDisabled();
});

test("is read only for an administrator and hidden from everyone else", async ({
  page,
  browser,
}) => {
  const build = await seedBuild();
  await signIn(page, LUTHIER);
  await page.goto(`/builds/${build.id}/summary`);
  await write(page).click();
  await expect(pictures(page)).toHaveCount(7);
  const picture = `/builds/${build.id}/summary/card/1`;
  expect((await page.request.get(picture)).status()).toBe(200);
  const post = { data: { locale: "en" } };

  const admin = await browser.newPage();
  await signIn(admin, ADMIN);
  await admin.goto(`/builds/${build.id}/summary`);
  await expect(pictures(admin)).toHaveCount(7);
  await expect(admin.getByRole("main").getByRole("textbox")).toHaveCount(0);
  await expect(admin.getByRole("button", { name: s.page.writeAgain })).toHaveCount(0);
  expect((await admin.request.post(`/builds/${build.id}/summary/write`, post)).status()).toBe(404);

  await fakeSupabase.addUser("other@example.com", "spruce123");
  const other = await browser.newPage();
  await signIn(other, { email: "other@example.com", password: "spruce123" });
  await other.goto(`/builds/${build.id}/summary`);
  await expect(other).toHaveURL(/\/builds$/);
  expect((await other.request.get(picture)).status()).toBe(404);
  expect((await other.request.post(`/builds/${build.id}/summary/write`, post)).status()).toBe(404);

  const visitor = await browser.newPage();
  await visitor.goto(`/story/${SHARE}`);
  await expect(visitor.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await visitor.content()).not.toContain("as measured");
  const refused = await visitor.request.get(picture, { maxRedirects: 0 });
  expect(refused.status()).not.toBe(200);
});

test("keeps the page in French and the cards in their language", async ({ page }) => {
  const build = await seedBuild();
  await page
    .context()
    .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
  await page.goto("/builds");
  await page.getByLabel(fr.auth.email, { exact: true }).fill(LUTHIER.email);
  await page.getByLabel(fr.auth.password, { exact: true }).fill(LUTHIER.password);
  await page.getByRole("button", { name: fr.auth.signIn, exact: true }).click();
  await expect(page).toHaveURL(/\/builds$/);
  await page.goto(`/builds/${build.id}/summary`);
  await expect(page.getByRole("radio", { name: fr.language.frName })).toBeChecked();
  await page.getByText(fr.language.enName, { exact: true }).click();
  await page.getByRole("button", { name: fr.summary.page.write, exact: true }).click();
  await expect(page.getByRole("img", { name: /^2\.70 mm/ })).toBeVisible();
  await expect(page.getByRole("button", { name: fr.summary.pictures.downloadAll })).toBeVisible();
});
