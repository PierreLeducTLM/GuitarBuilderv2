// Review captures of the 3D view (guitar-3d-view, Approved Look). Not a test: it saves
// images for the owner to compare with docs/design/guitar-3d-look/.
import { expect, type Page, test } from "@playwright/test";
import { en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "../e2e/support";

const v = en.designs.view3d;
const OUT = "test-results/look";
const PRESETS = ["threeQuarter", "front", "side", "back", "headstock", "bridge"] as const;
const REFLECTION = ["threeQuarter", "side"] as const;

const model = (page: Page, name: string) =>
  page.getByRole("img", { name: v.label.replace("{name}", name) });

/** Waits until two screenshots in a row are the same: the camera has stopped. */
async function settled(page: Page, name: string): Promise<Buffer> {
  let previous = "";
  for (let i = 0; i < 40; i++) {
    const shot = await model(page, name).screenshot();
    const now = shot.toString("base64");
    if (now === previous) return shot;
    previous = now;
    await page.waitForTimeout(250);
  }
  throw new Error("The 3D view did not settle");
}

for (const shape of ["orchestra", "dreadnought"] as const) {
  test(`captures the ${shape} defaults`, async ({ page }) => {
    await seedAccounts();
    const name = shape === "orchestra" ? "OM #1" : "D #1";
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name,
      guitar_type: "steel_string",
      body_shape: shape,
    });
    await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
    await expect(model(page, name)).toBeVisible({ timeout: 30_000 });
    const presets = page.getByRole("group", { name: v.views });
    for (const preset of PRESETS) {
      await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
      await settled(page, name);
      await model(page, name).screenshot({ path: `${OUT}/${shape}-${preset}.png` });
    }
    await page.getByRole("switch", { name: v.reflection }).click();
    for (const preset of REFLECTION) {
      await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
      await settled(page, name);
      await model(page, name).screenshot({ path: `${OUT}/${shape}-reflection-${preset}.png` });
    }
  });
}

/** design-woods: every species of the finish tokens on an Orchestra, for the review. */
const WOOD_SETS = [
  {
    file: "woods-cedar-koa",
    parts: {
      top: ["cedar", 2],
      back: ["koa", 2],
      sides: ["koa", 2],
      neck: ["maple", 1],
      fretboard: ["rosewood", 1],
      bridge: ["rosewood", 1],
      binding: ["walnut", 1],
    },
  },
  {
    file: "woods-maple-walnut",
    parts: {
      top: ["spruce", 1],
      back: ["walnut", 2],
      sides: ["walnut", 2],
      neck: ["mahogany", 1],
      fretboard: ["ebony", 1],
      bridge: ["ebony", 1],
      binding: ["maple", 1],
    },
  },
  {
    file: "woods-maple-back",
    parts: { back: ["maple", 1], sides: ["maple", 2], top: ["koa", 2] },
  },
] as const;

for (const set of WOOD_SETS) {
  test(`captures ${set.file}`, async ({ page }) => {
    await seedAccounts();
    const columns: Record<string, string> = {};
    for (const [slot, [species, pieces]] of Object.entries(set.parts)) {
      const part = await fakeSupabase.seedPart({
        ownerEmail: LUTHIER.email,
        name: `${species} ${slot}`,
        category: slot,
        species,
        pieces,
      });
      columns[`${slot}_part_id`] = part.id;
    }
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      ...columns,
    });
    await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
    await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
    const presets = page.getByRole("group", { name: v.views });
    for (const preset of ["threeQuarter", "back", "headstock"] as const) {
      await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
      await settled(page, "OM #1");
      await model(page, "OM #1").screenshot({ path: `${OUT}/${set.file}-${preset}.png` });
    }
  });
}

/** headstocks-bridges: each headstock and bridge shape, in the plan and the 3D view. */
const SHAPE_SETS = [
  { file: "shapes-tapered-rectangle", headstock_shape: "tapered", bridge_shape: "rectangle" },
  { file: "shapes-crowned-pyramid", headstock_shape: "crowned", bridge_shape: "pyramid" },
  {
    file: "shapes-traced-belly",
    headstock_shape: "traced",
    headstock_outline: [
      [0.62, 0.01],
      [0.95, 0.16],
      [1, 0.55],
      [0.92, 0.86],
      [0.55, 0.97],
      [0, 1],
    ],
    bridge_shape: "belly",
  },
] as const;

for (const { file, ...shapes } of SHAPE_SETS) {
  test(`captures ${file}`, async ({ page }) => {
    await seedAccounts();
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      ...shapes,
    });
    await signIn(page, LUTHIER, `/designs/${design.id}`);
    await page
      .getByRole("img", { name: /Plan of OM #1/ })
      .screenshot({ path: `${OUT}/${file}-plan.png` });
    await page.goto(`/designs/${design.id}?view=3d`);
    await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
    const presets = page.getByRole("group", { name: v.views });
    for (const preset of ["threeQuarter", "headstock", "bridge"] as const) {
      await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
      await settled(page, "OM #1");
      await model(page, "OM #1").screenshot({ path: `${OUT}/${file}-${preset}.png` });
    }
  });
}

// design-outputs: the print page on screen, and its PDF in both papers, for review.
test("captures the print page and its PDF", async ({ page }) => {
  await seedAccounts();
  const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
  await signIn(page, LUTHIER, `/designs/${design.id}/print`);
  await page.getByRole("radio", { name: en.designs.print.papers.a4 }).check();
  await page.screenshot({ path: `${OUT}/print-page.png`, fullPage: true });
  await page.pdf({ path: `${OUT}/print-a4.pdf`, preferCSSPageSize: true });
  await page.getByRole("radio", { name: en.designs.print.papers.letter }).check();
  await page.getByRole("radio", { name: en.designs.print.half }).check();
  await page.pdf({ path: `${OUT}/print-letter-half.pdf`, preferCSSPageSize: true });
});

/**
 * part-photos-on-model: a wood-like photo on a two-piece top, back and sides. The photo
 * is landscape with the grain along its length and a dark knot near one corner, so the
 * capture shows the quarter turn, the cover crop and the bookmatch.
 */
test("captures part photos on the model", async ({ page }) => {
  const { encodeRgbPng } = await import("../e2e/png");
  const photo = encodeRgbPng(1200, 450, (x, y) => {
    const wave = Math.sin(y * 0.35 + 4 * Math.sin(x * 0.004)) * 0.5 + 0.5;
    const knot = Math.hypot((x - 260) / 70, (y - 110) / 40);
    const shade = (knot < 1 ? 0.45 + 0.3 * knot : 1) * (0.86 + 0.14 * wave);
    return [Math.round(226 * shade), Math.round(186 * shade), Math.round(128 * shade)];
  });
  await seedAccounts();
  const slots = { top: "spruce", back: "rosewood", sides: "rosewood" } as const;
  const ids: Record<string, string> = {};
  for (const [slot, species] of Object.entries(slots)) {
    const name = "1765500000000_lookwood.png";
    const part = await fakeSupabase.seedPart({
      ownerEmail: LUTHIER.email,
      name: `Photo ${slot}`,
      category: slot,
      species,
      pieces: 2,
      photos: [name],
    });
    await fakeSupabase.seedPartObject(`${part.id}/${name}`, photo);
    ids[`${slot}_part_id`] = part.id;
  }
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    ...ids,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
  await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  const presets = page.getByRole("group", { name: v.views });
  for (const preset of ["threeQuarter", "front", "back", "side"] as const) {
    await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
    await settled(page, "OM #1");
    await model(page, "OM #1").screenshot({ path: `${OUT}/part-photos-${preset}.png` });
  }
  const { writeFile } = await import("node:fs/promises");
  await writeFile(`${OUT}/part-photos-source.png`, photo);
});

/**
 * design-trim: a rosette photographed with the neck on the photo's right, its abalone arc
 * off centre on the photo's left with a star at its bottom left, and a traced pickguard.
 * The capture shows the photo turned a quarter counterclockwise so its neck side faces the
 * neck, never mirrored: the arc round the tail side, the star on the tail's treble side. LOOK_ROSETTE_PHOTO may name a real JPEG of
 * 1024 × 768 marked the same way, to review an owner's photo without storing it here.
 */
test("captures a rosette and pickguard from photos", async ({ page }) => {
  const { encodeRgbPng } = await import("../e2e/png");
  const { readFile, writeFile } = await import("node:fs/promises");
  const [cx, cy] = [537, 376];
  const synthetic = encodeRgbPng(1024, 768, (x, y) => {
    const r = Math.hypot(x - cx, y - cy);
    const a = Math.atan2(y - cy, x - cx);
    if (r < 207) return [40, 26, 18];
    if (r > 222 && r < 230) return [60, 30, 20];
    // The arc: on the photo's left (away from the neck), from its top round to its bottom.
    const arc = Math.hypot(x - (cx - 12), y - (cy + 6));
    if (arc > 268 && arc < 276 && Math.abs(a) > Math.PI / 3) return [70, 170, 160];
    if (Math.hypot(x - 420, y - 640) < 22) return [235, 235, 240];
    return [222, 184, 135];
  });
  const real = process.env.LOOK_ROSETTE_PHOTO;
  const photo = real ? await readFile(real) : synthetic;
  const guardPhoto = encodeRgbPng(400, 500, (x, y) =>
    Math.sin(x * 0.05) * Math.sin(y * 0.04) > 0.3 ? [150, 70, 20] : [45, 20, 10],
  );
  await seedAccounts();
  const rosette = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    name: "Star rosette",
    category: "rosette",
    photos: ["1765600000000_rosettel.jpg"],
    motif: {
      kind: "rosette",
      photo: "1765600000000_rosettel.jpg",
      size: [1024, 768],
      neck: "right",
      centre: [cx, cy],
      inner: 207,
      outer: 300,
      diameter: 145,
    },
  });
  await fetch(`${fakeSupabase.url}/__test/part_objects`, {
    method: "POST",
    body: JSON.stringify({
      path: `${rosette.id}/1765600000000_rosettel.jpg`,
      contentType: real ? "image/jpeg" : "image/png",
      base64: photo.toString("base64"),
    }),
  });
  const guard = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    name: "Tortoise guard",
    category: "pickguard",
    photos: ["1765600000001_pickgrdl.png"],
    motif: {
      kind: "pickguard",
      photo: "1765600000001_pickgrdl.png",
      size: [400, 500],
      neck: "top",
      outline: [
        [60, 40],
        [300, 30],
        [370, 220],
        [330, 440],
        [150, 470],
        [40, 300],
      ],
      length: 130,
    },
  });
  await fakeSupabase.seedPartObject(`${guard.id}/1765600000001_pickgrdl.png`, guardPhoto);
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    rosette_part_id: rosette.id,
    pickguard_part_id: guard.id,
  });
  await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
  await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2_000);
  const presets = page.getByRole("group", { name: v.views });
  for (const preset of ["front", "threeQuarter"] as const) {
    await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
    await settled(page, "OM #1");
    await model(page, "OM #1").screenshot({ path: `${OUT}/trim-${preset}.png` });
  }
  await writeFile(`${OUT}/trim-rosette-source.${real ? "jpg" : "png"}`, photo);
});

// neck-details: each heel style, a volute and both headstock veneers, for review.
const NECK_SETS = [
  { file: "neck-rounded" },
  { file: "neck-pointed", heel_style: "pointed" },
  { file: "neck-square", heel_style: "square", heel_length_mm: 100, heel_gap_mm: 10 },
  {
    file: "neck-volute-veneers",
    volute: true,
    volute_length_mm: 50,
    headstock_face_veneer: "maple",
    headstock_back_veneer: "walnut",
  },
  // The owner's guitar: a 50 mm square heel and a volute under an ebony back veneer.
  {
    file: "neck-owner",
    heel_style: "square",
    heel_length_mm: 50,
    heel_cap: "ebony",
    volute: true,
    headstock_back_veneer: "ebony",
  },
] as const;

for (const { file, ...neck } of NECK_SETS) {
  test(`captures ${file}`, async ({ page }) => {
    await seedAccounts();
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      ...neck,
    });
    await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
    await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
    const presets = page.getByRole("group", { name: v.views });
    for (const preset of ["side", "back", "headstock"] as const) {
      await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
      await settled(page, "OM #1");
      await model(page, "OM #1").screenshot({ path: `${OUT}/${file}-${preset}.png` });
    }
  });
}

// view-presets: the Rosette and Playing position presets, for review.
test("captures the rosette and playing presets", async ({ page }) => {
  await seedAccounts();
  const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
  await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
  await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
  const presets = page.getByRole("group", { name: v.views });
  for (const preset of ["rosette", "playing"] as const) {
    await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
    await settled(page, "OM #1");
    await model(page, "OM #1").screenshot({ path: `${OUT}/preset-${preset}.png` });
  }
  await page.setViewportSize({ width: 1600, height: 900 });
  await settled(page, "OM #1");
  await page.screenshot({ path: `${OUT}/preset-playing-page.png` });
});

// model-full-screen: the full screen view with its presets, on a desktop and a phone.
for (const [file, size] of [
  ["full-screen-desktop", { width: 1440, height: 900 }],
  ["full-screen-phone", { width: 390, height: 844 }],
] as const) {
  test(`captures ${file}`, async ({ page }) => {
    await seedAccounts();
    await page.setViewportSize(size);
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, LUTHIER, `/designs/${design.id}?view=3d`);
    await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: v.fullScreen }).click();
    const presets = page.getByRole("group", { name: v.views });
    await presets.getByRole("button", { name: v.presets.playing, exact: true }).click();
    await settled(page, "OM #1");
    await page.screenshot({ path: `${OUT}/${file}.png` });
  });
}

// traced-bridge: a bridge traced from a drawing, in the dialog, the plan and the 3D view.
test("captures a traced bridge", async ({ page }) => {
  const { bellyBridge, mirrored, Sketch, toPixels } = await import(
    "../../../packages/geometry/src/test-support/sketch.ts"
  );
  const { encodeGrayPng } = await import("../e2e/png");
  const tr = en.designs.trace.bridge;
  await seedAccounts();
  await page.setViewportSize({ width: 1440, height: 900 });
  const half = bellyBridge({ width: 170, depth: 38, belly: 14, corner: 12 });
  const placement = { scale: 4, neck: [400, 110] as const };
  const at = (p: readonly [number, number]) => toPixels(placement, p);
  const sketch = new Sketch(800, 400);
  sketch.line([...mirrored(half), half[0] as readonly [number, number]].map(at), 3);
  const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
  await signIn(page, LUTHIER, `/designs/${design.id}`);
  await page.getByRole("button", { name: tr.open }).click();
  const dialog = page.getByRole("dialog", { name: tr.title });
  await dialog.getByLabel(en.designs.trace.choose).setInputFiles({
    name: "bridge.png",
    mimeType: "image/png",
    buffer: encodeGrayPng(800, 400, sketch.data),
  });
  const photo = page.getByTestId("trace-photo");
  for (const point of [at([0, 0]), at([0, 38])]) {
    const box = await photo.boundingBox();
    if (!box) throw new Error("no photo");
    await photo.click({
      position: { x: (point[0] / 800) * box.width, y: (point[1] / 400) * box.height },
    });
  }
  await dialog.getByRole("spinbutton", { name: en.designs.fields.bridgeWidth }).fill("170");
  await dialog.getByRole("button", { name: en.designs.trace.trace, exact: true }).click();
  await expect(page.getByTestId("trace-result")).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `${OUT}/traced-bridge-dialog.png` });
  await dialog.getByRole("button", { name: tr.use }).click();
  await page.getByTestId("design-plan").screenshot({ path: `${OUT}/traced-bridge-plan.png` });
  await page.getByRole("button", { name: en.designs.detail.save }).click();
  await page.goto(`/designs/${design.id}?view=3d`);
  await expect(model(page, "OM #1")).toBeVisible({ timeout: 30_000 });
  await page
    .getByRole("group", { name: v.views })
    .getByRole("button", { name: v.presets.bridge, exact: true })
    .click();
  const shot = await settled(page, "OM #1");
  const { writeFile } = await import("node:fs/promises");
  await writeFile(`${OUT}/traced-bridge-3d.png`, shot);
});

// story-guitar: the guitar a shared story shows, its five photos and the 3D viewer page,
// as an anonymous visitor sees them.
test("captures a shared guitar on its story", async ({ page }) => {
  const { encodeRgbPng } = await import("../e2e/png");
  await seedAccounts();
  const topPhoto = encodeRgbPng(600, 900, (x) =>
    Math.sin(x * 0.9) > 0.6 ? [196, 160, 110] : [226, 196, 150],
  );
  const top = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    name: "Sitka top",
    category: "top",
    species: "spruce",
    pieces: 2,
    photos: ["1765600000002_sitkatop.png"],
  });
  await fakeSupabase.seedPartObject(`${top.id}/1765600000002_sitkatop.png`, topPhoto);
  const back = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    name: "Koa back",
    category: "back",
    species: "koa",
    pieces: 2,
  });
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "OM #1",
    top_part_id: top.id,
    back_part_id: back.id,
  });
  const token = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
  await fakeSupabase.seedBuild({
    ownerEmail: LUTHIER.email,
    name: "OM for Claire",
    guitar_type: "steel_string",
    design_id: design.id,
    share_token: token,
    share_design: true,
    share_locale: "en",
  });
  await page.goto(`/story/${token}`);
  const photos = page.getByRole("list", { name: en.story.guitar.photos });
  await expect(photos).toBeVisible({ timeout: 30_000 });
  await page
    .getByRole("region", { name: en.story.guitar.title })
    .screenshot({ path: `${OUT}/story-guitar-section.png` });
  const natural = await photos
    .getByRole("img")
    .first()
    .evaluate((image: HTMLImageElement) => `${image.naturalWidth} × ${image.naturalHeight}`);
  console.log(`story photo size: ${natural}`);
  await photos.getByRole("button").first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/story-guitar-lightbox.png` });
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: en.story.guitar.open }).click();
  await expect(model(page, "OM for Claire")).toBeVisible({ timeout: 30_000 });
  await settled(page, "OM for Claire");
  await page.screenshot({ path: `${OUT}/story-guitar-viewer.png` });
});

// story-language: a story in its default language (French) with the visitor's EN/FR switch,
// and the owner's "Story language" choice in the share dialog.
test("captures the story language", async ({ page, browser }) => {
  await seedAccounts();
  const token = "bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb";
  const build = await fakeSupabase.seedBuild({
    ownerEmail: LUTHIER.email,
    name: "OM for Claire",
    guitar_type: "steel_string",
    share_token: token,
    created_at: "2025-12-06T15:30:00Z",
    sequence_state: [
      { key: "TrussRod", completed: true, notes: "Rod bent.", photos: [], measurements: [] },
    ],
  });
  const visitor = await (
    await browser.newContext({ viewport: { width: 1280, height: 720 } })
  ).newPage();
  await visitor.goto(`/story/${token}`);
  await expect(visitor.getByText(fr.story.title)).toBeVisible();
  await visitor.screenshot({ path: `${OUT}/story-language-fr.png` });
  await visitor.context().close();

  await signIn(page, LUTHIER, `/builds/${build.id}`);
  await page.getByRole("button", { name: en.builds.actions.more }).click();
  await page.getByRole("menuitem", { name: en.builds.detail.share }).click();
  const dialog = page.getByRole("dialog", { name: en.builds.share.title });
  await expect(dialog.getByRole("group", { name: en.builds.share.language })).toBeVisible();
  await page.waitForTimeout(300);
  await dialog.screenshot({ path: `${OUT}/story-language-dialog.png` });
});

/**
 * shellac-finish: bare-wood photos (a pale spruce top, a sanded rosewood back and sides)
 * shown as under blonde shellac, beside the species finishes without photos.
 */
test("captures bare photos under shellac", async ({ page }) => {
  const { encodeRgbPng } = await import("../e2e/png");
  const bare = (base: readonly number[], streak: readonly number[], light: readonly number[]) =>
    encodeRgbPng(1200, 450, (x, y) => {
      const line = Math.sin(y * 0.6 + 3 * Math.sin(x * 0.003)) * 0.5 + 0.5;
      const band = Math.sin(y * 0.05 + 2 * Math.sin(x * 0.002)) * 0.5 + 0.5;
      const mix = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
      return [0, 1, 2].map((c) => {
        const dark = mix(base[c] ?? 0, streak[c] ?? 0, line ** 6);
        return mix(dark, light[c] ?? 0, band ** 4 * 0.6);
      }) as [number, number, number];
    });
  const photos = {
    top: bare([222, 206, 170], [190, 165, 125], [232, 220, 190]),
    back: bare([140, 95, 75], [80, 50, 40], [170, 120, 95]),
    sides: bare([140, 95, 75], [80, 50, 40], [170, 120, 95]),
  };
  await seedAccounts();
  const species = { top: "spruce", back: "rosewood", sides: "rosewood" } as const;
  const ids: Record<string, string> = {};
  const plain: Record<string, string> = {};
  for (const slot of ["top", "back", "sides"] as const) {
    const name = "1765500000001_barewood.png";
    const part = await fakeSupabase.seedPart({
      ownerEmail: LUTHIER.email,
      name: `Bare ${slot}`,
      category: slot,
      species: species[slot],
      pieces: 2,
      photos: [name],
    });
    await fakeSupabase.seedPartObject(`${part.id}/${name}`, photos[slot]);
    ids[`${slot}_part_id`] = part.id;
    const none = await fakeSupabase.seedPart({
      ownerEmail: LUTHIER.email,
      name: `Species ${slot}`,
      category: slot,
      species: species[slot],
      pieces: 2,
    });
    plain[`${slot}_part_id`] = none.id;
  }
  const withPhotos = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "Photos",
    ...ids,
  });
  const withSpecies = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "Species",
    ...plain,
  });
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(OUT, { recursive: true });
  await writeFile(`${OUT}/shellac-bare-top.png`, photos.top);
  await writeFile(`${OUT}/shellac-bare-back.png`, photos.back);
  await signIn(page, LUTHIER, `/designs/${withPhotos.id}?view=3d`);
  // no-back-strip: the same photos on a back without its centre strip.
  const withoutStrip = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "Plain",
    ...ids,
    no_back_strip: true,
  });
  const defaultWithoutStrip = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "Default",
    no_back_strip: true,
  });
  for (const [design, label] of [
    [withPhotos, "Photos"],
    [withSpecies, "Species"],
    [withoutStrip, "Plain"],
    [defaultWithoutStrip, "Default"],
  ] as const) {
    await page.goto(`/designs/${design.id}?view=3d`);
    await expect(model(page, label)).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(2_000);
    const presets = page.getByRole("group", { name: v.views });
    for (const preset of ["front", "back"] as const) {
      await presets.getByRole("button", { name: v.presets[preset], exact: true }).click();
      await settled(page, label);
      await model(page, label).screenshot({
        path: `${OUT}/shellac-${label.toLowerCase()}-${preset}.png`,
      });
    }
  }
});
