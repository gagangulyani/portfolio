import * as THREE from "three";
import type { V3 } from "./kit";

// Light from outside: the sky, the sun (or moon), sky light, and patches of window light on the floor.
// Three presets, picked by the visitor's clock ("auto") or by the light button, cross-faded over 1 s.

export type LightMode = "auto" | "morning" | "golden" | "night";
export type PresetName = "morning" | "golden" | "night";

export type Preset = {
  skyTop: string;
  skyHorizon: string;
  sunDir: V3;
  sunColor: string;
  sun: number;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  lamps: number;
  patchColor: string;
  patch: number;
  exposure: number;
  cityLights: number;
  stars: number;
};

export const PRESETS: Record<PresetName, Preset> = {
  morning: {
    skyTop: "#8fc3ff", skyHorizon: "#f4f7ff",
    sunDir: [0.8, 0.6, 0.3], sunColor: "#fff4e0", sun: 1.6,
    hemiSky: "#cfe3ff", hemiGround: "#a08a70", hemi: 0.9,
    lamps: 0.35, patchColor: "#fff6e0", patch: 0.35, exposure: 1.0, cityLights: 0, stars: 0,
  },
  golden: {
    skyTop: "#5b6fa8", skyHorizon: "#ffb36b",
    sunDir: [-0.9, 0.3, 0.25], sunColor: "#ffb46b", sun: 2.0,
    hemiSky: "#ffd2a0", hemiGround: "#5a3a2a", hemi: 0.7,
    lamps: 0.75, patchColor: "#ffb46b", patch: 0.45, exposure: 1.05, cityLights: 0.4, stars: 0,
  },
  night: {
    skyTop: "#070b1a", skyHorizon: "#1b2340",
    sunDir: [0.3, 1, -0.5], sunColor: "#8fa8ff", sun: 0.25,
    hemiSky: "#2a3550", hemiGround: "#100c0a", hemi: 0.35,
    lamps: 1.0, patchColor: "#9fb4ff", patch: 0.08, exposure: 1.05, cityLights: 1, stars: 1,
  },
};

export function presetFor(mode: LightMode, now: Date): PresetName {
  if (mode !== "auto") return mode;
  const h = now.getHours();
  if (h >= 5 && h < 15) return "morning";
  if (h >= 15 && h < 19) return "golden";
  return "night";
}

const ORDER: LightMode[] = ["auto", "morning", "golden", "night"];
export const nextMode = (m: LightMode): LightMode => ORDER[(ORDER.indexOf(m) + 1) % ORDER.length];

const ca = new THREE.Color(), cb = new THREE.Color();
const mixColor = (a: string, b: string, t: number) => "#" + ca.set(a).lerp(cb.set(b), t).getHexString();

/** Blend two presets; colours blend in linear space. */
export function mix(a: Preset, b: Preset, t: number): Preset {
  if (t <= 0) return { ...a };
  if (t >= 1) return { ...b };
  const out = { ...a } as Record<string, unknown>;
  for (const k of Object.keys(a) as (keyof Preset)[]) {
    const x = a[k], y = b[k];
    if (typeof x === "number") out[k] = x + ((y as number) - x) * t;
    else if (typeof x === "string") out[k] = mixColor(x, y as string, t);
    else out[k] = (x as V3).map((v, i) => v + ((y as V3)[i] - v) * t) as V3;
  }
  return out as Preset;
}

export type WindowDef = { center: V3; width: number; height: number; normal: V3; floorY: number };

/** Soft-edged white rectangle, for light patches on the floor. */
function softRect() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.filter = "blur(6px)";
  g.fillStyle = "#fff";
  g.fillRect(10, 10, 44, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Daylight {
  current: Preset;
  private from: Preset;
  private to: Preset;
  private t = 1;
  private reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  private sky: THREE.Mesh;
  private skyCanvas = document.createElement("canvas");
  private skyTex: THREE.CanvasTexture;
  private sun = new THREE.DirectionalLight("#fff", 1);
  private hemi = new THREE.HemisphereLight("#fff", "#000", 1);
  private patches: { def: WindowDef; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> }[] = [];
  private patchTex: THREE.CanvasTexture | null = null;
  private listeners: ((p: Preset) => void)[] = [];

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, start: PresetName = "night") {
    this.current = this.from = this.to = { ...PRESETS[start] };
    this.skyCanvas.width = 4;
    this.skyCanvas.height = 128;
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(90, 32, 16),
      new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }),
    );
    this.sky.renderOrder = -1;
    this.sky.raycast = () => {};
    scene.add(this.sky, this.sun, this.sun.target, this.hemi);
    this.apply();
  }

  /** Called with the blended preset whenever it changes. */
  onChange(fn: (p: Preset) => void) {
    this.listeners.push(fn);
    fn(this.current);
  }

  set(name: PresetName, instant: boolean) {
    this.from = this.current;
    this.to = { ...PRESETS[name] };
    this.t = instant || this.reduce ? 1 : 0;
    this.current = mix(this.from, this.to, this.t);
    this.apply();
  }

  update(dt: number) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt);
    this.current = mix(this.from, this.to, this.t);
    this.apply();
  }

  addWindow(def: WindowDef) {
    this.patchTex ??= softRect();
    const mat = new THREE.MeshBasicMaterial({
      map: this.patchTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.raycast = () => {};
    this.scene.add(mesh);
    this.patches.push({ def, mesh });
    this.placePatch(this.patches[this.patches.length - 1]);
  }

  private placePatch({ def, mesh }: { def: WindowDef; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> }) {
    const p = this.current;
    const s = new THREE.Vector3(...p.sunDir).normalize();
    const n = new THREE.Vector3(...def.normal).normalize();
    // the sun shines in through the window when it is on the window's outside: normal points into the room
    const facing = Math.max(0, -s.dot(n));
    const y = Math.max(0.15, s.y);
    const drop = def.center[1] - def.floorY;
    // light travels along -sunDir; follow it from the window centre down to the floor
    mesh.position.set(def.center[0] - (s.x / y) * drop, def.floorY + 0.012, def.center[2] - (s.z / y) * drop);
    const horiz = Math.hypot(s.x, s.z);
    const depth = Math.min(4, def.height * (horiz / y) + 0.3);
    mesh.scale.set(def.width, depth, 1);
    mesh.rotation.z = Math.atan2(n.x, n.z);
    mesh.material.color.set(p.patchColor);
    mesh.material.opacity = p.patch * facing;
    mesh.visible = mesh.material.opacity > 0.01;
  }

  private apply() {
    const p = this.current;
    const g = this.skyCanvas.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, p.skyTop);
    grad.addColorStop(0.5, p.skyHorizon);
    grad.addColorStop(1, p.skyHorizon);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    this.skyTex.needsUpdate = true;
    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sun;
    this.sun.position.set(...p.sunDir).multiplyScalar(20);
    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = p.hemi;
    this.renderer.toneMappingExposure = p.exposure;
    this.patches.forEach((x) => this.placePatch(x));
    this.listeners.forEach((fn) => fn(p));
  }
}
