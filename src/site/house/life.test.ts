import { describe, expect, it } from "vitest";
import { loopPath, pulse } from "./life";
import type { V3 } from "./kit";

const centre: V3 = [0, 0, 30];

describe("loopPath", () => {
  it("stays in its band", () => {
    for (let seed = 1; seed <= 40; seed++)
      for (let t = 0; t <= 600; t += 0.5) {
        const p = loopPath(seed, t, centre, [25, 60], [12, 30], 0.03);
        const d = Math.hypot(p[0] - centre[0], p[2] - centre[2]);
        expect(d).toBeGreaterThanOrEqual(25 - 1e-6);
        expect(d).toBeLessThanOrEqual(60 + 1e-6);
        expect(p[1]).toBeGreaterThanOrEqual(12 - 1e-6);
        expect(p[1]).toBeLessThanOrEqual(30 + 1e-6);
      }
  });
  it("is smooth", () => {
    for (let seed = 1; seed <= 40; seed++)
      for (let t = 0; t <= 600; t += 7.3) {
        const a = loopPath(seed, t, centre, [25, 60], [12, 30], 0.03);
        const b = loopPath(seed, t + 0.016, centre, [25, 60], [12, 30], 0.03);
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(0.2);
      }
  });
});

describe("pulse", () => {
  it("bumps now and then, never above 1", () => {
    let above = 0, n = 0;
    for (let t = 0; t <= 600; t += 0.05, n++) {
      const v = pulse(3, t, [3, 12], 1.5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      if (v > 0.5) above++;
    }
    expect(above / n).toBeGreaterThan(0.04);
    expect(above / n).toBeLessThan(0.25);
  });
});
