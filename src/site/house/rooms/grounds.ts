import * as THREE from "three";
import { surface, uvMetres } from "../assets";
import { hedge } from "./outside";
import { lightOnGround } from "../ground";
import { BACK_GATE, FRONT_GATE, PLOT, RIVER, TREES, type P3 } from "../outdoor";
import type { Preset } from "../daylight";
import type { LightDef } from "./shared";
import type { Side } from "./calm";

// The grounds round the house: the clipped hedge carried all the way round the plot, sandstone posts with lamps at
// its corners and gates, wooden gates that swing open as you come to them, and the lights that come on from the
// evening: the posts, low bollards along the paths, a string of bulbs over the front door, and uplights under the
// trees. They glow as surfaces with a soft halo; only the few nearest you also cast light (the house's pool).

/** Lamps that glow from the evening: their glass, and a halo round each. `set(level)` dims them all, 0..1. */
export class Glow {
  /** the lamp glass: put it on the lit parts */
  glass = new THREE.MeshBasicMaterial({ color: "#ffd59a", toneMapped: false });
  private at: number[] = [];
  private sizes: number[] = [];
  private haloMat: THREE.ShaderMaterial | null = null;
  // unlit, the frosted glass is pale, as it is by day
  private off = new THREE.Color("#b9b3a6");
  private on = new THREE.Color("#ffd59a").multiplyScalar(1.6);
  /** each lamp that may also cast real light, when it is among the nearest */
  lights: LightDef[] = [];

  /** a halo `size` m across at `p`; with `light`, also a light for the pool */
  lamp(p: P3, size = 0.9, light?: { intensity: number; distance: number }) {
    this.at.push(...p);
    this.sizes.push(size);
    if (light) {
      this.lights.push({ pos: p, color: "#ffcf94", intensity: light.intensity, distance: light.distance, outside: true });
      // and its pool on the ground, painted, so it shows however far you are from it
      lightOnGround([{ x: p[0], z: p[2], r: light.distance * 0.75, k: 0.6 * Math.min(1, light.intensity / 2.4) }]);
    }
  }

  /** the halos, as one draw */
  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    geo.setAttribute("size", new THREE.Float32BufferAttribute(this.sizes, 1));
    this.haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { level: { value: 0 }, color: { value: new THREE.Color("#ffc985") }, scale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute float size;
        uniform float scale;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float level;
        uniform vec3 color;
        void main() {
          // a soft glow: bright at the lamp, falling away smoothly to nothing at the edge
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float k = pow(max(0.0, 1.0 - d), 2.2);
          gl_FragColor = vec4(color * k * level, 1.0);
        }`,
    });
    const pts = new THREE.Points(geo, this.haloMat);
    pts.frustumCulled = false;
    pts.raycast = () => {};
    return pts;
  }

  set(level: number) {
    this.glass.color.copy(this.off).lerp(this.on, level);
    if (this.haloMat) {
      this.haloMat.uniforms.level.value = level * 0.75;
      this.haloMat.visible = level > 0.01;
    }
  }
}

/** A sandstone post with a lamp on top, 1.3 m tall. */
function post(x: number, z: number, stone: THREE.Material, glow: Glow, g: THREE.Group) {
  const p = new THREE.Group();
  p.position.set(x, 0, z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.15, 0.46), stone);
  body.position.y = 0.575;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.58), stone);
  cap.position.y = 1.19;
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), glow.glass);
  lamp.position.y = 1.35;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: "#2b2622", roughness: 0.5, metalness: 0.6 }));
  top.position.y = 1.54;
  p.add(body, cap, lamp, top);
  g.add(p);
  glow.lamp([x, 1.35, z], 1.1, { intensity: 2.4, distance: 7 });
}

/** A low bollard by a path, 0.6 m. */
function bollard(x: number, z: number, glow: Glow, g: THREE.Group, metal: THREE.Material) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 10), metal);
  b.position.set(x, 0.25, z);
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 10), glow.glass);
  l.position.set(x, 0.55, z);
  g.add(b, l);
  glow.lamp([x, 0.55, z], 0.55, { intensity: 1.2, distance: 4 });
}

/** A two-leaf wooden gate between posts at x ± half, along z: leaves hinge on the posts and swing away from you. */
function gate(cx: number, z: number, half: number, wood: THREE.Material, g: THREE.Group) {
  const leaves: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(cx + s * (half - 0.08), 0, z);
    const w = half - 0.12;
    const leaf = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const plank = new THREE.Mesh(uvMetres(new THREE.BoxGeometry(w / 5 - 0.02, 0.95, 0.05)), wood);
      plank.position.set(-s * ((i + 0.5) * (w / 5)), 0.55, 0);
      leaf.add(plank);
    }
    for (const y of [0.3, 0.85]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.05), wood);
      rail.position.set((-s * w) / 2, y, 0.05);
      leaf.add(rail);
    }
    pivot.add(leaf);
    pivot.userData.side = s;
    pivot.userData.keep = true; // it swings: kept out of the bake
    g.add(pivot);
    leaves.push(pivot);
  }
  return { leaves, x: cx, z, a: 0 };
}

export function buildGrounds(): Side & { lights: LightDef[] } {
  const group = new THREE.Group();
  group.name = "grounds";
  const glow = new Glow();
  const stone = surface("sandstone", { color: "#e2d3b8", tile: 0.8 });
  // weathered oak, gone grey-brown in the open
  const wood = surface("oak", { color: "#9c8f7c", tile: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: "#2b2622", roughness: 0.5, metalness: 0.6 });

  // the hedge all round, with gaps for the front and back gates
  const { x0, x1, z0, z1 } = PLOT;
  hedge(x0, FRONT_GATE.x - FRONT_GATE.half, z1, 0.9, 0.7, group);
  hedge(FRONT_GATE.x + FRONT_GATE.half, x1, z1, 0.9, 0.7, group);
  hedge(x0, BACK_GATE.x - BACK_GATE.half, z0, 0.9, 0.7, group);
  hedge(BACK_GATE.x + BACK_GATE.half, x1, z0, 0.9, 0.7, group);
  for (const x of [x0, x1]) {
    const side = new THREE.Group();
    side.rotation.y = Math.PI / 2;
    side.position.set(x, 0, 0);
    // along z from z0 to z1 (the group turned a quarter, so its -x is +z)
    hedge(-z1 + 0.35, -z0 - 0.35, 0, 0.9, 0.7, side);
    group.add(side);
  }

  // posts at the corners, half way along each side, and either side of each gate
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]]) post(x, z, stone, glow, group);
  for (const s of [-1, 1]) {
    post(FRONT_GATE.x + s * (FRONT_GATE.half + 0.2), z1, stone, glow, group);
    post(BACK_GATE.x + s * (BACK_GATE.half + 0.2), z0, stone, glow, group);
  }
  const gates = [gate(FRONT_GATE.x, z1, FRONT_GATE.half, wood, group), gate(BACK_GATE.x, z0, BACK_GATE.half, wood, group)];

  // bollards along the path from the porch to the front gate, and from the back gate down to the river
  for (const z of [5.5, 8, 10.5]) for (const s of [-1, 1]) bollard(s * 1.25, z, glow, group, metal);
  for (const z of [z0 - 2.5, z0 - 5.5, RIVER.south + 1.2]) for (const s of [-1, 1]) bollard(s * 1.3, z, glow, group, metal);
  // a gravel path from the back gate to the river
  const path = new THREE.Mesh(uvMetres(new THREE.PlaneGeometry(1.8, z0 - RIVER.south)), surface("gravel", { color: "#cfc4ae", tile: 0.9 }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.012, (z0 + RIVER.south) / 2);
  group.add(path);

  // a string of bulbs over the front door, sagging between two hooks
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), glow.glass, 17);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 17; i++) {
    const t = i / 16, x = -2.4 + 4.8 * t, y = 3.0 - 0.3 * Math.sin(Math.PI * t);
    bulbs.setMatrixAt(i, m.makeTranslation(x, y, 3.32));
    glow.lamp([x, y, 3.32], 0.35);
  }
  group.add(bulbs);
  glow.lights.push({ pos: [0, 2.8, 3.6], color: "#ffcf94", intensity: 2.5, distance: 6, outside: true });

  // uplights under the trees: a warm pool on each trunk
  for (const [x, z] of TREES) glow.lamp([x, 1.1, z], 2.4);

  group.add(glow.build());
  group.traverse((o) => (o.raycast = () => {}));

  return {
    group,
    lights: glow.lights,
    update(_t, dt, viewer) {
      if (!viewer) return;
      // a gate opens as you come within 3 m of it, away from you, and closes behind you
      for (const g of gates) {
        const near = Math.hypot(viewer.x - g.x, viewer.z - g.z) < 3 && viewer.y < 3;
        const from = Math.sign(viewer.z - g.z) || 1;
        g.a += ((near ? 1 : 0) - g.a) * Math.min(1, dt * 3);
        g.leaves.forEach((l) => (l.rotation.y = l.userData.side * -from * g.a * 1.6));
      }
    },
    onPreset(p: Preset) {
      glow.set(p.cityLights);
    },
  };
}
