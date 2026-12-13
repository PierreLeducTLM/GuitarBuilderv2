// @vitest-environment jsdom
import { type Design, newDesignValues } from "@gb/geometry";
import { contrastRatio, themeNames, themes } from "@gb/ui/tokens";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/intl";
import en from "../../../messages/en.json";

// The stage needs WebGL; here it is a recorder of what the viewer asks of it.
const stage = vi.hoisted(() => ({
  setDesign: vi.fn(),
  setReflection: vi.fn(),
  setWoods: vi.fn(),
  setTrim: vi.fn(),
  setView: vi.fn(),
  resize: vi.fn(),
  orbit: vi.fn(),
  render: vi.fn(),
  dispose: vi.fn(),
  controls: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
}));
const createStage = vi.hoisted(() => vi.fn(() => stage));
const finishDispose = vi.hoisted(() => vi.fn());
const support = vi.hoisted(() => ({ webgl: true }));

vi.mock("@/lib/designs/model3d/stage", () => ({ createStage }));
vi.mock("@/lib/designs/model3d/finish", () => ({
  createFinish: () => ({ dispose: finishDispose }),
}));
const woodsDispose = vi.hoisted(() => vi.fn());
const noTrim = vi.hoisted(() => ({
  rosette: null,
  pickguard: null,
  position: { across: 0, along: 0, rotation: 0 },
}));
vi.mock("@/lib/designs/model3d/woods", () => ({
  createWoodMaterials: () => ({ dispose: woodsDispose }),
  NO_MODEL_TRIM: noTrim,
}));
vi.mock("@/lib/designs/model3d/support", () => ({ supportsWebGL: () => support.webgl }));

const { ModelView } = await import("./ModelView");
const { ModelViewer } = await import("./ModelViewer");

const orchestra: Design = newDesignValues("steel_string", "orchestra");

function renderViewer(design: Design = orchestra, locale: "en" | "fr" = "en") {
  return renderWithIntl(
    <>
      <ModelViewer name="OM #1" design={design} describedBy="numbers" />
      <dl id="numbers">
        <dt>Saddle from neck end</dt>
        <dd>287.4 mm</dd>
      </dl>
    </>,
    { locale },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  support.webgl = true;
  window.matchMedia = vi.fn(() => ({ matches: false }) as unknown as MediaQueryList);
});

describe("ModelView", () => {
  it("explains that classical designs have no 3D view yet", () => {
    renderWithIntl(
      <ModelView
        name="C #1"
        design={newDesignValues("classical", "classical")}
        stale={false}
        describedBy="numbers"
      />,
    );
    expect(
      screen.getByText("The 3D view is available for steel-string designs for now."),
    ).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect(createStage).not.toHaveBeenCalled();
  });

  it("shows the loading message, then the model, and marks invalid input", async () => {
    renderWithIntl(<ModelView name="OM #1" design={orchestra} stale describedBy="numbers" />);
    // The viewer module loads after the first render; until then the stage says so.
    expect(await screen.findByText("Loading 3D view...")).toBeTruthy();
    await screen.findByRole("img", { name: "3D view of OM #1" });
    expect(screen.queryByText("Loading 3D view...")).toBeNull();
    expect(screen.getByText("Fix input errors to update the 3D view")).toBeTruthy();
  });
});

describe("ModelViewer", () => {
  it("is announced as the 3D view of the design and described by the readouts", () => {
    renderViewer();
    const canvas = screen.getByRole("img", { name: "3D view of OM #1" });
    expect(canvas.getAttribute("aria-describedby")).toBe("numbers");
    expect(canvas.tabIndex).toBe(0);
  });

  it("says when the browser can't draw 3D graphics", () => {
    support.webgl = false;
    renderViewer();
    expect(screen.getByText("Your browser can't show the 3D view.")).toBeTruthy();
    expect(createStage).not.toHaveBeenCalled();
  });

  it("builds the design once, opens on Three-quarter and rebuilds on a new design", () => {
    const { rerender } = renderViewer();
    expect(stage.setDesign).toHaveBeenCalledTimes(1);
    expect(stage.setView).toHaveBeenCalledWith("threeQuarter", true);
    expect(screen.getByRole("button", { name: "Three-quarter" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    const deeper = { ...orchestra, depthTail: 115 };
    rerender(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ModelViewer name="OM #1" design={deeper} describedBy="numbers" />
      </NextIntlClientProvider>,
    );
    expect(stage.setDesign).toHaveBeenLastCalledWith(deeper);
    // A rebuild keeps the camera: no preset is applied again.
    expect(stage.setView).toHaveBeenCalledTimes(1);
  });

  it("moves to a preset, marks it, and resets to Three-quarter", async () => {
    const user = userEvent.setup();
    renderViewer();
    await user.click(screen.getByRole("button", { name: "Headstock" }));
    expect(stage.setView).toHaveBeenLastCalledWith("headstock");
    expect(screen.getByRole("button", { name: "Headstock" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "Three-quarter" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    await user.click(screen.getByRole("button", { name: "Reset view" }));
    expect(stage.setView).toHaveBeenLastCalledWith("threeQuarter");
    expect(screen.getByRole("button", { name: "Three-quarter" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("turns the reflection lines on and off", async () => {
    const user = userEvent.setup();
    renderViewer();
    const toggle = screen.getByRole("switch", { name: "Reflection lines" });
    await user.click(toggle);
    expect(stage.setReflection).toHaveBeenLastCalledWith(true);
    await user.click(toggle);
    expect(stage.setReflection).toHaveBeenLastCalledWith(false);
  });

  it("works from the keyboard: Enter and Space on the controls, arrows on the model", async () => {
    const user = userEvent.setup();
    renderViewer();
    screen.getByRole("button", { name: "Back" }).focus();
    await user.keyboard("{Enter}");
    expect(stage.setView).toHaveBeenLastCalledWith("back");
    screen.getByRole("button", { name: "Side" }).focus();
    await user.keyboard(" ");
    expect(stage.setView).toHaveBeenLastCalledWith("side");
    screen.getByRole("switch", { name: "Reflection lines" }).focus();
    await user.keyboard(" ");
    expect(stage.setReflection).toHaveBeenLastCalledWith(true);

    screen.getByRole("img", { name: "3D view of OM #1" }).focus();
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(stage.orbit).toHaveBeenNthCalledWith(1, -1, 0);
    expect(stage.orbit).toHaveBeenNthCalledWith(2, 0, 1);
    expect(screen.getByRole("button", { name: "Side" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("goes full screen with the presets, frames the preset again and leaves (model-full-screen)", async () => {
    const user = userEvent.setup();
    const request = vi.fn(async () => {
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        value: screen.getByTestId("model-viewer"),
      });
    });
    const exit = vi.fn(async () => {
      Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    HTMLElement.prototype.requestFullscreen = request;
    document.exitFullscreen = exit;
    renderViewer();
    await user.click(screen.getByRole("button", { name: "Playing position" }));
    stage.setView.mockClear();

    await user.click(screen.getByRole("button", { name: "Full screen" }));
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("model-viewer").dataset.full).toBe("true");
    // The presets stay, and the chosen one is framed again for the new size.
    for (const name of ["Front", "Rosette", "Playing position", "Reset view"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    await waitFor(() => expect(stage.setView).toHaveBeenCalledWith("playing", true));
    expect(stage.resize).toHaveBeenCalled();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("img", { name: "3D view of OM #1" })),
    );

    await user.click(screen.getByRole("button", { name: "Exit full screen" }));
    expect(exit).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("model-viewer").dataset.full).toBeUndefined();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Full screen" })),
    );
  });

  it("fills the window where the browser refuses full screen, and leaves on Escape", async () => {
    const user = userEvent.setup();
    HTMLElement.prototype.requestFullscreen = vi.fn(async () => {
      throw new Error("refused");
    });
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
    renderViewer();
    await user.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByTestId("model-viewer").className).toContain("fixed");
    screen.getByRole("img", { name: "3D view of OM #1" }).focus();
    await user.keyboard("{Escape}");
    expect(screen.getByTestId("model-viewer").dataset.full).toBeUndefined();
    expect(screen.getByTestId("model-viewer").className).not.toContain("fixed");
  });

  it("leaves full screen when the browser does (its own Escape)", async () => {
    const user = userEvent.setup();
    HTMLElement.prototype.requestFullscreen = vi.fn(async () => {});
    renderViewer();
    await user.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByTestId("model-viewer").dataset.full).toBe("true");
    Object.defineProperty(document, "fullscreenElement", { configurable: true, value: null });
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(screen.getByTestId("model-viewer").dataset.full).toBeUndefined();
  });

  it("asks the stage to jump when the system asks for reduced motion", () => {
    window.matchMedia = vi.fn(() => ({ matches: true }) as unknown as MediaQueryList);
    renderViewer();
    expect(createStage).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      expect.objectContaining({ reducedMotion: true }),
    );
  });

  it("leaves the preset when the user drags the model", () => {
    renderViewer();
    const start = stage.controls.addEventListener.mock.calls.find(([type]) => type === "start");
    const onStart = start?.[1] as (() => void) | undefined;
    expect(onStart).toBeTypeOf("function");
    act(() => onStart?.());
    expect(screen.getByRole("button", { name: "Three-quarter" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("shows the message when the context is lost, and rebuilds when it is restored", async () => {
    renderViewer();
    const canvas = screen.getByRole("img", { name: "3D view of OM #1" });
    act(() => {
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    expect(screen.getByText("Your browser can't show the 3D view.")).toBeTruthy();
    act(() => {
      canvas.dispatchEvent(new Event("webglcontextrestored"));
    });
    await waitFor(() =>
      expect(screen.queryByText("Your browser can't show the 3D view.")).toBeNull(),
    );
    expect(stage.setDesign).toHaveBeenCalledTimes(2);
  });

  it("disposes the stage and the finish when it goes away", () => {
    const { unmount } = renderViewer();
    unmount();
    expect(stage.dispose).toHaveBeenCalledTimes(1);
    expect(finishDispose).toHaveBeenCalledTimes(1);
    expect(woodsDispose).toHaveBeenCalledTimes(1);
  });

  it("shows the chosen woods and repaints without a rebuild when they change", () => {
    const cedar = { top: { species: "cedar", pieces: 2 } } as const;
    const { rerender } = renderWithIntl(
      <ModelViewer name="OM #1" design={orchestra} woods={cedar} describedBy="numbers" />,
    );
    expect(stage.setWoods).toHaveBeenCalledWith(cedar);
    expect(stage.setDesign).toHaveBeenCalledTimes(1);
    const maple = { back: { species: "maple", pieces: 1 } } as const;
    rerender(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ModelViewer name="OM #1" design={orchestra} woods={maple} describedBy="numbers" />
      </NextIntlClientProvider>,
    );
    expect(stage.setWoods).toHaveBeenLastCalledWith(maple);
    expect(stage.setDesign).toHaveBeenCalledTimes(1);
  });

  it("shows the rosette and pickguard, and rebuilds only when they change", () => {
    const pickguard = {
      motif: {
        kind: "pickguard",
        photo: "1700000000000_abcdefgh.jpg",
        size: [100, 100],
        neck: "top",
        outline: [
          [0, 0],
          [90, 0],
          [0, 90],
        ],
        length: 60,
      },
      photo: "https://example.test/guard.jpg",
    } as const;
    const trim = { ...noTrim, pickguard };
    const { rerender } = renderWithIntl(
      <ModelViewer name="OM #1" design={orchestra} trim={trim} describedBy="numbers" />,
    );
    expect(stage.setTrim).toHaveBeenCalledWith(trim);
    expect(stage.setTrim).toHaveBeenCalledTimes(1);
    const view = (shown: typeof trim) => (
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ModelViewer name="OM #1" design={orchestra} trim={shown} describedBy="numbers" />
      </NextIntlClientProvider>
    );
    rerender(view(trim));
    expect(stage.setTrim).toHaveBeenCalledTimes(1);
    const moved = { ...trim, position: { across: 5, along: 0, rotation: 0 } };
    rerender(view(moved));
    expect(stage.setTrim).toHaveBeenLastCalledWith(moved);
  });

  it("speaks French", () => {
    renderViewer(orchestra, "fr");
    for (const name of ["Face", "Trois-quarts", "Profil", "Dos", "Tête", "Chevalet"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    expect(screen.getByRole("button", { name: "Réinitialiser la vue" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Lignes de reflet" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Vue 3D de OM #1" })).toBeTruthy();
  });
});

describe("3D view controls", () => {
  it.each(themeNames)("meet WCAG AA in the %s theme", (theme) => {
    const t = themes[theme];
    // Preset buttons: dim text on the panel, selected text on the selected surface,
    // the hint under the stage, and the messages on the stage.
    expect(contrastRatio(t.fgDim, t.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.fg, t.selected)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.fg, t.raised)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.fgDim, t.ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.fgDim, t.inset)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.dangerInk, t.dangerSoft)).toBeGreaterThanOrEqual(4.5);
  });
});
