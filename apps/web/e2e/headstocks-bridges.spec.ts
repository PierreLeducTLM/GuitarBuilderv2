// headstocks-bridges end to end: choosing headstock and bridge shapes, and tracing a headstock.
import { expect, type Page, test } from "@playwright/test";
import { headstock, nutPosition } from "../../../packages/geometry/src/neck.ts";
import { orchestra } from "../../../packages/geometry/src/test-support/designs.ts";
import { Sketch, toPixels } from "../../../packages/geometry/src/test-support/sketch.ts";
import type { Point } from "../../../packages/geometry/src/types.ts";
import { encodeGrayPng } from "./png";
import { ADMIN, en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const d = en.designs;
const tr = d.trace.headstock;
const SIZE = 600;

/** A drawing of a crowned headstock, 2 px per mm, upwards from the nut, with the neck's sides. */
function headstockPhoto() {
  const truth = orchestra({ headstockShape: "crowned" });
  const placement = { scale: 2, neck: [300, 500] as const, angle: Math.PI };
  const at = (p: Point) => toPixels(placement, p);
  const nut = nutPosition(truth);
  const outline = headstock(truth).map(([x, y]): Point => [x, nut - y]);
  const sketch = new Sketch(SIZE, SIZE);
  sketch.line(outline.map(at), 3);
  const halfNut = truth.nutWidth / 2;
  for (const s of [-1, 1]) sketch.line([at([s * halfNut, 0]), at([s * (halfNut + 3), -80])], 3);
  sketch.line([at([-halfNut, 0]), at([halfNut, 0])], 3);
  return {
    file: {
      name: "headstock.png",
      mimeType: "image/png",
      buffer: encodeGrayPng(SIZE, SIZE, sketch.data),
    },
    nut: at([0, 0]),
    tip: at([0, truth.headstockLength]),
  };
}

const traceDialog = (page: Page, title = tr.title) => page.getByRole("dialog", { name: title });
const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const inputs = (page: Page) => page.getByRole("region", { name: d.detail.inputs });
const field = (page: Page, key: keyof typeof d.fields) =>
  inputs(page).getByRole("spinbutton", { name: d.fields[key], exact: true });
const select = (page: Page, key: "headstockShape" | "bridgeShape", names = d) =>
  page
    .getByRole("region", { name: names.detail.inputs })
    .getByRole("combobox", { name: names.fields[key] });

async function openDesign(page: Page, overrides: Record<string, unknown> = {}) {
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...overrides,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}`);
  await expect(heading(page)).toHaveText("OM #1");
  return design;
}

async function tapPhoto(page: Page, [x, y]: readonly [number, number]) {
  const photo = page.getByTestId("trace-photo");
  const box = await photo.boundingBox();
  if (!box) throw new Error("the photo is not shown");
  await photo.click({ position: { x: (x / SIZE) * box.width, y: (y / SIZE) * box.height } });
}

async function uploadAndMark(page: Page) {
  const photo = headstockPhoto();
  await page.getByRole("button", { name: tr.open }).click();
  await traceDialog(page).getByLabel(d.trace.choose).setInputFiles(photo.file);
  await expect(traceDialog(page)).toContainText(tr.markNeck);
  await tapPhoto(page, photo.nut);
  await expect(traceDialog(page)).toContainText(tr.markTail);
  await tapPhoto(page, photo.tip);
}

const TRACED_OUTLINE = [
  [0.6, 0.01],
  [1, 0.15],
  [1, 0.95],
  [0, 1],
];

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("headstock and bridge shapes", () => {
  test("chooses a crowned headstock and a pyramid bridge, and saves them", async ({ page }) => {
    const design = await openDesign(page);
    await expect(select(page, "headstockShape")).toHaveValue("paddle");
    await expect(select(page, "bridgeShape")).toHaveValue("belly");
    await select(page, "headstockShape").selectOption("crowned");
    await select(page, "bridgeShape").selectOption("pyramid");
    await expect(unsaved(page)).toBeVisible();
    await expect(page.locator("[data-part='bridge-ridge']")).toHaveCount(2);
    await expect(page.locator("[data-part='bridge']")).toHaveAttribute("data-shape", "pyramid");

    await page.getByRole("button", { name: d.detail.save }).click();
    await expect(page.getByRole("region", { name: en.toast.region })).toContainText(d.detail.saved);
    const stored = (await fakeSupabase.designs()).find((one) => one.id === design.id);
    expect(stored).toMatchObject({
      headstock_shape: "crowned",
      headstock_outline: null,
      bridge_shape: "pyramid",
    });
    await page.reload();
    await expect(select(page, "headstockShape")).toHaveValue("crowned");
    await expect(select(page, "bridgeShape")).toHaveValue("pyramid");
  });

  test("gives a classical design a rectangle bridge", async ({ page }) => {
    await openDesign(page, { guitar_type: "classical", body_shape: "classical" });
    await expect(select(page, "bridgeShape")).toHaveValue("rectangle");
  });

  test("asks before replacing a traced headstock", async ({ page }) => {
    await openDesign(page, { headstock_shape: "traced", headstock_outline: TRACED_OUTLINE });
    await expect(select(page, "headstockShape")).toHaveValue("traced");
    await select(page, "headstockShape").selectOption("tapered");
    const dialog = page.getByRole("dialog", { name: d.headstockChange.title });
    await expect(dialog).toContainText(d.headstockChange.message);
    await dialog.getByRole("button", { name: d.headstockChange.confirm }).click();
    await expect(select(page, "headstockShape")).toHaveValue("tapered");
    await expect(select(page, "headstockShape").locator("option")).toHaveText([
      d.headstockShape.paddle,
      d.headstockShape.tapered,
      d.headstockShape.crowned,
    ]);
    await expect(field(page, "headstockWidth")).toHaveValue("76");
  });

  test("shows the shapes read-only to an administrator, without the trace action", async ({
    page,
  }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, ADMIN, `/designs/${design.id}`);
    await expect(heading(page)).toHaveText("OM #1");
    await expect(select(page, "headstockShape")).toBeDisabled();
    await expect(select(page, "bridgeShape")).toBeDisabled();
    await expect(page.getByRole("button", { name: tr.open })).toHaveCount(0);
  });

  test("is in French", async ({ page }) => {
    await openDesign(page);
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    await expect(select(page, "headstockShape", fr.designs).locator("option:checked")).toHaveText(
      fr.designs.headstockShape.paddle,
    );
    await expect(select(page, "bridgeShape", fr.designs).locator("option:checked")).toHaveText(
      fr.designs.bridgeShape.belly,
    );
    await page.getByRole("button", { name: fr.designs.trace.headstock.open }).click();
    await expect(traceDialog(page, fr.designs.trace.headstock.title)).toBeVisible();
  });
});

test.describe("tracing a headstock", () => {
  test("traces a drawn crowned headstock, uses it and saves it", async ({ page }) => {
    const design = await openDesign(page, { scale_length_mm: 632.5 });
    await uploadAndMark(page);
    const length = traceDialog(page).getByRole("spinbutton", { name: d.fields.headstockLength });
    await length.fill("190");
    await traceDialog(page).getByRole("button", { name: d.trace.trace, exact: true }).click();
    const result = page.getByTestId("trace-result");
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(result).toContainText(`${d.fields.headstockLength}190 mm`);
    await traceDialog(page).getByRole("button", { name: tr.use }).click();

    await expect(traceDialog(page)).toHaveCount(0);
    await expect(unsaved(page)).toBeVisible();
    await expect(select(page, "headstockShape")).toHaveValue("traced");
    await expect(field(page, "headstockLength")).toHaveValue("190");
    await expect(field(page, "scaleLength")).toHaveValue("632.5");
    await page.getByRole("button", { name: d.detail.save }).click();
    await expect(page.getByRole("region", { name: en.toast.region })).toContainText(d.detail.saved);

    const stored = (await fakeSupabase.designs()).find((one) => one.id === design.id);
    expect(stored?.headstock_shape).toBe("traced");
    expect(stored?.headstock_length_mm).toBe(190);
    // Drawn 76 mm wide over 175 mm, traced at 190 mm long.
    expect(Math.abs(Number(stored?.headstock_width_mm) - (76 * 190) / 175)).toBeLessThanOrEqual(
      1.5,
    );
    const outline = stored?.headstock_outline as number[][];
    expect(outline.length).toBeGreaterThanOrEqual(2);
    expect(outline.at(-1)).toEqual([0, 1]);

    await page.reload();
    await expect(select(page, "headstockShape")).toHaveValue("traced");
  });
});

test.describe("headstock tracing on a phone @phone", () => {
  test("traces a headstock by tapping", async ({ page }) => {
    await openDesign(page);
    await uploadAndMark(page);
    await traceDialog(page).getByRole("button", { name: d.trace.trace, exact: true }).click();
    await expect(page.getByTestId("trace-result")).toBeVisible({ timeout: 20_000 });
    await traceDialog(page).getByRole("button", { name: tr.use }).click();
    await expect(unsaved(page)).toBeVisible();
    await expect(select(page, "headstockShape")).toHaveValue("traced");
  });
});
