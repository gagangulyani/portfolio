// What the on-screen controls guide shows. A computer gets a legend (keycaps that light as you press them, the
// mouse); a phone gets coach marks on the real controls, each gone once you have done its gesture.

export type MoveKey = "w" | "a" | "s" | "d";
const KEYS: Record<string, MoveKey> = { w: "w", arrowup: "w", a: "a", arrowleft: "a", s: "s", arrowdown: "s", d: "d", arrowright: "d" };

/** WASD or an arrow key, as the move key it stands for. */
export function moveKey(key: string): MoveKey | null {
  return KEYS[key.toLowerCase()] ?? null;
}

/** open: the guide is up; used: keys or mouse tried (a computer's legend then fades); stick/look: a phone's gestures done */
export type Coach = { open: boolean; used: boolean; stick: boolean; look: boolean };
export const START: Coach = { open: true, used: false, stick: false, look: false };

export function learn(c: Coach, what: "keys" | "look" | "stick"): Coach {
  const n = { ...c, used: true, stick: c.stick || what === "stick", look: c.look || what === "look" };
  return { ...n, open: c.open && !(n.stick && n.look) };
}

/** a phone's coach marks: the ring on the stick, the finger showing a drag */
export function showing(c: Coach) {
  return { stick: c.open && !c.stick, look: c.open && !c.look };
}
