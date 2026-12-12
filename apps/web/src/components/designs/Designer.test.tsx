// @vitest-environment jsdom
import { BODY_SHAPES, newDesignValues } from "@gb/geometry";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/AppProviders";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import { NO_WOODS } from "@/lib/designs/columns";
import type { StoredDesign } from "@/lib/designs/types";
import type { WoodPart } from "@/lib/parts/types";
import { createClient } from "@/lib/supabase/client";
import { renderWithIntl } from "@/test/intl";

const address = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/designs/d1",
  useSearchParams: () => new URLSearchParams(address.search),
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
// The 3D view itself is tested in ModelViewer.test.tsx; here it is a marker.
vi.mock("./ModelView", () => ({
  ModelView: ({ name, stale, woods }: { name: string; stale: boolean; woods?: object }) => (
    <div data-testid="model-view" data-woods={woods ? JSON.stringify(woods) : "none"}>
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
vi.mock("./TraceDialog", () => ({
  TraceDialog: ({
    open,
    bodyLength,
    onOpenChange,
    onUse,
  }: {
    open: boolean;
    bodyLength: number;
    onOpenChange: (open: boolean) => void;
    onUse: (result: typeof TRACED) => void;
  }) =>
    open ? (
      <div role="dialog" aria-label="Trace a Sketch" data-length={bodyLength}>
        <button type="button" onClick={() => onUse(TRACED)}>
          Use this outline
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
  },
];

function renderDesigner(readOnly = false) {
  return renderWithIntl(
    <AppProviders>
      <NavigationGuardProvider>
        <Designer design={design} readOnly={readOnly} parts={readOnly ? [] : parts} />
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
      back: { species: "rosewood", pieces: 2 },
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
      top: { species: "cedar", pieces: 2 },
      back: { species: "rosewood", pieces: 2 },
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
