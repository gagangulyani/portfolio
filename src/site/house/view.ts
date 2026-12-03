import type { V3 } from "./kit";
import type { RoomId } from "./rooms";

// Camera rules: field of view per screen shape, stepping back on tall phones, and adaptive sharpness.

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;

/**
 * Vertical field of view in degrees. Landscape is Hor+ (fixed vertical, wider screens see more across).
 * Tall screens keep about 50° across, so the vertical grows, up to 85°.
 */
export function fovFor(aspect: number): number {
  if (aspect >= 1.2) return 58;
  if (aspect >= 0.8) return 68;
  const v = deg(2 * Math.atan(Math.tan(rad(25)) / aspect));
  return Math.min(85, Math.max(68, v));
}

/** On tall screens, step back from a tour stop (opposite the look direction) as far as the floor allows. */
export function phoneSpot(pos: V3, yaw: number, aspect: number, walk: (x: number, z: number, feetY: number) => boolean): V3 {
  if (aspect >= 0.8) return pos;
  // yaw 0 looks toward -z; backwards is +z
  const bx = Math.sin(yaw), bz = Math.cos(yaw);
  for (const d of [1.0, 0.75, 0.5, 0.25]) {
    const x = pos[0] + bx * d, z = pos[2] + bz * d;
    if (walk(x, z, pos[1])) return [x, pos[1], z];
  }
  return pos;
}

/**
 * Pixel ratio that follows frame time: up when frames are fast, down when slow. It goes by the typical (median)
 * frame, so a few long ones while a model loads don't count; it changes only while you stand still, since a resize
 * is a visible jump and a stall; and once it has had to come down it stays down, so it never goes back and forth.
 */
export class Sharpness {
  ratio: number;
  private max: number;
  private samples: number[] = [];
  private last = -Infinity;
  private cameDown = false;

  constructor(dpr: number) {
    this.max = Math.max(1, Math.min(dpr, 2));
    this.ratio = Math.min(dpr, 1.5);
  }

  /** Feed one frame; returns the new ratio when it changes, else null. */
  sample(frameMs: number, nowMs: number, moving = false): number | null {
    this.samples.push(frameMs);
    if (this.samples.length > 60) this.samples.shift();
    if (this.samples.length < 60) return null;
    if (this.last === -Infinity) this.last = nowMs;
    if (nowMs - this.last < 2000) return null;
    const typical = [...this.samples].sort((a, b) => a - b)[30];
    let next = this.ratio;
    if (typical < 12 && !this.cameDown) next = Math.min(this.max, this.ratio + 0.25);
    else if (typical > 20) next = Math.max(1, this.ratio - 0.25);
    if (next === this.ratio || moving) return null;
    this.cameDown ||= next < this.ratio;
    this.ratio = next;
    this.last = nowMs;
    this.samples = [];
    return next;
  }
}

/**
 * Which tour stop you are at: the one you were last sent to if you are still where it put you (on a phone that is
 * a step back from the stop itself), else any stop you stand on, else -1.
 */
export function stopAt(pos: V3, stops: V3[], sent: { i: number; at: V3 } | null): number {
  const near = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.3;
  if (sent && near(pos, sent.at)) return sent.i;
  return stops.findIndex((s) => near(pos, s));
}

/** A photo's size once its long side is at most `max`; small photos keep their size. */
export function fitSize(w: number, h: number, max: number): [number, number] {
  const k = Math.min(1, max / Math.max(w, h));
  return [Math.round(w * k), Math.round(h * k)];
}

/** How far a photo has faded up, 0..1, `age` seconds after it arrived. */
export function photoFade(age: number): number {
  const x = Math.min(1, Math.max(0, age / 0.4));
  return x * x * (3 - 2 * x);
}

/**
 * Where a door is heading: open (1) or shut (0). A shut door opens only when you are near and the room behind it
 * has loaded; once it has started to open (a > 0.5) only nearness matters, so it never snaps back mid-swing.
 */
export function doorGoal(near: boolean, ready: boolean, a: number): 0 | 1 {
  if (!near) return 0;
  return ready || a > 0.5 ? 1 : 0;
}

/**
 * With reduced motion a tour jump is a cut, not a walk. Into a room still loading it cuts to the room's door (where
 * a walk would wait) instead; House cuts the rest of the way once the room is ready.
 */
export function reducedJump<T extends readonly number[]>(target: T, ready: boolean, door: T | undefined): T {
  return ready || !door ? target : door;
}

/**
 * The rooms to draw: the one you are in, the hall and the landing (always open to each other), the living room and
 * workroom whenever you can see through the hall's arches into them (from its floor, or looking down from the
 * landing), and any room whose door stands open.
 */
export function roomsShown(room: RoomId, onGround: boolean, open: RoomId[]): Set<RoomId> {
  const show = new Set<RoomId>([room, "hall", "landing"]);
  if (onGround || room === "landing") {
    show.add("living");
    show.add("work");
  }
  open.forEach((id) => show.add(id));
  return show;
}
