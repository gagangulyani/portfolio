import * as THREE from "three";
import type { V3 } from "./kit";
import type { RoomId } from "./rooms";

// The walk map: where you can stand, on which floor, and which room that is.
// Pure data and functions, shared by the 3D builders and the movement code.

export const EYE = 1.62;
export const UP = 3.2;

export type Rect = [number, number, number, number]; // x0, x1, z0, z1
export const inRect = (x: number, z: number, r: Rect) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];

export const STAIRS: Rect = [0.9, 2.35, -3.48, 1.0];
export const ramp = (z: number) => THREE.MathUtils.clamp(((1.0 - z) / 0.28) * 0.2, 0, UP);
export const GROUND: Rect[] = [
  [-2.35, 2.35, -4.85, 2.85], // hall
  [-8.85, -2.65, -4.85, 2.85], // living
  [2.65, 8.85, -4.85, 2.85], // work
  [-2.75, -2.25, 0.1, 0.9], // living door
  [2.25, 2.75, 1.6, 2.4], // work door
  [-2.35, 2.35, -8.85, -5.15], // contact
  [-2.3, -1.6, -5.25, -4.75], // contact door
  [-2.6, 2.6, 3.15, 8.6], // porch, where the visit starts
  [-0.6, 0.6, 2.8, 3.2], // front door
];
export const UPPER: Rect[] = [
  [-2.35, 0.72, -4.85, -1.62], // landing
  [0.72, 2.35, -4.85, -3.48], // top of the stairs (meets the last step)
  [-8.85, -2.65, -4.85, 2.85], // studio
  [2.65, 8.85, -4.85, 2.85], // pit
  [-2.75, -2.25, -3.6, -2.8], // studio door
  [2.25, 2.75, -4.65, -3.85], // pit door
];

/** Floor height at (x, z) reachable from feet height `y`, or null if you can't stand there. */
export function floorAt(x: number, z: number, y: number): number | null {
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
export function reachable(from: V3, to: V3, step = 0.1): boolean {
  const cell = (v: number) => Math.round(v / step);
  const level = (y: number) => (y - EYE > 1.6 ? UP : 0);
  const goal = { x: cell(to[0]), z: cell(to[2]), y: level(to[1]) };
  const start = { x: cell(from[0]), z: cell(from[2]), y: level(from[1]) };
  const key = (x: number, z: number, y: number) => `${x},${z},${Math.round(y * 10)}`;
  const seen = new Set([key(start.x, start.z, start.y)]);
  const queue: [number, number, number][] = [[start.x, start.z, start.y]];
  while (queue.length) {
    const [x, z, y] = queue.shift()!;
    if (x === goal.x && z === goal.z && Math.abs(y - goal.y) < 0.01) return true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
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
