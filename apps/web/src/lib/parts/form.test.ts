import type { Tables } from "@gb/db";
import { describe, expect, it } from "vitest";
import {
  characterCount,
  inputsFromPart,
  type PartInputs,
  type PartValues,
  rowToPart,
  sameValues,
  validatePart,
  valueColumns,
} from "./form";

const top: PartInputs = {
  name: "Sitka top",
  category: "top",
  species: "spruce",
  length: "560",
  width: "215",
  thickness: "3.5",
  pieces: "2",
  woodPanelId: "panel-1",
  notes: "AAA grade",
};

function values(inputs: Partial<PartInputs>): PartValues {
  const result = validatePart({ ...top, ...inputs });
  if (!result.valid) throw new Error(JSON.stringify(result.errors));
  return result.values;
}

function errors(inputs: Partial<PartInputs>) {
  const result = validatePart({ ...top, ...inputs });
  return result.valid ? [] : result.errors;
}

describe("validatePart", () => {
  it("reads every input", () => {
    expect(values({})).toEqual({
      name: "Sitka top",
      category: "top",
      species: "spruce",
      length: 560,
      width: 215,
      thickness: 3.5,
      pieces: 2,
      woodPanelId: "panel-1",
      notes: "AAA grade",
    });
  });

  it("accepts each range at its bounds and refuses just outside", () => {
    for (const [field, min, max, below, above] of [
      ["length", "1", "1500", "0.99", "1500.01"],
      ["width", "1", "600", "0.99", "600.01"],
      ["thickness", "0.1", "150", "0.09", "150.01"],
    ] as const) {
      expect(errors({ [field]: min })).toEqual([]);
      expect(errors({ [field]: max })).toEqual([]);
      expect(errors({ [field]: below })).toEqual([{ field, code: "range" }]);
      expect(errors({ [field]: above })).toEqual([{ field, code: "range" }]);
    }
  });

  it("reports the spec's messages together", () => {
    expect(
      errors({ length: "1600", width: "0", thickness: "200", name: " ", notes: "n".repeat(2001) }),
    ).toEqual([
      { field: "name", code: "required" },
      { field: "length", code: "range" },
      { field: "width", code: "range" },
      { field: "thickness", code: "range" },
      { field: "notes", code: "tooLong" },
    ]);
  });

  it("refuses an entry that is not a number", () => {
    expect(errors({ width: "wide" })).toEqual([{ field: "width", code: "range" }]);
  });

  it("stores a cleared dimension as not set", () => {
    expect(values({ thickness: "  " }).thickness).toBeNull();
  });

  it("counts notes in characters, up to 2000", () => {
    expect(values({ notes: "é".repeat(2000) }).notes).toHaveLength(2000);
    expect(characterCount("🎸".repeat(2000))).toBe(2000);
    expect(values({ notes: "🎸".repeat(2000) }).notes).not.toBeNull();
    expect(values({ notes: "   " }).notes).toBeNull();
  });

  it("trims the name and the notes", () => {
    expect(values({ name: "  Sitka top ", notes: " AAA " })).toMatchObject({
      name: "Sitka top",
      notes: "AAA",
    });
  });

  it("drops the species and the panel when the category is not wood", () => {
    expect(values({ category: "tuners" })).toMatchObject({ species: null, woodPanelId: null });
    expect(values({ category: "binding" })).toMatchObject({
      species: "spruce",
      woodPanelId: "panel-1",
    });
    expect(values({ species: "", woodPanelId: "" })).toMatchObject({
      species: null,
      woodPanelId: null,
    });
  });

  it("reads one piece unless two are chosen", () => {
    expect(values({ pieces: "1" }).pieces).toBe(1);
  });
});

describe("part rows", () => {
  const row: Tables<"parts"> = {
    id: "p1",
    owner_id: "u1",
    name: "Sitka top",
    category: "top",
    motif: null,
    species: "spruce",
    length_mm: 560,
    width_mm: 215,
    thickness_mm: 3.5,
    pieces: 2,
    wood_panel_id: "panel-1",
    notes: "AAA grade",
    photos: ["1733500000000_k3j9x2ab.jpg"],
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-02T10:00:00Z",
  };

  it("round-trips through the inputs", () => {
    const part = rowToPart(row);
    expect(part).not.toBeNull();
    if (!part) return;
    expect(inputsFromPart(part)).toEqual(top);
    expect(sameValues(values({}), part)).toBe(true);
    expect(sameValues(values({ thickness: "3.2" }), part)).toBe(false);
    expect(valueColumns(values({}))).toEqual({
      name: "Sitka top",
      category: "top",
      species: "spruce",
      length_mm: 560,
      width_mm: 215,
      thickness_mm: 3.5,
      pieces: 2,
      wood_panel_id: "panel-1",
      notes: "AAA grade",
    });
  });

  it("shows unset values as empty inputs", () => {
    const part = rowToPart({
      ...row,
      category: "nut",
      species: null,
      length_mm: null,
      width_mm: null,
      thickness_mm: null,
      pieces: 1,
      wood_panel_id: null,
      notes: null,
    });
    expect(part && inputsFromPart(part)).toEqual({
      name: "Sitka top",
      category: "nut",
      species: "",
      length: "",
      width: "",
      thickness: "",
      pieces: "1",
      woodPanelId: "",
      notes: "",
    });
  });

  it("refuses a row with an unknown category or species", () => {
    expect(rowToPart({ ...row, category: "pickups" })).toBeNull();
    expect(rowToPart({ ...row, species: "oak" })).toBeNull();
  });
});
