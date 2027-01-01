// @vitest-environment jsdom
import type { StepChange, StepRecord } from "@gb/db";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { describe, expect, it } from "vitest";
import { AppProviders } from "@/components/AppProviders";
import { EMPTY_RECORD, EMPTY_STEP_STATE, stepState } from "@/lib/sequence/state";
import { applyStepChange, StepStore } from "@/lib/sequence/store";
import type { StepKey } from "@/lib/sequence/template";
import { renderWithIntl, type TestLocale } from "@/test/intl";
import { StepTechnicalRecord } from "./StepTechnicalRecord";

Object.assign(window, {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});

function Live({
  stepKey,
  store,
  canEdit,
}: {
  stepKey: StepKey;
  store: StepStore;
  canEdit: boolean;
}) {
  const states = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const { record } = stepState(states, stepKey);
  return <StepTechnicalRecord stepKey={stepKey} record={record} store={store} canEdit={canEdit} />;
}

function renderRecord(
  stepKey: StepKey,
  {
    record,
    canEdit = true,
    locale,
  }: { record?: Partial<StepRecord>; canEdit?: boolean; locale?: TestLocale } = {},
) {
  let server = {
    ...EMPTY_STEP_STATE,
    ...(record ? { record: { ...EMPTY_RECORD, ...record } } : {}),
  };
  const saved: StepChange[] = [];
  const store = new StepStore({
    initial: { [stepKey]: server },
    save: async (key, change) => {
      saved.push(change);
      server = applyStepChange(server, change) as typeof server;
      return { key, ...server };
    },
    onSaveFailed: () => undefined,
  });
  renderWithIntl(
    <AppProviders>
      <Live stepKey={stepKey} store={store} canEdit={canEdit} />
    </AppProviders>,
    { locale },
  );
  const flush = () =>
    act(async () => {
      store.flushDrafts();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  return { saved, flush, stored: () => server.record };
}

const fieldLabels = () =>
  screen.getAllByRole("textbox").map((box) => (box as HTMLInputElement).labels?.[0]?.textContent);
const addButton = () => screen.getByRole("button", { name: "Add a value" }) as HTMLButtonElement;
const others = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `o${i}`, name: `N${i}`, value: "1", unit: "" }));

describe("StepTechnicalRecord", () => {
  it("offers the step's suggested values with units, other values and remarks", () => {
    renderRecord("PlaneThickness");
    const section = screen.getByRole("region", { name: "Technical record" });
    expect(within(section).getByText("Private: not shown in the build story.")).toBeTruthy();
    expect(fieldLabels()).toEqual([
      "Thickness at the centre",
      "Thickness at the edges",
      "Weight",
      "Remarks",
    ]);
    expect(within(section).getAllByText("mm")).toHaveLength(2);
    expect(within(section).getByText("g")).toBeTruthy();
    expect(addButton().disabled).toBe(false);
    expect(screen.getByLabelText("Remarks").getAttribute("placeholder")).toBe(
      "What did you do differently, what went wrong, and why?",
    );
  });

  it("offers only other values and remarks on a step without suggested values", () => {
    renderRecord("BindRod");
    expect(fieldLabels()).toEqual(["Remarks"]);
    expect(addButton()).toBeTruthy();
  });

  it("saves a number typed with a decimal comma", async () => {
    const { saved, flush } = renderRecord("PlaneThickness", { locale: "fr" });
    await userEvent.type(screen.getByLabelText("Épaisseur au centre"), "2,75");
    await flush();
    expect(saved).toEqual([{ op: "set_record_value", field: "thicknessCentre", value: 2.75 }]);
  });

  it("shows a stored number with the language's separator", () => {
    renderRecord("PlaneThickness", { locale: "fr", record: { values: { thicknessCentre: 2.75 } } });
    expect(screen.getByLabelText<HTMLInputElement>("Épaisseur au centre").value).toBe("2,75");
  });

  it("refuses text in a number field and keeps the value saved before", async () => {
    const { saved, flush, stored } = renderRecord("PlaneThickness", {
      record: { values: { weight: 182 } },
    });
    const weight = screen.getByLabelText("Weight");
    await userEvent.clear(weight);
    await userEvent.type(weight, "about 180");
    expect(screen.getByText("Enter a number")).toBeTruthy();
    expect(weight.getAttribute("aria-invalid")).toBe("true");
    await flush();
    expect(saved).toEqual([]);
    expect(stored()?.values).toEqual({ weight: 182 });
  });

  it("removes a value when its field is emptied", async () => {
    const { flush, stored } = renderRecord("PlaneThickness", {
      record: { values: { weight: 182 } },
    });
    await userEvent.clear(screen.getByLabelText("Weight"));
    await flush();
    expect(stored()).toBeUndefined();
  });

  it("keeps the spaces being typed in a text value and saves it trimmed", async () => {
    const { saved, flush } = renderRecord("FitLevelEars");
    const glue = screen.getByLabelText<HTMLInputElement>("Glue");
    await userEvent.type(glue, "Hide glue ");
    expect(glue.value).toBe("Hide glue ");
    expect(glue.maxLength).toBe(200);
    await flush();
    expect(saved).toEqual([{ op: "set_record_value", field: "glue", value: "Hide glue" }]);
  });

  it("saves remarks with their line breaks", async () => {
    const { saved, flush } = renderRecord("BindRod");
    const remarks = screen.getByLabelText<HTMLTextAreaElement>("Remarks");
    expect(remarks.maxLength).toBe(5000);
    await userEvent.type(remarks, "Tear-out.{Enter}Filled.");
    await flush();
    expect(saved).toEqual([{ op: "set_record_remarks", remarks: "Tear-out.\nFilled." }]);
  });

  it("adds another value, trimmed, once it has a name and a value", async () => {
    const { stored } = renderRecord("PlaneThickness");
    await userEvent.click(addButton());
    const dialog = screen.getByRole("dialog", { name: "Add a value" });
    const save = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Save" });
    await userEvent.type(within(dialog).getByLabelText("Name"), " Plane angle ");
    expect(save.disabled).toBe(true);
    await userEvent.type(within(dialog).getByLabelText("Value"), "50");
    await userEvent.type(within(dialog).getByLabelText("Unit"), "°");
    await userEvent.click(save);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("50 °")).toBeTruthy();
    expect(stored()?.others).toEqual([
      { id: expect.any(String), name: "Plane angle", value: "50", unit: "°" },
    ]);
  });

  it("edits another value in place and deletes one after confirmation", async () => {
    const { stored } = renderRecord("BindRod", { record: { others: others(2) } });
    await userEvent.click(screen.getByRole("button", { name: "Edit N0" }));
    const value = screen.getByLabelText("Value");
    await userEvent.clear(value);
    await userEvent.type(value, "55");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete N1" }));
    expect(stored()?.others).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(stored()?.others).toEqual([{ id: "o0", name: "N0", value: "55", unit: "" }]);
  });

  it("stops at 50 other values", () => {
    renderRecord("BindRod", { record: { others: others(50) } });
    expect(addButton().disabled).toBe(true);
    expect(screen.getByText("A step holds at most 50 added values.")).toBeTruthy();
  });

  it("shows an administrator only what is filled, without controls", () => {
    renderRecord("PlaneThickness", {
      canEdit: false,
      record: { values: { weight: 182 }, remarks: "Tear-out." },
    });
    expect(screen.getByText("Weight")).toBeTruthy();
    expect(screen.getByText("182 g")).toBeTruthy();
    expect(screen.getByText("Tear-out.")).toBeTruthy();
    expect(screen.queryByText("Thickness at the centre")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("tells an administrator when nothing is recorded", () => {
    renderRecord("PlaneThickness", { canEdit: false });
    expect(screen.getByText("Nothing recorded.")).toBeTruthy();
  });

  it("is in French for a French user", () => {
    renderRecord("SetAction", { locale: "fr" });
    expect(screen.getByRole("region", { name: "Fiche technique" })).toBeTruthy();
    expect(fieldLabels()).toEqual([
      "Hauteur à la frette 12, graves",
      "Hauteur à la frette 12, aigus",
      "Hauteur à la frette 1",
      "Remarques",
    ]);
    expect(screen.getAllByText("mm")).toHaveLength(3);
  });
});
