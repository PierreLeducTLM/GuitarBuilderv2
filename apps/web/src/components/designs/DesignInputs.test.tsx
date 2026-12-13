// @vitest-environment jsdom
import { type DesignShape, newDesignValues, validateDesign } from "@gb/geometry";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  fieldErrors,
  type DesignInputs as Inputs,
  inputsFromValues,
  parseInputs,
} from "@/lib/designs/form";
import type { PartShapes } from "@/lib/designs/types";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { DesignInputs } from "./DesignInputs";

const { curve: _, guitarType: __, ...orchestra } = newDesignValues("steel_string", "orchestra");
const defaults = inputsFromValues(orchestra);
const PADDLE_BELLY: PartShapes = {
  headstockShape: "paddle",
  headstockOutline: null,
  bridgeShape: "belly",
  bridgeOutline: null,
};

function renderInputs(
  changes: Partial<Inputs> = {},
  {
    readOnly = false,
    locale = "en",
    bodyShape = "orchestra",
    onTrace,
    onTraceBridge,
    shapes = PADDLE_BELLY,
  }: {
    readOnly?: boolean;
    locale?: TestLocale;
    bodyShape?: DesignShape;
    onTrace?: () => void;
    onTraceBridge?: () => void;
    shapes?: PartShapes;
  } = {},
) {
  const inputs = { ...defaults, ...changes };
  const onChange = vi.fn();
  const onShapeChange = vi.fn();
  renderWithIntl(
    <DesignInputs
      inputs={inputs}
      errors={fieldErrors(validateDesign(parseInputs(inputs)).errors)}
      bodyShape={bodyShape}
      readOnly={readOnly}
      onChange={onChange}
      onShapeChange={onShapeChange}
      onTrace={onTrace}
      shapes={shapes}
      onHeadstockShapeChange={vi.fn()}
      onBridgeShapeChange={vi.fn()}
      onTraceBridge={onTraceBridge}
    />,
    { locale },
  );
  return { onChange, onShapeChange };
}

const messages = () =>
  [...document.querySelectorAll("p[id$='-error'] span")].map((node) => node.textContent);

describe("DesignInputs", () => {
  it("shows the five groups with their fields and units", () => {
    renderInputs();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Body",
      "Soundhole",
      "Neck",
      "Bridge",
      "Headstock",
    ]);
    expect(screen.getByRole("spinbutton", { name: "Scale length" })).toHaveProperty(
      "value",
      "645.2",
    );
    expect(screen.getByRole("spinbutton", { name: "Scale length" }).getAttribute("step")).toBe(
      "0.1",
    );
    expect(screen.getAllByText("mm").length).toBe(19);
    expect(screen.getByRole("combobox", { name: "Body shape" })).toHaveProperty(
      "value",
      "orchestra",
    );
  });

  it("shows the two depths in the Body group, after the positions", () => {
    renderInputs();
    const body = screen.getByRole("heading", { name: "Body" }).closest("details");
    const names = [...(body?.querySelectorAll("input") ?? [])].map((input) =>
      input.getAttribute("data-field"),
    );
    expect(names.slice(-3)).toEqual(["lowerBoutPosition", "depthNeck", "depthTail"]);
    expect(screen.getByRole("spinbutton", { name: "Depth at neck end" })).toHaveProperty(
      "value",
      "92",
    );
    expect(screen.getByRole("spinbutton", { name: "Depth at tail" })).toHaveProperty(
      "value",
      "105",
    );
    expect(screen.getByText(/Depths are measured from the top to the back/)).toBeTruthy();
  });

  it("offers exactly 12, 13 and 14 as the body join fret", () => {
    renderInputs();
    const select = screen.getByRole("combobox", { name: "Body join fret" });
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "12",
      "13",
      "14",
    ]);
  });

  it.each([
    [{ bodyLength: "250" }, "Body length must be between 300 and 600 mm"],
    [{ scaleLength: "" }, "Scale length must be between 500 and 700 mm"],
    [{ compBass: "12" }, "Bass compensation must be between 0 and 10 mm"],
    [{ soundholeDiameter: "140" }, "Diameter must be between 50 and 130 mm"],
    [{ fretCount: "19.5" }, "Fret count must be a whole number between 17 and 24"],
    [
      { upperBoutWidth: "286", waistWidth: "286" },
      "Waist width must be less than the upper and lower bout widths",
    ],
    [{ waistPosition: "100" }, "Positions must be in order and at least 20 mm apart"],
    [{ soundholePosition: "40" }, "The soundhole must lie on the body"],
    [{ depthNeck: "50" }, "Depth at neck end must be between 60 and 130 mm"],
    [{ depthTail: "150" }, "Depth at tail must be between 70 and 140 mm"],
    [
      { depthNeck: "100", depthTail: "95" },
      "Depth at tail must be at least the depth at the neck end",
    ],
    [
      { nutWidth: "52", fretboardWidth12: "50" },
      "Fretboard width at the 12th fret must be at least the nut width",
    ],
    [
      { nutWidth: "58", fretboardWidth12: "60", headstockWidth: "56" },
      "Headstock width must be at least the nut width",
    ],
  ])("shows %j as “%s”", (changes, message) => {
    renderInputs(changes);
    expect(messages()).toEqual([message]);
  });

  it("marks the fields a rule concerns invalid", () => {
    renderInputs({ waistPosition: "100" });
    for (const name of ["Upper bout position", "Waist position", "Lower bout position"]) {
      expect(screen.getByRole("spinbutton", { name }).getAttribute("aria-invalid")).toBe("true");
    }
    expect(
      screen.getByRole("spinbutton", { name: "Body length" }).getAttribute("aria-invalid"),
    ).toBeNull();
  });

  it("shows no message at the defaults", () => {
    renderInputs();
    expect(messages()).toEqual([]);
  });

  it("reports typing and shape choices", async () => {
    const { onChange, onShapeChange } = renderInputs();
    await userEvent.type(screen.getByRole("spinbutton", { name: "Nut width" }), "1");
    expect(onChange).toHaveBeenCalledWith("nutWidth", "44.51");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Body shape" }), [
      "dreadnought",
    ]);
    expect(onShapeChange).toHaveBeenCalledWith("dreadnought");
  });

  it("lists Traced only for a traced design", () => {
    renderInputs();
    const shape = () => screen.getByRole("combobox", { name: "Body shape" });
    expect([...shape().querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "Classical",
      "Orchestra",
      "Dreadnought",
    ]);
  });

  it("shows Traced for a traced design, and lets a built-in shape replace it", async () => {
    const { onShapeChange } = renderInputs({}, { bodyShape: "traced" });
    const shape = screen.getByRole("combobox", { name: "Body shape" }) as HTMLSelectElement;
    expect(shape.value).toBe("traced");
    expect(shape.selectedOptions[0]?.textContent).toBe("Traced");
    await userEvent.selectOptions(shape, ["orchestra"]);
    expect(onShapeChange).toHaveBeenCalledWith("orchestra");
  });

  it("offers Trace from photo in the Body group, not when read-only", async () => {
    const onTrace = vi.fn();
    renderInputs({}, { onTrace });
    await userEvent.click(screen.getByRole("button", { name: "Trace from photo" }));
    expect(onTrace).toHaveBeenCalledOnce();
  });

  it("names the traced shape and the action in French", () => {
    renderInputs({}, { bodyShape: "traced", onTrace: vi.fn(), locale: "fr" });
    expect(screen.getByRole("button", { name: "Tracer depuis une photo" })).toBeTruthy();
    const shape = screen.getByRole("combobox", { name: "Forme de caisse" }) as HTMLSelectElement;
    expect(shape.selectedOptions[0]?.textContent).toBe("Tracé");
  });

  it("is read-only for an administrator viewing another user's design", () => {
    renderInputs({}, { readOnly: true, onTrace: vi.fn() });
    expect(screen.queryByRole("button", { name: "Trace from photo" })).toBeNull();
    expect(screen.getByRole("spinbutton", { name: "Body length" })).toHaveProperty(
      "readOnly",
      true,
    );
    expect(screen.getByRole("combobox", { name: "Body shape" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("combobox", { name: "Body join fret" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("spinbutton", { name: "Depth at tail" })).toHaveProperty(
      "readOnly",
      true,
    );
  });

  it("is in French", () => {
    renderInputs({ bodyLength: "250" }, { locale: "fr" });
    expect(screen.getByRole("spinbutton", { name: "Diapason" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Largeur des épaules" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Largeur de la taille" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Largeur des hanches" })).toBeTruthy();
    expect(messages()).toEqual(["Longueur de caisse doit être entre 300 et 600 mm"]);
  });

  it("names the depths and their rule in French", () => {
    renderInputs({ depthNeck: "100", depthTail: "95" }, { locale: "fr" });
    expect(screen.getByRole("spinbutton", { name: "Profondeur côté manche" })).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Profondeur en bas de caisse" })).toBeTruthy();
    expect(messages()).toEqual([
      "La profondeur en bas de caisse doit être au moins celle côté manche",
    ]);
  });

  describe("traced bridge (sketch-tracing: Tracing a Bridge)", () => {
    const TRACED: PartShapes = {
      ...PADDLE_BELLY,
      bridgeShape: "traced",
      bridgeOutline: {
        width: 160,
        depth: 30.5,
        points: [
          [0, 0],
          [1, 0.5],
          [0, 1],
        ],
      },
    };

    it("offers the trace action, and lists Traced only for a traced bridge", async () => {
      const onTraceBridge = vi.fn();
      renderInputs({}, { onTraceBridge });
      const select = screen.getByRole("combobox", { name: "Bridge shape" });
      expect(Array.from((select as HTMLSelectElement).options, (o) => o.text)).toEqual([
        "Belly",
        "Rectangle",
        "Pyramid",
      ]);
      expect(screen.queryByTestId("traced-bridge-size")).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Trace bridge from photo" }));
      expect(onTraceBridge).toHaveBeenCalledOnce();
    });

    it("shows a traced bridge's size", () => {
      renderInputs({}, { shapes: TRACED });
      const select = screen.getByRole("combobox", { name: "Bridge shape" }) as HTMLSelectElement;
      expect(select.value).toBe("traced");
      expect(screen.getByTestId("traced-bridge-size").textContent).toBe(
        "Traced bridge: 160 × 30.5 mm",
      );
    });

    it("speaks French", () => {
      renderInputs({}, { shapes: TRACED, locale: "fr", onTraceBridge: vi.fn() });
      expect(screen.getByTestId("traced-bridge-size").textContent).toBe(
        "Chevalet tracé : 160 × 30,5 mm",
      );
      expect(
        screen.getByRole("button", { name: "Tracer le chevalet depuis une photo" }),
      ).toBeTruthy();
    });

    it("is not offered read-only", () => {
      renderInputs({}, { readOnly: true, onTraceBridge: undefined });
      expect(screen.queryByRole("button", { name: "Trace bridge from photo" })).toBeNull();
    });
  });
});
