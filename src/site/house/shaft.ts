import type { WindowDef } from "./daylight";
import type { V3 } from "./kit";
import { ROOMS } from "./plan";

// The sunlight coming in through a window, as a volume: each of the window's four corners carried along the light
// until it meets the floor or one of the room's walls. The sun rays are drawn as this volume's sides and the patch
// of light on the floor sits where it ends, so the two always agree and neither passes through a wall.

export type Box = { x0: number; x1: number; z0: number; z1: number };

export type LightVolume = {
  /** the way the light travels (unit) */
  dir: V3;
  /** how squarely the sun shines in, 0..1 */
  strength: number;
  /** the window's corners, in order round the window */
  win: V3[];
  /** where each corner's light ends */
  end: V3[];
  /** whether that end is on the floor (else on a wall) */
  floor: boolean[];
  /** each end at floor height: the patch of light on the floor */
  patch: V3[];
};

/** The walls of the room `def` lets light into (the room just inside it, on its floor), or null if none. */
export function roomBoxFor(def: WindowDef): Box | null {
  const [cx, , cz] = def.center;
  const [nx, , nz] = def.normal;
  const x = cx + nx * 0.3, z = cz + nz * 0.3;
  const r = Object.values(ROOMS).find((b) => Math.abs(b.y0 - def.floorY) < 0.01 && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  return r ? { x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1 } : null;
}

/**
 * The light through `def` for the sun at `sunDir`, stopped by `box`'s walls (or after 8 m with no box), or null when
 * the sun is on the inside of the window. The sun's height is taken as at least 0.15, as the floor patch always was.
 */
export function lightVolume(def: WindowDef, sunDir: V3, box: Box | null): LightVolume | null {
  const sl = Math.hypot(...sunDir);
  const [sx, sy0, sz] = sunDir.map((v) => v / sl);
  const [nx, ny, nz] = def.normal;
  const strength = -(sx * nx + sy0 * ny + sz * nz);
  if (strength <= 0) return null;
  const sy = Math.max(0.15, sy0);
  const l = Math.hypot(sx, sy, sz);
  const dir: V3 = [-sx / l, -sy / l, -sz / l];
  // the window's two axes: across it, and up it (along z for a skylight)
  const flat = Math.abs(ny) > 0.5;
  const nl = Math.hypot(nx, nz) || 1;
  const a: V3 = flat ? [1, 0, 0] : [-nz / nl, 0, nx / nl];
  const b: V3 = flat ? [0, 0, 1] : [0, 1, 0];
  const ha = def.width / 2, hb = def.height / 2;
  const win = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => def.center.map((c, k) => c + a[k] * ha * i + b[k] * hb * j) as V3);
  const end: V3[] = [], floor: boolean[] = [], patch: V3[] = [];
  const toWall = (p: number, d: number, lo: number, hi: number) => (d > 1e-6 ? (hi - p) / d : d < -1e-6 ? (lo - p) / d : Infinity);
  win.forEach((p) => {
    const tFloor = (p[1] - def.floorY) / -dir[1];
    const tWall = box ? Math.min(toWall(p[0], dir[0], box.x0, box.x1), toWall(p[2], dir[2], box.z0, box.z1)) : 8;
    const t = Math.max(0, Math.min(tFloor, tWall));
    const e = p.map((c, k) => c + dir[k] * t) as V3;
    end.push(e);
    floor.push(tFloor <= tWall);
    patch.push([e[0], def.floorY, e[2]]);
  });
  return { dir, strength, win, end, floor, patch };
}
