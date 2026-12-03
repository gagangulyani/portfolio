import { describe, expect, it } from "vitest";
import { hudShown, learn, padKey, showing, stickLook, START } from "./controls";

describe("padKey", () => {
  it("names the key an on-screen keycap stands for: WASD and the four arrows, any case", () => {
    expect(["w", "W", "a", "s", "d"].map(padKey)).toEqual(["w", "w", "a", "s", "d"]);
    expect(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].map(padKey)).toEqual(["arrowup", "arrowdown", "arrowleft", "arrowright"]);
    expect(padKey("q")).toBeNull();
  });
});

describe("hudShown", () => {
  it("shows the on-screen controls unless the visitor hid them", () => {
    expect(hudShown(null)).toBe(true);
    expect(hudShown("1")).toBe(true);
    expect(hudShown("0")).toBe(false);
  });
});

describe("stickLook", () => {
  it("turns right when the look stick is pushed right, as the right arrow does", () => {
    expect(stickLook(1, 0, 0.1).yaw).toBeLessThan(0);
    expect(stickLook(-1, 0, 0.1).yaw).toBeGreaterThan(0);
  });
  it("looks up when pushed up (screen y negative)", () => {
    expect(stickLook(0, -1, 0.1).pitch).toBeGreaterThan(0);
  });
  it("turns faster the further it is pushed, and not at all at rest", () => {
    expect(Math.abs(stickLook(1, 0, 0.1).yaw)).toBeGreaterThan(Math.abs(stickLook(0.5, 0, 0.1).yaw));
    expect(stickLook(0, 0, 0.1)).toEqual({ yaw: 0, pitch: 0 });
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
});
