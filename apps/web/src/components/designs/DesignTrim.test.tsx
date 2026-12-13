// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import { renderWithIntl } from "@/test/intl";
import { DesignTrim, NO_PICKGUARD } from "./DesignTrim";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/designs/d1",
}));

function renderTrim(locale: "en" | "fr" = "en", noPickguard = false) {
  const onChange = vi.fn();
  renderWithIntl(
    <NavigationGuardProvider>
      <DesignTrim
        chosen={{ rosette: null, pickguard: null }}
        noPickguard={noPickguard}
        parts={[{ id: "r1", name: "Abalone", category: "rosette", motif: null, photoUrl: null }]}
        position={{ across: "0", along: "0", rotation: "0" }}
        invalid={new Set()}
        onChange={onChange}
        onPosition={vi.fn()}
      />
    </NavigationGuardProvider>,
    { locale },
  );
  return { onChange };
}

describe("Trim Section", () => {
  it("links to the parts when a slot has none", () => {
    renderTrim();
    const pickguard = document.querySelector('[data-slot="pickguard"]') as HTMLElement;
    expect(pickguard.textContent).toContain("No parts in this category");
    expect(screen.getByRole("link", { name: "Open Parts" }).getAttribute("href")).toBe("/parts");
  });

  it("offers no pickguard at all, even without pickguard parts", () => {
    const { onChange } = renderTrim();
    const choice = screen.getByRole("combobox", { name: "Pickguard" }) as HTMLSelectElement;
    expect([...choice.options].map((o) => o.textContent)).toEqual(["Default", "None"]);
    expect(choice.value).toBe("");
    fireEvent.change(choice, { target: { value: NO_PICKGUARD } });
    expect(onChange).toHaveBeenCalledWith("pickguard", NO_PICKGUARD);
  });

  it("shows when the design has no pickguard", () => {
    renderTrim("en", true);
    const choice = screen.getByRole("combobox", { name: "Pickguard" }) as HTMLSelectElement;
    expect(choice.value).toBe(NO_PICKGUARD);
    expect(screen.getByText("The 3D view shows no pickguard.")).toBeTruthy();
  });

  it("speaks French", () => {
    renderTrim("fr");
    expect(screen.getByRole("heading", { name: "Rosace et plaque de protection" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rosace" })).toBeTruthy();
    expect(screen.getByText("Aucune pièce dans cette catégorie")).toBeTruthy();
    expect(screen.getByRole("option", { name: "Aucune" })).toBeTruthy();
  });
});
