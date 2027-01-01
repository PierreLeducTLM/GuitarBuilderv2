// step-technical-record end to end: recording on a phone, saving when the step is left at
// once, what an administrator sees, and the public story holding none of it.
import { expect, test } from "@playwright/test";
import { ADMIN, en, errorToast, fakeSupabase, LUTHIER, seedAccounts, signIn } from "./support";

const r = en.sequence.record;

test.beforeEach(async () => {
  await seedAccounts();
});

const seedBuild = (extra = {}) =>
  fakeSupabase.seedBuild({
    ownerEmail: LUTHIER.email,
    name: "OM #3",
    guitar_type: "steel_string",
    bobo_neck: true,
    share_locale: "en",
    ...extra,
  });

test("records values on a phone and keeps them out of the story @phone", async ({
  page,
  browser,
}) => {
  const build = await seedBuild();
  const step = `/builds/${build.id}/steps/PlaneThickness`;
  await signIn(page, LUTHIER);
  await page.goto(step);
  const record = page.getByRole("region", { name: r.title });
  const centre = record.getByLabel(r.fields.thicknessCentre);
  await page.waitForLoadState("networkidle");
  await page.getByLabel(en.sequence.notes, { exact: true }).fill("Sitka, lovely tap tone.");
  await centre.fill("2,7531");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  await record.getByRole("button", { name: r.add }).click();
  const dialog = page.getByRole("dialog", { name: r.add });
  await dialog.getByLabel(r.name).fill("Plane angle");
  await dialog.getByLabel(r.value).fill("50");
  await dialog.getByLabel(r.unit).fill("°");
  await dialog.getByRole("button", { name: en.dialog.save }).click();
  await expect(record.getByText("50 °")).toBeVisible();

  // Left at once: what was typed last is still saved.
  await record.getByLabel(r.remarks).fill("Tear-out near the rosette.\nFilled.");
  await record.getByLabel(r.fields.weight).fill("182");
  await page.getByRole("button", { name: en.sequence.nav.doneNext }).click();
  await expect(page).not.toHaveURL(new RegExp(step));
  await expect
    .poll(async () => {
      const stored = (await fakeSupabase.builds()).find((candidate) => candidate.id === build.id);
      return stored?.sequence_state.find((entry) => entry.key === "PlaneThickness");
    })
    .toMatchObject({
      completed: true,
      record: {
        values: { thicknessCentre: 2.7531, weight: 182 },
        others: [{ name: "Plane angle", value: "50", unit: "°" }],
        remarks: "Tear-out near the rosette.\nFilled.",
      },
    });

  await page.goto(step);
  await expect(centre).toHaveValue("2.7531");
  await expect(record.getByLabel(r.fields.weight)).toHaveValue("182");
  await expect(record.getByLabel(r.remarks)).toHaveValue("Tear-out near the rosette.\nFilled.");

  await page.goto(`/builds/${build.id}`);
  await page.getByRole("button", { name: en.builds.actions.more }).click();
  await page.getByRole("menuitem", { name: en.builds.detail.share }).click();
  const share = page.getByRole("dialog", { name: en.builds.share.title });
  await share.getByRole("switch", { name: en.builds.share.publicAccess }).click();
  const link = await share.getByLabel(en.builds.share.link).inputValue();
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await expect(visitor.getByText("Sitka, lovely tap tone.")).toBeVisible();
  const html = await visitor.content();
  for (const secret of ["Plane angle", "Tear-out", "2.7531"]) {
    expect(html).not.toContain(secret);
  }
});

test("keeps a remark that could not be saved in its field", async ({ page }) => {
  const build = await seedBuild();
  await signIn(page, LUTHIER, `/builds/${build.id}/steps/BindRod`);
  await page.waitForLoadState("networkidle");
  await fakeSupabase.configure({ failStepChanges: true });
  const remarks = page.getByLabel(r.remarks);
  await remarks.fill("Two layers.");
  await expect(errorToast(page)).toContainText(en.builds.saveFailed);
  await expect(remarks).toHaveValue("Two layers.");
});

test("shows an administrator the record of another user's build, read-only", async ({ page }) => {
  const build = await seedBuild({
    sequence_state: [
      { key: "AssembleParts", completed: true, record: { values: { weight: 182 } } },
    ],
  });
  await signIn(page, ADMIN, `/builds/${build.id}/steps/AssembleParts`);
  const record = page.getByRole("region", { name: r.title });
  await expect(record.getByText("182 g")).toBeVisible();
  await expect(record.getByRole("textbox")).toHaveCount(0);
  await expect(record.getByRole("button")).toHaveCount(0);
});
