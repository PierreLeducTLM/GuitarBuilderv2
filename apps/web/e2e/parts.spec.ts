// parts-inventory end to end: the parts library, the "New Part" dialog and the part page.
import { expect, type Page, test } from "@playwright/test";
import {
  ADMIN,
  en,
  errorToast,
  fakeSupabase,
  LUTHIER,
  type StoredPart,
  seedAccounts,
  signIn,
} from "./support";

const LIBRARY = "/parts";
const p = en.parts;

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cf000000030101005d1a6a1b0000000049454e44ae426082",
  "hex",
);
const png = (name: string) => ({ name, mimeType: "image/png", buffer: PNG });

const main = (page: Page) => page.getByRole("main");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const cards = (page: Page) => main(page).getByRole("listitem");
const card = (page: Page, name: string) => cards(page).filter({ hasText: name });
const toasts = (page: Page) => page.getByRole("region", { name: en.toast.region });

const dialog = (page: Page) => page.getByRole("dialog", { name: p.create.title });
const createButton = (page: Page) =>
  dialog(page).getByRole("button", {
    name: new RegExp(`^(${p.create.submit}|${p.create.submitting})$`),
  });

const inputs = (page: Page) => page.getByRole("region", { name: p.detail.inputs });
const dimension = (page: Page, name: "length" | "width" | "thickness") =>
  inputs(page).getByRole("spinbutton", { name: p.fields[name] });
const choice = (page: Page, name: "category" | "species" | "panel" | "pieces") =>
  inputs(page).getByRole("combobox", { name: p.fields[name] });
const saveButton = (page: Page) =>
  page.getByRole("button", { name: new RegExp(`^(${p.detail.save}|${p.detail.saving})$`) });
const unsaved = (page: Page) => page.getByTestId("unsaved");
const backToLibrary = (page: Page) =>
  main(page).getByRole("link", { name: en.nav.parts, exact: true });
const photoSection = (page: Page) =>
  page.locator("section").filter({ has: page.locator("#part-photos-title") });
const photoTitle = (count: number) =>
  p.photos.title.replace("{count}", String(count)).replace("{max}", "8");
const thumbnails = (page: Page) => photoSection(page).getByRole("img");
const photoInput = (page: Page) => page.getByTestId("part-photo-input");
const confirmDialog = (page: Page, title: string) => page.getByRole("dialog", { name: title });

let photoCount = 0;
/** A stored photo name in the storage format, unique within the run. */
function photoName(): string {
  photoCount += 1;
  return `${1765000000000 + photoCount}_${String(photoCount).padStart(8, "a")}.png`;
}

/** Seeds a part with stored photo files. */
async function seedPart(
  owner: { email: string },
  columns: Record<string, unknown> & { name: string; category: string },
  photoTotal = 0,
): Promise<StoredPart> {
  const photos = Array.from({ length: photoTotal }, photoName);
  const part = await fakeSupabase.seedPart({ ownerEmail: owner.email, ...columns, photos });
  for (const name of photos) await fakeSupabase.seedPartObject(`${part.id}/${name}`);
  return part;
}

const SITKA = {
  name: "Sitka top",
  category: "top",
  species: "spruce",
  length_mm: 560,
  width_mm: 215,
  thickness_mm: 3.5,
  pieces: 2,
};

async function stored(id: string): Promise<StoredPart | undefined> {
  return (await fakeSupabase.parts()).find((part) => part.id === id);
}

async function openPart(page: Page, photoTotal = 0, columns: Record<string, unknown> = {}) {
  const part = await seedPart(LUTHIER, { ...SITKA, ...columns }, photoTotal);
  await signIn(page, LUTHIER, `${LIBRARY}/${part.id}`);
  await expect(heading(page)).toHaveText(String(columns.name ?? SITKA.name));
  return part;
}

async function chooseMenu(page: Page, item: string) {
  await page.getByRole("button", { name: p.detail.more }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("parts library", () => {
  test("is reached from Tools and lists the parts most recently changed first", async ({
    page,
  }) => {
    await seedPart(LUTHIER, {
      name: "A",
      category: "tuners",
      created_at: "2026-03-01T10:00:00Z",
      updated_at: "2026-03-04T10:00:00Z",
    });
    await seedPart(LUTHIER, {
      name: "B",
      category: "nut",
      created_at: "2026-03-05T10:00:00Z",
    });
    await seedPart(LUTHIER, { name: "C", category: "back", created_at: "2026-03-02T10:00:00Z" });
    await signIn(page, LUTHIER, "/tools");
    await main(page)
      .getByRole("link", { name: new RegExp(en.nav.parts) })
      .click();
    await expect(page).toHaveURL(/\/parts$/);
    await expect(heading(page)).toHaveText(p.title.replace("{count}", "3"));
    await expect(main(page).getByRole("link", { name: en.nav.tools, exact: true })).toBeVisible();
    await expect(cards(page)).toHaveText([/^B/, /^A/, /^C/]);
  });

  test("shows a card's cover and content, and opens the part", async ({ page }) => {
    const part = await seedPart(LUTHIER, SITKA, 2);
    await seedPart(LUTHIER, { name: "Neck blank", category: "neck", length_mm: 650 });
    await signIn(page, LUTHIER, LIBRARY);
    const sitka = card(page, "Sitka top");
    const cover = sitka.getByTestId("part-cover");
    await expect(cover).toHaveAttribute("src", new RegExp(`${part.id}/${part.photos[0]}`));
    await expect
      .poll(() => cover.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBe(1);
    await expect(sitka).toContainText(p.category.top);
    await expect(sitka).toContainText(p.species.spruce);
    await expect(sitka).toContainText("560 × 215 × 3.5 mm");
    await expect(sitka).toContainText("2 pieces");
    const neck = card(page, "Neck blank");
    await expect(neck.getByTestId("part-placeholder")).toBeVisible();
    await expect(neck).toContainText("L 650 mm");
    await sitka.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/parts/${part.id}$`));
    await expect(heading(page)).toHaveText("Sitka top");
  });

  test("filters by category", async ({ page }) => {
    await seedPart(LUTHIER, { name: "Top one", category: "top" });
    await seedPart(LUTHIER, { name: "Top two", category: "top" });
    await seedPart(LUTHIER, { name: "Grovers", category: "tuners" });
    await signIn(page, LUTHIER, LIBRARY);
    const filter = main(page).getByRole("combobox", { name: p.filter.label });
    await filter.selectOption({ label: p.category.top });
    await expect(cards(page)).toHaveCount(2);
    await expect(main(page)).not.toContainText("Grovers");
    await filter.selectOption({ label: p.category.nut });
    await expect(cards(page)).toHaveCount(0);
    await expect(main(page)).toContainText(p.filter.none);
    await filter.selectOption({ label: p.filter.all });
    await expect(cards(page)).toHaveCount(3);
  });

  test("shows the empty state", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await expect(heading(page)).toHaveText(p.title.replace("{count}", "0"));
    await expect(main(page)).toContainText(p.empty);
    await expect(main(page)).toContainText(p.emptyHint);
  });

  test("shows the load failure", async ({ page }) => {
    await fakeSupabase.configure({ failPartList: true });
    await page.goto(LIBRARY);
    await expect(page).toHaveURL(/\/sign-in/);
    await page.getByLabel(en.auth.email, { exact: true }).fill(LUTHIER.email);
    await page.getByLabel(en.auth.password, { exact: true }).fill(LUTHIER.password);
    await page.getByRole("button", { name: en.auth.signIn, exact: true }).click();
    await expect(heading(page)).toHaveText(p.titlePlain);
    await expect(main(page).getByRole("alert")).toHaveText(p.loadFailed);
    await expect(main(page)).not.toContainText(p.empty);
  });

  test("shows an administrator only their own parts", async ({ page }) => {
    await seedPart(ADMIN, { name: "Admin part", category: "nut" });
    await seedPart(LUTHIER, { name: "Luthier one", category: "top" });
    await seedPart(LUTHIER, { name: "Luthier two", category: "back" });
    await signIn(page, ADMIN, LIBRARY);
    await expect(heading(page)).toHaveText(p.title.replace("{count}", "1"));
    await expect(cards(page)).toHaveText([/^Admin part/]);
  });
});

test.describe("new part", () => {
  test("creates a part and opens its page", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await main(page).getByRole("button", { name: p.newPart }).click();
    await dialog(page).getByRole("textbox", { name: p.create.nameLabel }).fill("Sitka top");
    await dialog(page)
      .getByRole("combobox", { name: p.create.categoryLabel })
      .selectOption({ label: p.category.top });
    await createButton(page).click();
    await expect(page).toHaveURL(/\/parts\/[0-9a-f-]{36}$/);
    await expect(heading(page)).toHaveText("Sitka top");
    await expect(choice(page, "category")).toHaveValue("top");
    await expect(choice(page, "pieces")).toHaveValue("1");
    await expect(choice(page, "species")).toHaveValue("");
    await expect(dimension(page, "length")).toHaveValue("");
    const [part] = await fakeSupabase.parts();
    expect(part).toMatchObject({
      name: "Sitka top",
      category: "top",
      pieces: 1,
      species: null,
      length_mm: null,
      wood_panel_id: null,
      notes: null,
      photos: [],
    });
  });

  test("requires a name and a category, and Cancel creates nothing", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await main(page).getByRole("button", { name: p.newPart }).click();
    await createButton(page).click();
    await expect(dialog(page)).toContainText(p.create.nameRequired);
    await expect(dialog(page)).toContainText(p.create.categoryRequired);
    await dialog(page).getByRole("button", { name: en.dialog.cancel }).click();
    await expect(dialog(page)).toBeHidden();
    expect(await fakeSupabase.parts()).toEqual([]);
  });

  test("creates one part on a double click", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await fakeSupabase.configure({ partInsertDelayMs: 800 });
    await main(page).getByRole("button", { name: p.newPart }).click();
    await dialog(page).getByRole("textbox", { name: p.create.nameLabel }).fill("Grovers");
    await dialog(page)
      .getByRole("combobox", { name: p.create.categoryLabel })
      .selectOption({ label: p.category.tuners });
    await createButton(page).dblclick();
    await expect(createButton(page)).toHaveText(p.create.submitting);
    await expect(page).toHaveURL(/\/parts\/[0-9a-f-]{36}$/);
    expect(await fakeSupabase.parts()).toHaveLength(1);
  });

  test("keeps the values when the creation is refused", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await fakeSupabase.configure({ failPartInsert: true });
    await main(page).getByRole("button", { name: p.newPart }).click();
    const name = dialog(page).getByRole("textbox", { name: p.create.nameLabel });
    await name.fill("Grovers");
    await dialog(page)
      .getByRole("combobox", { name: p.create.categoryLabel })
      .selectOption({ label: p.category.tuners });
    await createButton(page).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(p.create.failed);
    await expect(name).toHaveValue("Grovers");
    expect(await fakeSupabase.parts()).toEqual([]);
  });
});

test.describe("part page", () => {
  test("sends another user's part and a missing part back to the library", async ({ page }) => {
    const other = await seedPart(ADMIN, { name: "Admin part", category: "nut" });
    await signIn(page, LUTHIER, LIBRARY);
    await page.goto(`${LIBRARY}/${other.id}`);
    await expect(page).toHaveURL(/\/parts$/);
    await expect(main(page)).not.toContainText("Admin part");
    await page.goto(`${LIBRARY}/6a1f0c1e-2b8f-4c3d-9e5a-7f6b5c4d3e2a`);
    await expect(page).toHaveURL(/\/parts$/);
  });

  test("saves a change and shows it again after a reload", async ({ page }) => {
    const part = await openPart(page);
    await expect(saveButton(page)).toBeDisabled();
    await dimension(page, "thickness").fill("3.2");
    await expect(unsaved(page)).toBeVisible();
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(p.detail.saved);
    await expect(unsaved(page)).toBeHidden();
    expect((await stored(part.id))?.thickness_mm).toBe(3.2);
    await page.reload();
    await expect(dimension(page, "thickness")).toHaveValue("3.2");
  });

  test("disables Save on an invalid input and keeps the values on a refused save", async ({
    page,
  }) => {
    const part = await openPart(page);
    await dimension(page, "length").fill("1600");
    await expect(inputs(page)).toContainText(p.errors.length);
    await expect(saveButton(page)).toBeDisabled();
    await dimension(page, "length").fill("600");
    await fakeSupabase.configure({ failPartUpdate: true });
    await saveButton(page).click();
    await expect(errorToast(page)).toContainText(p.detail.saveFailed);
    await expect(dimension(page, "length")).toHaveValue("600");
    expect((await stored(part.id))?.length_mm).toBe(560);
  });

  test("clears species and panel when leaving the wood categories", async ({ page }) => {
    const panel = await fakeSupabase.seedWoodPanel({ ownerEmail: LUTHIER.email, name: "Sitka #4" });
    const part = await openPart(page, 0, { wood_panel_id: panel.id });
    await choice(page, "category").selectOption({ label: p.category.tuners });
    await expect(choice(page, "species")).toBeHidden();
    await expect(choice(page, "panel")).toBeHidden();
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(p.detail.saved);
    expect(await stored(part.id)).toMatchObject({
      category: "tuners",
      species: null,
      wood_panel_id: null,
    });
  });

  test("asks before leaving with unsaved changes", async ({ page }) => {
    await openPart(page);
    await dimension(page, "width").fill("200");
    await backToLibrary(page).click();
    const discard = confirmDialog(page, p.discard.title);
    await expect(discard).toBeVisible();
    await discard.getByRole("button", { name: p.discard.cancel }).click();
    await expect(heading(page)).toHaveText("Sitka top");
    await expect(dimension(page, "width")).toHaveValue("200");
    await backToLibrary(page).click();
    await confirmDialog(page, p.discard.title)
      .getByRole("button", { name: p.discard.confirm })
      .click();
    await expect(page).toHaveURL(/\/parts$/);
    await expect(card(page, "Sitka top")).toContainText("560 × 215 × 3.5 mm");
  });

  test("links a wood panel and loses the link when the panel is deleted", async ({ page }) => {
    const panel = await fakeSupabase.seedWoodPanel({ ownerEmail: LUTHIER.email, name: "Sitka #4" });
    const part = await openPart(page);
    const summary = page.getByTestId("panel-summary");
    await expect(summary).toContainText(p.panel.none);
    await choice(page, "panel").selectOption({ label: "Sitka #4" });
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(p.detail.saved);
    expect((await stored(part.id))?.wood_panel_id).toBe(panel.id);
    const target = new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(
      panel.target_thickness_mm,
    );
    await expect(summary).toContainText("Sitka #4");
    await expect(summary).toContainText(p.panel.target.replace("{value}", target));
    await expect(summary.getByRole("link", { name: p.panel.open })).toHaveAttribute(
      "href",
      "/wood-properties",
    );

    await fakeSupabase.removeWoodPanel(panel.id);
    await page.reload();
    await expect(page.getByTestId("panel-summary")).toContainText(p.panel.none);
    expect((await stored(part.id))?.wood_panel_id).toBeNull();
  });
});

test.describe("part photos", () => {
  test("adds two photos, shown in the gallery and as the card's cover", async ({ page }) => {
    const part = await openPart(page);
    await expect(photoSection(page)).toContainText(photoTitle(0));
    await photoInput(page).setInputFiles([png("first.png"), png("second.png")]);
    await expect(photoSection(page)).toContainText(photoTitle(2));
    await expect(thumbnails(page)).toHaveCount(2);
    const names = (await stored(part.id))?.photos ?? [];
    expect(names).toHaveLength(2);
    expect((await fakeSupabase.partObjects()).sort()).toEqual(
      names.map((name) => `${part.id}/${name}`).sort(),
    );
    await thumbnails(page).nth(1).click();
    const viewer = page.getByRole("dialog");
    await expect(viewer.getByRole("img")).toHaveAttribute("src", new RegExp(names[1] ?? "-"));
    await viewer.getByRole("button", { name: p.photos.close }).click();

    await backToLibrary(page).click();
    await expect(card(page, "Sitka top").getByTestId("part-cover")).toHaveAttribute(
      "src",
      new RegExp(names[0] ?? "-"),
    );
  });

  test("keeps the stored photos when an upload fails", async ({ page }) => {
    const part = await openPart(page);
    await fakeSupabase.configure({ failUploadsMatching: "^fail" });
    await photoInput(page).setInputFiles([png("good.png"), png("fail.png")]);
    await expect(errorToast(page)).toContainText(p.photos.uploadFailed);
    await expect(thumbnails(page)).toHaveCount(1);
    expect((await stored(part.id))?.photos).toHaveLength(1);
  });

  test("refuses photos past eight and files of another kind", async ({ page }) => {
    const part = await openPart(page, 7);
    await photoInput(page).setInputFiles([png("a.png"), png("b.png")]);
    await expect(errorToast(page)).toContainText(p.photos.limit);
    await photoInput(page).setInputFiles({
      name: "plan.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4"),
    });
    await expect(errorToast(page).last()).toContainText(p.photos.kind);
    expect(await fakeSupabase.partObjects()).toHaveLength(7);
    await photoInput(page).setInputFiles(png("eighth.png"));
    await expect(photoSection(page)).toContainText(photoTitle(8));
    await expect(page.getByRole("button", { name: p.photos.add })).toBeDisabled();
    expect((await stored(part.id))?.photos).toHaveLength(8);
  });

  test("deletes a photo and its file after confirming", async ({ page }) => {
    const part = await openPart(page, 2);
    const [first, second] = part.photos;
    await page.getByRole("button", { name: p.photos.delete.replace("{index}", "1") }).click();
    await confirmDialog(page, p.photos.deleteTitle)
      .getByRole("button", { name: p.photos.deleteConfirm })
      .click();
    await expect(photoSection(page)).toContainText(photoTitle(1));
    expect((await stored(part.id))?.photos).toEqual([second]);
    expect(await fakeSupabase.partObjects()).toEqual([`${part.id}/${second}`]);
    expect(first).toBeTruthy();
  });
});

test.describe("delete part", () => {
  test("deletes the part and its photo files", async ({ page }) => {
    const part = await openPart(page, 2);
    await chooseMenu(page, p.detail.delete);
    const confirm = confirmDialog(page, p.deleteDialog.title.replace("{name}", "Sitka top"));
    await expect(confirm).toContainText(p.deleteDialog.message);
    await confirm.getByRole("button", { name: p.deleteDialog.confirm }).click();
    await expect(page).toHaveURL(/\/parts$/);
    await expect(toasts(page)).toContainText(p.deleteDialog.deleted);
    expect(await stored(part.id)).toBeUndefined();
    expect(await fakeSupabase.partObjects()).toEqual([]);
  });

  test("keeps the part on Cancel and on a failure", async ({ page }) => {
    const part = await openPart(page, 1);
    await chooseMenu(page, p.detail.delete);
    const title = p.deleteDialog.title.replace("{name}", "Sitka top");
    await confirmDialog(page, title).getByRole("button", { name: en.dialog.cancel }).click();
    await expect(heading(page)).toHaveText("Sitka top");
    await fakeSupabase.configure({ failPartDelete: true });
    await chooseMenu(page, p.detail.delete);
    await confirmDialog(page, title).getByRole("button", { name: p.deleteDialog.confirm }).click();
    await expect(errorToast(page)).toContainText(p.deleteDialog.failed);
    await expect(page).toHaveURL(new RegExp(`/parts/${part.id}$`));
    // The files went first; the part that stays no longer lists them.
    await expect.poll(async () => (await stored(part.id))?.photos).toEqual([]);
    expect(await fakeSupabase.partObjects()).toEqual([]);
  });
});

test.describe("parts on a phone @phone", () => {
  const tabBar = (page: Page) => page.getByRole("navigation", { name: en.nav.label });

  test("lists, opens and saves a part with every control above the tab bar", async ({ page }) => {
    const part = await seedPart(LUTHIER, SITKA, 1);
    await signIn(page, LUTHIER, LIBRARY);
    await card(page, "Sitka top").getByRole("link").click();
    await expect(heading(page)).toHaveText("Sitka top");
    await dimension(page, "thickness").fill("3.1");
    await saveButton(page).click();
    await expect(toasts(page)).toContainText(p.detail.saved);
    expect((await stored(part.id))?.thickness_mm).toBe(3.1);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const bar = await tabBar(page).boundingBox();
    const last = await photoSection(page).boundingBox();
    expect(bar && last).toBeTruthy();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
    await page.getByRole("button", { name: p.photos.delete.replace("{index}", "1") }).click();
    await expect(confirmDialog(page, p.photos.deleteTitle)).toBeVisible();
  });

  test("creates a part from the library", async ({ page }) => {
    await signIn(page, LUTHIER, LIBRARY);
    await main(page).getByRole("button", { name: p.newPart }).click();
    await dialog(page).getByRole("textbox", { name: p.create.nameLabel }).fill("Brass nut");
    await dialog(page)
      .getByRole("combobox", { name: p.create.categoryLabel })
      .selectOption({ label: p.category.nut });
    await createButton(page).click();
    await expect(heading(page)).toHaveText("Brass nut");
    await expect(choice(page, "species")).toBeHidden();
  });
});
