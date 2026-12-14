// neck-details end to end: the heel's style and sizes, the volute and the headstock veneers.
import { expect, type Page, test } from "@playwright/test";
import { decodePng } from "./png";
import {
  ADMIN,
  en,
  fakeSupabase,
  fr,
  LUTHIER,
  type StoredDesign,
  seedAccounts,
  signIn,
} from "./support";

const d = en.designs;
const n = d.neck;

const inputs = (page: Page) => page.getByRole("region", { name: d.detail.inputs });
const select = (
  page: Page,
  key: "heelStyle" | "faceVeneer" | "backVeneer" | "heelCap",
  names = d,
) =>
  page
    .getByRole("region", { name: names.detail.inputs })
    .getByRole("combobox", { name: names.neck[key], exact: true });
const size = (page: Page, key: "heelLength" | "heelGap" | "voluteLength") =>
  inputs(page).getByRole("spinbutton", { name: n[key], exact: true });
const volute = (page: Page) => inputs(page).getByRole("switch", { name: n.volute });
const model = (page: Page) =>
  page.getByRole("img", { name: d.view3d.label.replace("{name}", "OM #1") });
const preset = (page: Page, key: keyof typeof d.view3d.presets) =>
  page
    .getByRole("group", { name: d.view3d.views })
    .getByRole("button", { name: d.view3d.presets[key], exact: true });
const saveButton = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^(${d.detail.save}|${d.detail.saving})$`) });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const toasts = (page: Page) => page.getByRole("region", { name: en.toast.region });

async function storedDesign(id: string): Promise<StoredDesign & Record<string, unknown>> {
  const found = (await fakeSupabase.designs()).find((design) => design.id === id);
  if (!found) throw new Error(`design ${id} is not stored`);
  return found as StoredDesign & Record<string, unknown>;
}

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

async function openDesign(page: Page, query = "", overrides: Record<string, unknown> = {}) {
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...overrides,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}${query}`);
  await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveText("OM #1");
  return design;
}

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("neck details", () => {
  test("shows the defaults, saves the choices and shows them again", async ({ page }) => {
    const design = await openDesign(page);
    await expect(select(page, "heelStyle")).toHaveValue("rounded");
    await expect(size(page, "heelLength")).toHaveValue("80");
    await expect(size(page, "heelGap")).toHaveValue("2");
    await expect(volute(page)).toHaveAttribute("aria-checked", "false");
    await expect(size(page, "voluteLength")).toHaveCount(0);
    await expect(select(page, "faceVeneer").locator("option:checked")).toHaveText(n.veneerDefault);
    await expect(select(page, "backVeneer").locator("option:checked")).toHaveText(n.veneerNone);
    await expect(select(page, "heelCap").locator("option:checked")).toHaveText(n.veneerNone);

    await select(page, "heelStyle").selectOption("pointed");
    await expect(unsaved(page)).toBeVisible();
    await size(page, "heelLength").fill("60");
    await size(page, "heelGap").fill("0");
    await volute(page).click();
    await expect(size(page, "voluteLength")).toHaveValue("45");
    await size(page, "voluteLength").fill("40");
    await select(page, "faceVeneer").selectOption({ label: en.parts.species.ebony });
    await select(page, "backVeneer").selectOption({ label: en.parts.species.walnut });
    await select(page, "heelCap").selectOption({ label: en.parts.species.ebony });
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(d.detail.saved);
    expect(await storedDesign(design.id)).toMatchObject({
      heel_style: "pointed",
      heel_length_mm: 60,
      heel_gap_mm: 0,
      volute: true,
      volute_length_mm: 40,
      headstock_face_veneer: "ebony",
      headstock_back_veneer: "walnut",
      heel_cap: "ebony",
    });
    await expect(unsaved(page)).toHaveCount(0);

    await page.reload();
    await expect(select(page, "heelStyle")).toHaveValue("pointed");
    await expect(size(page, "heelLength")).toHaveValue("60");
    await expect(size(page, "heelGap")).toHaveValue("0");
    await expect(volute(page)).toHaveAttribute("aria-checked", "true");
    await expect(size(page, "voluteLength")).toHaveValue("40");
    await expect(select(page, "faceVeneer")).toHaveValue("ebony");
    await expect(select(page, "backVeneer")).toHaveValue("walnut");
    await expect(select(page, "heelCap")).toHaveValue("ebony");
  });

  test("refuses a size out of range until it is fixed", async ({ page }) => {
    await openDesign(page);
    await size(page, "heelLength").fill("30");
    await expect(
      inputs(page).getByText(
        d.validation.range
          .replace("{field}", n.heelLength)
          .replace("{min}", "40")
          .replace("{max}", "120"),
      ),
    ).toBeVisible();
    await expect(saveButton(page)).toBeDisabled();
    await size(page, "heelLength").fill("100");
    await expect(saveButton(page)).toBeEnabled();
  });

  test("shows the veneers and the heel on the 3D model, without moving the camera", async ({
    page,
  }) => {
    await openDesign(page, "?view=3d");
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    await preset(page, "headstock").click();
    await page.waitForTimeout(1_500);
    const plain = await model(page).screenshot();
    await select(page, "faceVeneer").selectOption({ label: en.parts.species.maple });
    await expect
      .poll(async () => changed(plain, await model(page).screenshot()), { timeout: 30_000 })
      .toBeGreaterThan(0.002);
    // Back to the default face: the same picture, so the camera did not move.
    await select(page, "faceVeneer").selectOption({ label: n.veneerDefault });
    await expect
      .poll(async () => changed(plain, await model(page).screenshot()), { timeout: 30_000 })
      .toBeLessThan(0.0005);

    await preset(page, "back").click();
    await page.waitForTimeout(1_500);
    const back = await model(page).screenshot();
    await select(page, "backVeneer").selectOption({ label: en.parts.species.maple });
    await expect
      .poll(async () => changed(back, await model(page).screenshot()), { timeout: 30_000 })
      .toBeGreaterThan(0.0005);
    await select(page, "backVeneer").selectOption({ label: n.veneerNone });
    await expect
      .poll(async () => changed(back, await model(page).screenshot()), { timeout: 30_000 })
      .toBeLessThan(0.0005);

    await preset(page, "side").click();
    await page.waitForTimeout(1_500);
    const side = await model(page).screenshot();
    await select(page, "heelStyle").selectOption("square");
    await size(page, "heelLength").fill("120");
    await expect
      .poll(async () => changed(side, await model(page).screenshot()), { timeout: 30_000 })
      .toBeGreaterThan(0.0005);
    const square = await model(page).screenshot();
    await select(page, "heelCap").selectOption({ label: en.parts.species.ebony });
    await expect
      .poll(async () => changed(square, await model(page).screenshot()), { timeout: 30_000 })
      .toBeGreaterThan(0.0002);
  });

  test("shows the saved choices read-only to an administrator", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      heel_style: "square",
      volute: true,
      volute_length_mm: 30,
      headstock_back_veneer: "koa",
    });
    await signIn(page, ADMIN, `/designs/${design.id}`);
    await expect(select(page, "heelStyle")).toHaveValue("square");
    await expect(select(page, "heelStyle")).toBeDisabled();
    await expect(size(page, "heelLength")).toHaveAttribute("readonly", "");
    await expect(volute(page)).toBeDisabled();
    await expect(size(page, "voluteLength")).toHaveValue("30");
    await expect(select(page, "backVeneer")).toHaveValue("koa");
    await expect(select(page, "backVeneer")).toBeDisabled();
    await expect(select(page, "faceVeneer")).toBeDisabled();
  });

  test("copies the choices with Duplicate", async ({ page }) => {
    await openDesign(page, "", { heel_style: "pointed", headstock_face_veneer: "koa" });
    await page.getByRole("button", { name: d.detail.more }).click();
    await page.getByRole("menuitem", { name: d.detail.duplicate }).click();
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toHaveText(
      d.duplicate.name.replace("{name}", "OM #1"),
    );
    await expect(select(page, "heelStyle")).toHaveValue("pointed");
    await expect(select(page, "faceVeneer")).toHaveValue("koa");
  });

  test("is in French", async ({ page }) => {
    await openDesign(page);
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    await expect(select(page, "heelStyle", fr.designs).locator("option:checked")).toHaveText(
      fr.designs.neck.style.rounded,
    );
    await expect(select(page, "backVeneer", fr.designs).locator("option:checked")).toHaveText(
      fr.designs.neck.veneerNone,
    );
    await expect(select(page, "heelCap", fr.designs)).toBeVisible();
    expect(fr.designs.neck.heelCap).toBe("Calotte du talon");
    await expect(
      page.getByRole("switch", { name: fr.designs.neck.volute, exact: true }),
    ).toBeVisible();
  });

  test("the server refuses an unknown style, sizes out of range and other species", async () => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const path = `guitar_designs?id=eq.${design.id}`;
    for (const payload of [
      { heel_style: "carved" },
      { heel_length_mm: 30 },
      { heel_gap_mm: 41 },
      { volute_length_mm: 100 },
      { headstock_face_veneer: "oak" },
      { headstock_back_veneer: "plastic" },
      { heel_cap: "oak" },
    ]) {
      const refused = await fakeSupabase.rest(LUTHIER, "PATCH", path, payload);
      expect(refused.status, JSON.stringify(payload)).toBeGreaterThanOrEqual(400);
    }
    expect(await storedDesign(design.id)).toMatchObject({
      heel_style: "rounded",
      heel_length_mm: 80,
      volute_length_mm: 45,
      headstock_face_veneer: null,
    });
    // Another user's design is not changed.
    const other = await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Admin's OM" });
    const update = await fakeSupabase.rest(LUTHIER, "PATCH", `guitar_designs?id=eq.${other.id}`, {
      heel_style: "square",
    });
    expect(update.body).toEqual([]);
    expect((await storedDesign(other.id)).heel_style).toBe("rounded");
  });
});
