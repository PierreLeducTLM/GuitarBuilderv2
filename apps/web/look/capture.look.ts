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
