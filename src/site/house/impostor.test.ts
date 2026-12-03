import { describe, expect, it } from "vitest";
import { viewIndex } from "./impostor";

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
