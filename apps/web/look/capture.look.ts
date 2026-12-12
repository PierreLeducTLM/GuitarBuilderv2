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
