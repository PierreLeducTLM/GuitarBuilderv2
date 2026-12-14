// @vitest-environment jsdom
import { BODY_SHAPES, NECK_DEFAULTS, newDesignValues } from "@gb/geometry";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/AppProviders";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import { NO_TRIM, NO_WOODS } from "@/lib/designs/columns";
import type { StoredDesign } from "@/lib/designs/types";
import type { TrimPart, WoodPart } from "@/lib/parts/types";
import { createClient } from "@/lib/supabase/client";
import { renderWithIntl } from "@/test/intl";

const address = vi.hoisted(() => ({ search: "" }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/designs/d1",
  useSearchParams: () => new URLSearchParams(address.search),
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
// The 3D view itself is tested in ModelViewer.test.tsx; here it is a marker.
vi.mock("./ModelView", () => ({
  ModelView: ({
    name,
    stale,
    woods,
    trim,
    design,
  }: {
    name: string;
    stale: boolean;
    woods?: object;
    trim?: object;
    design?: { neckDetails?: object };
  }) => (
    <div
      data-testid="model-view"
      data-neck={JSON.stringify(design?.neckDetails ?? null)}
      data-woods={woods ? JSON.stringify(woods) : "none"}
      data-trim={trim ? JSON.stringify(trim) : "none"}
    >
      {name}
      {stale ? " (stale)" : ""}
    </div>
  ),
}));

// The trace dialog is tested in TraceDialog.test.tsx; here it hands back a fixed trace.
const TRACED = vi.hoisted(() => ({
  ok: true as const,
  body: {
    bodyLength: 500,
    upperBoutWidth: 290,
    waistWidth: 240,
    lowerBoutWidth: 390,
    upperBoutPosition: 100,
    waistPosition: 200,
    lowerBoutPosition: 360,
  },
  curve: {
    shoulder: [0.9, 0.5] as const,
    upperWaist: [0.5, 0.4] as const,
    lowerWaist: [0.45, 0.6] as const,
    tail: [0.55, 0.8] as const,
  },
  gap: 1.1,
  sides: "both" as const,
  profile: [],
}));
const HEADSTOCK_TRACED = vi.hoisted(() => ({
  ok: true as const,
  length: 190,
  width: 80,
  outline: [
    [0.7, 0.05],
    [1, 0.2],
    [0.8, 0.9],
    [0, 1],
  ] as [number, number][],
  gap: 0.2,
  sides: "both" as const,
  points: [],
}));
const BRIDGE_TRACED = vi.hoisted(() => ({
  ok: true as const,
  width: 160,
  depth: 30,
  outline: {
    width: 160,
    depth: 30,
    points: [
      [0, 0],
      [1, 0],
      [1, 0.5],
      [0.5, 0.6],
      [0, 1],
    ] as [number, number][],
  },
  gap: 0.2,
  sides: "both" as const,
  points: [],
  kept: [],
  axis: 30,
}));
vi.mock("./TraceDialog", () => ({
  TraceDialog: ({
    open,
    target,
    bodyLength,
    headstockLength,
    bridgeWidth,
    onOpenChange,
    onUse,
  }: {
    open: boolean;
    target?: "headstock" | "bridge";
    bodyLength?: number;
    headstockLength?: number;
    bridgeWidth?: number;
    onOpenChange: (open: boolean) => void;
    onUse: (result: unknown) => void;
  }) =>
    open ? (
      <div
        role="dialog"
        aria-label={
          target === "headstock"
            ? "Trace a Headstock"
            : target === "bridge"
              ? "Trace a Bridge"
              : "Trace a Sketch"
        }
        data-length={
          target === "headstock" ? headstockLength : target === "bridge" ? bridgeWidth : bodyLength
        }
      >
        <button
          type="button"
          onClick={() =>
            onUse(
              target === "headstock"
                ? HEADSTOCK_TRACED
                : target === "bridge"
                  ? BRIDGE_TRACED
                  : TRACED,
            )
          }
        >
          {target === "headstock"
            ? "Use this headstock"
            : target === "bridge"
              ? "Use this bridge"
              : "Use this outline"}
        </button>
        <button type="button" onClick={() => onOpenChange(false)}>
          Cancel
        </button>
      </div>
    ) : null,
}));

Object.assign(window, {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

const { Designer } = await import("./Designer");

const design: StoredDesign = {
  id: "d1",
  ownerId: "u1",
  name: "OM #1",
  guitarType: "steel_string",
  bodyShape: "orchestra",
  curve: BODY_SHAPES.orchestra.curve,
  values: newDesignValues("steel_string", "orchestra"),
  woods: { ...NO_WOODS, back: "p3" },
  trim: NO_TRIM,
  shapes: {
    headstockShape: "paddle",
    headstockOutline: null,
    bridgeShape: "belly",
    bridgeOutline: null,
  },
  neck: NECK_DEFAULTS,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

const parts: WoodPart[] = [
  {
    id: "p2",
    name: "Cedar top",
    category: "top",
    species: "cedar",
    length: 560,
    width: 215,
    thickness: 3.5,
    pieces: 2,
    photoUrl: "https://storage.test/p2/cover.jpg",
  },
  {
    id: "p3",
    name: "EIR back",
    category: "back",
    species: "rosewood",
    length: 560,
    width: 215,
    thickness: 3,
    pieces: 2,
    photoUrl: null,
  },
];

const trimParts: TrimPart[] = [
  {
    id: "r1",
    name: "Abalone rosette",
    category: "rosette",
    motif: {
      kind: "rosette",
      photo: "1700000000000_abcdefgh.jpg",
      size: [1000, 800],
      neck: "top",
      centre: [500, 400],
      inner: 300,
      outer: 400,
      diameter: 120,
    },
    photoUrl: "https://storage.test/r1/rosette.jpg",
  },
  { id: "r2", name: "Herringbone rosette", category: "rosette", motif: null, photoUrl: null },
  {
    id: "g1",
    name: "Tortoise guard",
    category: "pickguard",
    motif: {
      kind: "pickguard",
      photo: "1700000000001_bcdefghi.png",
      size: [100, 100],
      neck: "top",
      outline: [
        [10, 10],
        [90, 10],
        [90, 90],
        [10, 90],
      ],
      length: 30,
    },
    photoUrl: "https://storage.test/g1/guard.png",
  },
];

function renderDesigner(readOnly = false) {
  return renderWithIntl(
    <AppProviders>
      <NavigationGuardProvider>
        <Designer
          design={design}
          readOnly={readOnly}
          parts={readOnly ? [] : parts}
          trimParts={readOnly ? [] : trimParts}
        />
      </NavigationGuardProvider>
    </AppProviders>,
  );
}

const option = (name: "Plan" | "3D") =>
  screen
    .getByRole("group", { name: "View" })
    .querySelector<HTMLInputElement>(`input[value="${name === "Plan" ? "plan" : "3d"}"]`);

beforeEach(() => {
  address.search = "";
  window.history.replaceState(null, "", "/designs/d1");
  vi.restoreAllMocks();
  vi.spyOn(window.history, "replaceState");
});

describe("Plan and 3D switch", () => {
  it("opens on Plan", () => {
    renderDesigner();
    expect(option("Plan")?.checked).toBe(true);
    expect(screen.getByRole("img", { name: "Plan of OM #1" })).toBeTruthy();
    expect(screen.queryByTestId("model-view")).toBeNull();
  });

  it("shows the 3D view and writes ?view=3d without a history entry", async () => {
    const user = userEvent.setup();
    renderDesigner();
    const entries = window.history.length;
    await user.click(screen.getByRole("radio", { name: "3D" }));
    expect(option("3D")?.checked).toBe(true);
    expect(window.location.search).toBe("?view=3d");
    expect(window.history.length).toBe(entries);
    expect(screen.getByTestId("model-view").textContent).toBe("OM #1");
    expect(screen.queryByRole("img", { name: "Plan of OM #1" })).toBeNull();
    expect(window.history.replaceState).toHaveBeenLastCalledWith(null, "", "/designs/d1?view=3d");
    await user.click(screen.getByRole("radio", { name: "Plan" }));
    expect(window.history.replaceState).toHaveBeenLastCalledWith(null, "", "/designs/d1");
  });

  it("opens on 3D from the address", () => {
    address.search = "view=3d";
    renderDesigner();
    expect(option("3D")?.checked).toBe(true);
    expect(screen.getByTestId("model-view")).toBeTruthy();
  });

  it("keeps unsaved changes and their marker across the switch", async () => {
    const user = userEvent.setup();
    renderDesigner();
    const waist = screen.getByRole("spinbutton", { name: "Waist width" });
    await user.clear(waist);
    await user.type(waist, "240");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: "3D" }));
    await user.click(screen.getByRole("radio", { name: "Plan" }));
    expect(
      (screen.getByRole("spinbutton", { name: "Waist width" }) as HTMLInputElement).value,
    ).toBe("240");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
  });

  it("marks the 3D view stale while an input is invalid", async () => {
    const user = userEvent.setup();
    address.search = "view=3d";
    renderDesigner();
    await user.clear(screen.getByRole("spinbutton", { name: "Body length" }));
    expect(screen.getByTestId("model-view").textContent).toBe("OM #1 (stale)");
  });

  it("offers the switch to a read-only viewer", async () => {
    const user = userEvent.setup();
    renderDesigner(true);
    await user.click(screen.getByRole("radio", { name: "3D" }));
    expect(screen.getByTestId("model-view")).toBeTruthy();
    expect(
      (screen.getByRole("spinbutton", { name: "Waist width" }) as HTMLInputElement).readOnly,
    ).toBe(true);
  });
});

describe("Woods", () => {
  const updates: Record<string, unknown>[] = [];
  beforeEach(() => {
    updates.length = 0;
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        update: (values: Record<string, unknown>) => {
          updates.push(values);
          return { eq: () => ({ select: async () => ({ data: [{ id: "d1" }], error: null }) }) };
        },
      }),
    } as unknown as ReturnType<typeof createClient>);
  });

  it("shows the stored choices on the model", () => {
    address.search = "view=3d";
    renderDesigner();
    expect((screen.getByRole("combobox", { name: "Back" }) as HTMLSelectElement).value).toBe("p3");
    expect(JSON.parse(screen.getByTestId("model-view").dataset.woods ?? "{}")).toEqual({
      back: { species: "rosewood", pieces: 2, photo: null },
    });
  });

  it("marks a changed choice unsaved, updates the model and saves it with the values", async () => {
    const user = userEvent.setup();
    address.search = "view=3d";
    renderDesigner();
    expect(screen.queryByTestId("unsaved")).toBeNull();
    await user.selectOptions(screen.getByRole("combobox", { name: "Top" }), "p2");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    expect(JSON.parse(screen.getByTestId("model-view").dataset.woods ?? "{}")).toEqual({
      top: { species: "cedar", pieces: 2, photo: "https://storage.test/p2/cover.jpg" },
      back: { species: "rosewood", pieces: 2, photo: null },
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        top_part_id: "p2",
        back_part_id: "p3",
        sides_part_id: null,
        binding_part_id: null,
        body_length_mm: 492,
      }),
    ]);
    expect(screen.queryByTestId("unsaved")).toBeNull();
  });

  it("is not shown to a read-only viewer, whose model keeps the default finish", () => {
    address.search = "view=3d";
    renderDesigner(true);
    expect(screen.queryByRole("heading", { name: "Woods" })).toBeNull();
    expect(screen.getByTestId("model-view").dataset.woods).toBe("none");
  });
});

describe("Rosette and pickguard", () => {
  const updates: Record<string, unknown>[] = [];
  beforeEach(() => {
    updates.length = 0;
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        update: (values: Record<string, unknown>) => {
          updates.push(values);
          return { eq: () => ({ select: async () => ({ data: [{ id: "d1" }], error: null }) }) };
        },
      }),
    } as unknown as ReturnType<typeof createClient>);
  });
  const select = (name: string) => screen.getByRole("combobox", { name }) as HTMLSelectElement;
  const shownTrim = () => JSON.parse(screen.getByTestId("model-view").dataset.trim ?? "{}");

  it("offers the owner's parts of each slot, and says when one is not prepared", async () => {
    const user = userEvent.setup();
    renderDesigner();
    expect(screen.getByRole("heading", { name: "Rosette and pickguard" })).toBeTruthy();
    expect([...select("Rosette").options].map((o) => o.text)).toEqual([
      "Default",
      "Abalone rosette",
      "Herringbone rosette",
    ]);
    expect([...select("Pickguard").options].map((o) => o.text)).toEqual([
      "Default",
      "None",
      "Tortoise guard",
    ]);
    await user.selectOptions(select("Rosette"), "r2");
    expect(screen.getByText("Not prepared for the 3D model")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Prepare Herringbone rosette" }).getAttribute("href"),
    ).toBe("/parts/r2");
  });

  it("shows a prepared rosette on the model and warns of its inner edge", async () => {
    const user = userEvent.setup();
    address.search = "view=3d";
    renderDesigner();
    expect(shownTrim().rosette).toBeNull();
    await user.selectOptions(select("Rosette"), "r1");
    expect(shownTrim().rosette).toEqual({
      motif: trimParts[0]?.motif,
      photo: "https://storage.test/r1/rosette.jpg",
    });
    expect(screen.getByText("The 3D view shows this part's photo.")).toBeTruthy();
    // 90 mm inside a 100 mm soundhole.
    expect(screen.getByText("The rosette's inner edge is inside the soundhole")).toBeTruthy();
  });

  it("moves the pickguard, warns past the edge, and saves the choices and the position", async () => {
    const user = userEvent.setup();
    address.search = "view=3d";
    renderDesigner();
    expect(screen.queryByRole("group", { name: "Pickguard position" })).toBeNull();
    await user.selectOptions(select("Pickguard"), "g1");
    const along = screen.getByRole("spinbutton", { name: /Along/ });
    await user.clear(along);
    await user.type(along, "10");
    expect(shownTrim().position).toEqual({ across: 0, along: 10, rotation: 0 });
    const across = screen.getByRole("spinbutton", { name: /Across/ });
    await user.clear(across);
    await user.type(across, "150");
    expect(screen.getByText("The pickguard goes past the body's edge")).toBeTruthy();
    await user.clear(across);
    await user.type(across, "5");
    expect(screen.queryByText("The pickguard goes past the body's edge")).toBeNull();
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        rosette_part_id: null,
        pickguard_part_id: "g1",
        pickguard_offset_x_mm: 5,
        pickguard_offset_y_mm: 10,
        pickguard_rotation_deg: 0,
      }),
    ]);
    expect(screen.queryByTestId("unsaved")).toBeNull();
  });

  it("refuses a position out of range", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.selectOptions(select("Pickguard"), "g1");
    const across = screen.getByRole("spinbutton", { name: /Across/ });
    await user.clear(across);
    await user.type(across, "200");
    expect(screen.getByText("Across must be between -150 and 150 mm")).toBeTruthy();
    const rotation = screen.getByRole("spinbutton", { name: /Rotation/ });
    await user.clear(rotation);
    await user.type(rotation, "181");
    expect(screen.getByText("Rotation must be between -180 and 180°")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("removes the pickguard completely, and saves it", async () => {
    const user = userEvent.setup();
    address.search = "view=3d";
    renderDesigner();
    await user.selectOptions(select("Pickguard"), "g1");
    expect(shownTrim().pickguard).not.toBeNull();
    await user.selectOptions(select("Pickguard"), "None");
    expect(shownTrim()).toEqual(expect.objectContaining({ pickguard: null, noPickguard: true }));
    expect(screen.queryByRole("group", { name: "Pickguard position" })).toBeNull();
    expect(screen.getByText("The 3D view shows no pickguard.")).toBeTruthy();
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({ pickguard_part_id: null, no_pickguard: true }),
    ]);
    // "Default" brings the pickguard back.
    await user.selectOptions(select("Pickguard"), "Default");
    expect(shownTrim().noPickguard).toBe(false);
    expect(screen.getByTestId("unsaved")).toBeTruthy();
  });

  it("removes the back strip, and saves it", async () => {
    const user = userEvent.setup();
    address.search = "view=3d";
    renderDesigner();
    const strip = screen.getByRole("switch", { name: "Back centre strip" });
    expect(strip.getAttribute("aria-checked")).toBe("true");
    await user.click(strip);
    expect(shownTrim().noBackStrip).toBe(true);
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([expect.objectContaining({ no_back_strip: true })]);
  });

  it("is not shown to a read-only viewer, whose model keeps the defaults", () => {
    address.search = "view=3d";
    renderDesigner(true);
    expect(screen.queryByRole("heading", { name: "Rosette and pickguard" })).toBeNull();
    expect(shownTrim()).toEqual({
      rosette: null,
      pickguard: null,
      position: { across: 0, along: 0, rotation: 0 },
      noPickguard: false,
      noBackStrip: false,
    });
  });

  it("shows a read-only viewer a design without a pickguard", () => {
    address.search = "view=3d";
    renderWithIntl(
      <AppProviders>
        <NavigationGuardProvider>
          <Designer
            design={{ ...design, trim: { ...design.trim, noPickguard: true } }}
            readOnly
            parts={[]}
            trimParts={[]}
          />
        </NavigationGuardProvider>
      </AppProviders>,
    );
    expect(shownTrim().noPickguard).toBe(true);
  });

  it("shows a read-only viewer a design without a back strip", () => {
    address.search = "view=3d";
    renderWithIntl(
      <AppProviders>
        <NavigationGuardProvider>
          <Designer
            design={{ ...design, trim: { ...design.trim, noBackStrip: true } }}
            readOnly
            parts={[]}
            trimParts={[]}
          />
        </NavigationGuardProvider>
      </AppProviders>,
    );
    expect(shownTrim().noBackStrip).toBe(true);
  });
});

describe("Tracing", () => {
  const updates: Record<string, unknown>[] = [];
  beforeEach(() => {
    updates.length = 0;
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        update: (values: Record<string, unknown>) => {
          updates.push(values);
          return { eq: () => ({ select: async () => ({ data: [{ id: "d1" }], error: null }) }) };
        },
      }),
    } as unknown as ReturnType<typeof createClient>);
  });

  it("opens the trace dialog at the design's body length, and Cancel changes nothing", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.click(screen.getByRole("button", { name: "Trace from photo" }));
    expect(screen.getByRole("dialog", { name: "Trace a Sketch" }).dataset.length).toBe("492");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Trace a Sketch" })).toBeNull();
    expect(screen.queryByTestId("unsaved")).toBeNull();
  });

  it("uses a trace as an unsaved Traced shape, keeps the rest, and saves it", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.clear(screen.getByRole("spinbutton", { name: "Scale length" }));
    await user.type(screen.getByRole("spinbutton", { name: "Scale length" }), "632.5");
    await user.click(screen.getByRole("button", { name: "Trace from photo" }));
    await user.click(screen.getByRole("button", { name: "Use this outline" }));

    expect(screen.queryByRole("dialog", { name: "Trace a Sketch" })).toBeNull();
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    const shape = screen.getByRole("combobox", { name: "Body shape" }) as HTMLSelectElement;
    expect(shape.selectedOptions[0]?.textContent).toBe("Traced");
    expect(screen.getAllByText("Traced").length).toBeGreaterThan(0);
    expect(screen.getByRole("spinbutton", { name: "Body length" })).toHaveProperty("value", "500");
    expect(screen.getByRole("spinbutton", { name: "Lower bout width" })).toHaveProperty(
      "value",
      "390",
    );
    expect(screen.getByRole("spinbutton", { name: "Scale length" })).toHaveProperty(
      "value",
      "632.5",
    );
    expect(screen.getByRole("spinbutton", { name: "Diameter" })).toHaveProperty("value", "100");

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        body_shape: "traced",
        curve: TRACED.curve,
        body_length_mm: 500,
        lower_bout_position_mm: 360,
        scale_length_mm: 632.5,
        depth_tail_mm: 105,
      }),
    ]);
  });

  it("is not offered to a read-only viewer", () => {
    renderDesigner(true);
    expect(screen.queryByRole("button", { name: "Trace from photo" })).toBeNull();
  });
});

describe("Headstock and bridge shapes", () => {
  const updates: Record<string, unknown>[] = [];
  beforeEach(() => {
    updates.length = 0;
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        update: (values: Record<string, unknown>) => {
          updates.push(values);
          return { eq: () => ({ select: async () => ({ data: [{ id: "d1" }], error: null }) }) };
        },
      }),
    } as unknown as ReturnType<typeof createClient>);
  });

  const select = (name: string) => screen.getByRole("combobox", { name }) as HTMLSelectElement;

  it("offers the shapes, redraws the plan and saves them", async () => {
    const user = userEvent.setup();
    renderDesigner();
    expect([...select("Headstock shape").options].map((o) => o.textContent)).toEqual([
      "Paddle",
      "Tapered",
      "Crowned",
    ]);
    expect([...select("Bridge shape").options].map((o) => o.textContent)).toEqual([
      "Belly",
      "Rectangle",
      "Pyramid",
    ]);
    await user.selectOptions(select("Headstock shape"), "crowned");
    await user.selectOptions(select("Bridge shape"), "pyramid");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    expect(document.querySelectorAll("[data-part='bridge-ridge']")).toHaveLength(2);
    expect(document.querySelector("[data-part='bridge']")?.getAttribute("data-shape")).toBe(
      "pyramid",
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        headstock_shape: "crowned",
        headstock_outline: null,
        bridge_shape: "pyramid",
      }),
    ]);
    expect(screen.queryByTestId("unsaved")).toBeNull();
  });

  it("uses a headstock trace as an unsaved Traced headstock, and saves its outline", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.click(screen.getByRole("button", { name: "Trace headstock from photo" }));
    expect(screen.getByRole("dialog", { name: "Trace a Headstock" }).dataset.length).toBe("175");
    await user.click(screen.getByRole("button", { name: "Use this headstock" }));
    expect(screen.queryByRole("dialog", { name: "Trace a Headstock" })).toBeNull();
    expect(select("Headstock shape").selectedOptions[0]?.textContent).toBe("Traced");
    expect(screen.getByRole("spinbutton", { name: "Headstock length" })).toHaveProperty(
      "value",
      "190",
    );
    expect(screen.getByRole("spinbutton", { name: "Headstock width" })).toHaveProperty(
      "value",
      "80",
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        headstock_shape: "traced",
        headstock_outline: HEADSTOCK_TRACED.outline,
        headstock_length_mm: 190,
        headstock_width_mm: 80,
        bridge_shape: "belly",
      }),
    ]);
  });

  it("asks before leaving a traced headstock, and cancelling keeps it", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.click(screen.getByRole("button", { name: "Trace headstock from photo" }));
    await user.click(screen.getByRole("button", { name: "Use this headstock" }));

    await user.selectOptions(select("Headstock shape"), "paddle");
    const dialog = await screen.findByRole("dialog", { name: "Replace the traced headstock?" });
    expect(dialog.textContent).toContain(
      "The traced outline is removed. The headstock's width and length are kept.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(select("Headstock shape").value).toBe("traced");

    await user.selectOptions(select("Headstock shape"), "paddle");
    await user.click(await screen.findByRole("button", { name: "Replace" }));
    expect(select("Headstock shape").value).toBe("paddle");
    expect([...select("Headstock shape").options].map((o) => o.value)).not.toContain("traced");
    expect(screen.getByRole("spinbutton", { name: "Headstock width" })).toHaveProperty(
      "value",
      "80",
    );
  });

  it("uses a bridge trace as an unsaved Traced bridge, draws it and saves its outline", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.click(screen.getByRole("button", { name: "Trace bridge from photo" }));
    expect(screen.getByRole("dialog", { name: "Trace a Bridge" }).dataset.length).toBe("152");
    await user.click(screen.getByRole("button", { name: "Use this bridge" }));
    expect(screen.queryByRole("dialog", { name: "Trace a Bridge" })).toBeNull();
    expect(select("Bridge shape").selectedOptions[0]?.textContent).toBe("Traced");
    expect(screen.getByTestId("traced-bridge-size").textContent).toBe("Traced bridge: 160 × 30 mm");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    const drawn = document.querySelector("[data-part='bridge']");
    expect(drawn?.tagName.toLowerCase()).toBe("polygon");
    expect(drawn?.getAttribute("data-shape")).toBe("traced");
    // A new trace starts at the traced width.
    await user.click(screen.getByRole("button", { name: "Trace bridge from photo" }));
    expect(screen.getByRole("dialog", { name: "Trace a Bridge" }).dataset.length).toBe("160");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        bridge_shape: "traced",
        bridge_outline: BRIDGE_TRACED.outline,
        headstock_shape: "paddle",
      }),
    ]);
  });

  it("asks before leaving a traced bridge, and cancelling keeps it", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.click(screen.getByRole("button", { name: "Trace bridge from photo" }));
    await user.click(screen.getByRole("button", { name: "Use this bridge" }));

    await user.selectOptions(select("Bridge shape"), "belly");
    const dialog = await screen.findByRole("dialog", { name: "Replace the traced bridge?" });
    expect(dialog.textContent).toContain(
      "The traced outline is removed, and the bridge goes back to the generic size.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(select("Bridge shape").value).toBe("traced");

    await user.selectOptions(select("Bridge shape"), "belly");
    await user.click(await screen.findByRole("button", { name: "Replace" }));
    expect(select("Bridge shape").value).toBe("belly");
    expect([...select("Bridge shape").options].map((o) => o.value)).not.toContain("traced");
    expect(screen.queryByTestId("traced-bridge-size")).toBeNull();
    expect(document.querySelector("[data-part='bridge']")?.tagName.toLowerCase()).toBe("rect");
  });

  it("shows the shapes but no trace action to an administrator", () => {
    renderDesigner(true);
    expect(select("Headstock shape").disabled).toBe(true);
    expect(select("Bridge shape").disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Trace headstock from photo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Trace bridge from photo" })).toBeNull();
  });
});

describe("Neck details", () => {
  const updates: Record<string, unknown>[] = [];
  beforeEach(() => {
    updates.length = 0;
    vi.mocked(createClient).mockReturnValue({
      from: () => ({
        update: (values: Record<string, unknown>) => {
          updates.push(values);
          return { eq: () => ({ select: async () => ({ data: [{ id: "d1" }], error: null }) }) };
        },
      }),
    } as unknown as ReturnType<typeof createClient>);
  });

  const select = (name: string) => screen.getByRole("combobox", { name }) as HTMLSelectElement;
  const size = (name: string) => screen.getByRole("spinbutton", { name }) as HTMLInputElement;
  const neckShown = () => JSON.parse(screen.getByTestId("model-view").dataset.neck ?? "null");

  it("shows the defaults, the styles and the species", () => {
    address.search = "?view=3d";
    renderDesigner();
    expect(select("Heel style").value).toBe("rounded");
    expect([...select("Heel style").options].map((o) => o.textContent)).toEqual([
      "Rounded",
      "Pointed",
      "Square",
    ]);
    expect(size("Heel length").value).toBe("80");
    expect(size("Heel gap above the back").value).toBe("2");
    expect(screen.getByRole("switch", { name: "Volute" }).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(screen.queryByRole("spinbutton", { name: "Volute length" })).toBeNull();
    expect(select("Face veneer").selectedOptions[0]?.textContent).toBe("Default");
    expect(select("Back veneer").selectedOptions[0]?.textContent).toBe("None");
    expect(select("Heel cap").selectedOptions[0]?.textContent).toBe("None");
    expect([...select("Heel cap").options].map((o) => o.value)).toEqual([
      "",
      ...[...select("Back veneer").options].slice(1).map((o) => o.value),
    ]);
    expect([...select("Back veneer").options].map((o) => o.textContent)).toEqual([
      "None",
      "Spruce",
      "Cedar",
      "Mahogany",
      "Rosewood",
      "Maple",
      "Koa",
      "Walnut",
      "Ebony",
    ]);
    expect(neckShown()).toEqual(NECK_DEFAULTS);
  });

  it("marks a change unsaved, shows it on the model and saves it", async () => {
    address.search = "?view=3d";
    const user = userEvent.setup();
    renderDesigner();
    await user.selectOptions(select("Heel style"), "pointed");
    expect(screen.getByTestId("unsaved")).toBeTruthy();
    await user.click(screen.getByRole("switch", { name: "Volute" }));
    expect(size("Volute length").value).toBe("45");
    await user.clear(size("Volute length"));
    await user.type(size("Volute length"), "40");
    await user.selectOptions(select("Back veneer"), "walnut");
    await user.selectOptions(select("Face veneer"), "ebony");
    await user.selectOptions(select("Heel cap"), "ebony");
    expect(neckShown()).toEqual({
      ...NECK_DEFAULTS,
      heelStyle: "pointed",
      volute: true,
      voluteLength: 40,
      faceVeneer: "ebony",
      backVeneer: "walnut",
      heelCap: "ebony",
    });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Design saved")).toBeTruthy();
    expect(updates).toEqual([
      expect.objectContaining({
        heel_style: "pointed",
        heel_length_mm: 80,
        heel_gap_mm: 2,
        volute: true,
        volute_length_mm: 40,
        headstock_face_veneer: "ebony",
        headstock_back_veneer: "walnut",
        heel_cap: "ebony",
      }),
    ]);
    expect(screen.queryByTestId("unsaved")).toBeNull();
  });

  it("refuses a size out of range, and keeps the last valid one on the model", async () => {
    address.search = "?view=3d";
    const user = userEvent.setup();
    renderDesigner();
    await user.clear(size("Heel length"));
    await user.type(size("Heel length"), "30");
    expect(screen.getByText("Heel length must be between 40 and 120 mm")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", true);
    expect(neckShown().heelLength).toBe(80);
    await user.clear(size("Heel length"));
    await user.type(size("Heel length"), "60");
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", false);
    expect(neckShown().heelLength).toBe(60);

    // A volute length out of range is dropped when the volute is turned off.
    await user.click(screen.getByRole("switch", { name: "Volute" }));
    await user.clear(size("Volute length"));
    await user.type(size("Volute length"), "100");
    expect(screen.getByText("Volute length must be between 20 and 80 mm")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("switch", { name: "Volute" }));
    await user.click(screen.getByRole("switch", { name: "Volute" }));
    expect(size("Volute length").value).toBe("45");
  });

  it("shows a read-only viewer the saved choices, which cannot be changed", () => {
    renderDesigner(true);
    expect(select("Heel style").disabled).toBe(true);
    expect(size("Heel length").readOnly).toBe(true);
    expect(screen.getByRole("switch", { name: "Volute" })).toHaveProperty("disabled", true);
    expect(select("Face veneer").disabled).toBe(true);
    expect(select("Back veneer").disabled).toBe(true);
    expect(select("Heel cap").disabled).toBe(true);
  });
});

describe("Print and templates", () => {
  beforeEach(() => router.push.mockClear());

  it("opens the print page from More actions", async () => {
    const user = userEvent.setup();
    renderDesigner();
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Print and templates" }));
    expect(router.push).toHaveBeenCalledWith(`/designs/${design.id}/print`);
  });

  it("asks first with unsaved changes", async () => {
    const user = userEvent.setup();
    renderDesigner();
    const scale = screen.getByRole("spinbutton", { name: "Scale length" });
    await user.clear(scale);
    await user.type(scale, "640");
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Print and templates" }));
    expect(await screen.findByText("Discard changes?")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole<HTMLInputElement>("spinbutton", { name: "Scale length" }).value).toBe(
      "640",
    );
    await user.click(screen.getByRole("button", { name: "More actions" }));
    await user.click(screen.getByRole("menuitem", { name: "Print and templates" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    expect(router.push).toHaveBeenCalledWith(`/designs/${design.id}/print`);
  });

  it("is the only action of a read-only designer", async () => {
    const user = userEvent.setup();
    renderDesigner(true);
    await user.click(screen.getByRole("button", { name: "More actions" }));
    const items = screen.getAllByRole("menuitem").map((item) => item.textContent);
    expect(items).toEqual(["Print and templates"]);
  });
});
