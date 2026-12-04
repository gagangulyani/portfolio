import { describe, expect, it } from "vitest";
import { WAVE_AMP, boatPose, waveHeight } from "./water";

describe("the waves", () => {
  it("are flat when there is no wind", () => {
    for (const [x, z, t] of [[0, 0, 0], [3, -2, 5], [10, 4, 40]]) expect(waveHeight(x, z, t, 0)).toBe(0);
  });
  it("never rise above their height", () => {
    let max = 0;
    for (let i = 0; i < 400; i++) max = Math.max(max, Math.abs(waveHeight(i * 0.37, i * 0.71, i * 0.13, 1)));
    expect(max).toBeLessThanOrEqual(WAVE_AMP + 1e-9);
    expect(max).toBeGreaterThan(WAVE_AMP * 0.4);
  });
  it("grow with the weather", () => {
    const at = (level: number) => Math.abs(waveHeight(1.3, 2.1, 3.7, level));
    expect(at(1)).toBeCloseTo(at(0.5) * 2);
  });
  it("move with time", () => {
    expect(waveHeight(0, 0, 0, 1)).not.toBeCloseTo(waveHeight(0, 0, 1.1, 1));
  });
});

describe("the boat", () => {
  it("rides at the height of the water under it", () => {
    const p = boatPose(-8, 25, 0.5, 2.3, 1);
    const under = waveHeight(-8, 25, 2.3, 1) + WAVE_AMP; // the surface: waves lifted by their height
    expect(Math.abs(p.y - under)).toBeLessThan(0.15);
  });
  it("sits level on still water and pitches and rolls on waves", () => {
    const calm = boatPose(-8, 25, 0.5, 2.3, 0);
    expect(calm.y).toBe(0);
    expect(calm.pitch).toBe(0);
    expect(calm.roll).toBe(0);
    let tilt = 0;
    for (let t = 0; t < 10; t += 0.5) {
      const p = boatPose(-8, 25, 0.5, t, 1);
      tilt = Math.max(tilt, Math.abs(p.pitch), Math.abs(p.roll));
    }
    expect(tilt).toBeGreaterThan(0.01);
    expect(tilt).toBeLessThan(0.4);
  });
});

describe("storm waves on the lake", () => {
  it("never dip below the still level (the sand and grass under the water stay hidden)", async () => {
    const { surfaceHeight } = await import("./water");
    let min = Infinity;
    for (let i = 0; i < 600; i++) min = Math.min(min, surfaceHeight(i * 0.37, i * 0.71, i * 0.13, 1));
    expect(min).toBeGreaterThanOrEqual(0);
  });
  it("the boat rides the same lifted surface", () => {
    const p = boatPose(-8, 25, 0.4, 2.3, 1);
    expect(p.y).toBeGreaterThan(0);
  });
});
