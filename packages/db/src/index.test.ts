import { describe, expect, expectTypeOf, it } from "vitest";
import {
  type BodyRole,
  type Database,
  DESIGN_CURVE_KEYS,
  type DesignCurve,
  type MeasurementRoles,
  PART_PHOTOS_BUCKET,
  partPhotoPath,
  type SpectrumRecord,
  type StepMeasurement,
  stepPhotoPath,
  type Tables,
  type TablesInsert,
  toAppRole,
  toGuitarType,
  WOOD_SPECTRUM_KEYS,
  type WoodPanelSpectra,
} from "./index.ts";

describe("toAppRole", () => {
  it("only recognises admin as administrator; anything else is a regular user", () => {
    expect(toAppRole("admin")).toBe("admin");
    expect(toAppRole("user")).toBe("user");
    expect(toAppRole(undefined)).toBe("user");
    expect(toAppRole(null)).toBe("user");
    expect(toAppRole("superuser")).toBe("user");
  });
});

describe("toGuitarType", () => {
  it("accepts the two stored guitar types and reads anything else as not set", () => {
    expect(toGuitarType("classical")).toBe("classical");
    expect(toGuitarType("steel_string")).toBe("steel_string");
    expect(toGuitarType(null)).toBeNull();
    expect(toGuitarType("electric")).toBeNull();
  });
});

describe("partPhotoPath", () => {
  it("places a photo in its part's folder of the private bucket", () => {
    expect(PART_PHOTOS_BUCKET).toBe("part-photos");
    expect(partPhotoPath("p1", "1733500000000_k3j9x2ab.jpg")).toBe("p1/1733500000000_k3j9x2ab.jpg");
  });
});

describe("stepPhotoPath", () => {
  it("places a photo in its build's step folder", () => {
    expect(stepPhotoPath("b1", "TapTest", "1733500000000_k3j9x2ab.jpg")).toBe(
      "b1/TapTest/1733500000000_k3j9x2ab.jpg",
    );
  });
});

describe("step measurement roles", () => {
  it("accepts a measurement with Air, Top and Back roles and one without roles", () => {
    const top: BodyRole = {
      frequency: 196.94,
      level: -21.3,
      spectralQ: 31.2,
      decayQ: null,
      origin: "user",
    };
    const withRoles: StepMeasurement = {
      id: "m1",
      timestamp: 1762257600000,
      description: "Box closed",
      frequency: 196.94,
      spectrum: {
        frequencies: [],
        magnitudes: [],
        magnitudesDb: [],
        sampleRate: 48000,
        fftSize: 32768,
        binWidth: 1.46484375,
      },
      roles: { top },
    };
    const { roles: _ignored, ...legacy } = withRoles;
    expectTypeOf(legacy).toMatchTypeOf<StepMeasurement>();
    expectTypeOf<MeasurementRoles>().toEqualTypeOf<
      Partial<Record<"air" | "top" | "back", BodyRole>>
    >();
    expectTypeOf<BodyRole["origin"]>().toEqualTypeOf<"auto" | "user">();
    expect(withRoles.roles?.top?.frequency).toBe(196.94);
  });
});

describe("wood panel types", () => {
  it("types the panel rows, the reference rows, their spectra and the copy function", () => {
    expectTypeOf<Tables<"wood_panels">["target_thickness_mm"]>().toEqualTypeOf<number | null>();
    expectTypeOf<Tables<"wood_panels">["owner_id"]>().toEqualTypeOf<string>();
    expectTypeOf<Tables<"default_wood_panels">>().not.toHaveProperty("spectra");
    expectTypeOf<TablesInsert<"wood_panels">["stiffness_parameter"]>().toEqualTypeOf<
      number | undefined
    >();
    expectTypeOf<WoodPanelSpectra>().toEqualTypeOf<
      Partial<Record<"longitudinal" | "crossGrain" | "diagonal", SpectrumRecord>>
    >();
    expectTypeOf<
      Database["public"]["Functions"]["load_default_wood_panels"]["Returns"]
    >().toEqualTypeOf<number | null>();
    expect(WOOD_SPECTRUM_KEYS).toEqual(["longitudinal", "crossGrain", "diagonal"]);
  });
});

describe("guitar design types", () => {
  it("types the design rows, their curve and the curve check", () => {
    expectTypeOf<Tables<"guitar_designs">["fret_count"]>().toEqualTypeOf<number>();
    expectTypeOf<Tables<"guitar_designs">["owner_id"]>().toEqualTypeOf<string>();
    expectTypeOf<TablesInsert<"guitar_designs">["owner_id"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf<TablesInsert<"guitar_designs">["guitar_type"]>().toEqualTypeOf<string>();
    expectTypeOf<DesignCurve["tail"]>().toEqualTypeOf<[number, number]>();
    expectTypeOf<
      Database["public"]["Functions"]["design_curve_is_valid"]["Returns"]
    >().toEqualTypeOf<boolean>();
    expect(DESIGN_CURVE_KEYS).toEqual(["shoulder", "upperWaist", "lowerWaist", "tail"]);
  });
});
