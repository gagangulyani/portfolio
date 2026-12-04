import { describe, expect, it } from "vitest";
import { farHeight, northHeight } from "./mountains";
import { FOOT, LEDGE, LEDGE_Y, TRAIL, trailHeight } from "../outdoor";

describe("the north mountain", () => {
  it("is level ground south of its foot", () => {
    for (const x of [-40, 0, 25]) expect(northHeight(x, FOOT + 1)).toBe(0);
  });
  it("carries the trail at the trail's own height", () => {
    for (let i = 1; i < TRAIL.length; i++)
      for (let k = 0; k <= 10; k++) {
        const t = k / 10, a = TRAIL[i - 1], b = TRAIL[i];
        const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t;
        expect(Math.abs(northHeight(x, z) - trailHeight(z)), `${x},${z}`).toBeLessThan(0.1);
      }
  });
  it("is flat on the ledge", () => {
    for (const x of [LEDGE.x0, 0, LEDGE.x1]) for (const z of [LEDGE.z0, (LEDGE.z0 + LEDGE.z1) / 2, LEDGE.z1 + 0.2]) expect(northHeight(x, z)).toBeCloseTo(LEDGE_Y - 0.02, 1);
  });
  it("rises behind the ledge into a peak", () => {
    expect(northHeight(0, -128)).toBeGreaterThan(100);
  });
  it("does not hide the Stoa from the garden room", () => {
    // the line from the garden room's glass to the Stoa's roof stays above the ground
    const from = [0, 1.6, -9], to = [0, LEDGE_Y + 4, -69];
    for (let k = 1; k < 100; k++) {
      const t = k / 100;
      const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t, z = from[2] + (to[2] - from[2]) * t;
      expect(northHeight(x, z), `t=${t}`).toBeLessThan(y);
    }
  });
});

describe("the far peaks", () => {
  it("carry little detail finer than their grid (6 m) can show, which only aliases into streaks", () => {
    // on average, how far the ground between two of the ring's points strays from the straight line between them
    let sum = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = 200 + (i % 7) * 50, x = Math.cos(a) * r, z = Math.sin(a) * r;
      sum += Math.abs(farHeight(x + 3, z, 1.3) - (farHeight(x, z, 1.3) + farHeight(x + 6, z, 1.3)) / 2);
    }
    expect(sum / n).toBeLessThan(1.1);
  });
  it("still rise into real mountains", () => {
    let top = 0;
    for (let i = 0; i < 2000; i++) top = Math.max(top, farHeight(Math.cos(i) * 400, Math.sin(i) * 400, 4.7));
    expect(top).toBeGreaterThan(110);
  });
});
