// The on-screen controls, game style. A computer gets keycaps along the bottom (WASD and the arrows) that light while
// held and can be pressed with the mouse; a phone gets two sticks, look on the left and move on the right. A button in
// the bar hides or shows them, remembered on this device. A phone's first visit also rings each stick until used.

export type PadKey = "w" | "a" | "s" | "d" | "arrowup" | "arrowdown" | "arrowleft" | "arrowright";
const PAD = new Set<string>(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

/** The key an on-screen keycap stands for, from a KeyboardEvent's key. */
export function padKey(key: string): PadKey | null {
  const k = key.toLowerCase();
  return PAD.has(k) ? (k as PadKey) : null;
}

export const HUD_KEY = "house-hud";
/** Shown unless the visitor hid them (stored "0"). */
export function hudShown(stored: string | null) {
  return stored !== "0";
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
