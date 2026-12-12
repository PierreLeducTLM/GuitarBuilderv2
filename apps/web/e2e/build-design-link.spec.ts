// build-design-link end to end: a build's Design section, and the wood calculator's plate size.
import { expect, type Page, test } from "@playwright/test";
import { ADMIN, en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const b = en.builds.design;
const section = (page: Page, title = b.title) => page.getByRole("region", { name: title });
const figure = (page: Page, key: string) => page.locator(`[data-figure="${key}"]`);

async function seed(designId: string | null = null) {
  const build = await fakeSupabase.seedBuild({
    ownerEmail: LUTHIER.email,
    name: "OM #3",
    guitar_type: "steel_string",
    bobo_neck: false,
    design_id: designId,
  });
  return build;
}

async function storedBuild(id: string) {
  const found = (await fakeSupabase.builds()).find((build) => build.id === id);
  if (!found) throw new Error(`build ${id} is not stored`);
  return found;
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("Design section", () => {
  test("links one of the owner's designs and shows its figures", async ({ page }) => {
    await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "Dread",
      body_shape: "dreadnought",
      updated_at: "2026-12-01T12:00:00Z",
    });
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      body_shape: "orchestra",
      updated_at: "2026-12-12T12:00:00Z",
    });
    await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Someone else's" });
    const build = await seed();
    await signIn(page, LUTHIER, `/builds/${build.id}/overview`);
    await expect(section(page).getByText(b.none)).toBeVisible();
    await section(page).getByRole("button", { name: b.choose }).click();
    const dialog = page.getByRole("dialog", { name: b.dialogTitle });
    const field = dialog.getByLabel(b.field);
    await expect(field.locator("option")).toHaveText(["OM #1", "Dread"]);
    await field.selectOption({ label: "OM #1" });
    await dialog.getByRole("button", { name: en.dialog.save }).click();
    await expect(dialog).toBeHidden();
    await expect(section(page).getByRole("link", { name: "OM #1" })).toHaveAttribute(
      "href",
      `/designs/${design.id}`,
    );
    await expect(figure(page, "scaleLength")).toHaveText("645.2 mm");
    await expect(figure(page, "bodyLength")).toHaveText("492.0 mm");
    await expect(figure(page, "lowerBoutWidth")).toHaveText("381.0 mm");
    await expect(figure(page, "airVolume")).toHaveText("14.2 L");
    await expect(figure(page, "soundholeArea")).toHaveText("78.5 cm²");
    expect((await storedBuild(build.id)).design_id).toBe(design.id);
    await page.reload();
    await expect(figure(page, "bodyLength")).toHaveText("492.0 mm");
  });

  test("notes a design of the other guitar type, and unlinks", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "Torres",
      guitar_type: "classical",
      body_shape: "classical",
    });
    const build = await seed(design.id);
    await signIn(page, LUTHIER, `/builds/${build.id}/overview`);
    await expect(section(page).getByRole("note")).toHaveText(
      "This design is classical; the build is steel-string.",
    );
    await section(page).getByRole("button", { name: b.unlink }).click();
    await expect(section(page).getByText(b.none)).toBeVisible();
    expect((await storedBuild(build.id)).design_id).toBeNull();
  });

  test("shows no design once the design is deleted", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const build = await seed(design.id);
    await fakeSupabase.removeDesign(design.id);
    await signIn(page, LUTHIER, `/builds/${build.id}/overview`);
    await expect(section(page).getByText(b.none)).toBeVisible();
    expect((await storedBuild(build.id)).design_id).toBeNull();
  });

  test("gives an administrator the design without the owner's actions", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const build = await seed(design.id);
    await signIn(page, ADMIN, `/builds/${build.id}/overview`);
    await expect(section(page).getByRole("link", { name: "OM #1" })).toBeVisible();
    await expect(figure(page, "scaleLength")).toHaveText("645.2 mm");
    await expect(section(page).getByRole("button")).toHaveCount(0);
  });

  test("opens the wood calculator with the design's plate size", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({
      ownerEmail: LUTHIER.email,
      name: "OM #1",
      body_shape: "orchestra",
    });
    const build = await seed(design.id);
    await signIn(page, LUTHIER, `/builds/${build.id}/overview`);
    await section(page).getByRole("link", { name: b.open }).click();
    await expect(page).toHaveURL(new RegExp(`/wood-properties\\?design=${design.id}$`));
    await expect(page.getByTestId("design-plate")).toHaveText(
      "Plate size from the design “OM #1”: 492 × 381 mm.",
    );
    await expect(page.getByRole("spinbutton", { name: /^Plate Length/ })).toHaveValue("492");
    await expect(page.getByRole("spinbutton", { name: /^Plate Width/ })).toHaveValue("381");
    await page.getByRole("button", { name: en.wood.reset }).click();
    await expect(page.getByTestId("design-plate")).toBeHidden();
    await expect(page.getByRole("spinbutton", { name: /^Plate Length/ })).toHaveValue("500");
  });

  test("ignores another user's design in the wood calculator", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Private" });
    await signIn(page, LUTHIER, `/wood-properties?design=${design.id}`);
    await expect(page.getByRole("spinbutton", { name: /^Plate Length/ })).toHaveValue("500");
    await expect(page.getByTestId("design-plate")).toHaveCount(0);
  });

  test("speaks French", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const build = await seed(design.id);
    await signIn(page, LUTHIER, `/builds/${build.id}/overview`);
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    const french = section(page, fr.builds.design.title);
    await expect(french.getByRole("button", { name: fr.builds.design.change })).toBeVisible();
    await expect(figure(page, "scaleLength")).toHaveText("645,2 mm");
  });
});

test.describe("Design section on a phone @phone", () => {
  test("fits the figures on the screen", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    const build = await seed(design.id);
    await signIn(page, LUTHIER, `/builds/${build.id}/overview`);
    await expect(figure(page, "soundholeArea")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
