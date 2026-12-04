import { describe, expect, it } from "vitest";
import { REACH, RUN, hudShown, inReach, learn, mouseLook, padKey, showing, stickLook, START, promptLabel, verbFor } from "./controls";

describe("padKey", () => {
  it("names the key a hint-strip keycap stands for: WASD and Shift, any case", () => {
    expect(["w", "W", "a", "s", "d", "Shift"].map(padKey)).toEqual(["w", "w", "a", "s", "d", "shift"]);
    expect(padKey("q")).toBeNull();
  });
});

describe("mouseLook", () => {
  it("turns the way the mouse moves, as in a game: right turns right, up looks up", () => {
    expect(mouseLook(10, 0).yaw).toBeLessThan(0);
    expect(mouseLook(-10, 0).yaw).toBeGreaterThan(0);
    expect(mouseLook(0, -10).pitch).toBeGreaterThan(0);
    expect(mouseLook(0, 0)).toEqual({ yaw: 0, pitch: 0 });
  });
});

describe("RUN", () => {
  it("is faster than walking", () => {
    expect(RUN).toBeGreaterThan(1);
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

describe("the aim prompt", () => {
  it("says what using the thing under the dot does", () => {
    expect(verbFor({ spot: "studio" })).toBe("Go to");
    expect(verbFor({ page: "/work" })).toBe("Open");
    expect(verbFor({ href: "https://x.y", cta: "Listen on Spotify" })).toBe("Listen on Spotify");
    expect(verbFor({ beat: true })).toBe("Play");
    expect(verbFor({ note: true })).toBe("Read");
  });
  it("only offers things within reach", () => {
    expect(inReach(REACH - 0.1)).toBe(true);
    expect(inReach(REACH + 0.1)).toBe(false);
  });
});

describe("promptLabel", () => {
  const pages = [{ path: "/community", title: "Community" }];
  it("names the page E opens, not the frame you are looking at", () => {
    expect(promptLabel({ page: "/community" }, "Meetups", pages)).toBe("Community");
  });
  it("keeps the thing's own name for anything else", () => {
    expect(promptLabel({ spot: "studio" }, "Studio", pages)).toBe("Studio");
    expect(promptLabel({ page: "/nowhere" }, "Somewhere", pages)).toBe("Somewhere");
  });
});

describe("hold to open", () => {
  it("fills over 0.6 s while held, and fires once when full", async () => {
    const { HOLD, holdStep } = await import("./controls");
    expect(HOLD).toBe(0.6);
    let s = { progress: 0, fired: false };
    let fires = 0;
    for (let i = 0; i < 40; i++) {
      s = holdStep(s, 1 / 60, true);
      if (s.fired) fires++;
    }
    expect(s.progress).toBe(1);
    expect(fires).toBe(1);
  });
  it("is not full before 0.6 s", async () => {
    const { holdStep } = await import("./controls");
    let s = { progress: 0, fired: false };
    for (let i = 0; i < 30; i++) s = holdStep(s, 1 / 60, true);
    expect(s.progress).toBeCloseTo(0.5 / 0.6, 2); // half a second in
    expect(s.fired).toBe(false);
  });
  it("drains back when let go, twice as fast", async () => {
    const { holdStep } = await import("./controls");
    const s = holdStep({ progress: 0.5, fired: false }, 0.15, false);
    expect(s.progress).toBeCloseTo(0);
    expect(s.fired).toBe(false);
  });
  it("starts again from empty for a new target", async () => {
    const { holdStep } = await import("./controls");
    expect(holdStep({ progress: 0.7, fired: false }, 0.01, true, true).progress).toBeLessThan(0.05);
  });
  it("does not fire again while still held after firing", async () => {
    const { holdStep } = await import("./controls");
    let s = { progress: 1, fired: true };
    s = holdStep(s, 0.1, true);
    expect(s.fired).toBe(false);
    expect(s.progress).toBe(1);
  });
});
