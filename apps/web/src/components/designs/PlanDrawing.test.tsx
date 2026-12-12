// @vitest-environment jsdom
import { newDesignValues } from "@gb/geometry";
import { contrastRatio, themeNames, themes } from "@gb/ui/tokens";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/intl";
import { PlanDrawing } from "./PlanDrawing";
import { PLAN_COLORS, PLAN_GROUND } from "./planColors";

const orchestra = newDesignValues("steel_string", "orchestra");

function renderPlan(stale = false) {
  return renderWithIntl(
    <>
      <PlanDrawing
        name="OM #1"
        design={orchestra}
        warnings={[]}
        stale={stale}
        describedBy="numbers"
      />
      <dl id="numbers">
        <dt>Saddle from neck end</dt>
        <dd>287.4 mm</dd>
      </dl>
    </>,
  );
}

describe("PlanDrawing", () => {
  it("is announced as the plan of the design and described by the readouts", () => {
    renderPlan();
    const plan = screen.getByRole("img", { name: "Plan of OM #1" });
    expect(plan.getAttribute("aria-describedby")).toBe("numbers");
    expect(document.getElementById("numbers")?.textContent).toContain("287.4 mm");
  });

  it("draws every part, every fret and the four dimension labels", () => {
    const { container } = renderPlan();
    for (const part of [
      "outline",
      "soundhole",
      "fretboard",
      "nut",
      "bridge",
      "saddle",
      "headstock",
      "centreline",
    ]) {
      expect(container.querySelectorAll(`[data-part="${part}"]`)).toHaveLength(1);
    }
    expect(container.querySelectorAll('[data-part="fret"]')).toHaveLength(20);
    expect([...container.querySelectorAll("text")].map((node) => node.textContent)).toEqual([
      "492",
      "286",
      "238",
      "381",
    ]);
  });

  it("marks a stale drawing", () => {
    renderPlan(true);
    expect(screen.getByRole("status").textContent).toBe("Fix input errors to update the plan");
  });
});

describe("plan colours", () => {
  it.each(themeNames)("meet WCAG AA against the drawing's ground in the %s theme", (theme) => {
    const tokens = themes[theme];
    for (const [part, { role, kind }] of Object.entries(PLAN_COLORS)) {
      const ratio = contrastRatio(tokens[role], tokens[PLAN_GROUND]);
      expect({ part, pass: ratio >= (kind === "text" ? 4.5 : 3) }).toEqual({ part, pass: true });
    }
  });
});
