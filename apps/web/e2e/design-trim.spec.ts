// design-trim end to end: preparing a rosette and a pickguard photo on the part page,
// choosing them in the designer, the pickguard position and warnings, and the server rules.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { decodePng, encodeRgbPng } from "./png";
import {
  ADMIN,
  en,
  fakeSupabase,
  LUTHIER,
  type StoredDesign,
  type StoredPart,
  seedAccounts,
  signIn,
} from "./support";

const d = en.designs;
const t = d.trim;
const m = en.parts.motif;
const p = en.parts;

const SIZE = 200;
/** A rosette photo: a magenta ring from radius 64 to 80 around the middle, on grey. */
const ROSETTE = encodeRgbPng(SIZE, SIZE, (x, y) => {
  const r = Math.hypot(x - 100, y - 100);
  return r >= 64 && r <= 80 ? [230, 30, 210] : [128, 128, 128];
});
/** A pickguard photo: vivid blue with darker stripes. */
const PICKGUARD = encodeRgbPng(SIZE, SIZE, (_x, y) => (y % 20 < 3 ? [20, 40, 160] : [30, 70, 245]));
const ROSETTE_PHOTO = "1765600000000_rosette1.png";
const PICKGUARD_PHOTO = "1765600000001_pickgrd1.png";

const ROSETTE_MOTIF = {
  kind: "rosette",
  photo: ROSETTE_PHOTO,
  size: [SIZE, SIZE],
  neck: "top",
  centre: [100, 100],
  inner: 64,
  outer: 80,
  diameter: 140,
};
const PICKGUARD_MOTIF = {
  kind: "pickguard",
  photo: PICKGUARD_PHOTO,
  size: [SIZE, SIZE],
  neck: "top",
  outline: [
    [30, 30],
    [170, 30],
    [170, 170],
    [30, 170],
  ],
  length: 120,
};

const trim = (page: Page) => page.getByTestId("design-trim");
const choice = (page: Page, slot: "rosette" | "pickguard") =>
  trim(page).getByRole("combobox", { name: p.category[slot], exact: true });
const position = (page: Page, field: "across" | "along" | "rotation") =>
  page.getByTestId("pickguard-position").getByRole("spinbutton", { name: t[field] });
const model = (page: Page) =>
  page.getByRole("img", { name: d.view3d.label.replace("{name}", "OM #1") });
const warnings = (page: Page) => page.getByText(d.warnings.pickguardPastEdge);
const saveButton = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^(${d.detail.save}|${d.detail.saving})$`) });
const toasts = (page: Page) => page.getByRole("region", { name: en.toast.region });

async function seedTrimPart(
  slot: "rosette" | "pickguard",
  columns: Record<string, unknown> & { name: string },
): Promise<StoredPart> {
  const photo = slot === "rosette" ? ROSETTE_PHOTO : PICKGUARD_PHOTO;
  const part = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    category: slot,
    photos: [photo],
    ...columns,
  });
  await fakeSupabase.seedPartObject(
    `${part.id}/${photo}`,
    slot === "rosette" ? ROSETTE : PICKGUARD,
  );
  return part;
}

async function storedPart(id: string): Promise<StoredPart & { motif: unknown }> {
  const found = (await fakeSupabase.parts()).find((part) => part.id === id);
  if (!found) throw new Error(`part ${id} is not stored`);
  return found as StoredPart & { motif: unknown };
}

async function storedDesign(id: string): Promise<StoredDesign & Record<string, unknown>> {
  const found = (await fakeSupabase.designs()).find((design) => design.id === id);
  if (!found) throw new Error(`design ${id} is not stored`);
  return found as StoredDesign & Record<string, unknown>;
}

/** Clicks the photo at a point given in the photo's own pixels. */
async function clickPhoto(photo: Locator, [x, y]: [number, number]) {
  const box = await photo.boundingBox();
  if (!box) throw new Error("the photo is not shown");
  await photo.click({ position: { x: (x / SIZE) * box.width, y: (y / SIZE) * box.height } });
}

/** The share of the model's pixels that match `test`. */
async function share(page: Page, test: (r: number, g: number, b: number) => boolean) {
  const pixels = decodePng(await model(page).screenshot());
  let hits = 0;
  let total = 0;
  for (let y = 0; y < pixels.height; y += 3) {
    for (let x = 0; x < pixels.width; x += 3) {
      const [r, g, b] = pixels.at(x, y);
      total++;
      if (test(r, g, b)) hits++;
    }
  }
  return hits / total;
}
const magenta = (r: number, g: number, b: number) => r > g + 70 && b > g + 70;
const blue = (r: number, g: number, b: number) => b > r + 90 && b > g + 70;
/** The share of pixels that differ clearly between two screenshots of the model. */
function changed(a: Buffer, b: Buffer): number {
  const x = decodePng(a);
  const y = decodePng(b);
  if (x.width !== y.width || x.height !== y.height) return 1;
  let hits = 0;
  let total = 0;
  for (let j = 0; j < x.height; j += 2) {
    for (let i = 0; i < x.width; i += 2) {
      const p = x.at(i, j);
      const q = y.at(i, j);
      total++;
      if (Math.max(...p.map((v, k) => Math.abs(v - (q[k] as number)))) > 40) hits++;
    }
  }
  return hits / total;
}

async function openDesign(page: Page, overrides: Record<string, unknown> = {}) {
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

test.describe("preparing trim photos", () => {
  test("marks a rosette on its photo and stores the marks", async ({ page }) => {
    const part = await seedTrimPart("rosette", { name: "Herringbone" });
    await signIn(page, LUTHIER, `/parts/${part.id}`);
    const section = page.getByTestId("part-motif");
    await expect(section.getByTestId("motif-state")).toHaveText(m.notPrepared);

    await section.getByRole("button", { name: m.prepare }).click();
    const dialog = page.getByTestId("motif-dialog");
    const photo = dialog.getByTestId("motif-photo");
    await expect(dialog.getByText(m.rosette.mark.centre)).toBeVisible();
    await expect(photo.locator("img")).toHaveJSProperty("complete", true);
    await dialog
      .getByRole("combobox", { name: m.neck.label })
      .selectOption({ label: m.neck.side.right });
    await clickPhoto(photo, [100, 100]);
    await expect(dialog.getByText(m.rosette.mark.inner)).toBeVisible();
    await clickPhoto(photo, [164, 100]);
    await expect(dialog.getByText(m.rosette.mark.outer)).toBeVisible();
    await clickPhoto(photo, [180, 100]);
    await expect(dialog.getByRole("button", { name: m.rosette.label.outer })).toBeVisible();

    await dialog.getByRole("spinbutton", { name: m.rosette.field }).fill("140");
    // 64 of 80 px at 140 mm across: about 112 mm, give or take a click's rounding.
    await expect(dialog.getByTestId("motif-inner")).toHaveText(
      new RegExp(`^${m.rosette.inner.replace("{value}", "11[12](\\.\\d)?")}$`),
    );
    await page.getByRole("button", { name: m.save, exact: true }).click();
    await expect(toasts(page)).toContainText(m.saved);
    await expect(section.getByTestId("motif-state")).toHaveText(m.prepared);

    const motif = (await storedPart(part.id)).motif as typeof ROSETTE_MOTIF;
    expect(motif.photo).toBe(ROSETTE_PHOTO);
    expect(motif.diameter).toBe(140);
    expect(motif.neck).toBe("right");
    expect(motif.centre[0]).toBeCloseTo(100, -1);
    expect(motif.inner).toBeCloseTo(64, -1);
    expect(motif.outer).toBeCloseTo(80, -1);
  });

  test("traces a pickguard and removes the marks again", async ({ page }) => {
    const part = await seedTrimPart("pickguard", { name: "Tortoise guard" });
    await signIn(page, LUTHIER, `/parts/${part.id}`);
    const section = page.getByTestId("part-motif");
    await section.getByRole("button", { name: m.prepare }).click();
    const dialog = page.getByTestId("motif-dialog");
    const photo = dialog.getByTestId("motif-photo");
    await expect(photo.locator("img")).toHaveJSProperty("complete", true);
    for (const point of PICKGUARD_MOTIF.outline) await clickPhoto(photo, point as [number, number]);
    await expect(dialog.getByTestId("motif-count")).toHaveText("4 points");
    await dialog.getByRole("button", { name: m.pickguard.undo }).click();
    await expect(dialog.getByTestId("motif-count")).toHaveText("3 points");
    await clickPhoto(photo, [30, 170]);
    await dialog.getByRole("spinbutton", { name: m.pickguard.field }).fill("120");
    await page.getByRole("button", { name: m.save, exact: true }).click();
    await expect(section.getByTestId("motif-state")).toHaveText(m.prepared);
    const motif = (await storedPart(part.id)).motif as typeof PICKGUARD_MOTIF;
    expect(motif.outline).toHaveLength(4);
    expect(motif.length).toBe(120);
    expect(motif.neck).toBe("top");

    await section.getByRole("button", { name: m.prepare }).click();
    await page.getByRole("button", { name: m.remove, exact: true }).click();
    await expect(section.getByTestId("motif-state")).toHaveText(m.notPrepared);
    expect((await storedPart(part.id)).motif).toBeNull();
  });

  test("the server refuses bad marks and clears marks whose photo is gone", async () => {
    const part = await seedTrimPart("rosette", { name: "Herringbone" });
    const bad = await fakeSupabase.rest(LUTHIER, "PATCH", `parts?id=eq.${part.id}`, {
      motif: { ...ROSETTE_MOTIF, inner: 90 },
    });
    expect(bad.status).toBeGreaterThanOrEqual(400);
    const elsewhere = await fakeSupabase.rest(LUTHIER, "PATCH", `parts?id=eq.${part.id}`, {
      motif: { ...ROSETTE_MOTIF, photo: "1765600000009_notthere.png" },
    });
    expect(elsewhere.status).toBeGreaterThanOrEqual(400);
    expect((await storedPart(part.id)).motif).toBeNull();

    const good = await fakeSupabase.rest(LUTHIER, "PATCH", `parts?id=eq.${part.id}`, {
      motif: ROSETTE_MOTIF,
    });
    expect(good.status).toBeLessThan(300);
    expect((await storedPart(part.id)).motif).toEqual(ROSETTE_MOTIF);
    await fakeSupabase.rest(LUTHIER, "PATCH", `parts?id=eq.${part.id}`, { photos: [] });
    expect((await storedPart(part.id)).motif).toBeNull();
  });
});

test.describe("rosette and pickguard in the designer", () => {
  test("shows the prepared photos on the model and saves the choices", async ({ page }) => {
    const rosette = await seedTrimPart("rosette", { name: "Herringbone", motif: ROSETTE_MOTIF });
    const guard = await seedTrimPart("pickguard", { name: "Blue guard", motif: PICKGUARD_MOTIF });
    const design = await openDesign(page);
    const magentaBefore = await share(page, magenta);
    const blueBefore = await share(page, blue);

    await choice(page, "rosette").selectOption({ label: "Herringbone" });
    await expect(trim(page).getByText(t.shown)).toBeVisible();
    await expect
      .poll(() => share(page, magenta), { timeout: 30_000 })
      .toBeGreaterThan(magentaBefore + 0.002);

    await choice(page, "pickguard").selectOption({ label: "Blue guard" });
    await expect(page.getByTestId("pickguard-position")).toBeVisible();
    await expect
      .poll(() => share(page, blue), { timeout: 30_000 })
      .toBeGreaterThan(blueBefore + 0.002);

    await position(page, "across").fill("140");
    await expect(warnings(page)).toBeVisible();
    await position(page, "across").fill("-20");
    await expect(warnings(page)).toHaveCount(0);
    await position(page, "rotation").fill("15");

    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    const saved = await storedDesign(design.id);
    expect(saved.rosette_part_id).toBe(rosette.id);
    expect(saved.pickguard_part_id).toBe(guard.id);
    expect(saved.pickguard_offset_x_mm).toBe(-20);
    expect(saved.pickguard_rotation_deg).toBe(15);

    await page.reload();
    await expect(choice(page, "pickguard")).toHaveValue(guard.id);
    await expect(position(page, "across")).toHaveValue("-20");
  });

  test("removes the pickguard completely, and keeps it removed", async ({ page }) => {
    const design = await openDesign(page);
    const pickguard = choice(page, "pickguard");
    // No Pickguard parts: the choice is still offered, for "None".
    await expect(pickguard.locator("option")).toHaveText([t.default, t.noPickguard]);
    await expect(
      trim(page).locator('[data-slot="pickguard"]').getByRole("link", { name: t.addParts }),
    ).toHaveCount(1);
    await page.waitForTimeout(1_000);
    const before = await model(page).screenshot();

    await pickguard.selectOption({ label: t.noPickguard });
    await expect(trim(page).getByText(t.noPickguardHint)).toBeVisible();
    // The pickguard's place now shows the top.
    await expect
      .poll(async () => changed(before, await model(page).screenshot()), { timeout: 30_000 })
      .toBeGreaterThan(0.002);
    const without = await model(page).screenshot();
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    const saved = await storedDesign(design.id);
    expect(saved.no_pickguard).toBe(true);
    expect(saved.pickguard_part_id).toBeNull();

    await page.reload();
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    await expect(choice(page, "pickguard")).toHaveValue("none");
    // Opened again, the model is the one without a pickguard, not the one with it.
    await expect
      .poll(async () => changed(without, await model(page).screenshot()), { timeout: 30_000 })
      .toBeLessThan(0.0005);
    expect(changed(before, await model(page).screenshot())).toBeGreaterThan(0.002);
  });

  test("the server refuses no pickguard together with a pickguard part", async () => {
    const guard = await seedTrimPart("pickguard", { name: "Blue guard" });
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const path = `guitar_designs?id=eq.${design.id}`;
    const both = await fakeSupabase.rest(LUTHIER, "PATCH", path, {
      no_pickguard: true,
      pickguard_part_id: guard.id,
    });
    expect(both.status).toBeGreaterThanOrEqual(400);
    expect((await storedDesign(design.id)).no_pickguard).toBe(false);
  });

  test("links an unprepared part to its page", async ({ page }) => {
    const part = await seedTrimPart("rosette", { name: "Plain ring" });
    await openDesign(page);
    await choice(page, "rosette").selectOption({ label: "Plain ring" });
    await expect(trim(page).getByText(t.notPrepared)).toBeVisible();
    await expect(
      trim(page).getByRole("link", { name: t.prepare.replace("{name}", "Plain ring") }),
    ).toHaveAttribute("href", `/parts/${part.id}`);
  });

  test("the server refuses another user's part, a part of another category and a far position", async () => {
    const rosette = await seedTrimPart("rosette", { name: "Herringbone" });
    const foreign = await fakeSupabase.seedPart({
      ownerEmail: ADMIN.email,
      name: "Admin guard",
      category: "pickguard",
    });
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const path = `guitar_designs?id=eq.${design.id}`;
    for (const columns of [
      { pickguard_part_id: foreign.id },
      { pickguard_part_id: rosette.id },
      { pickguard_offset_x_mm: 151 },
      { pickguard_rotation_deg: -181 },
    ]) {
      const result = await fakeSupabase.rest(LUTHIER, "PATCH", path, columns);
      expect(result.status, JSON.stringify(columns)).toBeGreaterThanOrEqual(400);
    }
    const saved = await storedDesign(design.id);
    expect(saved.pickguard_part_id).toBeNull();
    expect(saved.pickguard_offset_x_mm).toBe(0);

    await fakeSupabase.rest(LUTHIER, "PATCH", path, { rosette_part_id: rosette.id });
    await fakeSupabase.rest(LUTHIER, "DELETE", `parts?id=eq.${rosette.id}`);
    expect((await storedDesign(design.id)).rosette_part_id).toBeNull();
  });

  test("gives an administrator no trim photo link", async ({ page }) => {
    const rosette = await seedTrimPart("rosette", { name: "Herringbone", motif: ROSETTE_MOTIF });
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      rosette_part_id: rosette.id,
    });
    await signIn(page, ADMIN, `/designs/${design.id}?view=3d`);
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    await expect(trim(page)).toHaveCount(0);
    expect(await page.content()).not.toContain(ROSETTE_PHOTO);
  });
});
