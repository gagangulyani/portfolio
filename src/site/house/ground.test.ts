import { describe, expect, it } from "vitest";
import { nightOnGround, shadowOf } from "./ground";
import { PRESETS } from "./daylight";

describe("a tree's shadow on the ground", () => {
  const tree = { x: 10, z: 20, r: 3, h: 6 };
  it("falls away from the sun", () => {
    const s = shadowOf(tree, [1, 1, 0])!;
    expect(s.x).toBeLessThan(10);
    expect(s.z).toBeCloseTo(20);
  });
  it("lies under the tree when the sun is overhead", () => {
    const s = shadowOf(tree, [0, 1, 0])!;
    expect(s.x).toBeCloseTo(10);
    expect(s.z).toBeCloseTo(20);
    expect(s.along).toBeCloseTo(s.across);
  });
  it("stretches out as the sun gets low, but not without end", () => {
    const high = shadowOf(tree, [0, 1, 1])!, low = shadowOf(tree, [0, 0.15, 1])!;
    expect(low.along).toBeGreaterThan(high.along);
    expect(Math.hypot(low.x - 10, low.z - 20)).toBeLessThanOrEqual(4 * tree.r + 1e-9);
  });
  it("is gone when the light is below the horizon", () => {
    expect(shadowOf(tree, [0, -0.2, 1])).toBeNull();
  });
});

describe("a tree's shadow, joined to its tree", () => {
  it("has a trunk shadow running from the foot of the tree toward the crown's", () => {
    const tree = { x: 0, z: 0, r: 3, h: 6 };
    const s = shadowOf(tree, [1, 0.5, 0])!;
    expect(s.tx).toBeLessThan(0);
    // the crown's shadow reaches back to where the trunk's ends: no gap between them
    expect(Math.hypot(s.x - s.tx, s.z - s.tz)).toBeLessThanOrEqual(s.along);
  });
});

describe("night on the ground", () => {
  it("adds nothing by day", () => {
    expect(nightOnGround(PRESETS.morning)).toEqual({ moon: 0, lamps: 0 });
  });
  it("by night the moon lifts the ground a little and the lamps light pools round them", () => {
    const n = nightOnGround(PRESETS.night);
    expect(n.moon).toBeGreaterThan(0);
    expect(n.moon).toBeLessThan(0.3);
    expect(n.lamps).toBe(1);
  });
  it("the lamps are already half up at golden hour, the moon not yet", () => {
    const g = nightOnGround(PRESETS.golden);
    expect(g.moon).toBe(0);
    expect(g.lamps).toBeGreaterThan(0.3);
    expect(g.lamps).toBeLessThan(1);
  });
});
