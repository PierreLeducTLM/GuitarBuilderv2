import { describe, expect, it } from "vitest";
import { ringTimeMs, semitoneGap } from "./index.ts";

// build-summary-cards: Computed Figures, the spec's worked examples.
describe("semitoneGap", () => {
  it("measures the interval between two resonances", () => {
    expect(semitoneGap(197.7, 221.9)).toBeCloseTo(2.0, 2);
    expect(semitoneGap(220, 440)).toBe(12);
    expect(semitoneGap(440, 220)).toBe(-12);
  });
});

describe("ringTimeMs", () => {
  it("gives the time to drop 20 dB", () => {
    expect(Math.round(ringTimeMs(86, 197.7))).toBe(319);
  });
  it("agrees with the decay Q definition Q = pi f tau", () => {
    const tau = 0.2;
    expect(ringTimeMs(Math.PI * 180 * tau, 180)).toBeCloseTo(1000 * tau * Math.LN10, 9);
  });
});
