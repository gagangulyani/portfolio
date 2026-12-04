import * as THREE from "three";
import type { V3 } from "./kit";

// The guide: when you pick a room and the house walks you there, a line of small lights on the floor shows the way
// still ahead, through the doors, up the stairs or out along the path, and drops away behind you as you go.

/**
 * Where the dots go: every `spacing` metres along the way from `from` through `path` (eye heights `eye` above the
 * floor), on the floor, the first a step and a half ahead of you.
 */
export function guideDots(from: V3, path: V3[], eye: number, spacing = 0.9): V3[] {
  const out: V3[] = [];
  let next = 1.5;
  let walked = 0;
  let a = from;
  for (const b of path) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    while (next <= walked + len && len > 0) {
      const t = (next - walked) / len;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - eye + 0.03, a[2] + (b[2] - a[2]) * t]);
      next += spacing;
    }
    walked += len;
    a = b;
  }
  return out;
}

const MAX = 400;

/** The dots themselves: one instanced mesh, a ripple running along them toward where you are going. */
export class GuideTrail {
  readonly mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();

  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: "#ffd38a", transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 16), mat, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.raycast = () => {};
  }

  /** Lay the dots for the way ahead, or none; `t` in seconds drives the ripple. */
  show(from: V3, path: V3[], eye: number, t: number) {
    const dots = path.length ? guideDots(from, path, eye) : [];
    const n = Math.min(MAX, dots.length);
    for (let i = 0; i < n; i++) {
      // a swell travelling away from you, and the nearest few fading in so the line does not start at your feet
      const k = (0.75 + 0.45 * Math.max(0, Math.sin(i * 0.55 - t * 5))) * Math.min(1, (i + 1) / 3);
      this.m.compose(this.p.set(...dots[i]), this.q, this.s.set(k, k, k));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/**
 * How much faster than a stroll the house walks you when it is taking you somewhere `left` metres away: a room
 * or two at the normal pace, a long way out of doors (the river, the climb to the Stoa) up to three times as fast,
 * easing back as you near the end so you still arrive at a walk.
 */
export function walkPace(left: number) {
  const t = Math.min(1, Math.max(0, (left - 6) / 24));
  return 1 + 2 * t * t * (3 - 2 * t);
}
