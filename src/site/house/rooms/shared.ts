import * as THREE from "three";
import { M, archTrim, box, doorLeaf, faceInto, windowUnit, type Lazy, type V3 } from "../kit";
import type { Opening, RoomBox } from "../plan";
import { EYE, UP } from "../plan";
import type { Preset, WindowDef } from "../daylight";

// Types and helpers every room file uses.

export const deg = THREE.MathUtils.degToRad;

export const entry: V3 = [0, EYE, 7.2];
export const stairs: { bottom: V3; top: V3; landing: V3 } = {
  // the ends of the ramp itself, so a walk between them is always on a step you could stop on
  bottom: [1.62, EYE, 1.0],
  top: [1.62, UP + EYE, -3.48],
  landing: [0.4, UP + EYE, -4.1],
};

export type RoomId = "hall" | "living" | "work" | "landing" | "studio" | "mosh" | "contact" | "stoa";
export type Action = { page: string } | { spot: string } | { beat: true } | { play: string; href?: string; cta?: string } | { href: string; cta: string } | { note: true; tap?: () => void };
export type Hot = { obj: THREE.Object3D; label: string; blurb: string; action: Action };
/** A lamp; `outside` for one outside the house, which is off by day. */
export type LightDef = { pos: V3; color: string; intensity: number; distance: number; outside?: boolean };
export type Room = {
  id: RoomId;
  name: string;
  floor: 0 | 1;
  group: THREE.Group;
  lazy: Lazy[];
  lights: LightDef[];
  /** the way in from the hall (route points), and the door leaf if there is one */
  /** `near`: more places from which the door swings open (and the room shows), such as another way in */
  door?: { inside: V3; outside: V3; pivot?: THREE.Object3D; open?: number; near?: V3[] };
  update?: (t: number, dt: number, beat: number) => void;
  /** Called when the outside light changes. */
  onPreset?: (p: Preset) => void;
};
export type Spot = { id: string; room: RoomId; pos: V3; yaw: number; pitch: number; title: string; caption: string; page?: string; href?: string; cta?: string };

export type LiveScreen = { url: string; hole: THREE.Mesh; w: number; h: number };
export type Ctx = { hots: Hot[]; live?: LiveScreen; windows: WindowDef[] };

export function hot(ctx: Ctx, obj: THREE.Object3D, label: string, blurb: string, action: Action) {
  ctx.hots.push({ obj, label, blurb, action });
  return obj;
}

/** Face a wall-hung group into the room. */
export function onWall(g: THREE.Object3D, wall: "n" | "s" | "e" | "w", along: number, y: number, plane: number) {
  const alongX = wall === "n" || wall === "s";
  g.position.set(alongX ? along : plane, y, alongX ? plane : along);
  g.rotation.y = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[wall];
  return g;
}


let spillTex: THREE.CanvasTexture | null = null;
function spillTexture() {
  if (spillTex) return spillTex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const x = c.getContext("2d")!;
  const gr = x.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, "rgba(255,190,110,0.9)");
  gr.addColorStop(1, "rgba(255,190,110,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  spillTex = new THREE.CanvasTexture(c);
  spillTex.colorSpace = THREE.SRGBColorSpace;
  return spillTex;
}

/**
 * Hang a painted door in a wall opening, hinged to swing into the side room. On the hall side it gets a walnut
 * frame and a strip of warm light under it, so a closed door still reads as a door and not a dark hole.
 */
export function addDoor(g: THREE.Group, x: number, z: number, side: "w" | "e" | "n", paint: string, y = 0, W = 1.0) {
  const H = 2.25;
  // the side room is hidden while its door is shut, so the doorway is flagged to live with the hall instead
  const dw = new THREE.Group();
  dw.userData.doorway = true;
  g.add(dw);
  const leaf = doorLeaf(W, H, paint);
  const frame = M.walnut();
  // while the room behind is still loading, a brass line grows out from the middle of the light under the door
  // (House sets scale.x to the room's progress)
  const bar = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, 0.012, 0.012), M.glow("#e0b25c"));
  bar.visible = false;
  dw.add(bar);
  leaf.userData.loadBar = bar;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.04, 0.55),
    new THREE.MeshBasicMaterial({ map: spillTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, toneMapped: false }),
  );
  if (side === "n") {
    // wall along x at z, room beyond toward -z, hall toward +z; (x, z) is the middle of the opening
    leaf.position.set(x - W / 2, y, z - 0.03);
    const fz = z + 0.075;
    box(0.09, H + 0.09, 0.03, frame, [x - W / 2 - 0.045, y + (H + 0.09) / 2, fz], dw);
    box(0.09, H + 0.09, 0.03, frame, [x + W / 2 + 0.045, y + (H + 0.09) / 2, fz], dw);
    box(W + 0.18, 0.09, 0.03, frame, [x, y + H + 0.045, fz], dw);
    box(W - 0.06, 0.014, 0.04, M.glow("#ffc27a"), [x, y + 0.007, z + 0.01], dw);
    bar.position.set(x, y + 0.02, z + 0.04);
    pool.rotation.set(-Math.PI / 2, 0, 0); // bright edge at the door
    pool.position.set(x, y + 0.004, z + 0.08 + 0.275);
  } else {
    // opening spans z-W/2..z+W/2 on the wall at x
    leaf.position.set(x + (side === "w" ? -0.03 : 0.03), y, z + (side === "w" ? W / 2 : -W / 2));
    leaf.rotation.y = side === "w" ? Math.PI / 2 : -Math.PI / 2;
    const out = side === "w" ? 1 : -1; // towards the hall
    const fx = x + out * 0.075;
    box(0.03, H + 0.09, 0.09, frame, [fx, y + (H + 0.09) / 2, z - W / 2 - 0.045], dw);
    box(0.03, H + 0.09, 0.09, frame, [fx, y + (H + 0.09) / 2, z + W / 2 + 0.045], dw);
    box(0.03, 0.09, W + 0.18, frame, [fx, y + H + 0.045, z], dw);
    // light from the room beyond: a bright gap at the threshold and a soft pool on the hall floor
    box(0.04, 0.014, W - 0.06, M.glow("#ffc27a"), [x + out * 0.01, y + 0.007, z], dw);
    bar.position.set(x + out * 0.04, y + 0.02, z);
    bar.rotation.y = Math.PI / 2;
    pool.rotation.set(-Math.PI / 2, 0, out > 0 ? Math.PI / 2 : -Math.PI / 2); // bright edge at the door
    pool.position.set(x + out * (0.08 + 0.275), y + 0.004, z);
  }
  dw.add(leaf);
  dw.add(pool);
  return leaf;
}


export function addDoorUp(g: THREE.Group, x: number, z: number, side: "w" | "e", paint: string) {
  return addDoor(g, x, z, side, paint, UP);
}

/**
 * Put a window unit in each window or glass opening of `box`, and arch casing in each arch (only from the side
 * that owns it, so shared arches get one casing). Glass walls get a thin frame and no sill.
 */
export function dressOpenings(g: THREE.Group, box: RoomBox, o: { frame?: THREE.Material; arch?: THREE.Material; arches?: boolean } = {}) {
  const at = (op: Opening): V3 => {
    const y = box.y0 + (op.bottom ?? 0);
    // window units sit in the middle of the room's own wall, just inside the boundary
    if (op.wall === "n") return [op.at, y, box.z0 + 0.03];
    if (op.wall === "s") return [op.at, y, box.z1 - 0.03];
    if (op.wall === "w") return [box.x0 + 0.03, y, op.at];
    return [box.x1 - 0.03, y, op.at];
  };
  const units: THREE.Group[] = [];
  for (const op of box.openings) {
    if (op.kind === "window" || op.kind === "glass") {
      const u = windowUnit(op.width, op.height, op.kind === "glass" ? M.std("#16191c", 0.5, 0.3) : o.frame);
      if (op.kind === "glass") u.remove(u.getObjectByName("sill")!);
      u.position.set(...at(op));
      u.rotation.y = faceInto(op.wall);
      g.add(u);
      units.push(u);
    } else if (op.kind === "arch" && o.arches) {
      const t = archTrim(op.width, op.height, o.arch ?? M.walnut());
      const p = at(op);
      if (op.wall === "n") p[2] = box.z0;
      else if (op.wall === "s") p[2] = box.z1;
      else if (op.wall === "w") p[0] = box.x0;
      else p[0] = box.x1;
      t.position.set(...p);
      t.rotation.y = faceInto(op.wall);
      g.add(t);
    }
  }
  return units;
}
