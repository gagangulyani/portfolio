import { describe, expect, it } from "vitest";
import { roomsShown, Sharpness, doorGoal, fitSize, fovFor, phoneSpot, photoFade, reducedJump, stopAt } from "./view";

const hFov = (v: number, aspect: number) => (2 * Math.atan(Math.tan((v * Math.PI) / 360) * aspect) * 180) / Math.PI;

describe("fovFor", () => {
  it("landscape and square", () => {
    expect(fovFor(1.6)).toBe(58);
    expect(fovFor(1.0)).toBe(68);
  });
  it("tall phone keeps about 45-50 degrees across", () => {
    expect(fovFor(0.46)).toBe(85);
    const h = hFov(fovFor(0.46), 0.46);
    expect(h).toBeGreaterThan(44);
    expect(h).toBeLessThan(47);
    expect(Math.abs(hFov(fovFor(0.6), 0.6) - 50)).toBeLessThan(0.5);
  });
  it("stays in range", () => {
    for (let a = 0.3; a <= 3; a += 0.01) {
      expect(fovFor(a)).toBeLessThanOrEqual(85);
      expect(fovFor(a)).toBeGreaterThanOrEqual(58);
    }
  });
});

describe("phoneSpot", () => {
  const all = () => true;
  it("wide screens stay put", () => expect(phoneSpot([1, 1.62, 2], 0, 0.8, all)).toEqual([1, 1.62, 2]));
  it("tall screens step back 1 m", () => {
    const p = phoneSpot([1, 1.62, 2], 0, 0.46, all);
    expect(p[0]).toBeCloseTo(1);
    expect(p[2]).toBeCloseTo(3);
  });
  it("steps back only as far as walkable", () => {
    const p = phoneSpot([0, 1.62, 0], 0, 0.46, (_x, z) => z <= 0.5);
    expect(p[2]).toBeCloseTo(0.5);
  });
  it("stays when nothing behind is walkable", () => {
    expect(phoneSpot([0, 1.62, 0], 0, 0.46, (_x, z) => z <= 0)).toEqual([0, 1.62, 0]);
  });
});

describe("Sharpness", () => {
  const feed = (s: Sharpness, ms: number, t0: number, n = 60, span = 2100) => {
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      const r = s.sample(ms, t0 + (i * span) / n);
      if (r !== null) out.push(r);
    }
    return out;
  };
  it("starts at 1.5 and climbs on fast frames", () => {
    const s = new Sharpness(3);
    expect(s.ratio).toBe(1.5);
    let t = 0;
    const seen: number[] = [];
    for (let k = 0; k < 6; k++, t += 2100) seen.push(...feed(s, 8, t));
    expect(seen[0]).toBe(1.75);
    expect(seen).toContain(2);
    expect(Math.max(...seen)).toBeLessThanOrEqual(2);
  });
  it("drops on slow frames, not below 1", () => {
    const s = new Sharpness(3);
    let t = 0;
    const seen: number[] = [];
    for (let k = 0; k < 6; k++, t += 2100) seen.push(...feed(s, 25, t));
    expect(seen[0]).toBe(1.25);
    expect(seen).toContain(1);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(1);
  });
  it("holds its sharpness while you move, and changes it once you stop (a resize mid-walk is a visible jump)", () => {
    const s = new Sharpness(3);
    let t = 0;
    const moving: number[] = [];
    for (let k = 0; k < 4; k++, t += 2100) for (let i = 0; i < 60; i++) {
      const r = s.sample(25, t + i * 35, true);
      if (r !== null) moving.push(r);
    }
    expect(moving).toEqual([]);
    expect(s.sample(25, t + 100, false)).toBe(1.25);
  });
  it("is not lowered by a few long frames (a model loading), only by frames that are slow throughout", () => {
    const s = new Sharpness(3);
    const frames = Array.from({ length: 60 }, (_, i) => (i % 10 === 0 ? 400 : 10));
    const seen: number[] = [];
    let t = 0;
    for (let k = 0; k < 4; k++) frames.forEach((ms) => {
      t += 35;
      const r = s.sample(ms, t);
      if (r !== null) seen.push(r);
    });
    expect(seen.every((r) => r >= 1.5)).toBe(true);
  });
  it("once it has had to come down, never climbs back (no going back and forth)", () => {
    const s = new Sharpness(3);
    let t = 0;
    feed(s, 25, t);
    t += 2100;
    expect(feed(s, 25, t)).toEqual([1.25]);
    const up: number[] = [];
    for (let k = 0; k < 6; k++) up.push(...feed(s, 8, (t += 2100)));
    expect(up).toEqual([]);
  });
  it("dpr 1 stays at 1", () => {
    const s = new Sharpness(1);
    expect(s.ratio).toBe(1);
    let t = 0;
    for (let k = 0; k < 4; k++, t += 2100) expect(feed(s, 8, t)).toEqual([]);
  });
});

describe("stopAt", () => {
  const stops: [number, number, number][] = [[0, 1.62, 2], [5, 1.62, -2], [-5, 1.62, -2]];
  it("finds the stop you stand on", () => {
    expect(stopAt([5.1, 1.62, -2], stops, null)).toBe(1);
    expect(stopAt([2, 1.62, 0], stops, null)).toBe(-1);
  });
  it("knows the stop you were sent to, even stepped back from it on a phone", () => {
    expect(stopAt([-5, 1.62, -1.2], stops, { i: 2, at: [-5, 1.62, -1.2] })).toBe(2);
    expect(stopAt([0, 1.62, -0.5], stops, { i: 2, at: [-5, 1.62, -1.2] })).toBe(-1); // walked away since
  });
});

describe("fitSize", () => {
  it("scales a big photo down to the cap on its long side", () => {
    expect(fitSize(4000, 3000, 1024)).toEqual([1024, 768]);
    expect(fitSize(3000, 4000, 1024)).toEqual([768, 1024]);
  });
  it("never scales a small photo up", () => {
    expect(fitSize(800, 600, 1024)).toEqual([800, 600]);
  });
});

describe("photoFade", () => {
  it("eases from 0 to 1 over 0.4 s", () => {
    expect(photoFade(0)).toBe(0);
    expect(photoFade(0.2)).toBeCloseTo(0.5);
    expect(photoFade(0.4)).toBe(1);
  });
  it("clamps outside the fade", () => {
    expect(photoFade(-1)).toBe(0);
    expect(photoFade(9)).toBe(1);
  });
});

describe("doorGoal", () => {
  it("keeps a shut door shut until its room is ready", () => {
    expect(doorGoal(true, false, 0)).toBe(0);
    expect(doorGoal(true, true, 0)).toBe(1);
  });
  it("never re-gates a door that is already opening", () => {
    expect(doorGoal(true, false, 0.6)).toBe(1);
  });
  it("closes when you walk away, ready or not", () => {
    expect(doorGoal(false, true, 1)).toBe(0);
    expect(doorGoal(false, false, 0)).toBe(0);
  });
});

describe("reducedJump", () => {
  it("with reduced motion, jumps straight to a ready room, but to its door while it is still loading", () => {
    const target: [number, number, number] = [-5.75, 4.7, -2.2];
    const door: [number, number, number] = [-2.2, 4.7, -3.2];
    expect(reducedJump(target, true, door)).toEqual(target);
    expect(reducedJump(target, false, door)).toEqual(door);
    expect(reducedJump(target, false, undefined)).toEqual(target); // no door: nothing to wait at
  });
});

describe("roomsShown", () => {
  const set = (...ids: string[]) => new Set(ids);
  it("always draws the room you are in, the hall and the landing", () => {
    expect(roomsShown("studio", false, [])).toEqual(set("studio", "hall", "landing"));
  });
  it("draws the living room and workroom from the ground floor (the arches)", () => {
    expect(roomsShown("hall", true, [])).toEqual(set("hall", "landing", "living", "work"));
  });
  it("draws them from the landing too, which looks down into the hall and through those arches", () => {
    expect(roomsShown("landing", false, [])).toEqual(set("landing", "hall", "living", "work"));
  });
  it("draws a room whose door stands open", () => {
    expect(roomsShown("hall", true, ["contact"]).has("contact")).toBe(true);
  });
});
