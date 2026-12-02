import { describe, expect, it } from "vitest";
import { SWELLS, beamAngle, gust, sway, wind, lightning, loopPath, pulse, scheduler, strikesBetween, swell, wave } from "./life";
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

describe("swell", () => {
  it("moves each crest at the deep-water speed g·T/2π (12.5 m/s for the 8 s swell)", () => {
    const w = SWELLS[0];
    expect(w.T).toBe(8);
    const [dx, dz] = w.dir;
    // highest point along the wave's direction, near the origin, at time t
    const crest = (t: number, from: number) => {
      let best = from, hi = -Infinity;
      for (let s = from; s < from + 40; s += 0.01) {
        const h = wave(w, dx * s, dz * s, t);
        if (h > hi) [hi, best] = [h, s];
      }
      return best;
    };
    const a = crest(0, -20);
    const b = crest(1, a); // the same crest, one second on
    expect(b - a).toBeCloseTo((9.81 * 8) / (2 * Math.PI), 0);
    expect(Math.abs(b - a - 12.49)).toBeLessThan(0.3);
  });

  it("stays within 0.9 m", () => {
    for (let x = -60; x <= 60; x += 3.7) for (let z = -160; z <= -14; z += 4.1) for (let t = 0; t < 30; t += 1.3) expect(Math.abs(swell(x, z, t))).toBeLessThanOrEqual(0.9);
  });
});

describe("lightning", () => {
  it("never flashes for reduced motion", () => {
    for (let t = 0; t < 600; t += 0.05) expect(lightning(t, true, true)).toBe(0);
  });

  it("strikes every 6-14 s at night and every 18-30 s by day, each 2-3 flickers inside 0.6 s", () => {
    const night = strikesBetween(0, 600, true);
    expect(night.length).toBeGreaterThanOrEqual(43);
    expect(night.length).toBeLessThanOrEqual(100);
    const day = strikesBetween(0, 600, false);
    expect(day.length).toBeGreaterThanOrEqual(20);
    expect(day.length).toBeLessThanOrEqual(34);
    for (const s of [...night, ...day]) {
      expect(s.flickers.length).toBeGreaterThanOrEqual(2);
      expect(s.flickers.length).toBeLessThanOrEqual(3);
      for (const f of s.flickers) {
        expect(f).toBeGreaterThanOrEqual(s.start);
        expect(f).toBeLessThan(s.start + 0.6);
      }
    }
  });

  it("never flashes more than 3 times in any one second (WCAG 2.3.1)", () => {
    for (const night of [true, false]) {
      const all = strikesBetween(0, 600, night).flatMap((s) => s.flickers);
      for (const f of all) expect(all.filter((g) => g >= f && g < f + 1).length).toBeLessThanOrEqual(3);
    }
  });

  it("is a 0..1 flash that lights up during a strike", () => {
    let peak = 0;
    for (let t = 0; t < 600; t += 0.01) {
      const v = lightning(t, true, false);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      peak = Math.max(peak, v);
    }
    expect(peak).toBeGreaterThan(0.8);
  });
});

describe("beamAngle", () => {
  it("turns once every 10 s at a steady speed", () => {
    expect(beamAngle(10)).toBeCloseTo(beamAngle(0));
    expect(beamAngle(2.5)).toBeCloseTo(Math.PI / 2);
  });
});

describe("wind", () => {
  it("leans no more than fully over", () => {
    for (let x = -30; x <= 30; x += 1.3) for (let t = 0; t < 40; t += 0.17) expect(Math.abs(wind(x, 20, t))).toBeLessThanOrEqual(1);
  });

  it("carries gusts across the meadow at 3 m/s", () => {
    // the gust pattern along x at t = 0 matches the pattern 3 m further on, 1 s later
    let best = Infinity, bestShift = 0;
    for (let shift = 0; shift <= 6; shift += 0.05) {
      let err = 0;
      for (let x = -20; x <= 20; x += 0.25) err += (gust(x, 0) - gust(x + shift, 1)) ** 2;
      if (err < best) [best, bestShift] = [err, shift];
    }
    expect(Math.abs(bestShift - 3)).toBeLessThan(0.2);
  });

  it("sways back and forth once every 2 s (0.5 Hz)", () => {
    // the sway (gusts aside) repeats every 2 s
    for (let t = 0; t < 10; t += 0.37) expect(sway(t + 2)).toBeCloseTo(sway(t), 6);
    expect(Math.abs(sway(0.5) - sway(0))).toBeGreaterThan(0.1);
  });
});
