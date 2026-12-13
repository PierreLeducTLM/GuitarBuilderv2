// guitar-3d-view end to end: the Plan / 3D switch and the WebGL viewer, drawn by
// Chromium's SwiftShader (playwright.config.ts turns it on for headless runs).
import { expect, type Page, test } from "@playwright/test";
import { decodePng } from "./png";
import { en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const d = en.designs;
const v = d.view3d;

const switchGroup = (page: Page, label = d.view.label) => page.getByRole("group", { name: label });
const viewOption = (page: Page, name: string) => switchGroup(page).getByRole("radio", { name });
const model = (page: Page, name = "OM #1") =>
  page.getByRole("img", { name: v.label.replace("{name}", name) });
const plan = (page: Page, name = "OM #1") =>
  page.getByRole("img", { name: d.plan.label.replace("{name}", name) });
const presets = (page: Page) => page.getByRole("group", { name: v.views });
const preset = (page: Page, key: keyof typeof v.presets) =>
  presets(page).getByRole("button", { name: v.presets[key], exact: true });
const inputs = (page: Page) => page.getByRole("region", { name: d.detail.inputs });
const field = (page: Page, key: keyof typeof d.fields) =>
  inputs(page).getByRole("spinbutton", { name: d.fields[key], exact: true });

async function openDesign(page: Page, overrides: Record<string, unknown> = {}, query = "") {
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...overrides,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}${query}`);
  return design;
}

/** Waits until the model is drawn: the centre of the canvas differs from its corner. */
async function expectPainted(page: Page) {
  await expect
    .poll(
      async () => {
        const pixels = decodePng(await model(page).screenshot());
        const centre = pixels.at(Math.floor(pixels.width / 2), Math.floor(pixels.height / 2));
        const corner = pixels.at(4, 4);
        return centre.slice(0, 3).reduce((sum, c, i) => sum + Math.abs(c - (corner[i] ?? 0)), 0);
      },
      // CI's software WebGL (SwiftShader) can take well over 15 s for the first frame.
      { timeout: 45_000 },
    )
    .toBeGreaterThan(30);
}

/**
 * The box round the guitar's pixels (those clearly unlike the background near a corner), as
 * shares of the view's width and height.
 */
async function guitarBox(page: Page) {
  const pixels = decodePng(await model(page).screenshot());
  // Inside the frame's rounded corner, where no view puts the guitar.
  const corner = pixels.at(24, 24);
  let [left, right, top, bottom] = [1, 0, 1, 0];
  // The frame's border and rounded corners are left out.
  const margin = 10;
  for (let y = margin; y < pixels.height - margin; y += 2) {
    for (let x = margin; x < pixels.width - margin; x += 2) {
      const p = pixels.at(x, y);
      const away = p.slice(0, 3).reduce((sum, c, i) => sum + Math.abs(c - (corner[i] ?? 0)), 0);
      if (away <= 40) continue;
      left = Math.min(left, x / pixels.width);
      right = Math.max(right, x / pixels.width);
      top = Math.min(top, y / pixels.height);
      bottom = Math.max(bottom, y / pixels.height);
    }
  }
  return {
    width: right - left,
    height: bottom - top,
    /** How many times wider than tall the guitar is on screen. */
    aspect: ((right - left) * pixels.width) / Math.max(1, (bottom - top) * pixels.height),
  };
}

async function screenshotOfModel(page: Page) {
  return (await model(page).screenshot()).toString("base64");
}

// Drawing on the CPU is slow on shared CI runners: give these tests room.
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("3D view", () => {
  test("opens from the switch, keeps the address and paints the model", async ({ page }) => {
    const design = await openDesign(page);
    await expect(viewOption(page, d.view.plan)).toBeChecked();
    await expect(plan(page)).toBeVisible();

    await viewOption(page, d.view.model).check();
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}\\?view=3d$`));
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    await expect(plan(page)).toHaveCount(0);
    await expect(model(page)).toHaveAttribute("aria-describedby", /.+/);
    await expectPainted(page);
    await expect(preset(page, "threeQuarter")).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(viewOption(page, d.view.model)).toBeChecked();
    await expect(model(page)).toBeVisible({ timeout: 15_000 });

    await viewOption(page, d.view.plan).check();
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}$`));
    await expect(plan(page)).toBeVisible();
  });

  test("moves to the presets, resets the view and shows the reflection lines", async ({ page }) => {
    await openDesign(page, {}, "?view=3d");
    await expectPainted(page);
    const start = await screenshotOfModel(page);

    await preset(page, "headstock").click();
    await expect(preset(page, "headstock")).toHaveAttribute("aria-pressed", "true");
    await expect(preset(page, "threeQuarter")).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => screenshotOfModel(page)).not.toBe(start);

    await page.getByRole("button", { name: v.reset }).click();
    await expect(preset(page, "threeQuarter")).toHaveAttribute("aria-pressed", "true");

    await expect.poll(() => screenshotOfModel(page)).toBe(start);
    const reflection = page.getByRole("switch", { name: v.reflection });
    await reflection.click();
    await expect(reflection).toBeChecked();
    await expect.poll(() => screenshotOfModel(page)).not.toBe(start);
    await reflection.click();
    await expect.poll(() => screenshotOfModel(page)).toBe(start);
  });

  test("frames the rosette, and lays the guitar down in the playing position", async ({ page }) => {
    await openDesign(page, {}, "?view=3d");
    await expectPainted(page);
    const start = await screenshotOfModel(page);
    // Upright, the guitar is taller than it is wide.
    const upright = await guitarBox(page);
    expect(upright.height).toBeGreaterThan(upright.width);

    await preset(page, "rosette").click();
    await expect(preset(page, "rosette")).toHaveAttribute("aria-pressed", "true");
    // Close up, the top fills the view from edge to edge.
    await expect
      .poll(async () => (await guitarBox(page)).width, { timeout: 15_000 })
      .toBeGreaterThan(0.9);
    expect((await guitarBox(page)).height).toBeGreaterThan(0.9);

    await preset(page, "playing").click();
    await expect(preset(page, "playing")).toHaveAttribute("aria-pressed", "true");
    // Lying down: the whole guitar across the view, wider than it is tall.
    await expect
      .poll(
        async () => {
          const box = await guitarBox(page);
          return box.width > 0.8 && box.height < box.width / 2;
        },
        { timeout: 15_000 },
      )
      .toBe(true);
    // Back to upright with "Reset view": the same picture as at the start.
    await page.getByRole("button", { name: v.reset }).click();
    await expect.poll(() => screenshotOfModel(page), { timeout: 15_000 }).toBe(start);
  });

  test("goes full screen with the presets, and leaves with Escape or the exit control", async ({
    page,
  }) => {
    await openDesign(page, {}, "?view=3d");
    await expectPainted(page);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport");
    await page.getByRole("button", { name: v.fullScreen }).click();
    const viewer = page.getByTestId("model-viewer");
    await expect(viewer).toHaveAttribute("data-full", "true");
    // Focus moves to the model, so the arrow keys turn it at once.
    await expect(model(page)).toBeFocused();
    // The view covers the screen, the preset views stay on it, and they work there.
    await expect
      .poll(async () => (await viewer.boundingBox())?.width ?? 0)
      .toBeGreaterThan(viewport.width - 2);
    expect((await viewer.boundingBox())?.height ?? 0).toBeGreaterThan(viewport.height - 2);
    for (const key of ["front", "rosette", "playing"] as const) {
      await expect(preset(page, key)).toBeInViewport();
    }
    await preset(page, "playing").click();
    await expect(preset(page, "playing")).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(
        async () => {
          const box = await guitarBox(page);
          return box.width > 0.8 && box.aspect > 1.4;
        },
        { timeout: 15_000 },
      )
      .toBe(true);
    await model(page).focus();
    await page.keyboard.press("Escape");
    await expect(viewer).not.toHaveAttribute("data-full", "true");
    await expect(page.getByRole("button", { name: v.fullScreen })).toBeFocused();
    expect((await viewer.boundingBox())?.width ?? 0).toBeLessThan(viewport.width - 100);

    await page.getByRole("button", { name: v.fullScreen }).click();
    await expect(viewer).toHaveAttribute("data-full", "true");
    await page.getByRole("button", { name: v.exitFullScreen }).click();
    await expect(viewer).not.toHaveAttribute("data-full", "true");
    await expect(page.getByRole("button", { name: v.fullScreen })).toBeVisible();
  });

  test("rebuilds on a depth change without moving the camera, and marks invalid input", async ({
    page,
  }) => {
    await openDesign(page, {}, "?view=3d");
    await expectPainted(page);
    await preset(page, "side").click();
    await expect.poll(() => screenshotOfModel(page)).not.toBe("");
    const side = await screenshotOfModel(page);

    await field(page, "depthTail").fill("130");
    await expect.poll(() => screenshotOfModel(page)).not.toBe(side);
    await expect(preset(page, "side")).toHaveAttribute("aria-pressed", "true");

    await field(page, "bodyLength").fill("");
    await expect(page.getByRole("status").filter({ hasText: v.invalid })).toBeVisible();
    await field(page, "bodyLength").fill("492");
    await expect(page.getByRole("status").filter({ hasText: v.invalid })).toHaveCount(0);
  });

  test("keeps unsaved changes across the switch", async ({ page }) => {
    await openDesign(page);
    await field(page, "waistWidth").fill("240");
    await expect(page.getByTestId("unsaved")).toBeVisible();
    await viewOption(page, d.view.model).check();
    await expect(model(page)).toBeVisible({ timeout: 15_000 });
    await viewOption(page, d.view.plan).check();
    await expect(field(page, "waistWidth")).toHaveValue("240");
    await expect(page.getByTestId("unsaved")).toBeVisible();
  });

  test("turns with the arrow keys", async ({ page }) => {
    await openDesign(page, {}, "?view=3d");
    await expectPainted(page);
    const start = await screenshotOfModel(page);
    await model(page).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(preset(page, "threeQuarter")).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => screenshotOfModel(page)).not.toBe(start);
  });

  test("explains that classical designs have no 3D view yet", async ({ page }) => {
    await openDesign(page, { guitar_type: "classical", body_shape: "classical" }, "?view=3d");
    await expect(page.getByText(v.classical)).toBeVisible();
    await expect(model(page)).toHaveCount(0);
  });

  test("falls back to a message without WebGL, and the plan still works", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...rest: unknown[]
      ) {
        if (type.startsWith("webgl")) return null;
        return (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await openDesign(page, {}, "?view=3d");
    await expect(page.getByText(v.unavailable)).toBeVisible({ timeout: 15_000 });
    await viewOption(page, d.view.plan).check();
    await expect(plan(page)).toBeVisible();
  });

  test("speaks French", async ({ page }) => {
    await openDesign(page, {}, "?view=3d");
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    const f = fr.designs;
    await expect(
      switchGroup(page, f.view.label).getByRole("radio", { name: "Plan" }),
    ).toBeVisible();
    await expect(switchGroup(page, f.view.label).getByRole("radio", { name: "3D" })).toBeChecked();
    const group = page.getByRole("group", { name: f.view3d.views });
    for (const name of ["Face", "Trois-quarts", "Profil", "Dos", "Tête", "Chevalet"]) {
      await expect(group.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Réinitialiser la vue" })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Lignes de reflet" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Vue 3D de OM #1" })).toBeVisible();
  });
});

test.describe("3D view on a phone @phone", () => {
  test("sits above the inputs, at least 360 px tall, within the screen", async ({ page }) => {
    await openDesign(page, {}, "?view=3d");
    await expectPainted(page);
    const box = await model(page).boundingBox();
    const inputsBox = await inputs(page).boundingBox();
    const width = page.viewportSize()?.width ?? 0;
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(360);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(inputsBox?.y ?? 0);
    for (const control of await page
      .locator("main button, main [role=switch], main input[type=radio]")
      .all()) {
      const b = await control.boundingBox();
      if (b) expect(b.x + b.width).toBeLessThanOrEqual(width + 1);
    }
  });
});
