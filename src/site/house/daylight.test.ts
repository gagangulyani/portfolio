import { describe, expect, it } from "vitest";
import { PRESETS, mix, nextMode, presetFor } from "./daylight";

const at = (h: number, m: number) => new Date(2026, 11, 3, h, m);

describe("presetFor", () => {
  it("auto follows the clock", () => {
    expect(presetFor("auto", at(4, 59))).toBe("night");
    expect(presetFor("auto", at(5, 0))).toBe("morning");
    expect(presetFor("auto", at(14, 59))).toBe("morning");
    expect(presetFor("auto", at(15, 0))).toBe("golden");
    expect(presetFor("auto", at(18, 59))).toBe("golden");
    expect(presetFor("auto", at(19, 0))).toBe("night");
  });
  it("a fixed mode ignores the clock", () => {
    expect(presetFor("golden", at(2, 0))).toBe("golden");
    expect(presetFor("night", at(12, 0))).toBe("night");
  });
});

it("nextMode cycles", () => {
  expect(nextMode("auto")).toBe("morning");
  expect(nextMode("morning")).toBe("golden");
  expect(nextMode("golden")).toBe("night");
  expect(nextMode("night")).toBe("auto");
});

describe("mix", () => {
  const a = PRESETS.morning, b = PRESETS.night;
  it("ends are exact", () => {
    expect(mix(a, b, 0)).toEqual(a);
    expect(mix(a, b, 1)).toEqual(b);
  });
  it("numbers lerp", () => {
    expect(mix({ ...a, sun: 1 }, { ...b, sun: 3 }, 0.5).sun).toBe(2);
  });
});
