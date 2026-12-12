// design-outputs end to end: the print page, its options, the SVG download and printing.
import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { ADMIN, en, fakeSupabase, fr, LUTHIER, seedAccounts, signIn } from "./support";

const d = en.designs;
const p = d.print;
const heading = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
const sheets = (page: Page) => page.getByTestId("print-sheets").locator("section.gb-sheet");

async function openPrint(page: Page, account = LUTHIER) {
  const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
  await signIn(page, account, `/designs/${design.id}/print`);
  await expect(heading(page)).toHaveText(p.title);
  return design;
}

/** The pages of a PDF made by Chromium, each as its MediaBox. */
function pdfPages(pdf: Buffer): string[] {
  const text = pdf.toString("latin1");
  return [...text.matchAll(/\/Type\s*\/Page\b(?!s)[\s\S]*?\/MediaBox\s*\[([^\]]*)\]/g)].map(
    (match) => (match[1] ?? "").trim().replace(/\s+/g, " "),
  );
}

test.beforeEach(async () => {
  await seedAccounts();
});

test.describe("print page", () => {
  test("opens from the designer's More actions", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, LUTHIER, `/designs/${design.id}`);
    await page.getByRole("button", { name: d.detail.more }).click();
    await page.getByRole("menuitem", { name: d.detail.print }).click();
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}/print$`));
    await expect(heading(page)).toHaveText(p.title);
    await expect(page.getByRole("region", { name: p.bodyTemplate })).toBeVisible();
    await page.getByRole("link", { name: "OM #1" }).click();
    await expect(page).toHaveURL(new RegExp(`/designs/${design.id}$`));
  });

  test("asks before leaving unsaved changes, then prints the stored values", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, LUTHIER, `/designs/${design.id}`);
    const scale = page
      .getByRole("region", { name: d.detail.inputs })
      .getByRole("spinbutton", { name: d.fields.scaleLength, exact: true });
    await scale.fill("640");
    await page.getByRole("button", { name: d.detail.more }).click();
    await page.getByRole("menuitem", { name: d.detail.print }).click();
    await page.getByRole("button", { name: d.discard.cancel }).click();
    await expect(scale).toHaveValue("640");
    await page.getByRole("button", { name: d.detail.more }).click();
    await page.getByRole("menuitem", { name: d.detail.print }).click();
    await page.getByRole("button", { name: d.discard.confirm }).click();
    await expect(heading(page)).toHaveText(p.title);
    await expect(page.getByTestId("print-screen").getByText("645.2 mm")).toBeVisible();
  });

  test("defaults to Letter for en-US, remembers A4 and counts the pages", async ({ page }) => {
    await openPrint(page);
    await expect(page.getByRole("radio", { name: p.papers.letter })).toBeChecked();
    await page.getByRole("radio", { name: p.papers.a4 }).check();
    await expect(page.getByTestId("body-pages")).toHaveText("6 pages (3 × 2), A4 portrait");
    await expect(page.getByTestId("neck-pages")).toHaveText("3 pages (1 × 3), A4 portrait");
    await page.reload();
    await expect(page.getByRole("radio", { name: p.papers.a4 })).toBeChecked();
    for (const name of [p.fretTable, p.bodyTemplate, p.neckTemplate]) {
      await page.getByRole("checkbox", { name }).uncheck();
    }
    await expect(page.getByRole("button", { name: p.print, exact: true })).toBeDisabled();
  });

  test("downloads the body template at 1:1", async ({ page }) => {
    await openPrint(page);
    const downloading = page.waitForEvent("download");
    await page
      .getByRole("region", { name: p.bodyTemplate })
      .getByRole("button", { name: p.download })
      .click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("OM #1 - body.svg");
    const svg = await readFile(await download.path(), "utf8");
    expect(svg).toContain('width="401mm"');
    expect(svg).toContain('height="512mm"');
    expect(svg).toContain('color="black"');
  });

  test("prints 12 A4 pages: the fret table, then each template's map and pages", async ({
    page,
  }) => {
    await openPrint(page);
    await page.getByRole("radio", { name: p.papers.a4 }).check();
    await expect(sheets(page)).toHaveCount(12);
    const pages = pdfPages(await page.pdf({ preferCSSPageSize: true }));
    expect(pages).toHaveLength(12);
    // A4 portrait in points.
    for (const box of pages) expect(box).toMatch(/^0 0 59[45]\.\d+ 841\.\d+$/);
  });

  test("prints a half body on Letter in landscape", async ({ page }) => {
    await openPrint(page);
    await page.getByRole("radio", { name: p.half }).check();
    await page.getByRole("checkbox", { name: p.fretTable }).uncheck();
    await page.getByRole("checkbox", { name: p.neckTemplate }).uncheck();
    await expect(page.getByTestId("body-pages")).toHaveText("3 pages (1 × 3), Letter landscape");
    const pages = pdfPages(await page.pdf({ preferCSSPageSize: true }));
    expect(pages).toEqual(["0 0 612 792", "0 0 792 612", "0 0 792 612", "0 0 792 612"]);
  });

  test("prints only the sheets, in the light theme, without the navigation", async ({ page }) => {
    await openPrint(page);
    const ink = async (theme: string) => {
      await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
      );
      return sheets(page)
        .first()
        .evaluate((sheet) => getComputedStyle(sheet).color);
    };
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("aside")).toBeHidden();
    await expect(page.getByTestId("print-screen")).toBeHidden();
    await expect(sheets(page).first()).toBeVisible();
    expect(await ink("dark")).toBe(await ink("light"));
    await page.emulateMedia({ media: "screen" });
    await expect(sheets(page).first()).toBeHidden();
  });

  test("is open to an administrator", async ({ page }) => {
    const design = await fakeSupabase.seedDesign({ ownerEmail: LUTHIER.email, name: "OM #1" });
    await signIn(page, ADMIN, `/designs/${design.id}/print`);
    await expect(heading(page)).toHaveText(p.title);
    await expect(page.getByTestId("body-pages")).toBeVisible();
  });

  test("sends another user to the library", async ({ page }) => {
    const other = await fakeSupabase.seedDesign({ ownerEmail: ADMIN.email, name: "Admin's OM" });
    await signIn(page, LUTHIER, "/designs");
    await page.goto(`/designs/${other.id}/print`);
    await expect(page).toHaveURL(/\/designs$/);
  });

  test("is in French", async ({ page }) => {
    await openPrint(page);
    await page
      .context()
      .addCookies([{ name: "gb-locale", value: "fr", url: "http://127.0.0.1:3100" }]);
    await page.reload();
    await expect(heading(page)).toHaveText(fr.designs.print.title);
    await expect(page.getByRole("region", { name: fr.designs.print.bodyTemplate })).toBeVisible();
    await expect(page.getByTestId("body-pages")).toContainText("6 pages");
  });
});

test.describe("print page on a phone @phone", () => {
  test("fits the options and previews on the screen", async ({ page }) => {
    await openPrint(page);
    await expect(page.getByRole("radio", { name: p.papers.a4 })).toBeVisible();
    await expect(page.getByTestId("body-template")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
