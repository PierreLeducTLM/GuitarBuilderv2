// guitar-design end to end: the designs library, the "New Design" dialog and the designer.
import { expect, type Page, test } from "@playwright/test";
import {
  ADMIN,
  en,
  errorToast,
  fakeSupabase,
  fr,
  LUTHIER,
  type StoredDesign,
  seedAccounts,
  signIn,
} from "./support";

const LIBRARY = "/designs";
const d = en.designs;

const main = (page: Page) => page.getByRole("main");
const cards = (page: Page) => main(page).getByRole("listitem");
const card = (page: Page, name: string) => cards(page).filter({ hasText: name });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

const dialog = (page: Page) => page.getByRole("dialog", { name: d.create.title });
const nameField = (page: Page) => dialog(page).getByRole("textbox", { name: d.create.nameLabel });
const typeOption = (page: Page, label: string) =>
  dialog(page).getByRole("group", { name: d.create.typeLabel }).getByRole("radio", { name: label });
const shapeOption = (page: Page, label: string) =>
  dialog(page)
    .getByRole("group", { name: d.create.shapeLabel })
    .getByRole("radio", { name: label });
const createButton = (page: Page) =>
  dialog(page).getByRole("button", {
    name: new RegExp(`${d.create.submit}|${d.create.submitting}`),
  });

const inputs = (page: Page) => page.getByRole("region", { name: d.detail.inputs });
const field = (page: Page, key: keyof typeof d.fields) =>
  inputs(page).getByRole("spinbutton", { name: d.fields[key], exact: true });
const select = (page: Page, key: "bodyShape" | "bodyJoinFret") =>
  inputs(page).getByRole("combobox", { name: d.fields[key] });
const saveButton = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^(${d.detail.save}|${d.detail.saving})$`) });
const moreActions = (page: Page) => page.getByRole("button", { name: d.detail.more });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const backToLibrary = (page: Page) =>
  main(page).getByRole("link", { name: en.nav.designs, exact: true });
const plan = (page: Page, name = "OM #1") =>
  page.getByRole("img", { name: d.plan.label.replace("{name}", name) });
const part = (page: Page, name: string) => plan(page).locator(`[data-part="${name}"]`);
const readout = (page: Page, label: string) => page.locator(`dt:text-is("${label}") + dd`);
const fretTable = (page: Page) => page.getByRole("table", { name: d.frets.title });
const fretRow = (page: Page, n: number) =>
  fretTable(page)
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name: String(n), exact: true }) });
const toasts = (page: Page) => page.getByRole("region", { name: en.toast.region });
const discardDialog = (page: Page) => page.getByRole("dialog", { name: d.discard.title });
const confirmDialog = (page: Page, title: string) => page.getByRole("dialog", { name: title });
const range = (fieldName: string, min: number, max: number) =>
  d.validation.range
    .replace("{field}", fieldName)
    .replace("{min}", String(min))
    .replace("{max}", String(max));

async function useFrench(page: Page) {
  await page
    .context()
    .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
}

async function stored(id: string): Promise<StoredDesign> {
  const found = (await fakeSupabase.designs()).find((design) => design.id === id);
  if (!found) throw new Error(`design ${id} is not stored`);
  return found;
}

/** Seeds "OM #1" (steel-string, Orchestra defaults) for the luthier and opens it. */
async function openDesign(page: Page, overrides: Record<string, unknown> = {}) {
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...overrides,
  });
  await signIn(page, LUTHIER, `${LIBRARY}/${design.id}`);
  await expect(heading(page)).toHaveText(String(overrides.name ?? "OM #1"));
  return design;
}

async function chooseMenu(page: Page, item: string) {
  await moreActions(page).click();
  await page.getByRole("menuitem", { name: item }).click();
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("designs library", () => {
  test("is reached from Tools and lists the designs most recently changed first", async ({
    page,
  }) => {
    await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "A",
      created_at: "2026-03-01T10:00:00Z",
      updated_at: "2026-03-09T10:00:00Z",
    });
    await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "B",
      created_at: "2026-03-05T10:00:00Z",
    });
    await signIn(page, LUTHIER, "/tools");
    await main(page)
      .getByRole("link", { name: new RegExp(en.nav.designs) })
      .click();
    await expect(page).toHaveURL(/\/designs$/);
    await expect(heading(page)).toHaveText(d.title.replace("{count}", "2"));
    await expect(cards(page).nth(0)).toContainText("A");
    await expect(cards(page).nth(1)).toContainText("B");
  });

  test("shows the card content of OM #1 and opens its designer", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, LUTHIER, LIBRARY);
    const om = card(page, "OM #1");
    await expect(om.getByTestId("design-outline")).toBeVisible();
    await expect(om).toContainText(d.guitarType.steel_string);
    await expect(om).toContainText(d.shape.orchestra);
    await expect(om).toContainText("492 × 381 mm");
    await expect(om).toContainText("Scale 645.2 mm");
    await om.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}$`));
    await expect(heading(page)).toHaveText("OM #1");
  });

  test("shows the empty state", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await expect(heading(page)).toHaveText(d.title.replace("{count}", "0"));
    await expect(main(page).getByText(d.empty)).toBeVisible();
    await expect(main(page).getByText(d.emptyHint)).toBeVisible();
  });

  test("says when the list cannot be loaded, without the empty state", async ({ page }) => {
    await fakeSupabase.configure({ failDesignList: true });
    await signIn(page, LUTHIER, LIBRARY);
    await expect(main(page).getByRole("alert")).toHaveText(d.loadFailed);
    await expect(main(page).getByText(d.empty)).toHaveCount(0);
  });

  test("shows an administrator only their own designs", async ({ page }) => {
    for (let i = 1; i <= 10; i++) {
      await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: `Luthier ${i}` });
    }
    await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Admin's OM" });
    await signIn(page, ADMIN, LIBRARY);
    await expect(heading(page)).toHaveText(d.title.replace("{count}", "1"));
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page)).toContainText("Admin's OM");
  });

  test("sends a signed-out visitor to sign in", async ({ page }) => {
    await page.goto(LIBRARY);
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

test.describe("new design dialog", () => {
  test("creates OM #1 with the Orchestra and steel-string defaults", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await expect(nameField(page)).toHaveValue("");
    await expect(nameField(page)).toHaveAttribute("placeholder", d.create.namePlaceholder);
    for (const label of [d.guitarType.classical, d.guitarType.steel_string]) {
      await expect(typeOption(page, label)).not.toBeChecked();
    }
    for (const label of [d.shape.classical, d.shape.orchestra, d.shape.dreadnought]) {
      await expect(shapeOption(page, label)).not.toBeChecked();
    }

    await nameField(page).fill("  OM #1 ");
    await typeOption(page, d.guitarType.steel_string).check();
    await expect(shapeOption(page, d.shape.orchestra)).toBeChecked();
    await typeOption(page, d.guitarType.classical).check();
    await expect(shapeOption(page, d.shape.classical)).toBeChecked();
    await typeOption(page, d.guitarType.steel_string).check();
    await shapeOption(page, d.shape.orchestra).check();
    await createButton(page).click();

    await expect(page).toHaveURL(/\/designs\/[0-9a-f-]{36}$/);
    await expect(heading(page)).toHaveText("OM #1");
    const [design] = await fakeSupabase.designs();
    expect(design).toMatchObject({
      name: "OM #1",
      guitar_type: "steel_string",
      body_shape: "orchestra",
      body_length_mm: 492,
      upper_bout_width_mm: 286,
      waist_width_mm: 238,
      lower_bout_width_mm: 381,
      upper_bout_position_mm: 95,
      waist_position_mm: 188,
      lower_bout_position_mm: 352,
      depth_neck_mm: 92,
      depth_tail_mm: 105,
      soundhole_diameter_mm: 100,
      soundhole_position_mm: 146,
      scale_length_mm: 645.2,
      body_join_fret: 14,
      fret_count: 20,
      nut_width_mm: 44.5,
      fretboard_width_12_mm: 57,
      comp_treble_mm: 2,
      comp_bass_mm: 4.5,
      saddle_spacing_mm: 57,
      headstock_length_mm: 175,
      headstock_width_mm: 76,
    });
    expect(design?.created_at).toBe(design?.updated_at);
    await expect(field(page, "scaleLength")).toHaveValue("645.2");
  });

  test("keeps the guitar type's suggestion from replacing a chosen shape", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await shapeOption(page, d.shape.dreadnought).check();
    await typeOption(page, d.guitarType.steel_string).check();
    await expect(shapeOption(page, d.shape.dreadnought)).toBeChecked();
  });

  test("creates nothing with a blank name", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await nameField(page).fill("   ");
    await typeOption(page, d.guitarType.classical).check();
    await createButton(page).click();
    await expect(dialog(page)).toContainText(d.create.nameRequired);
    expect(await fakeSupabase.designs()).toHaveLength(0);
  });

  test("creates nothing without a guitar type", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await nameField(page).fill("OM #1");
    await shapeOption(page, d.shape.orchestra).check();
    await createButton(page).click();
    await expect(dialog(page)).toContainText(d.create.typeRequired);
    expect(await fakeSupabase.designs()).toHaveLength(0);
  });

  test("creates nothing without a body shape", async ({ page }) => {
    // Choosing a type suggests a shape, so a missing shape comes with a missing type.
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await nameField(page).fill("OM #1");
    await createButton(page).click();
    await expect(dialog(page)).toContainText(d.create.shapeRequired);
    await expect(dialog(page)).toContainText(d.create.typeRequired);
    expect(await fakeSupabase.designs()).toHaveLength(0);
  });

  test("cancel and the close control create nothing", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await nameField(page).fill("OM #1");
    await dialog(page).getByRole("button", { name: en.dialog.cancel }).click();
    await expect(dialog(page)).toHaveCount(0);
    await page.getByRole("button", { name: d.newDesign }).click();
    await dialog(page).getByRole("button", { name: en.dialog.close }).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(await fakeSupabase.designs()).toHaveLength(0);
  });

  test("a double click creates one design", async ({ page }) => {
    await fakeSupabase.configure({ designInsertDelayMs: 800 });
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await nameField(page).fill("OM #1");
    await typeOption(page, d.guitarType.steel_string).check();
    await createButton(page).dblclick();
    await expect(createButton(page)).toHaveText(d.create.submitting);
    await expect(createButton(page)).toBeDisabled();
    await expect(page).toHaveURL(/\/designs\/[0-9a-f-]{36}$/);
    expect(await fakeSupabase.designs()).toHaveLength(1);
  });

  test("a rejected creation keeps the entered values", async ({ page }) => {
    await fakeSupabase.configure({ failDesignInsert: true });
    await signIn(page, LUTHIER, LIBRARY);
    await page.getByRole("button", { name: d.newDesign }).click();
    await nameField(page).fill("OM #1");
    await typeOption(page, d.guitarType.steel_string).check();
    await shapeOption(page, d.shape.dreadnought).check();
    await createButton(page).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(d.create.failed);
    await expect(nameField(page)).toHaveValue("OM #1");
    await expect(typeOption(page, d.guitarType.steel_string)).toBeChecked();
    await expect(shapeOption(page, d.shape.dreadnought)).toBeChecked();
    await expect(page).toHaveURL(/\/designs$/);
  });

  test("names the types and shapes in French", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await useFrench(page);
    await page.reload();
    await page.getByRole("button", { name: fr.designs.newDesign }).click();
    const frDialog = page.getByRole("dialog", { name: fr.designs.create.title });
    const frType = frDialog.getByRole("group", { name: fr.designs.create.typeLabel });
    const frShape = frDialog.getByRole("group", { name: fr.designs.create.shapeLabel });
    for (const [group, names] of [
      [frType, ["Classique", "Cordes acier"]],
      [frShape, ["Classique", "Orchestre", "Dreadnought"]],
    ] as const) {
      await expect(group.getByRole("radio")).toHaveCount(names.length);
      for (const [i, name] of names.entries()) {
        await expect(group.getByRole("radio").nth(i)).toHaveAccessibleName(name);
      }
    }
  });
});

test.describe("design links", () => {
  test("redirect from another user's design to the library", async ({ page }) => {
    const other = await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Admin's OM" });
    await signIn(page, LUTHIER, LIBRARY);
    await page.goto(`${LIBRARY}/${other.id}`);
    await expect(page).toHaveURL(/\/designs$/);
    await expect(heading(page)).toHaveText(d.title.replace("{count}", "0"));
  });

  test("redirect from a deleted design to the library", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "Gone" });
    await fakeSupabase.removeDesign(design.id);
    await signIn(page, LUTHIER, LIBRARY);
    await page.goto(`${LIBRARY}/${design.id}`);
    await expect(page).toHaveURL(/\/designs$/);
  });

  test("bring a signed-out visitor to the design after signing in", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, LUTHIER, `${LIBRARY}/${design.id}`);
    await expect(heading(page)).toHaveText("OM #1");
  });
});

test.describe("designer", () => {
  test("shows the bar, the groups, the plan, the readouts and the frets", async ({ page }) => {
    await openDesign(page);
    const bar = page.locator("header").filter({ has: heading(page) });
    await expect(bar).toContainText(d.guitarType.steel_string);
    await expect(bar).toContainText(d.shape.orchestra);
    await expect(backToLibrary(page)).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await expect(moreActions(page)).toBeVisible();
    await expect(unsaved(page)).toHaveCount(0);
    for (const group of Object.values(d.groups)) {
      await expect(inputs(page).getByRole("heading", { name: group, level: 2 })).toBeVisible();
    }
    await expect(field(page, "lowerBoutWidth")).toHaveValue("381");
    await expect(plan(page)).toBeVisible();
    await expect(plan(page).locator("text")).toHaveText(["492", "286", "238", "381"]);

    await expect(readout(page, d.numbers.saddleFromNeckEnd)).toHaveText("287.4 mm");
    await expect(readout(page, d.numbers.saddleFromTail)).toHaveText("204.6 mm");
    await expect(readout(page, d.numbers.saddleToLowerBout)).toHaveText(
      "64.6 mm above the widest point",
    );
    await expect(readout(page, d.numbers.outlineArea)).toHaveText("1,440.1 cm²");
    await expect(readout(page, d.numbers.sideLength)).toHaveText("749.1 mm");
    await expect(readout(page, d.numbers.overallLength)).toHaveText("1,024.8 mm");
    await expect(readout(page, d.numbers.fretboardToSoundhole)).toHaveText("3.8 mm");
    await expect(page.getByRole("status", { name: d.warnings.title })).toHaveCount(0);

    await expect(fretTable(page).getByRole("row")).toHaveCount(21);
    await expect(fretRow(page, 12)).toContainText("322.60");
    await expect(fretRow(page, 14)).toContainText("357.80");
  });

  test("describes the plan by the readouts", async ({ page }) => {
    await openDesign(page);
    const describedBy = await plan(page).getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const description = page.locator(`[id="${describedBy}"]`);
    await expect(description).toContainText(d.numbers.saddleFromNeckEnd);
    await expect(description).toContainText("287.4 mm");
  });

  test("lists the frets of a 650 mm scale", async ({ page }) => {
    await openDesign(page, { guitar_type: "classical", body_shape: "classical" });
    await expect(fretTable(page).getByRole("row")).toHaveCount(20);
    const expected: [number, string][] = [
      [1, "36.48"],
      [2, "70.92"],
      [5, "163.05"],
      [7, "216.18"],
      [12, "325.00"],
      [19, "433.09"],
    ];
    for (const [n, fromNut] of expected) {
      await expect(fretRow(page, n).getByRole("cell").first()).toHaveText(fromNut);
    }
    await expect(fretRow(page, 2).getByRole("cell").nth(1)).toHaveText("34.43");
  });

  test("shows a range error, clears it when fixed and keeps the plan while invalid", async ({
    page,
  }) => {
    await openDesign(page);
    await field(page, "bodyLength").fill("250");
    await expect(inputs(page)).toContainText(range(d.fields.bodyLength, 300, 600));
    await expect(field(page, "bodyLength")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(d.plan.invalid)).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await expect(plan(page).locator("text").first()).toHaveText("492");

    await field(page, "bodyLength").fill("480");
    await expect(inputs(page)).not.toContainText(range(d.fields.bodyLength, 300, 600));
    await expect(page.getByText(d.plan.invalid)).toHaveCount(0);
    await expect(plan(page).locator("text").first()).toHaveText("480");
  });

  test("shows a cleared field empty with its range", async ({ page }) => {
    await openDesign(page);
    await field(page, "scaleLength").fill("");
    await expect(field(page, "scaleLength")).toHaveValue("");
    await expect(inputs(page)).toContainText(range(d.fields.scaleLength, 500, 700));
    await expect(saveButton(page)).toBeDisabled();
  });

  test("keeps the positions in proportion when the body length changes", async ({ page }) => {
    await openDesign(page);
    await field(page, "bodyLength").fill("500");
    await expect(field(page, "upperBoutPosition")).toHaveValue("96.5");
    await expect(field(page, "waistPosition")).toHaveValue("191.1");
    await expect(field(page, "lowerBoutPosition")).toHaveValue("357.7");
  });

  test("moves the saddle and the frets when the scale length changes", async ({ page }) => {
    await openDesign(page);
    const saddle = await part(page, "saddle").evaluate((node) => node.outerHTML);
    const nut = await part(page, "nut").evaluate((node) => node.outerHTML);
    const firstFret = await part(page, "fret")
      .first()
      .evaluate((node) => node.outerHTML);
    await field(page, "scaleLength").fill("632.5");
    await expect
      .poll(() => part(page, "saddle").evaluate((node) => node.outerHTML))
      .not.toBe(saddle);
    expect(await part(page, "nut").evaluate((node) => node.outerHTML)).not.toBe(nut);
    expect(
      await part(page, "fret")
        .first()
        .evaluate((node) => node.outerHTML),
    ).not.toBe(firstFret);
    await expect(readout(page, d.numbers.saddleFromNeckEnd)).toHaveText("281.7 mm");
  });

  test("warns that the fretboard overlaps the soundhole and still saves", async ({ page }) => {
    const design = await openDesign(page);
    await field(page, "soundholePosition").fill("140");
    const warnings = page.getByRole("status", { name: d.warnings.title });
    await expect(warnings).toHaveText(d.warnings.fretboardOverSoundhole);
    await expect(readout(page, d.numbers.fretboardToSoundhole)).toHaveText("-2.2 mm");
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    expect((await stored(design.id)).soundhole_position_mm).toBe(140);
  });

  test("is in French", async ({ page }) => {
    await openDesign(page);
    await useFrench(page);
    await page.reload();
    const frInputs = page.getByRole("region", { name: fr.designs.detail.inputs });
    await expect(
      frInputs.getByRole("spinbutton", { name: fr.designs.fields.scaleLength, exact: true }),
    ).toBeVisible();
    for (const key of ["upperBoutWidth", "waistWidth", "lowerBoutWidth"] as const) {
      await expect(
        frInputs.getByRole("spinbutton", { name: fr.designs.fields[key], exact: true }),
      ).toBeVisible();
    }
    await expect(readout(page, fr.designs.numbers.saddleFromNeckEnd)).toHaveText(/^287,4\s?mm$/);
  });
});

test.describe("saving", () => {
  test("saves a changed waist width", async ({ page }) => {
    const design = await openDesign(page);
    await field(page, "waistWidth").fill("240");
    await expect(unsaved(page)).toHaveText(d.detail.unsaved);
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    await expect(saveButton(page)).toBeDisabled();
    await expect(unsaved(page)).toHaveCount(0);
    const after = await stored(design.id);
    expect(after.waist_width_mm).toBe(240);
    expect(after.created_at).toBe(design.created_at);
  });

  test("saves a depth, keeps the plan and reloads it", async ({ page }) => {
    const design = await openDesign(page);
    const outline = await part(page, "outline").getAttribute("d");
    await field(page, "depthTail").fill("115");
    await expect(unsaved(page)).toHaveText(d.detail.unsaved);
    await expect(part(page, "outline")).toHaveAttribute("d", outline ?? "");
    await expect(readout(page, d.numbers.sideLength)).toHaveText("749.1 mm");
    await field(page, "depthNeck").fill("120");
    await expect(page.getByText(d.validation.tailAtLeastNeck)).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await field(page, "depthNeck").fill("95");
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    const after = await stored(design.id);
    expect([after.depth_neck_mm, after.depth_tail_mm]).toEqual([95, 115]);
    await page.reload();
    await expect(field(page, "depthNeck")).toHaveValue("95");
    await expect(field(page, "depthTail")).toHaveValue("115");
  });

  test("shows Saving... while the request runs", async ({ page }) => {
    await fakeSupabase.configure({ designUpdateDelayMs: 800 });
    await openDesign(page);
    await field(page, "waistWidth").fill("240");
    await saveButton(page).click();
    await expect(saveButton(page)).toHaveText(d.detail.saving);
    await expect(saveButton(page)).toBeDisabled();
    await expect(toasts(page)).toContainText(d.detail.saved);
  });

  test("keeps the values when the save is rejected", async ({ page }) => {
    await fakeSupabase.configure({ failDesignUpdate: true });
    const design = await openDesign(page);
    await field(page, "waistWidth").fill("240");
    await saveButton(page).click();
    await expect(errorToast(page)).toContainText(d.detail.saveFailed);
    await expect(field(page, "waistWidth")).toHaveValue("240");
    await expect(unsaved(page)).toBeVisible();
    expect((await stored(design.id)).waist_width_mm).toBe(238);
  });

  test("asks before leaving with unsaved changes", async ({ page }) => {
    const design = await openDesign(page);
    await field(page, "scaleLength").fill("632.5");

    await backToLibrary(page).click();
    await expect(discardDialog(page)).toContainText(d.discard.message);
    await discardDialog(page).getByRole("button", { name: d.discard.cancel }).click();
    await expect(discardDialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}$`));
    await expect(field(page, "scaleLength")).toHaveValue("632.5");

    // The shell's own navigation asks too.
    await page
      .getByRole("navigation", { name: en.nav.label })
      .getByRole("link", { name: en.nav.builds })
      .click();
    await expect(discardDialog(page)).toBeVisible();
    await discardDialog(page).getByRole("button", { name: d.discard.cancel }).click();

    await backToLibrary(page).click();
    await discardDialog(page).getByRole("button", { name: d.discard.confirm }).click();
    await expect(page).toHaveURL(/\/designs$/);
    expect((await stored(design.id)).scale_length_mm).toBe(645.2);
  });

  test("leaves without asking when nothing changed", async ({ page }) => {
    await openDesign(page);
    await backToLibrary(page).click();
    await expect(page).toHaveURL(/\/designs$/);
    await expect(discardDialog(page)).toHaveCount(0);
  });

  test("lets the browser warn before closing with unsaved changes", async ({ page }) => {
    await openDesign(page);
    await field(page, "waistWidth").fill("240");
    const shown = new Promise<string>((resolve) => {
      page.once("dialog", async (leave) => {
        resolve(leave.type());
        await leave.dismiss();
      });
    });
    await page.close({ runBeforeUnload: true });
    expect(await shown).toBe("beforeunload");
  });

  test("records what the browser's Back button does with unsaved changes", async ({ page }) => {
    // The Back button is a history change the app cannot hold: Next.js restores the
    // library without a dialog, and the unsaved values are lost. This test records it.
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, LUTHIER, LIBRARY);
    await card(page, "OM #1").getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}$`));
    await field(page, "scaleLength").fill("632.5");
    await page.goBack();
    await expect(page).toHaveURL(/\/designs$/);
    await expect(discardDialog(page)).toHaveCount(0);
    expect((await stored(design.id)).scale_length_mm).toBe(645.2);
  });
});

test.describe("design actions", () => {
  test("switches to Dreadnought, keeping the scale length", async ({ page }) => {
    const design = await openDesign(page, { scale_length_mm: 632.5 });
    const outline = await part(page, "outline").getAttribute("d");

    await select(page, "bodyShape").selectOption("dreadnought");
    const shapeDialog = confirmDialog(page, d.shapeChange.title);
    await expect(shapeDialog).toContainText(d.shapeChange.message);
    await shapeDialog.getByRole("button", { name: en.dialog.cancel }).click();
    await expect(field(page, "bodyLength")).toHaveValue("492");
    await expect(select(page, "bodyShape")).toHaveValue("orchestra");

    await select(page, "bodyShape").selectOption("dreadnought");
    await shapeDialog.getByRole("button", { name: d.shapeChange.confirm }).click();
    await expect(field(page, "bodyLength")).toHaveValue("508");
    await expect(field(page, "lowerBoutWidth")).toHaveValue("397");
    await expect(field(page, "depthNeck")).toHaveValue("100");
    await expect(field(page, "depthTail")).toHaveValue("124");
    await expect(field(page, "scaleLength")).toHaveValue("632.5");
    await expect(part(page, "outline")).not.toHaveAttribute("d", outline ?? "");
    await expect(unsaved(page)).toBeVisible();
    expect((await stored(design.id)).body_shape).toBe("orchestra");

    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    const after = await stored(design.id);
    expect(after.body_shape).toBe("dreadnought");
    expect(after.body_length_mm).toBe(508);
    expect([after.depth_neck_mm, after.depth_tail_mm]).toEqual([100, 124]);
    expect(after.curve).toMatchObject({ shoulder: [0.9, 0.68] });
  });

  test("renames the design", async ({ page }) => {
    const design = await openDesign(page);
    await chooseMenu(page, d.detail.rename);
    const renameDialog = confirmDialog(page, d.rename.title);
    await renameDialog.getByRole("textbox").fill("OM #2");
    await renameDialog.getByRole("button", { name: en.dialog.save }).click();
    await expect(heading(page)).toHaveText("OM #2");
    expect((await stored(design.id)).name).toBe("OM #2");
    await backToLibrary(page).click();
    await expect(card(page, "OM #2")).toBeVisible();
  });

  test("says when a rename fails", async ({ page }) => {
    await fakeSupabase.configure({ failDesignUpdate: true });
    const design = await openDesign(page);
    await chooseMenu(page, d.detail.rename);
    const renameDialog = confirmDialog(page, d.rename.title);
    await renameDialog.getByRole("textbox").fill("OM #2");
    await renameDialog.getByRole("button", { name: en.dialog.save }).click();
    await expect(errorToast(page)).toContainText(d.rename.failed);
    await expect(heading(page)).toHaveText("OM #1");
    expect((await stored(design.id)).name).toBe("OM #1");
  });

  test("duplicates the design into a copy that changes on its own", async ({ page }) => {
    const original = await openDesign(page, { depth_tail_mm: 110 });
    await chooseMenu(page, d.detail.duplicate);
    await expect(heading(page)).toHaveText("OM #1 (copy)");
    await expect(page).not.toHaveURL(new RegExp(`/designs/${original.id}$`));
    await expect(field(page, "lowerBoutWidth")).toHaveValue("381");
    await expect(field(page, "depthTail")).toHaveValue("110");

    await field(page, "lowerBoutWidth").fill("400");
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    const all = await fakeSupabase.designs();
    expect(all).toHaveLength(2);
    expect(all.find((one) => one.name === "OM #1 (copy)")?.lower_bout_width_mm).toBe(400);
    expect((await stored(original.id)).lower_bout_width_mm).toBe(381);
  });

  test("says when a duplication fails", async ({ page }) => {
    await fakeSupabase.configure({ failDesignInsert: true });
    await openDesign(page);
    await chooseMenu(page, d.detail.duplicate);
    await expect(errorToast(page)).toContainText(d.duplicate.failed);
    expect(await fakeSupabase.designs()).toHaveLength(1);
  });

  test("deletes the design after confirmation", async ({ page }) => {
    await openDesign(page);
    await chooseMenu(page, d.detail.delete);
    const deleteDialog = confirmDialog(page, d.deleteDialog.title);
    await expect(deleteDialog).toContainText(d.deleteDialog.message);
    await deleteDialog.getByRole("button", { name: d.deleteDialog.confirm }).click();
    await expect(page).toHaveURL(/\/designs$/);
    await expect(heading(page)).toHaveText(d.title.replace("{count}", "0"));
    expect(await fakeSupabase.designs()).toHaveLength(0);
  });

  test("keeps the design when the deletion is cancelled or fails", async ({ page }) => {
    const design = await openDesign(page);
    await chooseMenu(page, d.detail.delete);
    const deleteDialog = confirmDialog(page, d.deleteDialog.title);
    await deleteDialog.getByRole("button", { name: en.dialog.cancel }).click();
    await expect(deleteDialog).toHaveCount(0);
    await expect(heading(page)).toHaveText("OM #1");

    await fakeSupabase.configure({ failDesignDelete: true });
    await chooseMenu(page, d.detail.delete);
    await deleteDialog.getByRole("button", { name: d.deleteDialog.confirm }).click();
    await expect(errorToast(page)).toContainText(d.deleteDialog.failed);
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}$`));
    expect(await fakeSupabase.designs()).toHaveLength(1);
  });
});

test.describe("administrator", () => {
  test("opens another user's design read-only", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, ADMIN, `${LIBRARY}/${design.id}`);
    await expect(heading(page)).toHaveText("OM #1");
    await expect(field(page, "bodyLength")).toHaveAttribute("readonly", "");
    await expect(select(page, "bodyShape")).toBeDisabled();
    await expect(saveButton(page)).toHaveCount(0);
    // The only action of a read-only designer is printing (design-outputs).
    await moreActions(page).click();
    await expect(page.getByRole("menuitem")).toHaveText([d.detail.print]);
    await page.keyboard.press("Escape");

    const update = await fakeSupabase.rest(ADMIN, "PATCH", `guitar_designs?id=eq.${design.id}`, {
      waist_width_mm: 240,
    });
    expect(update.body).toEqual([]);
    const removal = await fakeSupabase.rest(ADMIN, "DELETE", `guitar_designs?id=eq.${design.id}`);
    expect(removal.body).toEqual([]);
    expect((await stored(design.id)).waist_width_mm).toBe(238);
  });

  test("a regular user cannot change another user's design", async () => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Admin's OM" });
    const read = await fakeSupabase.rest(LUTHIER, "GET", `guitar_designs?id=eq.${design.id}`);
    expect(read.body).toEqual([]);
    const update = await fakeSupabase.rest(LUTHIER, "PATCH", `guitar_designs?id=eq.${design.id}`, {
      name: "Mine",
    });
    expect(update.body).toEqual([]);
    expect((await stored(design.id)).name).toBe("Admin's OM");
  });
});

test.describe("designer on a phone @phone", () => {
  const tabBar = (page: Page) => page.getByRole("navigation", { name: en.nav.label });

  test("puts the plan above the inputs, and the numbers and frets below", async ({ page }) => {
    await openDesign(page);
    const planBox = await plan(page).boundingBox();
    const inputsBox = await inputs(page).boundingBox();
    const numbersBox = await page.locator("dl").boundingBox();
    const fretsBox = await fretTable(page).boundingBox();
    expect(planBox && inputsBox && numbersBox && fretsBox).toBeTruthy();
    if (!planBox || !inputsBox || !numbersBox || !fretsBox) return;
    expect(planBox.y + planBox.height).toBeLessThanOrEqual(inputsBox.y);
    expect(inputsBox.y + inputsBox.height).toBeLessThanOrEqual(numbersBox.y);
    expect(numbersBox.y + numbersBox.height).toBeLessThanOrEqual(fretsBox.y);
  });

  test("collapses a group and keeps every control above the tab bar", async ({ page }) => {
    await openDesign(page);
    const neck = inputs(page)
      .locator("details")
      .filter({
        has: page.getByRole("heading", { name: d.groups.neck }),
      });
    await neck.locator("summary").click();
    await expect(field(page, "scaleLength")).toBeHidden();
    await neck.locator("summary").click();
    await expect(field(page, "scaleLength")).toBeVisible();

    const bar = await tabBar(page).boundingBox();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const last = await fretTable(page).boundingBox();
    expect(bar && last).toBeTruthy();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);

    await field(page, "headstockWidth").scrollIntoViewIfNeeded();
    await field(page, "headstockWidth").fill("80");
    await expect(field(page, "headstockWidth")).toHaveValue("80");
  });

  test("validates, saves and asks before leaving", async ({ page }) => {
    const design = await openDesign(page);
    await field(page, "bodyLength").fill("250");
    await expect(inputs(page)).toContainText(range(d.fields.bodyLength, 300, 600));
    await expect(saveButton(page)).toBeDisabled();
    await field(page, "bodyLength").fill("500");
    await expect(field(page, "waistPosition")).toHaveValue("191.1");
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    expect((await stored(design.id)).body_length_mm).toBe(500);

    await field(page, "waistWidth").fill("240");
    await tabBar(page).getByRole("link", { name: en.nav.tools }).click();
    await expect(discardDialog(page)).toBeVisible();
    await discardDialog(page).getByRole("button", { name: d.discard.confirm }).click();
    await expect(page).toHaveURL(/\/tools$/);
  });
});
