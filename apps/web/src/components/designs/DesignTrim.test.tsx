// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import { renderWithIntl } from "@/test/intl";
import { DesignTrim } from "./DesignTrim";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/designs/d1",
}));

function renderTrim(locale: "en" | "fr" = "en") {
  return renderWithIntl(
    <NavigationGuardProvider>
      <DesignTrim
        chosen={{ rosette: null, pickguard: null }}
        parts={[{ id: "r1", name: "Abalone", category: "rosette", motif: null, photoUrl: null }]}
        position={{ across: "0", along: "0", rotation: "0" }}
        invalid={new Set()}
        onChange={vi.fn()}
        onPosition={vi.fn()}
      />
    </NavigationGuardProvider>,
    { locale },
  );
}

describe("Trim Section", () => {
  it("links to the parts when a slot has none", () => {
    renderTrim();
    const pickguard = document.querySelector('[data-slot="pickguard"]') as HTMLElement;
    expect(pickguard.textContent).toContain("No parts in this category");
    expect(screen.getByRole("link", { name: "Open Parts" }).getAttribute("href")).toBe("/parts");
  });

  it("speaks French", () => {
    renderTrim("fr");
    expect(screen.getByRole("heading", { name: "Rosace et plaque de protection" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rosace" })).toBeTruthy();
    expect(screen.getByText("Aucune pièce dans cette catégorie")).toBeTruthy();
  });
});
