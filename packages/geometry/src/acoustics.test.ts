import { describe, expect, it } from "vitest";
import { bodyAcoustics } from "./acoustics.ts";
import { outlineArea } from "./outline.ts";
import { classical, orchestra } from "./test-support/designs.ts";

describe("bodyAcoustics", () => {
  it("gives the Orchestra defaults 14.2 L of air and a 78.5 cm² sound hole", () => {
    const a = bodyAcoustics(orchestra());
    expect(a.airVolume).toBeCloseTo(14.19, 2);
    expect(a.soundholeArea).toBeCloseTo(78.54, 2);
  });

  it("is the outline area times the mean depth, in litres", () => {
    const d = classical({ depthNeck: 90, depthTail: 110 });
    expect(bodyAcoustics(d).airVolume).toBeCloseTo((outlineArea(d) * 100) / 1e6, 12);
  });

  it("grows with the depth and the sound hole", () => {
    const base = orchestra();
    expect(bodyAcoustics(orchestra({ depthTail: 125 })).airVolume).toBeGreaterThan(
      bodyAcoustics(base).airVolume,
    );
    // π × 5² cm² for a 100 mm hole.
    expect(bodyAcoustics(orchestra({ soundholeDiameter: 100 })).soundholeArea).toBeCloseTo(
      Math.PI * 25,
      12,
    );
  });
});
