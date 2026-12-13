// @vitest-environment jsdom
import { BODY_SHAPES, type Design, newDesignValues } from "@gb/geometry";
import { contrastRatio, themeNames, themes } from "@gb/ui/tokens";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NO_WOODS } from "@/lib/designs/columns";
import type { DesignWoods as Woods } from "@/lib/designs/types";
import type { WoodPart } from "@/lib/parts/types";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { DesignWoods } from "./DesignWoods";

const orchestra: Design = {
  ...newDesignValues("steel_string", "orchestra"),
  guitarType: "steel_string",
  curve: BODY_SHAPES.orchestra.curve,
};

function part(overrides: Partial<WoodPart> & Pick<WoodPart, "id" | "name">): WoodPart {
  return {
    category: "top",
    species: "spruce",
    length: 560,
    width: 215,
    thickness: 3.5,
    pieces: 2,
    photoUrl: null,
    ...overrides,
  };
}

const sitka = part({ id: "p1", name: "Sitka top" });
const cedar = part({
  id: "p2",
  name: "Cedar top",
  species: "cedar",
  length: 480,
  width: 180,
  thickness: 2,
  photoUrl: "https://storage.test/p2/cover.jpg",
});
const back = part({ id: "p3", name: "EIR back", category: "back", species: "rosewood" });
const neck = part({
  id: "p4",
  name: "Neck blank",
  category: "neck",
  species: null,
  length: 650,
  width: null,
  thickness: null,
  pieces: 1,
  photoUrl: "https://storage.test/p4/cover.jpg",
});
const sides = part({
  id: "p5",
  name: "Maple sides",
  category: "sides",
  species: "maple",
  length: 800,
  width: 110,
  thickness: 2.2,
  pieces: 1,
});
const parts = [sitka, cedar, back, neck, sides];

function renderWoods(
  woods: Partial<Woods> = {},
  locale: TestLocale = "en",
  { backStrip = true, extra = [] as WoodPart[] } = {},
) {
  const onChange = vi.fn();
  const onBackStrip = vi.fn();
  renderWithIntl(
    <DesignWoods
      design={orchestra}
      woods={{ ...NO_WOODS, ...woods }}
      parts={[...parts, ...extra]}
      onChange={onChange}
      backStrip={backStrip}
      onBackStrip={onBackStrip}
    />,
    { locale },
  );
  Object.assign(onChange, { onBackStrip });
  return onChange as typeof onChange & { onBackStrip: typeof onBackStrip };
}

/** The Woods group with one extra Top part, chosen. */
function renderWithTop(overrides: Partial<WoodPart> & Pick<WoodPart, "id" | "name">) {
  renderWithIntl(
    <DesignWoods
      design={orchestra}
      woods={{ ...NO_WOODS, top: overrides.id }}
      parts={[...parts, part(overrides)]}
      onChange={vi.fn()}
      backStrip
      onBackStrip={vi.fn()}
    />,
  );
}

const slot = (name: string) => screen.getByRole("combobox", { name });
const options = (name: string) =>
  within(slot(name))
    .getAllByRole("option")
    .map((option) => option.textContent);
const fitOf = (code: string) => screen.getByTestId(`fit-${code}`);

describe("Woods Section", () => {
  it("offers the default and the parts of the slot's category only", () => {
    renderWoods();
    expect(screen.getByRole("heading", { name: "Woods" })).toBeTruthy();
    expect(options("Top")).toEqual(["Default (Spruce)", "Sitka top · Spruce", "Cedar top · Cedar"]);
    expect(options("Back")).toEqual(["Default (Rosewood)", "EIR back · Rosewood"]);
    expect(options("Neck")).toEqual(["Default (Mahogany)", "Neck blank"]);
  });

  it("names the default woods and points to Parts when a category is empty", () => {
    renderWoods();
    expect(options("Sides")[0]).toBe("Default (Rosewood)");
    for (const empty of ["fretboard", "bridge", "binding"]) {
      const block = document.querySelector(`[data-slot="${empty}"]`) as HTMLElement;
      expect(within(block).getByText("No parts in this category")).toBeTruthy();
      expect(within(block).getByRole("link", { name: "Open Parts" }).getAttribute("href")).toBe(
        "/parts",
      );
    }
  });

  it("reports a choice", async () => {
    const user = userEvent.setup();
    const onChange = renderWoods();
    await user.selectOptions(slot("Top"), "p2");
    expect(onChange).toHaveBeenCalledWith("top", "p2");
    await user.selectOptions(slot("Top"), "");
    expect(onChange).toHaveBeenLastCalledWith("top", null);
  });
});

describe("Fit Check", () => {
  it("shows the need and Fits for a part that fits", () => {
    renderWoods({ top: "p1" });
    expect(fitOf("top").textContent).toContain("Needs 2 pieces of 492 × 190.5 × 2.5 mm");
    expect(within(fitOf("top")).getByText("Fits")).toBeTruthy();
    expect(
      within(fitOf("top")).getByRole("link", { name: "Open Sitka top" }).getAttribute("href"),
    ).toBe("/parts/p1");
  });

  it("lists each dimension that is too small", () => {
    renderWoods({ top: "p2" });
    const items = within(fitOf("top"))
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(items).toEqual([
      "Too short: 480 mm, needs 492 mm",
      "Too narrow: 180 mm, needs 190.5 mm",
      "Too thin: 2 mm, needs 2.5 mm",
    ]);
    expect(within(fitOf("top")).queryByText("Fits")).toBeNull();
  });

  it("reports dimensions not measured, and the default wood without a species", () => {
    renderWoods({ neck: "p4" });
    expect(fitOf("neck").textContent).toContain("Needs 532.8 × 76 × 18 mm");
    expect(within(fitOf("neck")).getByText("Width not measured")).toBeTruthy();
    expect(within(fitOf("neck")).getByText("Thickness not measured")).toBeTruthy();
    expect(within(fitOf("neck")).queryByText("Fits")).toBeNull();
    expect(
      within(fitOf("neck")).getByText("The 3D view shows the default wood for this part."),
    ).toBeTruthy();
  });

  it("says when the model shows a top's photo, and not for a part without one", () => {
    renderWoods({ top: "p2", back: "p3" });
    expect(within(fitOf("top")).getByText("The 3D view shows this part's photo.")).toBeTruthy();
    expect(within(fitOf("back")).queryByText(/The 3D view shows/)).toBeNull();
  });

  it("shows a photo of Other wood rather than the default", () => {
    renderWithTop({ id: "p6", name: "Mystery top", species: "other", photoUrl: "https://p/6.jpg" });
    expect(within(fitOf("top")).getByText("The 3D view shows this part's photo.")).toBeTruthy();
    expect(within(fitOf("top")).queryByText(/default wood/)).toBeNull();
  });

  it("needs twice the side length from one-piece sides", () => {
    renderWoods({ sides: "p5" });
    expect(fitOf("sides").textContent).toContain("Needs 1498.2 × 105 × 2 mm");
    expect(within(fitOf("sides")).getByText("Too short: 800 mm, needs 1498.2 mm")).toBeTruthy();
  });

  it("speaks French with a decimal comma", () => {
    renderWoods({ top: "p2" }, "fr");
    expect(screen.getByRole("heading", { name: "Bois" })).toBeTruthy();
    expect(fitOf("top").textContent).toContain("Il faut 2 pièces de 492 × 190,5 × 2,5 mm");
    expect(within(fitOf("top")).getByText("Trop court : 480 mm, il faut 492 mm")).toBeTruthy();
  });

  it.each(themeNames)("meets WCAG AA in the %s theme", (theme) => {
    const tokens = themes[theme];
    for (const [text, ground] of [
      ["dangerInk", "panel"],
      ["fgDim", "panel"],
      ["amberInk", "panel"],
      ["tealInk", "tealSoft"],
    ] as const) {
      const pair = `${text} on ${ground}`;
      expect({ pair, pass: contrastRatio(tokens[text], tokens[ground]) >= 4.5 }).toEqual({
        pair,
        pass: true,
      });
    }
  });
});

describe("Back Centre Strip", () => {
  const strip = () => screen.getByRole("switch", { name: "Back centre strip" });

  it("is on by default, right after the Back choice", () => {
    renderWoods();
    expect(strip().getAttribute("aria-checked")).toBe("true");
    expect(
      screen.getByText("An ivoroid and black strip down the middle of a two-piece back."),
    ).toBeTruthy();
    const back = screen.getByRole("combobox", { name: "Back" });
    expect(back.compareDocumentPosition(strip()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is turned off by the owner", async () => {
    const changes = renderWoods();
    await userEvent.click(strip());
    expect(changes.onBackStrip).toHaveBeenCalledWith(false);
  });

  it("shows a design without its strip", () => {
    renderWoods({}, "en", { backStrip: false });
    expect(strip().getAttribute("aria-checked")).toBe("false");
  });

  it("is disabled for a one-piece back", () => {
    const solid = part({ id: "p9", name: "Solid back", category: "back", pieces: 1 });
    renderWoods({ back: "p9" }, "en", { extra: [solid] });
    expect(strip().hasAttribute("disabled")).toBe(true);
    expect(strip().getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("A one-piece back has no centre strip.")).toBeTruthy();
  });

  it("speaks French", () => {
    renderWoods({}, "fr");
    expect(screen.getByRole("switch", { name: "Filet central du fond" })).toBeTruthy();
  });
});
