import { describe, expect, it } from "vitest";
import { dofGoal, dofStep } from "./dof";

describe("depth of field: only while you pay attention", () => {
  it("none while you walk or look round", () => {
    expect(dofGoal({ moving: true, aiming: true, atSpot: true, still: 5 })).toBe(0);
    expect(dofGoal({ moving: false, aiming: false, atSpot: false, still: 5 })).toBe(0);
  });
  it("comes in once you stop on something you can use", () => {
    expect(dofGoal({ moving: false, aiming: true, atSpot: false, still: 0.1 })).toBe(0);
    expect(dofGoal({ moving: false, aiming: true, atSpot: false, still: 0.6 })).toBe(1);
  });
  it("and where the house has brought you to look at something", () => {
    expect(dofGoal({ moving: false, aiming: false, atSpot: true, still: 0.6 })).toBeGreaterThan(0.3);
  });
  it("eases in and out rather than snapping", () => {
    const a = dofStep(0, 1, 0.1);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
    expect(dofStep(a, 0, 1)).toBe(0);
  });
});
