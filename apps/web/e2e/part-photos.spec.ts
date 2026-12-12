// part-photos-on-model end to end: a chosen part's cover photo on the 3D model.
import { expect, type Page, test } from "@playwright/test";
import { decodePng, encodeRgbPng } from "./png";
import { ADMIN, en, fakeSupabase, LUTHIER, seedAccounts, signIn } from "./support";

const d = en.designs;
const w = d.woods;
const p = en.parts;

const woods = (page: Page) => page.getByTestId("design-woods");
const choice = (page: Page, slot: keyof typeof p.category) =>
  woods(page).getByRole("combobox", { name: p.category[slot], exact: true });
const fitOf = (page: Page, slot: string) => page.getByTestId(`fit-${slot}`);
const model = (page: Page) =>
  page.getByRole("img", { name: d.view3d.label.replace("{name}", "OM #1") });
const option = (name: string, species: keyof typeof p.species) =>
  w.option.replace("{name}", name).replace("{species}", p.species[species]);

/** A vivid green photo with darker stripes, a colour no default wood comes near. */
const GREEN = encodeRgbPng(96, 240, (_x, y) => (y % 24 < 4 ? [20, 120, 40] : [40, 220, 70]));
const PHOTO = "1765500000000_greenbrd.png";

/** A part of the luthier's with the green photo as its cover, or without photos. */
async function seedPart(columns: Record<string, unknown> & { name: string; category: string }) {
  const { withPhoto = true, ...rest } = columns;
  const part = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    pieces: 2,
    photos: withPhoto ? [PHOTO, "1765500000001_secondph.png"] : [],
    ...rest,
  });
  if (withPhoto) {
    await fakeSupabase.seedPartObject(`${part.id}/${PHOTO}`, GREEN);
    await fakeSupabase.seedPartObject(`${part.id}/1765500000001_secondph.png`);
  }
  return part;
}

/** The share of the model's pixels that are clearly green. */
async function greenShare(page: Page): Promise<number> {
  const pixels = decodePng(await model(page).screenshot());
  let green = 0;
  let total = 0;
  for (let y = 0; y < pixels.height; y += 4) {
    for (let x = 0; x < pixels.width; x += 4) {
      const [r, g, b] = pixels.at(x, y);
      total++;
      if (g > r + 50 && g > b + 50) green++;
    }
  }
  return green / total;
}

async function openModel(page: Page, overrides: Record<string, unknown> = {}) {
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...overrides,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
  await expect(model(page)).toBeVisible({ timeout: 15_000 });
  return design;
}

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("part photos on the 3D model", () => {
  test("shows a top's cover photo, and the species again for a part without one", async ({
    page,
  }) => {
    await seedPart({ name: "Sitka top", category: "top", species: "spruce" });
    await seedPart({ name: "Cedar top", category: "top", species: "cedar", withPhoto: false });
    await openModel(page);
    expect(await greenShare(page)).toBe(0);

    await choice(page, "top").selectOption({ label: option("Sitka top", "spruce") });
    await expect(fitOf(page, "top").getByText(w.shownPhoto)).toBeVisible();
    await expect.poll(() => greenShare(page), { timeout: 30_000 }).toBeGreaterThan(0.05);

    await choice(page, "top").selectOption({ label: option("Cedar top", "cedar") });
    await expect(fitOf(page, "top").getByText(w.shownPhoto)).toHaveCount(0);
    await expect.poll(() => greenShare(page), { timeout: 30_000 }).toBe(0);
  });

  test("shows a saved back's photo when the design opens", async ({ page }) => {
    const back = await seedPart({ name: "EIR back", category: "back", species: "rosewood" });
    await openModel(page, { back_part_id: back.id });
    await expect(fitOf(page, "back").getByText(w.shownPhoto)).toBeVisible();
    await page.getByRole("button", { name: d.view3d.presets.back, exact: true }).click();
    await expect.poll(() => greenShare(page), { timeout: 30_000 }).toBeGreaterThan(0.05);
  });

  test("keeps the species on a neck with a photo", async ({ page }) => {
    await seedPart({ name: "Neck blank", category: "neck", species: "mahogany", pieces: 1 });
    await openModel(page);
    await choice(page, "neck").selectOption({ label: option("Neck blank", "mahogany") });
    await expect(fitOf(page, "neck")).toBeVisible();
    await expect(fitOf(page, "neck").getByText(w.shownPhoto)).toHaveCount(0);
    // Long enough for a photo to have loaded, had it been used.
    await page.waitForTimeout(2_000);
    expect(await greenShare(page)).toBe(0);
  });

  test("keeps the species when the photo cannot be loaded", async ({ page }) => {
    const part = await fakeSupabase.seedPart({
      ownerEmail: LUTHIER.email,
      name: "Broken top",
      category: "top",
      species: "koa",
      pieces: 2,
      photos: [PHOTO],
    });
    // The file is signed, but it is not an image the browser can decode.
    await fakeSupabase.seedPartObject(`${part.id}/${PHOTO}`, Buffer.from("not an image"));
    await openModel(page, { top_part_id: part.id });
    await expect(fitOf(page, "top").getByText(w.shownPhoto)).toBeVisible();
    await expect(fitOf(page, "top")).toBeVisible();
    await page.waitForTimeout(2_000);
    expect(await greenShare(page)).toBe(0);
  });

  test("gives an administrator no photo link", async ({ page }) => {
    const top = await seedPart({ name: "Sitka top", category: "top", species: "spruce" });
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      top_part_id: top.id,
    });
    await signIn(page, ADMIN, `/designs/${design.id}?view=3d`);
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    await expect(woods(page)).toHaveCount(0);
    expect(await page.content()).not.toContain(PHOTO);
    await page.waitForTimeout(2_000);
    expect(await greenShare(page)).toBe(0);
  });
});
