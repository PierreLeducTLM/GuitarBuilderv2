// @vitest-environment jsdom
import type { BridgeTraceResult, HeadstockTraceResult, TraceResult } from "@gb/geometry";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl, type TestLocale } from "@/test/intl";

// jsdom has no canvas: the photo loader and the tracer are test doubles here. The tracer
// itself is tested in @gb/geometry, and the whole flow end to end.
const doubles = vi.hoisted(() => ({
  loadPhoto: vi.fn(),
  traceSketch: vi.fn(),
  traceHeadstock: vi.fn(),
  traceBridge: vi.fn(),
}));
vi.mock("@/lib/designs/trace/photo", async (original) => ({
  ...(await original<typeof import("@/lib/designs/trace/photo")>()),
  loadPhoto: doubles.loadPhoto,
}));
vi.mock("@gb/geometry", async (original) => ({
  ...(await original<typeof import("@gb/geometry")>()),
  traceSketch: doubles.traceSketch,
  traceHeadstock: doubles.traceHeadstock,
  traceBridge: doubles.traceBridge,
}));

const { TraceDialog } = await import("./TraceDialog");

const PHOTO = {
  image: { width: 800, height: 1000, data: new Uint8Array(800 * 1000) },
  url: "blob:photo",
  width: 800,
  height: 1000,
};

const RESULT: TraceResult = {
  ok: true,
  body: {
    bodyLength: 492,
    upperBoutWidth: 285.8,
    waistWidth: 237.5,
    lowerBoutWidth: 380.6,
    upperBoutPosition: 99.6,
    waistPosition: 187.8,
    lowerBoutPosition: 351,
  },
  curve: {
    shoulder: [0.93, 0.48],
    upperWaist: [0.49, 0.42],
    lowerWaist: [0.45, 0.61],
    tail: [0.52, 0.84],
  },
  gap: 1.24,
  sides: "both",
  profile: [
    [0, 0],
    [143, 100],
    [119, 188],
    [190, 351],
    [0, 492],
  ],
};

Object.assign(URL, { revokeObjectURL: vi.fn() });

function renderDialog({
  locale = "en",
  bodyLength = 492,
}: {
  locale?: TestLocale;
  bodyLength?: number;
} = {}) {
  const onUse = vi.fn();
  const onOpenChange = vi.fn();
  renderWithIntl(
    <TraceDialog open onOpenChange={onOpenChange} bodyLength={bodyLength} onUse={onUse} />,
    { locale },
  );
  return { onUse, onOpenChange };
}

async function choosePhoto(label = "Choose photo") {
  const file = new File(["sketch"], "sketch.jpg", { type: "image/jpeg" });
  await userEvent.upload(screen.getByLabelText(label), file);
  await screen.findByTestId("trace-photo");
}

/** Clicks the photo at image pixel (x, y); the photo is shown at 400 × 500 px. */
function tap(x: number, y: number) {
  const photo = screen.getByTestId("trace-photo");
  photo.getBoundingClientRect = () => ({ left: 10, top: 20, width: 400, height: 500 }) as DOMRect;
  fireEvent.click(photo, { clientX: 10 + x / 2, clientY: 20 + y / 2 });
}

const mark = (name: "Neck end" | "Tail end") => screen.queryByRole("button", { name });
const traceButton = () => screen.getByRole("button", { name: /^(Trace|Tracing…)$/ });

beforeEach(() => {
  doubles.loadPhoto.mockReset().mockResolvedValue(PHOTO);
  doubles.traceSketch.mockReset().mockReturnValue(RESULT);
});

describe("TraceDialog", () => {
  it("opens with Choose photo and the hint", () => {
    renderDialog();
    expect(screen.getByRole("dialog", { name: "Trace a Sketch" })).toBeTruthy();
    expect(screen.getByLabelText("Choose photo")).toHaveProperty("accept", "image/*");
    expect(
      screen.getByText(
        "Photograph the drawing from straight above, with the whole body in view. A half outline works too.",
      ),
    ).toBeTruthy();
  });

  it("says when the file is not an image", async () => {
    doubles.loadPhoto.mockResolvedValue(null);
    renderDialog();
    await userEvent.upload(
      screen.getByLabelText("Choose photo"),
      new File(["text"], "notes.jpg", { type: "image/jpeg" }),
    );
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This photo can't be read. Choose a JPEG, PNG or WebP image.",
    );
    expect(screen.queryByTestId("trace-photo")).toBeNull();
  });

  it("marks the neck end, then the tail end, and enables Trace", async () => {
    renderDialog();
    await choosePhoto();
    expect(screen.getByText("Tap the neck end of the body")).toBeTruthy();
    expect(traceButton()).toHaveProperty("disabled", true);
    tap(400, 100);
    expect(mark("Neck end")?.style.left).toBe("50%");
    expect(mark("Neck end")?.style.top).toBe("10%");
    expect(screen.getByText("Tap the tail end of the body")).toBeTruthy();
    tap(400, 887);
    expect(mark("Tail end")?.style.top).toBe("88.7%");
    expect(traceButton()).toHaveProperty("disabled", false);
    // A third tap places nothing.
    tap(100, 100);
    expect(mark("Neck end")?.style.left).toBe("50%");
  });

  it("moves a mark with the arrow keys, and places one from the keyboard", async () => {
    const user = userEvent.setup();
    renderDialog();
    await choosePhoto();
    screen.getByTestId("trace-photo").focus();
    await user.keyboard("{Enter}");
    expect(mark("Neck end")?.style.left).toBe("50%");
    expect(mark("Neck end")?.style.top).toBe("50%");
    mark("Neck end")?.focus();
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}{ArrowUp}");
    expect(Number.parseFloat(mark("Neck end")?.style.left ?? "")).toBeCloseTo(51.25, 6);
    expect(Number.parseFloat(mark("Neck end")?.style.top ?? "")).toBeCloseTo(49.9, 6);
  });

  it("refuses a body length out of range", async () => {
    const user = userEvent.setup();
    renderDialog();
    await choosePhoto();
    tap(400, 100);
    tap(400, 887);
    const length = screen.getByRole("spinbutton", { name: "Body length" });
    await user.clear(length);
    await user.type(length, "250");
    expect(screen.getByText("Body length must be between 300 and 600 mm")).toBeTruthy();
    expect(traceButton()).toHaveProperty("disabled", true);
  });

  it("traces at the body length, shows the result and uses it", async () => {
    const user = userEvent.setup();
    const { onUse } = renderDialog();
    await choosePhoto();
    tap(400, 100);
    tap(400, 887);
    await user.click(traceButton());
    const result = await screen.findByTestId("trace-result");
    expect(doubles.traceSketch).toHaveBeenCalledWith(PHOTO.image, [400, 100], [400, 887], 492);
    expect(result.textContent).toContain("Body length492 mm");
    expect(result.textContent).toContain("Lower bout width380.6 mm");
    expect(result.textContent).toContain("Largest gap: 1.2 mm");
    expect(result.textContent).not.toContain("Half outline, mirrored");
    expect(result.textContent).not.toContain("differs from the sketch");
    expect(
      document.querySelectorAll("[data-overlay='traced'], [data-overlay='fitted']"),
    ).toHaveLength(4);
    await user.click(screen.getByRole("button", { name: "Use this outline" }));
    expect(onUse).toHaveBeenCalledWith(RESULT);
  });

  it("warns about a large gap and says when a half outline was mirrored", async () => {
    doubles.traceSketch.mockReturnValue({ ...RESULT, gap: 4.24, sides: "half" });
    renderDialog();
    await choosePhoto();
    tap(400, 100);
    tap(400, 887);
    await userEvent.click(traceButton());
    const result = await screen.findByTestId("trace-result");
    expect(result.textContent).toContain("Half outline, mirrored");
    expect(result.textContent).toContain(
      "The outline differs from the sketch by up to 4.2 mm. Check the marks, or adjust the values after using it.",
    );
  });

  it("shows why a trace failed and keeps the marks", async () => {
    const messages = {
      noOutline: "No line was found at the tail end. Put the mark on the outline.",
      tooShort: "The marks are too close together.",
      incomplete:
        "The outline was not found on enough of the body. Use a sharper photo with the whole body in view.",
      noWaist: "No waist was found. The outline needs an upper bout, a waist and a lower bout.",
    };
    renderDialog();
    await choosePhoto();
    tap(400, 100);
    tap(400, 887);
    for (const [reason, text] of Object.entries(messages)) {
      doubles.traceSketch.mockReturnValue({ ok: false, reason });
      await userEvent.click(traceButton());
      expect((await screen.findByRole("alert")).textContent).toBe(text);
      expect(mark("Neck end")).toBeTruthy();
      expect(mark("Tail end")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Use this outline" })).toBeNull();
    }
  });

  it("starts over, and Cancel closes without using anything", async () => {
    const user = userEvent.setup();
    const { onUse, onOpenChange } = renderDialog();
    await choosePhoto();
    tap(400, 100);
    await user.click(screen.getByRole("button", { name: "Start over" }));
    expect(mark("Neck end")).toBeNull();
    expect(screen.getByText("Tap the neck end of the body")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onUse).not.toHaveBeenCalled();
  });

  it("is in French", async () => {
    renderDialog({ locale: "fr" });
    expect(screen.getByRole("dialog", { name: "Tracer un croquis" })).toBeTruthy();
    await choosePhoto("Choisir une photo");
    tap(400, 100);
    tap(400, 887);
    await userEvent.click(screen.getByRole("button", { name: "Tracer" }));
    const result = await screen.findByTestId("trace-result");
    expect(result.textContent).toContain("Écart maximal : 1,2 mm");
    expect(result.textContent).toContain("380,6 mm");
  });
});

describe("Trace a Headstock", () => {
  const HEADSTOCK: HeadstockTraceResult = {
    ok: true,
    length: 175,
    width: 76.2,
    outline: [
      [0.62, 0.005],
      [1, 0.14],
      [1, 1],
      [0, 1],
    ],
    gap: 0.24,
    sides: "both",
    points: [
      [24, 1],
      [38, 25],
      [38, 175],
      [0, 175],
    ],
  };

  function renderHeadstock(locale: TestLocale = "en") {
    const onUse = vi.fn();
    renderWithIntl(
      <TraceDialog
        target="headstock"
        open
        onOpenChange={vi.fn()}
        headstockLength={175}
        onUse={onUse}
      />,
      { locale },
    );
    return { onUse };
  }

  beforeEach(() => {
    doubles.loadPhoto.mockResolvedValue(PHOTO);
    doubles.traceHeadstock.mockReset();
    doubles.traceSketch.mockReset();
  });

  it("uses the headstock's wording, marks and length", async () => {
    renderHeadstock();
    expect(screen.getByRole("dialog", { name: "Trace a Headstock" })).toBeTruthy();
    expect(
      screen.getByText(
        "Photograph the headstock from straight above, with its whole outline in view. Draw the outline only, without the tuners.",
      ),
    ).toBeTruthy();
    await choosePhoto();
    expect(screen.getByText("Tap the middle of the nut")).toBeTruthy();
    tap(400, 900);
    expect(screen.getByText("Tap the tip of the headstock")).toBeTruthy();
    tap(400, 200);
    expect(screen.getByRole("button", { name: "Nut" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tip" })).toBeTruthy();
    const length = screen.getByRole("spinbutton", { name: "Headstock length" });
    expect(length).toHaveProperty("value", "175");
    await userEvent.clear(length);
    await userEvent.type(length, "100");
    expect(screen.getByText("Headstock length must be between 120 and 250 mm")).toBeTruthy();
    expect(traceButton()).toHaveProperty("disabled", true);
  });

  it("traces the headstock, shows its length and width, and uses it", async () => {
    doubles.traceHeadstock.mockReturnValue(HEADSTOCK);
    const { onUse } = renderHeadstock();
    await choosePhoto();
    tap(400, 900);
    tap(400, 200);
    await userEvent.click(traceButton());
    const result = await screen.findByTestId("trace-result");
    expect(doubles.traceHeadstock).toHaveBeenCalledWith(PHOTO.image, [400, 900], [400, 200], 175);
    expect(doubles.traceSketch).not.toHaveBeenCalled();
    expect(result.textContent).toContain("Headstock length175 mm");
    expect(result.textContent).toContain("Headstock width76.2 mm");
    expect(result.textContent).toContain("Largest gap: 0.2 mm");
    expect(result.textContent).toContain("Kept outline");
    expect(document.querySelectorAll("[data-overlay='traced']")).toHaveLength(2);
    expect(document.querySelectorAll("[data-overlay='fitted']")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Use this headstock" }));
    expect(onUse).toHaveBeenCalledWith(HEADSTOCK);
  });

  it("shows the headstock's failure messages", async () => {
    renderHeadstock();
    await choosePhoto();
    tap(400, 900);
    tap(400, 200);
    for (const [reason, message] of [
      ["noOutline", "No line was found at the tip. Put the mark on the headstock's outline."],
      [
        "incomplete",
        "The outline was not found on enough of the headstock. Use a sharper photo with the whole headstock in view.",
      ],
      ["tooShort", "The marks are too close together."],
    ] as const) {
      doubles.traceHeadstock.mockReturnValue({ ok: false, reason });
      await userEvent.click(traceButton());
      expect((await screen.findByRole("alert")).textContent).toBe(message);
      expect(screen.getByRole("button", { name: "Nut" })).toBeTruthy();
    }
  });

  it("speaks French", async () => {
    renderHeadstock("fr");
    expect(screen.getByRole("dialog", { name: "Tracer une tête" })).toBeTruthy();
    await choosePhoto("Choisir une photo");
    expect(screen.getByText("Touchez le milieu du sillet")).toBeTruthy();
  });
});

describe("Trace a Bridge", () => {
  const BRIDGE: BridgeTraceResult = {
    ok: true,
    width: 160,
    depth: 36.8,
    outline: {
      width: 160,
      depth: 36.8,
      points: [
        [0, 0],
        [1, 0.2],
        [0.5, 0.9],
        [0, 1],
      ],
    },
    gap: 0.31,
    sides: "both",
    points: [
      [0, 0],
      [80, 7],
      [40, 33],
      [0, 36.8],
    ],
    kept: [
      [0, 0],
      [80, 7.4],
      [40, 33.1],
      [0, 36.8],
    ],
    axis: 36.8,
  };

  function renderBridge(locale: TestLocale = "en") {
    const onUse = vi.fn();
    renderWithIntl(
      <TraceDialog target="bridge" open onOpenChange={vi.fn()} bridgeWidth={152} onUse={onUse} />,
      { locale },
    );
    return { onUse };
  }

  beforeEach(() => {
    doubles.loadPhoto.mockResolvedValue(PHOTO);
    doubles.traceBridge.mockReset();
    doubles.traceSketch.mockReset();
  });

  it("uses the bridge's wording, marks and width", async () => {
    renderBridge();
    expect(screen.getByRole("dialog", { name: "Trace a Bridge" })).toBeTruthy();
    expect(
      screen.getByText(
        "Photograph a drawing or a template of the bridge from straight above, with its whole outline in view.",
      ),
    ).toBeTruthy();
    await choosePhoto();
    expect(
      screen.getByText("Tap the middle of the bridge's front edge, on the neck side"),
    ).toBeTruthy();
    tap(400, 400);
    expect(screen.getByText("Tap the middle of its back edge")).toBeTruthy();
    tap(400, 480);
    expect(screen.getByRole("button", { name: "Front" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    const width = screen.getByRole("spinbutton", { name: "Bridge width" });
    expect(width).toHaveProperty("value", "152");
    await userEvent.clear(width);
    await userEvent.type(width, "90");
    expect(screen.getByText("Bridge width must be between 100 and 220 mm")).toBeTruthy();
    expect(traceButton()).toHaveProperty("disabled", true);
  });

  it("traces the bridge, shows its width and depth, and uses it", async () => {
    doubles.traceBridge.mockReturnValue(BRIDGE);
    const { onUse } = renderBridge();
    await choosePhoto();
    tap(400, 400);
    tap(400, 480);
    const width = screen.getByRole("spinbutton", { name: "Bridge width" });
    await userEvent.clear(width);
    await userEvent.type(width, "160");
    await userEvent.click(traceButton());
    const result = await screen.findByTestId("trace-result");
    expect(doubles.traceBridge).toHaveBeenCalledWith(PHOTO.image, [400, 400], [400, 480], 160);
    expect(doubles.traceSketch).not.toHaveBeenCalled();
    expect(result.textContent).toContain("Bridge width160 mm");
    expect(result.textContent).toContain("Bridge depth36.8 mm");
    expect(result.textContent).toContain("Largest gap: 0.3 mm");
    expect(result.textContent).toContain("Kept outline");
    expect(document.querySelectorAll("[data-overlay='traced']")).toHaveLength(2);
    expect(document.querySelectorAll("[data-overlay='fitted']")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Use this bridge" }));
    expect(onUse).toHaveBeenCalledWith(BRIDGE);
  });

  it("shows the bridge's failure messages, the depth included", async () => {
    renderBridge();
    await choosePhoto();
    tap(400, 400);
    tap(400, 480);
    for (const [failure, message] of [
      [
        { ok: false, reason: "noOutline" },
        "No line was found at the marks. Put the marks on the bridge's outline.",
      ],
      [
        { ok: false, reason: "incomplete" },
        "The outline was not found all round the bridge. Use a sharper photo with the whole bridge in view.",
      ],
      [{ ok: false, reason: "tooShort" }, "The marks are too close together."],
      [
        { ok: false, reason: "depth", depth: 92.4 },
        "The traced bridge is 92.4 mm deep; a bridge is 15 to 80 mm deep. Check the marks and the width.",
      ],
    ] as const) {
      doubles.traceBridge.mockReturnValue(failure);
      await userEvent.click(traceButton());
      expect((await screen.findByRole("alert")).textContent).toBe(message);
      expect(screen.getByRole("button", { name: "Front" })).toBeTruthy();
    }
  });

  it("speaks French", async () => {
    renderBridge("fr");
    expect(screen.getByRole("dialog", { name: "Tracer un chevalet" })).toBeTruthy();
    await choosePhoto("Choisir une photo");
    expect(
      screen.getByText("Touchez le milieu du bord avant du chevalet, côté manche"),
    ).toBeTruthy();
    expect(screen.getByRole("spinbutton", { name: "Largeur du chevalet" })).toBeTruthy();
  });
});
