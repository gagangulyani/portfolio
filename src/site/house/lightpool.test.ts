import { describe, expect, it } from "vitest";
import { LightPool } from "./lightpool";

describe("LightPool", () => {
  it("fades a new lamp in instead of switching it on at once", () => {
    const p = new LightPool<string>(2, 0.4);
    p.want(["a"]);
    const s = p.step(0.1);
    expect(s[0].id).toBe("a");
    expect(s[0].level).toBeCloseTo(0.25);
    p.step(0.3);
    expect(p.step(0).find((x) => x.id === "a")!.level).toBeCloseTo(1);
  });

  it("keeps a lamp in its slot while it is still wanted, whatever order the wanted list comes in", () => {
    const p = new LightPool<string>(3, 0.4);
    p.want(["a", "b", "c"]);
    p.step(1);
    const before = p.step(0).map((s) => s.id);
    p.want(["c", "a", "b"]);
    expect(p.step(0.1).map((s) => s.id)).toEqual(before);
    expect(p.step(0).every((s) => s.level === 1)).toBe(true);
  });

  it("fades a lamp that is no longer wanted out first, then gives its slot to the new one", () => {
    const p = new LightPool<string>(1, 0.4);
    p.want(["a"]);
    p.step(1);
    p.want(["b"]);
    let s = p.step(0.2)[0];
    expect(s.id).toBe("a");
    expect(s.level).toBeCloseTo(0.5);
    s = p.step(0.2)[0];
    expect(s.level).toBeCloseTo(0);
    s = p.step(0.2)[0];
    expect(s.id).toBe("b");
    expect(s.level).toBeGreaterThan(0);
  });

  it("turns a slot nobody wants down to dark and leaves it free", () => {
    const p = new LightPool<string>(2, 0.4);
    p.want(["a", "b"]);
    p.step(1);
    p.want(["a"]);
    p.step(1);
    const s = p.step(0);
    expect(s.filter((x) => x.level > 0).map((x) => x.id)).toEqual(["a"]);
  });

  it("jumps straight to the wanted lamps when told to (the first frame, or reduced motion)", () => {
    const p = new LightPool<string>(2, 0.4);
    p.want(["a", "b"]);
    p.settle();
    expect(p.step(0).map((s) => s.level)).toEqual([1, 1]);
  });
});
