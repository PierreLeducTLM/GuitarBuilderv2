// design-woods end to end: the Woods group of the designer, saving the choices,
// the server's slot rules, and the chosen wood on the 3D model.
import { expect, type Page, test } from "@playwright/test";
import {
  ADMIN,
  en,
  errorToast,
  fakeSupabase,
  fr,
  LUTHIER,
  type StoredDesign,
  type StoredPart,
  seedAccounts,
  signIn,
} from "./support";

const d = en.designs;
const w = d.woods;
const p = en.parts;

const woods = (page: Page) => page.getByTestId("design-woods");
const choice = (page: Page, slot: keyof typeof p.category) =>
  woods(page).getByRole("combobox", { name: p.category[slot], exact: true });
const fitOf = (page: Page, slot: string) => page.getByTestId(`fit-${slot}`);
const slotBox = (page: Page, slot: string) => woods(page).locator(`[data-slot="${slot}"]`);
const saveButton = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^(${d.detail.save}|${d.detail.saving})$`) });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const toasts = (page: Page) => page.getByRole("region", { name: en.toast.region });
const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
const discardDialog = (page: Page) => page.getByRole("dialog", { name: d.discard.title });
const backToLibrary = (page: Page) =>
  page.getByRole("main").getByRole("link", { name: en.nav.designs, exact: true });
const model = (page: Page, name = "OM #1") =>
  page.getByRole("img", { name: d.view3d.label.replace("{name}", name) });

const option = (name: string, species: keyof typeof p.species) =>
  w.option.replace("{name}", name).replace("{species}", p.species[species]);
const defaultOf = (wood: keyof typeof w.defaultWood) =>
  w.default.replace("{wood}", w.defaultWood[wood]);

async function seedPart(columns: Record<string, unknown> & { name: string; category: string }) {
  return fakeSupabase.seedPart({ ownerEmail: LUTHIER.email, pieces: 2, ...columns });
}

/** The scenario parts: "Sitka top", "Cedar top" and "EIR back". */
async function seedWoodParts() {
  const sitka = await seedPart({
    name: "Sitka top",
    category: "top",
    species: "spruce",
    length_mm: 560,
    width_mm: 215,
    thickness_mm: 3.5,
  });
  const cedar = await seedPart({
    name: "Cedar top",
    category: "top",
    species: "cedar",
    length_mm: 480,
    width_mm: 180,
    thickness_mm: 2,
  });
  const back = await seedPart({
    name: "EIR back",
    category: "back",
    species: "rosewood",
    length_mm: 560,
    width_mm: 215,
    thickness_mm: 3,
  });
  return { sitka, cedar, back };
}

async function openDesign(page: Page, overrides: Record<string, unknown> = {}, query = "") {
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...overrides,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}${query}`);
  await expect(heading(page)).toHaveText("OM #1");
  return design;
}

async function stored(id: string): Promise<StoredDesign> {
  const found = (await fakeSupabase.designs()).find((design) => design.id === id);
  if (!found) throw new Error(`design ${id} is not stored`);
  return found;
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("Woods group", () => {
  test("offers the defaults and the owner's parts of each category", async ({ page }) => {
    await seedWoodParts();
    await fakeSupabase.seedPart({
      ownerEmail: ADMIN.email,
      name: "Admin top",
      category: "top",
      species: "spruce",
    });
    await openDesign(page);

    await expect(woods(page).getByRole("heading", { name: w.title })).toBeVisible();
    await expect(choice(page, "top").locator("option")).toHaveText([
      defaultOf("spruce"),
      option("Cedar top", "cedar"),
      option("Sitka top", "spruce"),
    ]);
    await expect(choice(page, "back").locator("option")).toHaveText([
      defaultOf("rosewood"),
      option("EIR back", "rosewood"),
    ]);
    for (const slot of ["sides", "neck", "fretboard", "bridge", "binding"]) {
      await expect(slotBox(page, slot)).toContainText(w.none);
      await expect(slotBox(page, slot).getByRole("link", { name: w.addParts })).toHaveAttribute(
        "href",
        "/parts",
      );
    }
  });

  test("shows the need, the fit and the part link of a choice", async ({ page }) => {
    const { sitka, cedar } = await seedWoodParts();
    await openDesign(page);

    await choice(page, "top").selectOption({ label: option("Sitka top", "spruce") });
    await expect(fitOf(page, "top")).toContainText("Needs 2 pieces of 492 × 190.5 × 2.5 mm");
    await expect(fitOf(page, "top")).toContainText(w.fits);
    await expect(fitOf(page, "top").getByRole("link", { name: "Open Sitka top" })).toHaveAttribute(
      "href",
      `/parts/${sitka.id}`,
    );

    await choice(page, "top").selectOption({ label: option("Cedar top", "cedar") });
    await expect(fitOf(page, "top").getByRole("listitem")).toHaveText([
      "Too short: 480 mm, needs 492 mm",
      "Too narrow: 180 mm, needs 190.5 mm",
      "Too thin: 2 mm, needs 2.5 mm",
    ]);
    await expect(fitOf(page, "top")).not.toContainText(w.fits);
    await fitOf(page, "top").getByRole("link", { name: "Open Cedar top" }).click();
    await expect(discardDialog(page)).toBeVisible();
    await discardDialog(page).getByRole("button", { name: d.discard.confirm }).click();
    await expect(page).toHaveURL(new RegExp(`/parts/${cedar.id}$`));
  });

  test("says what is not measured, and the needs of one-piece sides", async ({ page }) => {
    await seedPart({ name: "Neck blank", category: "neck", species: "mahogany", length_mm: 650 });
    await seedPart({
      name: "Koa sides",
      category: "sides",
      species: "koa",
      pieces: 1,
      length_mm: 800,
      width_mm: 110,
      thickness_mm: 2.2,
    });
    await openDesign(page);

    await choice(page, "neck").selectOption({ label: option("Neck blank", "mahogany") });
    await expect(fitOf(page, "neck").getByRole("listitem")).toHaveText([
      "Width not measured",
      "Thickness not measured",
    ]);
    await choice(page, "sides").selectOption({ label: option("Koa sides", "koa") });
    await expect(fitOf(page, "sides")).toContainText("Needs 1498.2 × 105 × 2 mm");
    await expect(fitOf(page, "sides").getByRole("listitem")).toHaveText([
      "Too short: 800 mm, needs 1498.2 mm",
    ]);
  });

  test("is in French", async ({ page }) => {
    await seedWoodParts();
    await openDesign(page);
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    const f = fr.designs.woods;
    await expect(woods(page).getByRole("heading", { name: f.title })).toBeVisible();
    await woods(page)
      .getByRole("combobox", { name: fr.parts.category.top, exact: true })
      .selectOption({
        label: f.option.replace("{name}", "Cedar top").replace("{species}", fr.parts.species.cedar),
      });
    await expect(fitOf(page, "top")).toContainText("Il faut 2 pièces de 492 × 190,5 × 2,5 mm");
    await expect(fitOf(page, "top")).toContainText("Trop court : 480 mm, il faut 492 mm");
  });
});

test.describe("saving the woods", () => {
  test("saves a choice and shows it again after a reload", async ({ page }) => {
    const { cedar } = await seedWoodParts();
    const design = await openDesign(page);
    await expect(unsaved(page)).toHaveCount(0);

    await choice(page, "top").selectOption({ label: option("Cedar top", "cedar") });
    await expect(unsaved(page)).toHaveText(d.detail.unsaved);
    await expect(saveButton(page)).toBeEnabled();
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    await expect(unsaved(page)).toHaveCount(0);
    expect((await stored(design.id)).top_part_id).toBe(cedar.id);

    await page.reload();
    await expect(choice(page, "top")).toHaveValue(cedar.id);
    await expect(fitOf(page, "top")).toBeVisible();
  });

  test("removes the back's centre strip and keeps it removed", async ({ page }) => {
    const design = await openDesign(page);
    const strip = page.getByRole("switch", { name: w.backStrip });
    await expect(strip).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText(w.backStripHint)).toBeVisible();
    await strip.click();
    await expect(strip).toHaveAttribute("aria-checked", "false");
    await expect(unsaved(page)).toHaveText(d.detail.unsaved);
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    expect((await stored(design.id)).no_back_strip).toBe(true);

    await page.reload();
    await expect(page.getByRole("switch", { name: w.backStrip })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  test("asks before leaving an unsaved choice, and discards it", async ({ page }) => {
    await seedWoodParts();
    const design = await openDesign(page);
    await choice(page, "back").selectOption({ label: option("EIR back", "rosewood") });
    await expect(unsaved(page)).toBeVisible();

    await backToLibrary(page).click();
    await discardDialog(page).getByRole("button", { name: d.discard.cancel }).click();
    await expect(choice(page, "back")).not.toHaveValue("");

    await choice(page, "back").selectOption({ label: defaultOf("rosewood") });
    await expect(unsaved(page)).toHaveCount(0);
    await choice(page, "back").selectOption({ label: option("EIR back", "rosewood") });
    await backToLibrary(page).click();
    await discardDialog(page).getByRole("button", { name: d.discard.confirm }).click();
    await expect(page).toHaveURL(/\/designs$/);
    expect((await stored(design.id)).back_part_id).toBeNull();
  });

  test("Duplicate copies the stored choices", async ({ page }) => {
    const { cedar } = await seedWoodParts();
    const original = await openDesign(page, { top_part_id: cedar.id });
    await expect(choice(page, "top")).toHaveValue(cedar.id);

    await page.getByRole("button", { name: d.detail.more }).click();
    await page.getByRole("menuitem", { name: d.detail.duplicate }).click();
    await expect(heading(page)).toHaveText("OM #1 (copy)");
    await expect(choice(page, "top")).toHaveValue(cedar.id);
    const copy = (await fakeSupabase.designs()).find((one) => one.id !== original.id);
    expect(copy?.top_part_id).toBe(cedar.id);
  });

  test("keeps the choice when the save is refused", async ({ page }) => {
    const { cedar } = await seedWoodParts();
    const design = await openDesign(page);
    await choice(page, "top").selectOption({ label: option("Cedar top", "cedar") });
    // The part moves to another category in another tab: the server refuses the slot.
    await fakeSupabase.rest(LUTHIER, "PATCH", `parts?id=eq.${cedar.id}`, { category: "back" });
    await saveButton(page).click();
    await expect(errorToast(page)).toBeVisible();
    await expect(unsaved(page)).toBeVisible();
    expect((await stored(design.id)).top_part_id).toBeNull();
  });
});

test.describe("slot rules", () => {
  test("the server refuses another user's part and a part of another category", async () => {
    const { back } = await seedWoodParts();
    const foreign: StoredPart = await fakeSupabase.seedPart({
      ownerEmail: ADMIN.email,
      name: "Admin top",
      category: "top",
    });
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });

    const other = await fakeSupabase.rest(LUTHIER, "PATCH", `guitar_designs?id=eq.${design.id}`, {
      top_part_id: foreign.id,
    });
    expect(other.status).toBeGreaterThanOrEqual(400);
    const wrong = await fakeSupabase.rest(LUTHIER, "PATCH", `guitar_designs?id=eq.${design.id}`, {
      top_part_id: back.id,
    });
    expect(wrong.status).toBeGreaterThanOrEqual(400);
    expect((await stored(design.id)).top_part_id).toBeNull();
  });

  test("deleting a part, or moving it to another category, empties its slot", async ({ page }) => {
    const { cedar, sitka, back } = await seedWoodParts();
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      top_part_id: cedar.id,
      back_part_id: back.id,
    });

    await fakeSupabase.rest(LUTHIER, "DELETE", `parts?id=eq.${cedar.id}`);
    expect((await stored(design.id)).top_part_id).toBeNull();
    expect((await stored(design.id)).back_part_id).toBe(back.id);

    await fakeSupabase.rest(LUTHIER, "PATCH", `guitar_designs?id=eq.${design.id}`, {
      top_part_id: sitka.id,
    });
    expect((await stored(design.id)).top_part_id).toBe(sitka.id);
    await fakeSupabase.rest(LUTHIER, "PATCH", `parts?id=eq.${sitka.id}`, { category: "back" });
    expect((await stored(design.id)).top_part_id).toBeNull();

    // No Top part is left: the slot is empty and offers none.
    await signIn(page, LUTHIER, `/designs/${design.id}`);
    await expect(slotBox(page, "top")).toContainText(w.none);
    await expect(choice(page, "back")).toHaveValue(back.id);
    await expect(choice(page, "back").locator("option")).toHaveText([
      defaultOf("rosewood"),
      option("EIR back", "rosewood"),
      option("Sitka top", "spruce"),
    ]);
  });
});

test.describe("administrator", () => {
  test("does not see the Woods group on another user's design", async ({ page }) => {
    const { cedar } = await seedWoodParts();
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      top_part_id: cedar.id,
    });
    await signIn(page, ADMIN, `/designs/${design.id}`);
    await expect(heading(page)).toHaveText("OM #1");
    await expect(woods(page)).toHaveCount(0);
    // The read-only page loads no parts.
    expect((await fakeSupabase.restLog()).filter((line) => line.endsWith(" parts"))).toEqual([]);
  });
});

test.describe("woods on the 3D model", () => {
  async function painted(page: Page) {
    return (await model(page).screenshot()).toString("base64");
  }

  test("draws a chosen wood at once, without moving the camera", async ({ page }) => {
    await seedPart({ name: "Koa top", category: "top", species: "koa" });
    await openDesign(page, {}, "?view=3d");
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    // Wait for the default finish to settle.
    let before = "";
    await expect
      .poll(
        async () => {
          const now = await painted(page);
          const same = now === before;
          before = now;
          return same;
        },
        { timeout: 20_000 },
      )
      .toBe(true);

    await choice(page, "top").selectOption({ label: option("Koa top", "koa") });
    await expect.poll(async () => (await painted(page)) !== before, { timeout: 15_000 }).toBe(true);

    await choice(page, "top").selectOption({ label: defaultOf("spruce") });
    await expect.poll(async () => painted(page), { timeout: 15_000 }).toBe(before);
  });
});

test.describe("Woods group on a phone @phone", () => {
  test("sits below the inputs, fits the screen and folds", async ({ page }) => {
    await seedWoodParts();
    await openDesign(page);
    // Below the last group of inputs.
    const inputs = await page
      .getByRole("region", { name: d.detail.inputs })
      .locator("details:not([data-testid])")
      .last()
      .boundingBox();
    const group = await woods(page).boundingBox();
    expect(inputs && group).toBeTruthy();
    if (!inputs || !group) return;
    expect(inputs.y + inputs.height).toBeLessThanOrEqual(group.y);
    const width = page.viewportSize()?.width ?? 0;
    expect(group.x + group.width).toBeLessThanOrEqual(width);

    await choice(page, "top").scrollIntoViewIfNeeded();
    await choice(page, "top").selectOption({ label: option("Cedar top", "cedar") });
    await expect(fitOf(page, "top")).toBeVisible();
    await woods(page).locator("summary").click();
    await expect(choice(page, "top")).toBeHidden();
    await woods(page).locator("summary").click();
    await expect(choice(page, "top")).toBeVisible();
  });
});
