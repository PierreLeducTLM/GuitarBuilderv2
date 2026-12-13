// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/AppProviders";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import type { StoredPart } from "@/lib/parts/form";
import { createClient } from "@/lib/supabase/client";
import { renderWithIntl } from "@/test/intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/parts/p1",
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

Object.assign(window, {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

const { PartEditor } = await import("./PartEditor");

const part: StoredPart = {
  id: "p1",
  ownerId: "u1",
  name: "Sitka top",
  category: "top",
  species: "spruce",
  length: 560,
  width: 215,
  thickness: 3.5,
  pieces: 2,
  woodPanelId: "w1",
  notes: null,
  photos: [],
  motif: null,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

const panels = [
  { id: "w1", name: "Sitka #4", targetThickness: 2.8 },
  { id: "w2", name: "Cedar #1", targetThickness: null },
];

const updates: unknown[] = [];

beforeEach(() => {
  updates.length = 0;
  vi.mocked(createClient).mockReturnValue({
    from: () => ({
      update: (values: unknown) => {
        updates.push(values);
        return { eq: () => ({ select: async () => ({ data: [{ id: "p1" }], error: null }) }) };
      },
    }),
  } as unknown as ReturnType<typeof createClient>);
});

function renderEditor() {
  return renderWithIntl(
    <AppProviders>
      <NavigationGuardProvider>
        <PartEditor part={part} photos={[]} panels={panels} />
      </NavigationGuardProvider>
    </AppProviders>,
  );
}

const input = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
const save = () => screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;

describe("Part inputs", () => {
  it("shows the part's values, the panel summary and a disabled Save", () => {
    renderEditor();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sitka top");
    expect((screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement).value).toBe(
      "Sitka top",
    );
    expect(input("Length").value).toBe("560");
    expect(input("Thickness").value).toBe("3.5");
    expect(screen.getByText("For two pieces, the width of one piece.")).toBeTruthy();
    const summary = screen.getByTestId("panel-summary");
    expect(summary.textContent).toContain("Sitka #4");
    expect(summary.textContent).toContain("Target thickness 2.8 mm");
    expect(screen.getByRole("link", { name: "Open wood panels" }).getAttribute("href")).toBe(
      "/wood-properties",
    );
    expect(save().disabled).toBe(true);
    expect(screen.queryByTestId("unsaved")).toBeNull();
  });

  it("shows every message and keeps Save disabled while an input is invalid", async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.clear(screen.getByRole("textbox", { name: "Name" }));
    await user.clear(input("Length"));
    await user.type(input("Length"), "1600");
    await user.clear(input("Width"));
    await user.type(input("Width"), "0");
    await user.clear(input("Thickness"));
    await user.type(input("Thickness"), "200");
    const notes = screen.getByRole("textbox", { name: /Notes/ });
    await user.click(notes);
    await user.paste("x".repeat(2001));
    for (const message of [
      "Name is required",
      "Length must be between 1 and 1500",
      "Width must be between 1 and 600",
      "Thickness must be between 0.1 and 150",
      "Notes must be at most 2000 characters",
    ]) {
      expect(screen.getByText(message)).toBeTruthy();
    }
    expect(save().disabled).toBe(true);
    expect(screen.getByTestId("unsaved")).toBeTruthy();
  });

  it("saves a cleared dimension as not set, without a message", async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.clear(input("Thickness"));
    expect(screen.queryByText(/Thickness must be/)).toBeNull();
    await user.click(save());
    expect(updates).toEqual([expect.objectContaining({ thickness_mm: null, length_mm: 560 })]);
    expect(await screen.findByText("Part saved")).toBeTruthy();
    expect(save().disabled).toBe(true);
  });

  it("hides species and panel for a non-wood category and saves without them", async () => {
    const user = userEvent.setup();
    renderEditor();
    expect(screen.getByRole("combobox", { name: "Species" })).toBeTruthy();
    await user.selectOptions(screen.getByRole("combobox", { name: "Category" }), "tuners");
    expect(screen.queryByRole("combobox", { name: "Species" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Wood panel" })).toBeNull();
    expect(screen.queryByTestId("panel-summary")).toBeNull();
    await user.click(save());
    expect(updates).toEqual([
      expect.objectContaining({ category: "tuners", species: null, wood_panel_id: null }),
    ]);
  });

  it("follows the chosen panel in the summary", async () => {
    const user = userEvent.setup();
    renderEditor();
    await user.selectOptions(screen.getByRole("combobox", { name: "Wood panel" }), "w2");
    const summary = screen.getByTestId("panel-summary");
    expect(summary.textContent).toContain("Cedar #1");
    expect(summary.textContent).not.toContain("Target thickness");
    await user.selectOptions(screen.getByRole("combobox", { name: "Wood panel" }), "");
    expect(screen.getByTestId("panel-summary").textContent).toContain("No wood panel linked.");
  });

  it("keeps the values when the save fails", async () => {
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        update: () => ({
          eq: () => ({ select: async () => ({ data: null, error: { message: "no" } }) }),
        }),
      }),
    } as unknown as ReturnType<typeof createClient>);
    const user = userEvent.setup();
    renderEditor();
    await user.clear(input("Thickness"));
    await user.type(input("Thickness"), "3.2");
    await user.click(save());
    expect(await screen.findByText("Failed to save part. Please try again.")).toBeTruthy();
    expect(input("Thickness").value).toBe("3.2");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
  });
});

describe("Preparing for the 3D model", () => {
  const rosette: StoredPart = {
    ...part,
    name: "Abalone rosette",
    category: "rosette",
    species: null,
    woodPanelId: null,
    photos: ["1700000000000_abcdefgh.jpg"],
  };
  const photo = { name: "1700000000000_abcdefgh.jpg", url: "https://example.test/a.jpg" };

  function renderTrim(stored: StoredPart, photos: { name: string; url: string | null }[]) {
    return renderWithIntl(
      <AppProviders>
        <NavigationGuardProvider>
          <PartEditor part={stored} photos={photos} panels={panels} />
        </NavigationGuardProvider>
      </AppProviders>,
    );
  }

  it("is offered on a Rosette part with a photo", () => {
    renderTrim(rosette, [photo]);
    expect(screen.getByTestId("motif-state").textContent).toBe("Not prepared for the 3D model");
    const prepare = screen.getByRole("button", { name: "Prepare for the 3D model" });
    expect((prepare as HTMLButtonElement).disabled).toBe(false);
  });

  it("needs a photo", () => {
    renderTrim({ ...rosette, photos: [] }, []);
    expect(screen.getByText("Add a photo to prepare this part for the 3D model.")).toBeTruthy();
    const prepare = screen.getByRole("button", { name: "Prepare for the 3D model" });
    expect((prepare as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows a prepared part and removes its marks", async () => {
    const user = userEvent.setup();
    const motif = {
      kind: "rosette" as const,
      photo: photo.name,
      size: [1000, 800] as const,
      neck: "top" as const,
      centre: [500, 400] as const,
      inner: 300,
      outer: 400,
      diameter: 120,
    };
    renderTrim({ ...rosette, motif }, [photo]);
    expect(screen.getByTestId("motif-state").textContent).toBe("Prepared for the 3D model");
    await user.click(screen.getByRole("button", { name: "Prepare for the 3D model" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(updates).toContainEqual({ motif: null });
    expect(screen.getByTestId("motif-state").textContent).toBe("Not prepared for the 3D model");
  });

  it("is not offered on a wood part", () => {
    renderTrim(part, [photo]);
    expect(screen.queryByTestId("part-motif")).toBeNull();
  });
});
