import { describe, expect, it } from "vitest";
import { learn, moveKey, showing, START } from "./controls";

describe("moveKey", () => {
  it("maps WASD and the arrow keys onto the four move keys, any case", () => {
    expect(["w", "ArrowUp", "W"].map(moveKey)).toEqual(["w", "w", "w"]);
    expect(["a", "ArrowLeft", "s", "ArrowDown", "d", "ArrowRight"].map(moveKey)).toEqual(["a", "a", "s", "s", "d", "d"]);
    expect(moveKey("q")).toBeNull();
  });
});

describe("controls coach", () => {
  it("on a phone shows each hint until its own gesture is done, then goes", () => {
    let c = START;
    expect(showing(c)).toEqual({ stick: true, look: true });
    c = learn(c, "stick");
    expect(showing(c)).toEqual({ stick: false, look: true });
    c = learn(c, "look");
    expect(c.open).toBe(false);
    expect(showing(c)).toEqual({ stick: false, look: false });
  });

  it("on a computer counts as learned once keys or the mouse have been used", () => {
    expect(learn(START, "keys").used).toBe(true);
    expect(learn(START, "look").used).toBe(true);
    expect(START.used).toBe(false);
  });
});
