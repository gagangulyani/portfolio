import { describe, expect, it } from "vitest";
import { chaosDroneAt, loopPath, pulse, scheduler } from "./life";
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

describe("scheduler", () => {
  it("keeps it calm: at most 3 at once, something every 15 s", () => {
    const active = scheduler(5, 3, [3, 12]);
    let lastStart = 0;
    let prev = new Set<number>();
    for (let t = 0; t <= 900; t += 0.1) {
      const now = active(t);
      expect(now.length).toBeLessThanOrEqual(3);
      for (const id of now) if (!prev.has(id)) lastStart = t;
      expect(t - lastStart, `t=${t.toFixed(1)}`).toBeLessThan(15);
      prev = new Set(now);
    }
  });
  it("each event knows its own progress", () => {
    const at = scheduler(5, 3, [3, 12]);
    const seen = new Set<number>();
    for (let t = 0; t <= 300; t += 0.1) at(t).forEach((id) => seen.add(id));
    expect(seen.size).toBeGreaterThan(20);
  });
});

describe("chaos drones", () => {
  it("never cross the garden edge", () => {
    for (let seed = 0; seed < 24; seed++)
      for (let t = 0; t <= 600; t += 0.5) {
        const [x, , z] = chaosDroneAt(seed, t);
        expect(z).toBeLessThanOrEqual(-12);
        expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(14);
      }
  });
});
