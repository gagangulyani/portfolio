import { describe, expect, it } from "vitest";
import { DOOR_NOTE } from "./rooms/citadel";
import { CLIP_ROW } from "./rooms/studio";
import { studioClips } from "../content";

// the studio's east wall, along z: the door (opening z -3.7..-2.7, trim 0.09 m wider), the note beside it, the row
// of clips, and the acoustic panel at z 2.2 (0.6 m wide)
const DOOR_TRIM_END = -2.7 + 0.09;
const PANEL_START = 2.2 - 0.3;
const FRAME = 0.045 * 2; // a framed picture is its photo plus a 4.5 cm border each side

describe("studio east wall", () => {
  const note = [DOOR_NOTE.z - DOOR_NOTE.w / 2, DOOR_NOTE.z + DOOR_NOTE.w / 2];
  const frames = studioClips.map((_, i) => {
    const z = CLIP_ROW.first + i * CLIP_ROW.step;
    const half = (CLIP_ROW.w + FRAME) / 2;
    return [z - half, z + half];
  });

  it("keeps the door note clear of the door's trim", () => {
    expect(note[0]).toBeGreaterThan(DOOR_TRIM_END + 0.05);
  });
  it("hangs no clip over the door note (it was half hidden behind the first one)", () => {
    frames.forEach(([a]) => expect(a).toBeGreaterThan(note[1] + 0.05));
  });
  it("keeps the clips off each other and clear of the acoustic panel", () => {
    frames.slice(1).forEach(([a], i) => expect(a).toBeGreaterThan(frames[i][1]));
    expect(frames[frames.length - 1][1]).toBeLessThan(PANEL_START - 0.05);
  });
});
