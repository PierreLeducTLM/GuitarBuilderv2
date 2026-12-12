// @vitest-environment node
import { guitarModel, newDesignValues } from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW, presetCamera, VIEW_PRESETS } from "./views";

const model = guitarModel(newDesignValues("steel_string", "orchestra"));
const fov = 28;
const distance = (p: { position: readonly number[]; target: readonly number[] }) =>
  Math.hypot(...p.position.map((v, i) => v - (p.target[i] ?? 0)));

describe("preset views", () => {
  it("offers six presets and opens on Three-quarter", () => {
    expect(VIEW_PRESETS).toEqual(["front", "threeQuarter", "side", "back", "headstock", "bridge"]);
    expect(DEFAULT_VIEW).toBe("threeQuarter");
  });

  it("looks at the whole guitar from the front, the side and the back", () => {
    const front = presetCamera(model, "front", fov, 1.5);
    // From the tail (Y = −492) to the end of the headstock, the centre lies between.
    expect(front.target[1]).toBeGreaterThan(-492);
    expect(front.target[1]).toBeLessThan(model.headstockPoint(0, 175, 0)[1] * -1);
    expect(front.position[0]).toBeCloseTo(front.target[0], 9);
    expect(front.position[2]).toBeGreaterThan(1000);
    expect(presetCamera(model, "back", fov, 1.5).position[2]).toBeLessThan(-1000);
    expect(presetCamera(model, "side", fov, 1.5).position[0]).toBeGreaterThan(1000);
  });

  it("frames the headstock and the bridge from the bass side, close up", () => {
    const head = presetCamera(model, "headstock", fov, 1.5);
    const bridge = presetCamera(model, "bridge", fov, 1.5);
    expect(head.position[0]).toBeLessThan(head.target[0]);
    expect(bridge.position[0]).toBeLessThan(bridge.target[0]);
    expect(head.target[1]).toBeGreaterThan(-model.nut.y);
    expect(bridge.target[1]).toBeCloseTo(-(model.bridge.y + model.bridge.depth / 2), 9);
    const whole = distance(presetCamera(model, "front", fov, 1.5));
    expect(distance(head)).toBeLessThan(whole / 2);
    expect(distance(bridge)).toBeLessThan(whole / 2);
  });

  it("frames every headstock shape by its full length", () => {
    const paddle = presetCamera(model, "headstock", fov, 1.5);
    for (const shape of [
      { headstockShape: "crowned" as const },
      {
        headstockShape: "traced" as const,
        headstockOutline: [
          [0.6, 0.01],
          [1, 0.16],
          [0.9, 0.9],
          [0, 1],
        ] as [number, number][],
      },
    ]) {
      const other = guitarModel({ ...newDesignValues("steel_string", "orchestra"), ...shape });
      const camera = presetCamera(other, "headstock", fov, 1.5);
      expect(distance(camera)).toBeCloseTo(distance(paddle), 6);
      expect(camera.target[1]).toBeCloseTo(paddle.target[1], 6);
    }
  });

  it("moves back on a narrow (phone) view so the guitar still fits", () => {
    const wide = distance(presetCamera(model, "front", fov, 1.5));
    const narrow = distance(presetCamera(model, "front", fov, 0.3));
    expect(narrow).toBeGreaterThan(wide);
  });
});
