// sketch-tracing end to end: a drawn sketch is uploaded, marked, traced, used and saved.
import { expect, type Page, type Request, test } from "@playwright/test";
import { orchestra } from "../../../packages/geometry/src/test-support/designs.ts";
import {
  circlePixels,
  outlinePixels,
  Sketch,
  toPixels,
} from "../../../packages/geometry/src/test-support/sketch.ts";
import { encodeGrayPng } from "./png";
import { ADMIN, en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const d = en.designs;
const tr = d.trace;

/** A drawing of the Orchestra defaults, 1.6 px per mm, with its soundhole and neck lines. */
function sketchPhoto() {
  const truth = orchestra();
  const placement = { scale: 1.6, neck: [400, 100] as const };
  const sketch = new Sketch(800, 1000);
  for (const line of outlinePixels(truth, placement)) sketch.line(line, 3);
  sketch.line(circlePixels(placement, truth.soundholePosition, truth.soundholeDiameter / 2), 3);
  sketch.line([toPixels(placement, [22, 0]), toPixels(placement, [22, -70])], 3);
  sketch.line([toPixels(placement, [-22, 0]), toPixels(placement, [-22, -70])], 3);
  return {
    file: {
      name: "sketch.png",
      mimeType: "image/png",
      buffer: encodeGrayPng(800, 1000, sketch.data),
    },
    neck: toPixels(placement, [0, 0]),
    tail: toPixels(placement, [0, truth.bodyLength]),
  };
}

const traceDialog = (page: Page, title = tr.title) => page.getByRole("dialog", { name: title });
const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const field = (page: Page, key: keyof typeof d.fields) =>
  page
    .getByRole("region", { name: d.detail.inputs })
    .getByRole("spinbutton", { name: d.fields[key], exact: true });
const shapeSelect = (page: Page) =>
  page
    .getByRole("region", { name: d.detail.inputs })
    .getByRole("combobox", { name: d.fields.bodyShape });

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

/** Clicks the shown photo at image pixel (x, y) of the 800 × 1000 sketch. */
async function tapPhoto(page: Page, [x, y]: readonly [number, number]) {
  const photo = page.getByTestId("trace-photo");
  const box = await photo.boundingBox();
  if (!box) throw new Error("the photo is not shown");
  await photo.click({ position: { x: (x / 800) * box.width, y: (y / 1000) * box.height } });
}

async function uploadAndMark(page: Page, tail?: readonly [number, number]) {
  const photo = sketchPhoto();
  await page.getByRole("button", { name: tr.open }).click();
  await traceDialog(page).getByLabel(tr.choose).setInputFiles(photo.file);
  await expect(traceDialog(page)).toContainText(tr.markNeck);
  await tapPhoto(page, photo.neck);
  await expect(traceDialog(page)).toContainText(tr.markTail);
  await tapPhoto(page, tail ?? photo.tail);
  return photo;
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("tracing a sketch", () => {
  test("traces a drawn Orchestra, uses it and saves it, without sending the photo", async ({
    page,
  }) => {
    const requests: Request[] = [];
    page.on("request", (request) => requests.push(request));
    const design = await openDesign(page, { scale_length_mm: 632.5 });
    await uploadAndMark(page);
    await traceDialog(page).getByRole("button", { name: tr.trace, exact: true }).click();

    const result = page.getByTestId("trace-result");
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(result).toContainText(`${d.fields.bodyLength}492 mm`);
    const gap = Number((await result.textContent())?.match(/Largest gap: ([\d.]+) mm/)?.[1]);
    expect(gap).toBeLessThanOrEqual(2);
    await expect(result).not.toContainText("differs from the sketch");
    await traceDialog(page).getByRole("button", { name: tr.use }).click();

    await expect(traceDialog(page)).toHaveCount(0);
    await expect(unsaved(page)).toBeVisible();
    await expect(page.getByRole("main").getByText(d.shape.traced).first()).toBeVisible();
    await expect(field(page, "scaleLength")).toHaveValue("632.5");
    await page.getByRole("button", { name: d.detail.save }).click();
    await expect(page.getByRole("region", { name: en.toast.region })).toContainText(d.detail.saved);

    const stored = (await fakeSupabase.designs()).find((one) => one.id === design.id);
    expect(stored?.body_shape).toBe("traced");
    expect(Math.abs(Number(stored?.lower_bout_width_mm) - 381)).toBeLessThanOrEqual(1);
    expect(Math.abs(Number(stored?.waist_width_mm) - 238)).toBeLessThanOrEqual(1);
    expect(stored?.scale_length_mm).toBe(632.5);
    expect(stored?.soundhole_diameter_mm).toBe(100);

    // Nothing the browser sent carries the photo.
    for (const request of requests) {
      const body = request.postDataBuffer();
      expect(request.url()).not.toContain("/storage/");
      expect(body?.includes(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ?? false).toBe(false);
      expect(body?.includes(Buffer.from([0xff, 0xd8, 0xff])) ?? false).toBe(false);
    }

    await page.reload();
    await expect(shapeSelect(page)).toHaveValue("traced");
  });

  test("says when the tail mark is off the line, and keeps the marks", async ({ page }) => {
    await openDesign(page);
    await uploadAndMark(page, [720, 960]);
    await traceDialog(page).getByRole("button", { name: tr.trace, exact: true }).click();
    await expect(traceDialog(page).getByRole("alert")).toHaveText(tr.failure.noOutline);
    await expect(traceDialog(page).getByRole("button", { name: tr.neck })).toBeVisible();
    await expect(traceDialog(page).getByRole("button", { name: tr.tail })).toBeVisible();
    await expect(traceDialog(page).getByRole("button", { name: tr.use })).toHaveCount(0);
  });

  test("says when the file is not an image", async ({ page }) => {
    await openDesign(page);
    await page.getByRole("button", { name: tr.open }).click();
    await traceDialog(page)
      .getByLabel(tr.choose)
      .setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("notes") });
    await expect(traceDialog(page).getByRole("alert")).toHaveText(tr.unreadable);
  });

  test("Cancel after a trace changes nothing", async ({ page }) => {
    await openDesign(page);
    await uploadAndMark(page);
    await traceDialog(page).getByRole("button", { name: tr.trace, exact: true }).click();
    await expect(page.getByTestId("trace-result")).toBeVisible({ timeout: 15_000 });
    await traceDialog(page).getByRole("button", { name: en.dialog.cancel }).click();
    await expect(traceDialog(page)).toHaveCount(0);
    await expect(unsaved(page)).toHaveCount(0);
    await expect(shapeSelect(page)).toHaveValue("orchestra");
    await expect(field(page, "lowerBoutWidth")).toHaveValue("381");
  });

  test("is in French", async ({ page }) => {
    await openDesign(page, { body_shape: "traced" });
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    const f = fr.designs.trace;
    await page.getByRole("button", { name: f.open }).click();
    await expect(traceDialog(page, f.title)).toBeVisible();
    await expect(traceDialog(page, f.title).getByLabel(f.choose)).toBeAttached();
    await traceDialog(page, f.title).getByRole("button", { name: fr.dialog.cancel }).click();
    const select = page
      .getByRole("region", { name: fr.designs.detail.inputs })
      .getByRole("combobox", { name: fr.designs.fields.bodyShape });
    await expect(select.locator("option:checked")).toHaveText(fr.designs.shape.traced);
  });
});

test.describe("the Traced shape", () => {
  test("shows Traced on the library card and in the bar", async ({ page }) => {
    await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "Sketch #1",
      body_shape: "traced",
    });
    await signIn(page, LUTHIER, "/designs");
    const card = page.getByRole("main").getByRole("link", { name: /Sketch #1/ });
    await expect(card).toContainText(d.shape.traced);
    await card.click();
    await expect(heading(page)).toHaveText("Sketch #1");
    await expect(shapeSelect(page)).toHaveValue("traced");
  });

  test("a built-in shape replaces a traced one, and Traced is no longer listed", async ({
    page,
  }) => {
    await openDesign(page, { body_shape: "traced" });
    await shapeSelect(page).selectOption("dreadnought");
    await page
      .getByRole("dialog", { name: d.shapeChange.title })
      .getByRole("button", { name: d.shapeChange.confirm })
      .click();
    await expect(shapeSelect(page)).toHaveValue("dreadnought");
    await expect(shapeSelect(page).locator("option")).toHaveText([
      d.shape.classical,
      d.shape.orchestra,
      d.shape.dreadnought,
    ]);
    await expect(field(page, "lowerBoutWidth")).toHaveValue("397");
  });

  test("is not offered to an administrator reading another user's design", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, ADMIN, `/designs/${design.id}`);
    await expect(heading(page)).toHaveText("OM #1");
    await expect(page.getByRole("button", { name: tr.open })).toHaveCount(0);
  });
});

test.describe("tracing on a phone @phone", () => {
  test("fills the screen, fits the photo and traces by tapping", async ({ page }) => {
    await openDesign(page);
    await uploadAndMark(page);
    const viewport = page.viewportSize();
    const box = await page.getByTestId("trace-photo").boundingBox();
    expect(box && viewport).toBeTruthy();
    if (!box || !viewport) return;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    await traceDialog(page).getByRole("button", { name: tr.trace, exact: true }).click();
    await expect(page.getByTestId("trace-result")).toBeVisible({ timeout: 20_000 });
    await traceDialog(page).getByRole("button", { name: tr.use }).click();
    await expect(unsaved(page)).toBeVisible();
    await expect(shapeSelect(page)).toHaveValue("traced");
  });
});
