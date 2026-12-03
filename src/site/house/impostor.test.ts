import { describe, expect, it } from "vitest";
import { viewBlend, viewIndex } from "./impostor";

describe("viewIndex", () => {
  const step = (Math.PI * 2) / 8;
  it("picks the view baked nearest the camera's bearing", () => {
    expect(viewIndex(0, 8)).toBe(0);
    expect(viewIndex(step, 8)).toBe(1);
    expect(viewIndex(step * 0.49, 8)).toBe(0);
    expect(viewIndex(step * 0.51, 8)).toBe(1);
    expect(viewIndex(step * 3, 8)).toBe(3);
  });
  it("wraps all the way round, and below zero", () => {
    expect(viewIndex(Math.PI * 2, 8)).toBe(0);
    expect(viewIndex(step * 7.6, 8)).toBe(0);
    expect(viewIndex(-step, 8)).toBe(7);
    expect(viewIndex(-Math.PI, 8)).toBe(4);
    expect(viewIndex(Math.PI * 6 + step * 2, 8)).toBe(2);
  });
});

describe("viewBlend", () => {
  const step = (Math.PI * 2) / 8;
  it("shows one view, unblended, near the bearing it was baked at", () => {
    expect(viewBlend(0, 8)).toEqual({ a: 0, b: 1, t: 0 });
    expect(viewBlend(step * 0.2, 8).t).toBe(0);
    expect(viewBlend(step * 2, 8)).toMatchObject({ a: 2, t: 0 });
  });
  it("crossfades into the next view between two bakes, so walking past a tree never snaps its picture", () => {
    const mid = viewBlend(step * 0.5, 8);
    expect(mid.a).toBe(0);
    expect(mid.b).toBe(1);
    expect(mid.t).toBeCloseTo(0.5);
    expect(viewBlend(step * 0.8, 8).t).toBe(1);
    // continuous: a hair either side of the middle differs by a hair
    expect(Math.abs(viewBlend(step * 0.499, 8).t - viewBlend(step * 0.501, 8).t)).toBeLessThan(0.02);
  });
  it("wraps past the last view to the first, and below zero", () => {
    expect(viewBlend(step * 7.5, 8)).toMatchObject({ a: 7, b: 0 });
    expect(viewBlend(-step * 0.5, 8)).toMatchObject({ a: 7, b: 0 });
  });
});
