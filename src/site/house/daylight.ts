import * as THREE from "three";
import { lightVolume, roomBoxFor, type Box } from "./shaft";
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
  /** The storm front over the sea to the north. */
  storm: string;
  /** How much lightning shows, 0..1 (dim by day, clear at night). */
  stormGlow: number;
};

export const PRESETS: Record<PresetName, Preset> = {
  morning: {
    skyTop: "#8fc3ff", skyHorizon: "#f4f7ff",
    sunDir: [0.55, 0.35, 0.75], sunColor: "#fff4e0", sun: 2.8,
    hemiSky: "#cfe3ff", hemiGround: "#a08a70", hemi: 0.5,
    lamps: 0.35, patchColor: "#fff6e0", patch: 0.35, exposure: 1.0, cityLights: 0, stars: 0,
    storm: "#5d6b7a", stormGlow: 0.25,
  },
  golden: {
    skyTop: "#5b6fa8", skyHorizon: "#ffb36b",
    // low enough for long shadows, high enough that the lawn still takes the sun; the shade lit by a cool sky
    sunDir: [-0.5, 0.22, 0.85], sunColor: "#ffb46b", sun: 3.6,
    hemiSky: "#9aa8d0", hemiGround: "#4a3626", hemi: 0.55,
    lamps: 0.75, patchColor: "#ffb46b", patch: 0.45, exposure: 1.15, cityLights: 0.4, stars: 0,
    storm: "#4a3a5c", stormGlow: 0.5,
  },
  night: {
    skyTop: "#070b1a", skyHorizon: "#1b2340",
    sunDir: [-0.3, 0.6, 0.75], sunColor: "#8fa8ff", sun: 0.25,
    hemiSky: "#2a3550", hemiGround: "#100c0a", hemi: 0.35,
    lamps: 1.0, patchColor: "#9fb4ff", patch: 0.08, exposure: 1.05, cityLights: 1, stars: 1,
    storm: "#0d1018", stormGlow: 1,
  },
};

/**
 * Outdoors, how much of the scene's environment light is kept. It is a lit room, the same at every hour, and it
 * casts no shadows: at full strength it fills the shade on the lawn and the walls until no shadow shows.
 */
export const OUTDOOR_ENV = 0.3;

/** Cut the environment light on everything under `root` (glass keeps its reflections). */
export function dimEnvironment(root: THREE.Object3D, k = OUTDOOR_ENV) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const std = m as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial && !std.transparent) std.envMapIntensity = k;
    }
  });
}

/**
 * Whether a solid mesh casts the sun's shadow, by its largest size in metres. Everything down to a cup does; an
 * instanced mesh is sized per copy, and grass and flowers (many hundreds of small copies) are left out.
 */
export function castsShadow(size: number, instanced: boolean) {
  return size >= (instanced ? 0.3 : 0.05);
}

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

/**
 * How brightly a lamp burns under `p`: lamps outside the house follow the outside lights (off by day, as a porch lamp
 * left on in sunshine would fill in every shadow on the front); lamps inside follow the preset's lamp level.
 */
export function lampLevel(lamp: { outside?: boolean }, p: Preset) {
  return lamp.outside ? p.cityLights : p.lamps;
}

export type WindowDef = { center: V3; width: number; height: number; normal: V3; floorY: number };
type Patch = { def: WindowDef; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; box: Box | null };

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

/**
 * The sky dome: the preset's gradient over the south, a storm front over the north (with lightning glowing
 * inside it), and the sun (or the moon) where `sunDir` points, so the disc, the light and the window patches agree.
 */
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      storm: { value: new THREE.Color() },
      sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      glow: { value: 1 },
      night: { value: 0 },
      flash: { value: 0 },
      time: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top, horizon, storm, sunColor, sunDir;
      uniform float glow, night, flash, time;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = mix(horizon, top, smoothstep(0.0, 0.6, d.y));
        // the storm: banked cloud over the north, heaviest low down, drifting slowly east
        float north = smoothstep(0.1, -0.6, d.z) * (1.0 - smoothstep(0.5, 0.8, d.y));
        vec2 q = d.xz / (d.y + 0.35) * 2.2 + vec2(time * 0.01, 0.0);
        float billow = noise(q) * 0.6 + noise(q * 2.3) * 0.3 + noise(q * 5.1) * 0.1;
        float cloud = north * smoothstep(0.25, 0.75, billow + north * 0.35);
        col = mix(col, storm * (0.8 + 0.4 * billow), cloud * 0.92);
        // lightning lights the cloud from inside
        col += vec3(0.45, 0.5, 0.7) * flash * cloud * (0.25 + billow * 0.6);
        // the sun (or the moon at night): a disc and a soft glow
        float s = max(dot(d, sunDir), 0.0);
        float disc = smoothstep(mix(0.9994, 0.99965, night), mix(0.9997, 0.9999, night), s);
        col += sunColor * (pow(s, 48.0) * glow * (1.0 - cloud) + pow(s, 6.0) * glow * 0.15);
        col = mix(col, mix(vec3(1.0, 0.97, 0.9), vec3(0.85, 0.88, 0.95), night), disc * (1.0 - cloud * 0.85));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * The middle of the house and its garden, and a radius that takes in all of it: the house (x ±10, z -14..9) and the
 * trees round it with their crowns (x, z ±18, y 0..7.5).
 */
const HOUSE_MID: V3 = [0, 3.75, 0];
const HOUSE_R = 26;
/** How far past the garden, down-sun, the shadow still reaches: a low sun lays a tree's shadow 30 m and more. */
const LONG = 32;

/**
 * Where the sun's shadow camera sits: back along the sun's direction from the middle of the house, square and
 * deep enough to take in the whole house and garden. (At night the moon casts, faintly: the shaders stay the same.)
 */
export function sunShadow(p: Preset): { position: V3; target: V3; half: number; far: number } {
  const l = Math.hypot(...p.sunDir);
  const back = 30;
  return {
    position: HOUSE_MID.map((c, i) => c + (p.sunDir[i] / l) * back) as V3,
    target: HOUSE_MID,
    half: HOUSE_R,
    far: back + HOUSE_R + LONG,
  };
}

export class Daylight {
  current: Preset;
  private from: Preset;
  private to: Preset;
  private t = 1;
  private reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  /** Lightning in the sky, 0..1: set by the storm each frame. */
  flash = 0;
  private sun = new THREE.DirectionalLight("#fff", 1);
  private hemi = new THREE.HemisphereLight("#fff", "#000", 1);
  private patches: Patch[] = [];
  private patchTex: THREE.CanvasTexture | null = null;
  private listeners: ((p: Preset) => void)[] = [];

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, start: PresetName = "night") {
    this.current = this.from = this.to = { ...PRESETS[start] };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), skyMaterial());
    this.sky.renderOrder = -1;
    this.sky.raycast = () => {};
    scene.add(this.sky, this.sun, this.sun.target, this.hemi);
    // real shadows from the sun: one map, drawn again only when the light or the rooms in view change
    this.sun.castShadow = true;
    const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
    this.sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.025;
    this.sun.shadow.radius = 3;
    renderer.shadowMap.enabled = true;
    // PCF is soft itself since r182 (PCFSoftShadowMap is gone): its blur is shadow.radius
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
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
    const u = this.sky.material.uniforms;
    u.time.value += dt;
    u.flash.value = this.flash * this.current.stormGlow;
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
    // four corners, placed where the window's light meets the floor (see placePatch)
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    this.scene.add(mesh);
    this.patches.push({ def, mesh, box: roomBoxFor(def) });
    this.placePatch(this.patches[this.patches.length - 1]);
  }

  /** The window's light on the floor: where its light volume ends (so it matches the sun rays, and stops at the walls). */
  private placePatch({ def, mesh, box }: Patch) {
    const p = this.current;
    const v = lightVolume(def, p.sunDir, box);
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    v?.patch.forEach((q, i) => pos.setXYZ(i, q[0], q[1] + 0.012, q[2]));
    pos.needsUpdate = true;
    mesh.material.color.set(p.patchColor);
    mesh.material.opacity = v ? p.patch * v.strength : 0;
    mesh.visible = mesh.material.opacity > 0.01;
  }

  private apply() {
    const p = this.current;
    const u = this.sky.material.uniforms;
    u.top.value.set(p.skyTop);
    u.horizon.value.set(p.skyHorizon);
    u.storm.value.set(p.storm);
    u.sunColor.value.set(p.sunColor);
    (u.sunDir.value as THREE.Vector3).set(...p.sunDir).normalize();
    u.glow.value = p.sun / 2;
    u.night.value = p.stars;
    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sun;
    const sh = sunShadow(p);
    this.sun.position.set(...sh.position);
    this.sun.target.position.set(...sh.target);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -sh.half;
    cam.right = cam.top = sh.half;
    cam.near = 0.5;
    cam.far = sh.far;
    cam.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = p.hemi;
    this.renderer.toneMappingExposure = p.exposure;
    this.patches.forEach((x) => this.placePatch(x));
    this.listeners.forEach((fn) => fn(p));
  }
}
