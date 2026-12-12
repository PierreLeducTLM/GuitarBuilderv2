// Review captures of the 3D view (guitar-3d-view, Approved Look). Not a test: it saves
// images for the owner to compare with docs/design/guitar-3d-look/.
import { expect, type Page, test } from "@playwright/test";
import { en, fakeSupabase, LUTHIER, seedAccounts, signIn } from "../e2e/support";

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
