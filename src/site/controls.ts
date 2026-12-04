import type { Action } from "./house/rooms/shared";
// The controls, game style. A computer: click the house to take the mouse, then the mouse looks, WASD moves, Shift
// runs, a click goes to what the dot in the middle is on, and Esc gives the mouse back; a strip of keycaps that light
// as you press them says so. A phone: two sticks, move on the left and look on the right. A button in the bar hides or
// shows them, remembered on this device. A phone's first visit also rings each stick until used.

export type PadKey = "w" | "a" | "s" | "d" | "shift";
const PAD = new Set<string>(["w", "a", "s", "d", "shift"]);

/** The key a hint-strip keycap stands for, from a KeyboardEvent's key. */
export function padKey(key: string): PadKey | null {
  const k = key.toLowerCase();
  return PAD.has(k) ? (k as PadKey) : null;
}

export const HUD_KEY = "house-hud";
/** Shown unless the visitor hid them (stored "0"). */
export function hudShown(stored: string | null) {
  return stored !== "0";
}

/** How much faster Shift walks. */
export const RUN = 1.8;

/** Radians per pixel of mouse movement while the mouse is taken. */
const MOUSE = 0.0022;
/** How far the mouse moving (dx, dy) pixels (y down) turns the view: right turns right, up looks up. */
export function mouseLook(dx: number, dy: number) {
  return { yaw: dx ? -dx * MOUSE : 0, pitch: dy ? -dy * MOUSE : 0 };
}

/** Turn rates of the look stick, radians a second at full push. */
const YAW_RATE = 2.2, PITCH_RATE = 1.4;
/** How far a look stick at (x, y) (each -1..1, y down) turns the view in `dt` seconds: right turns right, up looks up. */
export function stickLook(x: number, y: number, dt: number) {
  return { yaw: x ? -x * YAW_RATE * dt : 0, pitch: y ? -y * PITCH_RATE * dt : 0 };
}

/** open: the coach marks are up; stick/look: a phone's move and look sticks used */
export type Coach = { open: boolean; used: boolean; stick: boolean; look: boolean };
export const START: Coach = { open: true, used: false, stick: false, look: false };

export function learn(c: Coach, what: "keys" | "look" | "stick"): Coach {
  const n = { ...c, used: true, stick: c.stick || what === "stick", look: c.look || what === "look" };
  return { ...n, open: c.open && !(n.stick && n.look) };
}

/** a phone's coach marks: a ring on each stick until it is used */
export function showing(c: Coach) {
  return { stick: c.open && !c.stick, look: c.open && !c.look };
}

/** How near (metres) a thing must be for the dot to offer it, as in a game. */
export const REACH = 6;
export function inReach(distance: number) {
  return distance <= REACH;
}

/** The prompt's verb for what using the thing under the dot does ("E  Open  Studio"). */
export function verbFor(a: Action): string {
  if ("spot" in a) return "Go to";
  if ("page" in a) return "Open";
  if ("href" in a) return a.cta;
  if ("beat" in a) return "Play";
  return "Read";
}

/** The prompt's name for the thing under the dot: the page E opens ("Open Community"), else the thing's own name. */
export function promptLabel(a: Action, label: string, pages: { path: string; title: string }[]) {
  return ("page" in a && pages.find((p) => p.path === a.page)?.title) || label;
}

/** Seconds E (or the phone's action button) must be held to open what the dot is on. */
export const HOLD = 0.6;
export type Hold = { progress: number; fired: boolean };
/**
 * One frame of holding to open: while held the ring fills over HOLD seconds and fires once when full; let go and it
 * drains back twice as fast. `fresh` (a new target under the dot) starts it again from empty.
 */
export function holdStep(s: Hold, dt: number, holding: boolean, fresh = false): Hold {
  const p = fresh ? 0 : s.progress;
  if (!holding) return { progress: Math.max(0, p - (2 * dt) / HOLD), fired: false };
  const next = Math.min(1, p + dt / HOLD);
  return { progress: next, fired: p < 1 && next >= 1 };
}
