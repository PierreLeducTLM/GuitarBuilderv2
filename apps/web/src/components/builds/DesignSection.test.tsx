// @vitest-environment jsdom
import {
  BODY_SHAPES,
  type BodyShapeId,
  type GuitarType,
  NECK_DEFAULTS,
  newDesignValues,
} from "@gb/geometry";
import { ToastProvider } from "@gb/ui";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NavigationGuardProvider } from "@/components/shell/NavigationGuard";
import type { BuildDetailData } from "@/lib/builds/types";
import { defaultShapes, NO_TRIM, NO_WOODS } from "@/lib/designs/columns";
import type { StoredDesign } from "@/lib/designs/types";
import { createClient } from "@/lib/supabase/client";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { BuildProvider } from "./BuildProvider";
import { DesignSection } from "./DesignSection";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh }),
  usePathname: () => "/builds/b1",
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

function stored(type: GuitarType, shape: BodyShapeId, id = "d1", name = "OM #1"): StoredDesign {
  const { guitarType: _type, curve: _curve, ...values } = newDesignValues(type, shape);
  return {
    id,
    ownerId: "u1",
    name,
    guitarType: type,
    bodyShape: shape,
    curve: BODY_SHAPES[shape].curve,
    values,
    woods: NO_WOODS,
    trim: NO_TRIM,
    shapes: defaultShapes(type),
    neck: NECK_DEFAULTS,
    createdAt: "2026-12-12T00:00:00Z",
    updatedAt: "2026-12-12T00:00:00Z",
  };
}

const build = (overrides: Partial<BuildDetailData> = {}): BuildDetailData => ({
  id: "b1",
  ownerId: "u1",
  name: "OM #3",
  guitarType: "steel_string",
  boboNeck: false,
  createdAt: "2026-11-01T10:00:00.000Z",
  updatedAt: "2026-11-01T10:00:00.000Z",
  sequenceState: [],
  designId: null,
  ...overrides,
});

interface Fake {
  updates: unknown[];
  updateResult: { data: unknown; error: unknown };
  designs: { data: unknown; error: unknown };
}

function fakeClient(fake: Fake) {
  vi.mocked(createClient).mockReturnValue({
    from: (table: string) => {
      if (table === "builds") {
        return {
          update: (values: unknown) => {
            fake.updates.push(values);
            return { eq: () => ({ select: async () => fake.updateResult }) };
          },
        };
      }
      return {
        select: () => ({ eq: () => ({ order: async () => fake.designs }) }),
      };
    },
  } as unknown as ReturnType<typeof createClient>);
}

function renderSection({
  data = build(),
  design = null as StoredDesign | null,
  canEdit = true,
  locale = "en" as TestLocale,
} = {}) {
  return renderWithIntl(
    <ToastProvider
      closeLabel="Close"
      regionLabel="Notifications"
      typeLabels={{ success: "Success", error: "Error", warning: "Warning", info: "Info" }}
    >
      <NavigationGuardProvider>
        <BuildProvider build={data} canEdit={canEdit} design={design}>
          <DesignSection />
        </BuildProvider>
      </NavigationGuardProvider>
    </ToastProvider>,
    { locale },
  );
}

const figure = (key: string) =>
  document.querySelector(`[data-figure="${key}"]`)?.textContent?.replace(/ | /g, " ");

let fake: Fake;
beforeEach(() => {
  refresh.mockClear();
  fake = {
    updates: [],
    updateResult: { data: [{ id: "b1" }], error: null },
    designs: {
      data: [
        { id: "d2", name: "Dread" },
        { id: "d1", name: "OM #1" },
      ],
      error: null,
    },
  };
  fakeClient(fake);
});

describe("Build Design", () => {
  it("shows the linked design with its figures and the way to the wood calculator", () => {
    renderSection({ data: build({ designId: "d1" }), design: stored("steel_string", "orchestra") });
    expect(screen.getByRole("link", { name: "OM #1" }).getAttribute("href")).toBe("/designs/d1");
    expect(screen.getByText("Steel-string")).toBeTruthy();
    expect(figure("scaleLength")).toBe("645.2 mm");
    expect(figure("bodyLength")).toBe("492.0 mm");
    expect(figure("lowerBoutWidth")).toBe("381.0 mm");
    expect(figure("airVolume")).toBe("14.2 L");
    expect(figure("soundholeArea")).toBe("78.5 cm²");
    expect(screen.getByRole("link", { name: "Open in wood calculator" }).getAttribute("href")).toBe(
      "/wood-properties?design=d1",
    );
    expect(screen.queryByRole("note")).toBeNull();
    expect(screen.getByRole("button", { name: "Change" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unlink" })).toBeTruthy();
  });

  it("notes a design of another guitar type", () => {
    renderSection({ data: build({ designId: "d1" }), design: stored("classical", "classical") });
    expect(screen.getByRole("note").textContent).toBe(
      "This design is classical; the build is steel-string.",
    );
  });

  it("shows no design, with the hint and Choose design for the owner", () => {
    renderSection();
    expect(screen.getByText("No design linked")).toBeTruthy();
    expect(screen.getByText(/Link the design this guitar is built from/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose design" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Unlink" })).toBeNull();
  });

  it("gives a reader the design without any action", () => {
    renderSection({
      data: build({ designId: "d1" }),
      design: stored("steel_string", "orchestra"),
      canEdit: false,
    });
    expect(screen.getByRole("link", { name: "OM #1" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a reader no hint when nothing is linked", () => {
    renderSection({ canEdit: false });
    expect(screen.getByText("No design linked")).toBeTruthy();
    expect(screen.queryByText(/Link the design/)).toBeNull();
  });

  it("chooses one of the owner's designs and saves it", async () => {
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Choose design" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose a Design" });
    const field = await within(dialog).findByLabelText("Design");
    expect((field as HTMLSelectElement).value).toBe("d2");
    await userEvent.selectOptions(field, "d1");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fake.updates).toEqual([{ design_id: "d1" }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the dialog and says so when the server refuses the design", async () => {
    fake.updateResult = { data: null, error: { code: "23514" } };
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Choose design" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByLabelText("Design");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Failed to save the design link")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("says when the owner has no design", async () => {
    fake.designs = { data: [], error: null };
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Choose design" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/You have no designs yet/)).toBeTruthy();
    expect(
      (within(dialog).getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("says when the designs cannot be loaded", async () => {
    fake.designs = { data: null, error: { message: "boom" } };
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Choose design" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  it("unlinks the design", async () => {
    renderSection({ data: build({ designId: "d1" }), design: stored("steel_string", "orchestra") });
    await userEvent.click(screen.getByRole("button", { name: "Unlink" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(fake.updates).toEqual([{ design_id: null }]);
  });

  it("speaks French", () => {
    renderSection({
      data: build({ designId: "d1" }),
      design: stored("steel_string", "orchestra"),
      locale: "fr",
    });
    expect(figure("scaleLength")).toBe("645,2 mm");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Modèle");
  });
});
