import { describe, expect, it } from "vitest";
import { loadFraction, Filler } from "./boot";

describe("loadFraction", () => {
  it("starts with a sliver showing, so the bar is never empty", () => {
    expect(loadFraction(0, false)).toBeGreaterThan(0);
  });
  it("fills with the first rooms' files, then the last stretch is the house getting ready to draw", () => {
    expect(loadFraction(0.5, false)).toBeGreaterThan(loadFraction(0, false));
    expect(loadFraction(1, false)).toBeLessThan(1);
    expect(loadFraction(1, true)).toBe(1);
  });
  it("stays between 0 and 1 whatever it is given", () => {
    expect(loadFraction(2, true)).toBe(1);
    expect(loadFraction(-1, false)).toBeGreaterThanOrEqual(0);
  });
});

describe("Filler", () => {
  it("never moves the bar backwards (a room's count can grow as more files are asked for)", () => {
    const f = new Filler();
    expect(f.to(0.4)).toBe(0.4);
    expect(f.to(0.3)).toBe(0.4);
    expect(f.to(0.7)).toBe(0.7);
  });
  it("starts again from empty when the house is built again (back from a page)", () => {
    const f = new Filler();
    f.to(0.9);
    f.reset();
    expect(f.to(0.2)).toBe(0.2);
  });
});
