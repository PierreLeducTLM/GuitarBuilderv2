import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import { possibleCards } from "./figures";
import { rowToSummary, toDrawing } from "./stored";
import { fullSource } from "./test/source";

describe("toDrawing", () => {
  it("reads back every drawing unchanged", () => {
    for (const card of possibleCards(fullSource, "en", en)) {
      const stored: unknown = JSON.parse(JSON.stringify(card.drawing));
      expect(toDrawing(stored)).toEqual(stored);
    }
  });
  it.each([
    null,
    "x",
    { type: "other" },
    { type: "outline", path: 'M0 0"/><image href="https://x"/>', box: [0, 0, 1, 1] },
    { type: "outline", path: "M0 0", box: [0, 0, 0, 1] },
    { type: "gap", from: 1, to: 2 },
  ])("replaces a malformed drawing", (value) => {
    expect(toDrawing(value)).toEqual({ type: "readouts", values: [] });
  });
});

describe("rowToSummary", () => {
  const row = { locale: "en", workshop: "", post: "", written_at: "", updated_at: "" };
  it("refuses cards it cannot read", () => {
    expect(rowToSummary({ ...row, cards: {} })).toBeNull();
    expect(rowToSummary({ ...row, cards: { cover: {}, closing: {}, figures: [] } })).toBeNull();
  });
});
