// traced-bridge end to end: tracing a bridge from a photo, using and saving it, leaving it,
// and the saddle warning.
import { expect, type Page, test } from "@playwright/test";
import {
  bellyBridge,
  mirrored,
  Sketch,
  toPixels,
} from "../../../packages/geometry/src/test-support/sketch.ts";
import type { Point } from "../../../packages/geometry/src/types.ts";
import { encodeGrayPng } from "./png";
import { ADMIN, en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const d = en.designs;
const tr = d.trace.bridge;
const WIDTH = 800;
const HEIGHT = 400;

/** A drawing of a belly bridge 152 × 35 mm, 4 px per mm, with a saddle slot and pin holes. */
function bridgePhoto() {
  const placement = { scale: 4, neck: [400, 130] as const };
  const at = (p: Point) => toPixels(placement, p);
  const half = bellyBridge();
  const sketch = new Sketch(WIDTH, HEIGHT);
  sketch.line([...mirrored(half), half[0] as Point].map(at), 3);
  sketch.line([at([-36, 8]), at([36, 6]), at([36, 9]), at([-36, 11]), at([-36, 8])], 2);
  for (let k = 0; k < 6; k++) {
    const circle: Point[] = [];
    for (let j = 0; j <= 24; j++) {
      const a = (j / 24) * 2 * Math.PI;
      circle.push(at([-27 + k * 10.8 + 2.5 * Math.cos(a), 18 + 2.5 * Math.sin(a)]));
    }
    sketch.line(circle, 2);
  }
  return {
    file: {
      name: "bridge.png",
      mimeType: "image/png",
      buffer: encodeGrayPng(WIDTH, HEIGHT, sketch.data),
    },
    front: at([0, 0]),
    back: at([0, 35]),
  };
}

/** A traced rectangle 152 × 18 mm: too shallow for a 9 mm bass compensation. */
const SHALLOW = {
  width: 152,
  depth: 18,
  points: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
};

const traceDialog = (page: Page, title = tr.title) => page.getByRole("dialog", { name: title });
const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const inputs = (page: Page) => page.getByRole("region", { name: d.detail.inputs });
const field = (page: Page, key: keyof typeof d.fields) =>
  inputs(page).getByRole("spinbutton", { name: d.fields[key], exact: true });
const bridgeSelect = (page: Page, names = d) =>
  page
    .getByRole("region", { name: names.detail.inputs })
    .getByRole("combobox", { name: names.fields.bridgeShape });
const planBridge = (page: Page) => page.getByTestId("design-plan").locator("[data-part='bridge']");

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
  await photo.click({ position: { x: (x / WIDTH) * box.width, y: (y / HEIGHT) * box.height } });
}

async function uploadAndMark(page: Page) {
  const photo = bridgePhoto();
  await page.getByRole("button", { name: tr.open }).click();
  await traceDialog(page).getByLabel(d.trace.choose).setInputFiles(photo.file);
  await expect(traceDialog(page)).toContainText(tr.markNeck);
  await tapPhoto(page, photo.front);
  await expect(traceDialog(page)).toContainText(tr.markTail);
  await tapPhoto(page, photo.back);
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("tracing a bridge", () => {
  test("traces a drawn belly bridge, uses it and saves it", async ({ page }) => {
    const design = await openDesign(page);
    await uploadAndMark(page);
    await expect(traceDialog(page).getByRole("button", { name: tr.neck })).toBeVisible();
    await expect(traceDialog(page).getByRole("button", { name: tr.tail })).toBeVisible();
    const width = traceDialog(page).getByRole("spinbutton", { name: d.fields.bridgeWidth });
    await expect(width).toHaveValue("152");
    await width.fill("160");
    await traceDialog(page).getByRole("button", { name: d.trace.trace, exact: true }).click();
    const result = page.getByTestId("trace-result");
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(result).toContainText(`${d.fields.bridgeWidth}160 mm`);
    await expect(result).toContainText(tr.legendFitted);
    await traceDialog(page).getByRole("button", { name: tr.use }).click();

    await expect(traceDialog(page)).toHaveCount(0);
    await expect(unsaved(page)).toBeVisible();
    await expect(bridgeSelect(page)).toHaveValue("traced");
    await expect(page.getByTestId("traced-bridge-size")).toContainText("160 ×");
    await expect(planBridge(page)).toHaveAttribute("data-shape", "traced");
    await expect(planBridge(page)).toHaveJSProperty("tagName", "polygon");
    await expect(field(page, "scaleLength")).toHaveValue("645.2");
    await page.getByRole("button", { name: d.detail.save }).click();
    await expect(page.getByRole("region", { name: en.toast.region })).toContainText(d.detail.saved);

    const stored = (await fakeSupabase.designs()).find((one) => one.id === design.id);
    expect(stored?.bridge_shape).toBe("traced");
    const outline = stored?.bridge_outline as { width: number; depth: number; points: number[][] };
    expect(outline.width).toBe(160);
    // Drawn 35 mm deep over 152 mm, traced at 160 mm wide.
    expect(Math.abs(outline.depth - (35 * 160) / 152)).toBeLessThanOrEqual(1);
    expect(outline.points[0]?.[0]).toBe(0);
    expect(outline.points.at(-1)?.[0]).toBe(0);

    await page.reload();
    await expect(bridgeSelect(page)).toHaveValue("traced");
    await expect(page.getByTestId("traced-bridge-size")).toContainText("160 ×");
  });

  test("says when the marks are too close together", async ({ page }) => {
    await openDesign(page);
    const photo = bridgePhoto();
    await page.getByRole("button", { name: tr.open }).click();
    await traceDialog(page).getByLabel(d.trace.choose).setInputFiles(photo.file);
    await tapPhoto(page, photo.front);
    await tapPhoto(page, [photo.front[0], photo.front[1] + 40]);
    // Moved with the keyboard to 15 px from the first.
    const back = traceDialog(page).getByRole("button", { name: tr.tail });
    await back.press("Shift+ArrowUp");
    await back.press("Shift+ArrowUp");
    for (let k = 0; k < 5; k++) await back.press("ArrowUp");
    await traceDialog(page).getByRole("button", { name: d.trace.trace, exact: true }).click();
    await expect(traceDialog(page).getByRole("alert")).toHaveText(tr.failure.tooShort);
  });
});

test.describe("a traced bridge", () => {
  test("asks before replacing a traced bridge", async ({ page }) => {
    await openDesign(page, { bridge_shape: "traced", bridge_outline: SHALLOW });
    await expect(bridgeSelect(page)).toHaveValue("traced");
    await expect(page.getByTestId("traced-bridge-size")).toHaveText("Traced bridge: 152 × 18 mm");
    await bridgeSelect(page).selectOption("pyramid");
    const dialog = page.getByRole("dialog", { name: d.bridgeChange.title });
    await expect(dialog).toContainText(d.bridgeChange.message);
    await dialog.getByRole("button", { name: d.bridgeChange.confirm }).click();
    await expect(bridgeSelect(page)).toHaveValue("pyramid");
    await expect(bridgeSelect(page).locator("option")).toHaveText([
      d.bridgeShape.belly,
      d.bridgeShape.rectangle,
      d.bridgeShape.pyramid,
    ]);
    await expect(page.getByTestId("traced-bridge-size")).toHaveCount(0);
  });

  test("warns when the saddle is not on the bridge", async ({ page }) => {
    await openDesign(page, { bridge_shape: "traced", bridge_outline: SHALLOW });
    await expect(page.getByText(d.warnings.saddleOffBridge)).toHaveCount(0);
    await field(page, "compBass").fill("9");
    await expect(page.getByText(d.warnings.saddleOffBridge).first()).toBeVisible();
    await field(page, "compBass").fill("7");
    await expect(page.getByText(d.warnings.saddleOffBridge)).toHaveCount(0);
  });

  test("shows no trace action to an administrator", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      bridge_shape: "traced",
      bridge_outline: SHALLOW,
    });
    await signIn(page, ADMIN, `/designs/${design.id}`);
    await expect(heading(page)).toHaveText("OM #1");
    await expect(bridgeSelect(page)).toBeDisabled();
    await expect(bridgeSelect(page)).toHaveValue("traced");
    await expect(page.getByRole("button", { name: tr.open })).toHaveCount(0);
  });

  test("is in French", async ({ page }) => {
    await openDesign(page, { bridge_shape: "traced", bridge_outline: SHALLOW });
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    await expect(bridgeSelect(page, fr.designs).locator("option:checked")).toHaveText(
      fr.designs.bridgeShape.traced,
    );
    await expect(page.getByTestId("traced-bridge-size")).toHaveText("Chevalet tracé : 152 × 18 mm");
    await page.getByRole("button", { name: fr.designs.trace.bridge.open }).click();
    await expect(traceDialog(page, fr.designs.trace.bridge.title)).toBeVisible();
  });
});

test.describe("bridge tracing on a phone @phone", () => {
  test("traces a bridge by tapping", async ({ page }) => {
    await openDesign(page);
    await uploadAndMark(page);
    await traceDialog(page).getByRole("button", { name: d.trace.trace, exact: true }).click();
    await expect(page.getByTestId("trace-result")).toBeVisible({ timeout: 20_000 });
    await traceDialog(page).getByRole("button", { name: tr.use }).click();
    await expect(unsaved(page)).toBeVisible();
    await expect(bridgeSelect(page)).toHaveValue("traced");
  });
});
