import { describe, expect, it } from "vitest";
import { guideDots, walkPace } from "./guide";

describe("guide dots", () => {
  it("lie on the floor along the way, evenly spaced, starting a step ahead of you", () => {
    const dots = guideDots([0, 1.62, 0], [[0, 1.62, -10]], 1.62, 1);
    expect(dots[0][2]).toBeCloseTo(-1.5);
    expect(dots[1][2] - dots[0][2]).toBeCloseTo(-1);
    expect(dots.every((d) => Math.abs(d[1] - 0.03) < 1e-9 && d[0] === 0)).toBe(true);
    expect(dots.at(-1)![2]).toBeGreaterThanOrEqual(-10);
  });

  it("turn the corners and keep their spacing across them", () => {
    const dots = guideDots([0, 1.62, 0], [[0, 1.62, -2], [3, 1.62, -2]], 1.62, 1);
    // 1.5 and 2.5 m along: the second is 0.5 m past the corner
    expect(dots[1][0]).toBeCloseTo(0.5);
    expect(dots[1][2]).toBeCloseTo(-2);
  });

  it("climb with the way (the stairs, the trail)", () => {
    const dots = guideDots([0, 1.62, 0], [[0, 4.62, -4]], 1.62, 1);
    // 2.5 m along a 5 m slope: half way up
    expect(dots[1][1]).toBeCloseTo(1.5 + 0.03);
  });

  it("show nothing once you are there", () => {
    expect(guideDots([0, 1.62, 0], [], 1.62, 1)).toEqual([]);
    expect(guideDots([0, 1.62, 0], [[0, 1.62, -1]], 1.62, 1)).toEqual([]);
  });
});

describe("walkPace", () => {
  it("walks at the normal pace for a short way", () => {
    expect(walkPace(1)).toBe(1);
    expect(walkPace(6)).toBe(1);
  });
  it("hurries on a long way, up to three times as fast", () => {
    expect(walkPace(40)).toBeGreaterThan(2.5);
    expect(walkPace(200)).toBeCloseTo(3);
  });
  it("never slows as the way left grows", () => {
    for (let d = 0; d < 100; d += 0.5) expect(walkPace(d + 0.5)).toBeGreaterThanOrEqual(walkPace(d));
  });
});
