// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import type { WoodPanelSummary } from "@/lib/wood/types";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { type DesignPlate, WoodCalculator } from "./WoodCalculator";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/wood-properties",
}));
vi.mock("./useWoodPanels", () => ({
  useWoodPanels: () => ({ saving: false, save: vi.fn(), open: vi.fn(), remove: vi.fn() }),
}));
vi.mock("./useWoodReport", () => ({ useWoodReport: () => vi.fn() }));
vi.mock("@/components/tap-tone/TapToneDialog", () => ({ TapToneDialog: () => null }));

const panel: WoodPanelSummary = {
  id: "p1",
  name: "Sitka #3",
  createdAt: "2026-03-14T10:00:00Z",
  targetThickness: 2.7738,
  estimatedMass: 157.515,
};

const orchestra: DesignPlate = { name: "OM #1", length: 492, width: 381 };

function renderCalculator(fromDesign: DesignPlate | null, locale: TestLocale = "en") {
  return renderWithIntl(
    <NavigationGuardProvider>
      <WoodCalculator panels={[panel]} fromDesign={fromDesign} />
    </NavigationGuardProvider>,
    { locale },
  );
}

const value = (label: RegExp) => (screen.getByLabelText(label) as HTMLInputElement).value;

describe("Plate Size from a Design", () => {
  it("starts with the design's body length and lower bout width, with a note", () => {
    renderCalculator(orchestra);
    expect(value(/^Plate Length/)).toBe("492");
    expect(value(/^Plate Width/)).toBe("381");
    expect(screen.getByTestId("design-plate").textContent).toBe(
      "Plate size from the design “OM #1”: 492 × 381 mm.",
    );
  });

  it("keeps the defaults and shows no note without a design", () => {
    renderCalculator(null);
    expect(value(/^Plate Length/)).toBe("500");
    expect(screen.queryByTestId("design-plate")).toBeNull();
  });

  it("removes the note on Reset to defaults", async () => {
    renderCalculator(orchestra);
    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(screen.queryByTestId("design-plate")).toBeNull();
    expect(value(/^Plate Length/)).toBe("500");
  });

  it("removes the note when a saved panel is opened", async () => {
    renderCalculator(orchestra);
    await userEvent.click(screen.getByRole("button", { name: /^Sitka #3/, pressed: false }));
    expect(screen.queryByTestId("design-plate")).toBeNull();
  });

  it("speaks French", () => {
    renderCalculator({ name: "OM #1", length: 492.5, width: 381 }, "fr");
    expect(screen.getByTestId("design-plate").textContent?.replace(/ | /g, " ")).toBe(
      "Taille de la plaque d’après le modèle « OM #1 » : 492,5 × 381 mm.",
    );
  });
});
