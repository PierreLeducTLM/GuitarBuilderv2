// @vitest-environment jsdom
import { contrastRatio, themeNames, themes } from "@gb/ui/tokens";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { PartSummary } from "@/lib/parts/types";
import { renderWithIntl, type TestLocale } from "@/test/intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

const { PartsLibrary } = await import("./PartsLibrary");

const cards = () => screen.queryAllByRole("listitem").map((item) => within(item).getByRole("link"));

function part(overrides: Partial<PartSummary>): PartSummary {
  return {
    id: "p1",
    ownerId: "u1",
    name: "Sitka top",
    category: "top",
    species: "spruce",
    length: 560,
    width: 215,
    thickness: 3.5,
    pieces: 2,
    woodPanelId: null,
    notes: null,
    photos: ["1765000000000_abcd1234.jpg"],
    motif: null,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    coverUrl: "https://example.test/cover.jpg",
    ...overrides,
  };
}

const top = part({});
const nut = part({
  id: "p2",
  name: "Brass nut",
  category: "nut",
  species: null,
  length: 43,
  width: null,
  thickness: null,
  pieces: 1,
  photos: [],
  coverUrl: null,
});

function renderLibrary(parts: PartSummary[] | null, locale: TestLocale = "en") {
  return renderWithIntl(<PartsLibrary parts={parts} />, { locale });
}

describe("Parts library", () => {
  it("shows the count and each card's content", () => {
    renderLibrary([top, nut]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Parts (2)");
    expect(screen.getByRole("link", { name: "Tools" }).getAttribute("href")).toBe("/tools");
    expect(cards().map((card) => card.getAttribute("href"))).toEqual(["/parts/p1", "/parts/p2"]);
    const first = within(cards()[0] as HTMLElement);
    expect(first.getByText("Sitka top")).toBeTruthy();
    expect(first.getByText("Top")).toBeTruthy();
    expect(first.getByText("Spruce")).toBeTruthy();
    expect(first.getByText("560 × 215 × 3.5 mm")).toBeTruthy();
    expect(first.getByText("2 pieces")).toBeTruthy();
    expect(first.getByTestId("part-cover").getAttribute("src")).toBe(top.coverUrl);
  });

  it("shows only the set dimensions, and a placeholder without a photo", () => {
    renderLibrary([nut]);
    const card = within(cards()[0] as HTMLElement);
    expect(card.getByText("L 43 mm")).toBeTruthy();
    expect(card.queryByText(/pieces?/)).toBeNull();
    expect(card.getByRole("img", { name: "No photo" })).toBeTruthy();
  });

  it("filters by category", async () => {
    const user = userEvent.setup();
    renderLibrary([top, nut]);
    const filter = screen.getByRole("combobox", { name: "Category" });
    await user.selectOptions(filter, "nut");
    expect(cards().map((card) => card.textContent)).toEqual([expect.stringContaining("Brass nut")]);
    await user.selectOptions(filter, "back");
    expect(cards()).toHaveLength(0);
    expect(screen.getByText("No parts in this category")).toBeTruthy();
    await user.selectOptions(filter, "");
    expect(cards()).toHaveLength(2);
  });

  it("shows the empty state", () => {
    renderLibrary([]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Parts (0)");
    expect(screen.getByText("No parts yet")).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("shows the load failure", () => {
    renderLibrary(null);
    expect(screen.getByRole("alert").textContent).toBe("Failed to load parts");
  });

  it("reads in French with the French decimal separator", () => {
    renderLibrary([part({ pieces: 1, length: null, width: null })], "fr");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Pièces (1)");
    const card = within(cards()[0] as HTMLElement);
    expect(card.getByText("Table")).toBeTruthy();
    expect(card.getByText(/3,5 mm$/)).toBeTruthy();
  });

  // The card's text and the placeholder icon on the card and thumbnail grounds.
  it.each(themeNames)("meets WCAG AA in the %s theme", (theme) => {
    const tokens = themes[theme];
    const pairs = [
      ["fg", "panel", 4.5],
      ["fgDim", "panel", 4.5],
      ["fg", "raised", 4.5],
      ["fgDim", "raised", 4.5],
      ["fgFaint", "inset", 3],
      ["dangerInk", "dangerSoft", 4.5],
    ] as const;
    for (const [text, ground, minimum] of pairs) {
      const pair = `${text} on ${ground}`;
      expect({ pair, pass: contrastRatio(tokens[text], tokens[ground]) >= minimum }).toEqual({
        pair,
        pass: true,
      });
    }
  });
});
