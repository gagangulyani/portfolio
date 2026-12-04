import * as THREE from "three";
import type { V3 } from "./kit";
import type { RoomId } from "./rooms";
import { inHouse, outdoorFloor } from "./outdoor";

// The walk map: where you can stand, on which floor, and which room that is.
// Pure data and functions, shared by the 3D builders and the movement code.

export const EYE = 1.62;
export const UP = 3.2;

export type Rect = [number, number, number, number]; // x0, x1, z0, z1
export const inRect = (x: number, z: number, r: Rect) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];

export const STAIRS: Rect = [0.9, 2.35, -3.48, 1.0];
export const ramp = (z: number) => THREE.MathUtils.clamp(((1.0 - z) / 0.28) * 0.2, 0, UP);
export type Opening = {
  wall: "n" | "s" | "e" | "w"; at: number; width: number; height: number; bottom?: number; kind: "door" | "arch" | "window" | "glass";
  /** a door in a glass wall: a sliding pane, framed like the glass round it */
  glazed?: boolean;
};
export type RoomBox = {
  x0: number; x1: number; z0: number; z1: number; y0: number; h: number;
  openings: Opening[];
  /** how far the walk area keeps off the walls (default 0.35) */
  inset?: number;
  /** walk rects given by hand instead of the inset box (the landing is a slab with a stair hole) */
  walk?: Rect[];
};

const arch = (wall: Opening["wall"], at: number, width: number, height: number): Opening => ({ wall, at, width, height, kind: "arch" });
const door = (wall: Opening["wall"], at: number, width = 1.0, bottom = 0, height = 2.25): Opening => ({ wall, at, width, height, bottom, kind: "door" });
const win = (wall: Opening["wall"], at: number, width: number, bottom: number, height: number): Opening => ({ wall, at, width, height, bottom, kind: "window" });
const glass = (wall: Opening["wall"], at: number, width: number): Opening => ({ wall, at, width, height: 2.4, bottom: 0.3, kind: "glass" });

/** Every room's box and the holes in its walls. `at` runs along the wall: x on n/s walls, z on e/w walls. */
export const ROOMS: Record<Exclude<RoomId, "stoa">, RoomBox> = {
  hall: {
    x0: -2.5, x1: 2.5, z0: -5, z1: 3, y0: 0, h: 6.2,
    openings: [
      arch("w", 0.5, 2.4, 2.7), // to the living room
      door("w", -3.2, 1.0, UP), // studio, upstairs
      arch("e", 2.0, 1.6, 2.6), // to the workroom, clear of the stairs
      door("e", -4.25, 1.0, UP), // rooftop, upstairs
      door("s", 0, 1.3, 0, 2.5), // front door
      win("s", -1.75, 0.7, 0.9, 1.6),
      win("s", 1.75, 0.7, 0.9, 1.6),
      door("n", -1.95, 0.9), // garden room
      win("n", 1.65, 1.2, UP + 0.9, 1.4), // the landing's window, over the top of the stairs
    ],
  },
  living: {
    x0: -9, x1: -2.5, z0: -5, z1: 3, y0: 0, h: 3.0,
    openings: [arch("e", 0.5, 2.4, 2.7), win("n", -8.1, 1.1, 0.5, 2.1), win("n", -3.4, 1.1, 0.5, 2.1), win("s", -5.75, 1.6, 0.9, 1.5)],
  },
  work: {
    x0: 2.5, x1: 9, z0: -5, z1: 3, y0: 0, h: 3.0,
    openings: [arch("w", 2.0, 1.6, 2.6), win("n", 3.4, 1.1, 0.5, 2.1), win("n", 8.1, 1.1, 0.5, 2.1)],
  },
  landing: {
    x0: -2.5, x1: 2.5, z0: -5, z1: -1.62, y0: UP, h: 3.0,
    openings: [],
    walk: [
      [-2.15, 0.72, -4.65, -1.62], // the landing slab, up to its railing
      [0.72, 2.15, -4.65, -3.48], // top of the stairs (meets the last step)
    ],
  },
  studio: {
    x0: -9, x1: -2.5, z0: -5, z1: 3, y0: UP, h: 3.0,
    openings: [door("e", -3.2), win("n", -5.75, 3.0, 2.2, 0.5)],
  },
  mosh: {
    x0: 2.5, x1: 9, z0: -5, z1: 3, y0: UP, h: 3.0, inset: 0.5,
    openings: [door("w", -4.25)],
  },
  contact: {
    x0: -2.5, x1: 2.5, z0: -9, z1: -5, y0: 0, h: 3.0,
    // the north glass in three: a fixed pane each side and, in the middle, the back door, slid open onto the deck
    openings: [door("s", -1.95, 0.9), glass("n", -1.55, 1.8), { ...door("n", 0, 1.3, 0, 2.7), glazed: true }, glass("n", 1.55, 1.8), glass("e", -7, 3.9), glass("w", -7, 3.9)],
  },
};

const PORCH: Rect = [-2.6, 2.6, 3.15, 8.6]; // outside the front door, where the visit starts

/** Walk rects: each room's box inset off its walls, plus a strip through every door and arch. */
function walkRects(upper: boolean): Rect[] {
  const out: Rect[] = upper ? [] : [PORCH];
  const seen = new Set<string>();
  for (const r of Object.values(ROOMS)) {
    if ((r.y0 >= UP) !== upper) continue;
    const i = r.inset ?? 0.35;
    out.push(...(r.walk ?? [[r.x0 + i, r.x1 - i, r.z0 + i, r.z1 - i] as Rect]));
  }
  for (const r of Object.values(ROOMS))
    for (const o of r.openings) {
      if (o.kind !== "door" && o.kind !== "arch") continue;
      if (((o.bottom ?? 0) >= UP || r.y0 >= UP) !== upper) continue;
      // keep 0.35 off each jamb, but never narrower than 0.4 so the keys and the stick can find the gap
      const half = Math.max(o.width - 0.7, 0.4) / 2;
      const across = o.wall === "n" ? r.z0 : o.wall === "s" ? r.z1 : o.wall === "w" ? r.x0 : r.x1;
      const rect: Rect = o.wall === "n" || o.wall === "s" ? [o.at - half, o.at + half, across - 0.6, across + 0.6] : [across - 0.6, across + 0.6, o.at - half, o.at + half];
      const k = rect.map((v) => v.toFixed(2)).join();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(rect);
    }
  return out;
}
export const GROUND: Rect[] = walkRects(false);
export const UPPER: Rect[] = walkRects(true);

/** Whether the river stands parted, so its bed can be walked (set by the house as you come near). */
let riverOpen = false;
export function setRiverOpen(open: boolean) {
  riverOpen = open;
}

/** Floor height at (x, z) reachable from feet height `y`, or null if you can't stand there. */
export function floorAt(x: number, z: number, y: number): number | null {
  if (!inHouse(x, z)) {
    const o = outdoorFloor(x, z, y, riverOpen);
    if (o !== null) return o;
    // the porch and the strip through the front door
    return Math.abs(y) < 0.6 && GROUND.some((r) => inRect(x, z, r)) ? 0 : null;
  }
  if (inRect(x, z, STAIRS)) {
    const r = ramp(z);
    if (Math.abs(r - y) < 0.6) return r;
    if (y > UP - 0.3 && UPPER.some((u) => inRect(x, z, u))) return UP;
    return null;
  }
  // partway up the stairs: the railing keeps you on them, so you can only leave at the top or the bottom
  if (y > 0.1 && y < UP - 0.3) return null;
  if (y < 1.6) return GROUND.some((r) => inRect(x, z, r)) ? 0 : null;
  return UPPER.some((r) => inRect(x, z, r)) ? UP : null;
}

export function roomAt(x: number, y: number, z: number): RoomId {
  // outside: the Stoa up on its ledge, else the garden (drawn with the hall)
  if (!inHouse(x, z)) return z < -60 ? "stoa" : "hall";
  const up = y - EYE > 1.6;
  if (!up && z < -5) return "contact";
  if (x < -2.5) return up ? "studio" : "living";
  if (x > 2.5) return up ? "mosh" : "work";
  return up ? "landing" : "hall";
}

export function isWalkable(x: number, z: number, feetY: number): boolean {
  return floorAt(x, z, feetY) !== null;
}

/** Can you walk from one eye position to another? Grid search in `step` m cells, moving only where `floorAt` allows. */
/** Can you walk from `from` to `to`? Searched on a `step` grid within `bound` metres of the house (the open ground
 * goes on for hundreds of metres; the questions asked are about the house, the river and the trail). */
export function reachable(from: V3, to: V3, step = 0.1, bound = 90): boolean {
  const cell = (v: number) => Math.round(v / step);
  // the floor under an eye position (outside it can be any height: the trail, the ledge)
  const level = (p: V3) => floorAt(p[0], p[2], p[1] - EYE) ?? (p[1] - EYE > 1.6 ? UP : 0);
  const goal = { x: cell(to[0]), z: cell(to[2]), y: level(to) };
  const start = { x: cell(from[0]), z: cell(from[2]), y: level(from) };
  const key = (x: number, z: number, y: number) => `${x},${z},${Math.round(y * 10)}`;
  const seen = new Set([key(start.x, start.z, start.y)]);
  const queue: [number, number, number][] = [[start.x, start.z, start.y]];
  while (queue.length) {
    const [x, z, y] = queue.shift()!;
    if (x === goal.x && z === goal.z && Math.abs(y - goal.y) < 0.01) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (Math.abs(nx * step) > bound || Math.abs(nz * step) > bound) continue;
      const ny = floorAt(nx * step, nz * step, y);
      if (ny === null) continue;
      const k = key(nx, nz, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push([nx, nz, ny]);
    }
  }
  return false;
}

/** Where to start when coming back from a page: the saved spot if you can still stand there, else `fallback`. */
export function safeStart(pos: V3, fallback: V3): V3 {
  const feet = pos[1] - EYE;
  const fl = floorAt(pos[0], pos[2], feet);
  // seated stops put the eye a little lower than standing (feet up to 0.2 m "below" the floor)
  return fl !== null && feet <= fl + 0.05 && feet >= fl - 0.2 ? pos : fallback;
}

/** Where a tour stop's camera may step back to: same floor level, and still inside the stop's own room. */
export function standsIn(room: RoomId, feet: number): (x: number, z: number) => boolean {
  return (x, z) => floorAt(x, z, feet) === feet && roomAt(x, feet + EYE, z) === room;
}
