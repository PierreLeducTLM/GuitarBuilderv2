// story-guitar end to end (build-story-sharing: Show the Guitar Switch, Story Guitar
// Photos, Story 3D Viewer, Anonymous Guitar Access): the owner shows the linked design on
// the story, and an anonymous visitor sees its five photos and turns it in 3D.
import { type Browser, expect, type Page, test } from "@playwright/test";
import { en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const APP = "http://127.0.0.1:3100";
const TOKEN = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const g = en.story.guitar;
const s = en.builds.share;

test.beforeEach(async () => {
  await seedAccounts();
});

/** A shared build linked to a design whose Top has two photos; the switch as given. */
async function seedGuitar({
  showGuitar = true,
  guitarType = "steel_string" as "steel_string" | "classical",
  linked = true,
} = {}) {
  const top = await fakeSupabase.seedPart({
    ownerEmail: LUTHIER.email,
    name: "Secret Sitka top",
    category: "top",
    species: "spruce",
    pieces: 2,
    photos: ["1765600000002_sitkatop.png", "1765600000003_sitkaend.png"],
  });
  await fakeSupabase.seedPartObject(`${top.id}/1765600000002_sitkatop.png`);
  await fakeSupabase.seedPartObject(`${top.id}/1765600000003_sitkaend.png`);
  const design = await fakeSupabase.seedDesign({
    ownerEmail: LUTHIER.email,
    name: "Secret design name",
    guitar_type: guitarType,
    body_shape: guitarType === "classical" ? "classical" : "orchestra",
    top_part_id: top.id,
  });
  const build = await fakeSupabase.seedBuild({
    ownerEmail: LUTHIER.email,
    name: "OM for Claire",
    guitar_type: guitarType,
    design_id: linked ? design.id : null,
    share_token: TOKEN,
    share_design: showGuitar,
    // Labels in English, as most checks read them (story-language).
    share_locale: "en",
  });
  return { top, design, build };
}

/** A visitor without a session; `locale` is the language they chose on a story. */
async function anonymousPage(browser: Browser, locale?: "fr") {
  const context = await browser.newContext();
  if (locale) await context.addCookies([{ name: "gb-story-locale", value: locale, url: APP }]);
  return context.newPage();
}

const guitarSection = (page: Page, title = g.title) => page.getByRole("region", { name: title });
const photoList = (page: Page, name = g.photos) => page.getByRole("list", { name });
const model = (page: Page, name: string) =>
  page.getByRole("img", { name: en.designs.view3d.label.replace("{name}", name) });

async function openShareDialog(page: Page, buildId: string) {
  await page.goto(`/builds/${buildId}`);
  await page.getByRole("button", { name: en.builds.actions.more }).click();
  await page.getByRole("menuitem", { name: en.builds.detail.share }).click();
  const dialog = page.getByRole("dialog", { name: s.title });
  await expect(dialog.getByRole("switch", { name: s.publicAccess })).toBeEnabled();
  return dialog;
}

test.describe("showing the guitar on the story", () => {
  test("the owner shows the guitar, and a visitor sees its five photos", async ({
    page,
    browser,
  }) => {
    const { build } = await seedGuitar({ showGuitar: false });
    await signIn(page, LUTHIER, `/builds/${build.id}`);
    const dialog = await openShareDialog(page, build.id);
    const showGuitar = dialog.getByRole("switch", { name: s.showGuitar });
    await expect(showGuitar).toHaveAttribute("aria-checked", "false");
    await expect(dialog.getByText(s.showGuitarOn)).toBeVisible();

    const visitor = await anonymousPage(browser);
    await visitor.goto(`/story/${TOKEN}`);
    await expect(visitor.getByRole("heading", { level: 1, name: "OM for Claire" })).toBeVisible();
    await expect(guitarSection(visitor)).toHaveCount(0);

    await showGuitar.click();
    await expect(showGuitar).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: s.done }).click();
    await openShareDialog(page, build.id);
    await expect(
      page.getByRole("dialog").getByRole("switch", { name: s.showGuitar }),
    ).toHaveAttribute("aria-checked", "true");

    await visitor.reload();
    await expect(guitarSection(visitor)).toBeVisible();
    const photos = photoList(visitor);
    await expect(photos).toBeVisible({ timeout: 30_000 });
    await expect(photos.getByRole("img")).toHaveCount(5);
    for (const view of ["threeQuarter", "front", "back", "headstock", "playing"] as const) {
      await expect(
        photos.getByRole("img", {
          name: `OM for Claire, ${en.designs.view3d.presets[view]} view`,
        }),
      ).toBeVisible();
    }
    await photos
      .getByRole("button", { name: `Open the ${en.designs.view3d.presets.front} photo` })
      .click();
    const viewer = visitor.getByRole("dialog");
    await viewer.getByRole("button", { name: en.story.nextPhoto }).click();
    await expect(viewer.getByText("3 / 5")).toBeVisible();
    await viewer.getByRole("button", { name: g.closeViewer }).click();
    await expect(visitor.getByRole("dialog")).toHaveCount(0);
    await visitor.context().close();
  });

  test("gives a visitor the Top's cover photo only, and nothing private", async ({ browser }) => {
    const { top } = await seedGuitar();
    const visitor = await anonymousPage(browser);
    const photoReads: string[] = [];
    visitor.on("request", (request) => {
      if (request.url().includes("/object/sign/part-photos/")) photoReads.push(request.url());
    });
    await visitor.goto(`/story/${TOKEN}`);
    await expect(photoList(visitor)).toBeVisible({ timeout: 30_000 });
    expect(photoReads.length).toBeGreaterThan(0);
    expect(photoReads.every((url) => url.includes(`${top.id}/1765600000002_sitkatop.png`))).toBe(
      true,
    );
    const html = await visitor.content();
    expect(html).not.toContain("1765600000003_sitkaend.png");
    expect(html).not.toContain("Secret");
    await visitor.context().close();
  });

  test("opens the standalone 3D viewer and comes back", async ({ browser }) => {
    await seedGuitar();
    const visitor = await anonymousPage(browser);
    await visitor.goto(`/story/${TOKEN}`);
    await guitarSection(visitor).getByRole("link", { name: g.open }).click();
    await expect(visitor).toHaveURL(`${APP}/story/${TOKEN}/guitar`);
    await expect(
      visitor.getByRole("heading", { level: 1, name: "OM for Claire in 3D" }),
    ).toBeVisible();
    await expect(model(visitor, "OM for Claire")).toBeVisible({ timeout: 30_000 });
    const presets = visitor.getByRole("group", { name: en.designs.view3d.views });
    await presets
      .getByRole("button", { name: en.designs.view3d.presets.back, exact: true })
      .click();
    await expect(
      presets.getByRole("button", { name: en.designs.view3d.presets.back, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(visitor.getByRole("button", { name: en.designs.view3d.fullScreen })).toBeVisible();
    await expect(visitor.getByRole("navigation")).toHaveCount(0);
    await visitor.getByRole("link", { name: g.back }).click();
    await expect(visitor).toHaveURL(`${APP}/story/${TOKEN}`);
    await visitor.context().close();
  });

  test("shows no guitar when the switch is off, the design classical or none linked", async ({
    browser,
  }) => {
    const visitor = await anonymousPage(browser);
    for (const setup of [
      { showGuitar: false },
      { guitarType: "classical" as const },
      { linked: false },
    ]) {
      await fakeSupabase.reset();
      await seedAccounts();
      await seedGuitar(setup);
      await visitor.goto(`/story/${TOKEN}`);
      await expect(visitor.getByRole("heading", { level: 1, name: "OM for Claire" })).toBeVisible();
      await expect(guitarSection(visitor)).toHaveCount(0);
      await visitor.goto(`/story/${TOKEN}/guitar`);
      await expect(
        visitor.getByRole("heading", { level: 1, name: en.story.notFound.title }),
      ).toBeVisible();
    }
    await visitor.context().close();
  });

  test("asks for a linked design, and says when the change fails", async ({ page }) => {
    const { build } = await seedGuitar({ linked: false, showGuitar: false });
    await signIn(page, LUTHIER, `/builds/${build.id}`);
    let dialog = await openShareDialog(page, build.id);
    await expect(dialog.getByRole("switch", { name: s.showGuitar })).toBeDisabled();
    await expect(dialog.getByText(s.showGuitarNoDesign)).toBeVisible();
    await page.getByRole("button", { name: s.done }).click();

    const { design } = await seedGuitar({ showGuitar: false });
    await fakeSupabase.configure({ failShareDesign: true });
    const other = await fakeSupabase.seedBuild({
      ownerEmail: LUTHIER.email,
      name: "OM #2",
      guitar_type: "steel_string",
      design_id: design.id,
      share_token: "bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb",
    });
    dialog = await openShareDialog(page, other.id);
    const showGuitar = dialog.getByRole("switch", { name: s.showGuitar });
    await showGuitar.click();
    await expect(page.getByText(s.guitarFailed)).toBeVisible();
    await expect(showGuitar).toHaveAttribute("aria-checked", "false");
  });

  test("speaks French", async ({ browser }) => {
    await seedGuitar();
    const visitor = await anonymousPage(browser, "fr");
    await visitor.goto(`/story/${TOKEN}`);
    await expect(guitarSection(visitor, fr.story.guitar.title)).toBeVisible();
    await expect(photoList(visitor, fr.story.guitar.photos)).toBeVisible({ timeout: 30_000 });
    await visitor.getByRole("link", { name: fr.story.guitar.open }).click();
    // The viewer follows the story's language too.
    await expect(visitor.getByRole("link", { name: fr.story.guitar.back })).toBeVisible();
    await visitor.context().close();
  });
});

test.describe("the guitar on a phone @phone", () => {
  test("shows the photos and the viewer on a phone", async ({ page }) => {
    await seedGuitar();
    await page.goto(`/story/${TOKEN}`);
    await expect(photoList(page)).toBeVisible({ timeout: 30_000 });
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
    await page.getByRole("link", { name: g.open }).click();
    await expect(model(page, "OM for Claire")).toBeVisible({ timeout: 30_000 });
  });
});
