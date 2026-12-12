import { newDesignValues, validateDesign } from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { fieldErrors, inputsFromValues, parseEntry, parseInputs, sameValues } from "./form";

const { curve: _, guitarType: __, ...values } = newDesignValues("steel_string", "orchestra");

describe("parseEntry", () => {
  it("reads decimals and treats empty or non-numeric entries as missing", () => {
    expect(parseEntry("645.2")).toBe(645.2);
    expect(parseEntry(" 19 ")).toBe(19);
    expect(parseEntry("")).toBeNull();
    expect(parseEntry("   ")).toBeNull();
    expect(parseEntry("abc")).toBeNull();
    expect(parseEntry("Infinity")).toBeNull();
  });
});

describe("inputs", () => {
  it("round-trip the stored values", () => {
    const inputs = inputsFromValues(values);
    expect(inputs.scaleLength).toBe("645.2");
    expect(parseInputs(inputs)).toEqual(values);
    expect(sameValues(inputs, values)).toBe(true);
    expect(sameValues({ ...inputs, scaleLength: "632.5" }, values)).toBe(false);
    expect(sameValues({ ...inputs, scaleLength: "645.20" }, values)).toBe(true);
  });
});

describe("fieldErrors", () => {
  it("places a range error under its field", () => {
    const result = validateDesign(parseInputs({ ...inputsFromValues(values), bodyLength: "250" }));
    const errors = fieldErrors(result.errors);
    expect(errors.messages.bodyLength?.map((e) => e.code)).toEqual(["range"]);
    expect([...errors.invalid]).toEqual(["bodyLength"]);
  });

  it("marks every position for the order rule and shows the message once", () => {
    const result = validateDesign(
      parseInputs({ ...inputsFromValues(values), waistPosition: "100" }),
    );
    const errors = fieldErrors(result.errors);
    expect(errors.messages.lowerBoutPosition?.map((e) => e.code)).toEqual(["positionsInOrder"]);
    expect(errors.messages.waistPosition).toBeUndefined();
    expect([...errors.invalid].sort()).toEqual([
      "lowerBoutPosition",
      "upperBoutPosition",
      "waistPosition",
    ]);
  });
});
