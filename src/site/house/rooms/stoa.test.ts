import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { BUSTS, portraitNote } from "./stoa";
import { STOA_BAYS } from "../../stoic";

describe("the Stoa's portrait heads", () => {
  it("each have their scan in public/house/models", () => {
    for (const b of Object.values(BUSTS)) expect(existsSync(`public/house/models/${b.file}.glb`)).toBe(true);
  });
  it("say so when an unnamed head stands in for a lost likeness", () => {
    expect(portraitNote("Cleanthes")).toMatch(/stands in/);
    expect(portraitNote("Epictetus")).toMatch(/stands in/);
    expect(portraitNote("Zeno of Citium")).toBe("");
  });
  it("leave no philosopher unexplained", () => {
    for (const b of STOA_BAYS) if (!BUSTS[b.author]) expect(portraitNote(b.author)).toMatch(/only his name/);
  });
});
