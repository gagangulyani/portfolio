import * as THREE from "three";
import { lightVolume, roomBoxFor, type Box } from "./shaft";
import type { V3 } from "./kit";
import { DAY_SECONDS, hourAt, moonDir, moonPhase, sunDir as sunAt, cyclePreset, sunAltitude, lightsLevel } from "./sky/daycycle";
import { groundNight, groundUniforms, paintGroundShade } from "./ground";
import { WEATHER, applyWeather, easeWeather, weatherAt, type Weather, type WeatherMode } from "./sky/weather";
import { lightning } from "./life";

// Light from outside: the sky, the sun and the moon, sky light, the weather, and patches of window light on the
// floor. On Auto the day passes in six minutes (sky/daycycle); the light button can pin morning, golden hour or
// night instead, cross-faded over 1 s. The weather (sky/weather) runs its own loop or holds a pinned state.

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
    sunDir: [0.55, 0.35, 0.75], sunColor: "#fff4e0", sun: 2.8,
    hemiSky: "#cfe3ff", hemiGround: "#a08a70", hemi: 0.5,
    lamps: 0.35, patchColor: "#fff6e0", patch: 0.35, exposure: 1.0, cityLights: 0, stars: 0,
  },
  golden: {
    skyTop: "#5b6fa8", skyHorizon: "#ffb36b",
    // low enough for long shadows, high enough that the lawn still takes the sun; the shade lit by a cool sky
    sunDir: [-0.5, 0.22, 0.85], sunColor: "#ffb46b", sun: 3.6,
    hemiSky: "#9aa8d0", hemiGround: "#4a3626", hemi: 0.55,
    lamps: 0.75, patchColor: "#ffb46b", patch: 0.45, exposure: 1.15, cityLights: 0.4, stars: 0,
  },
  night: {
    skyTop: "#070b1a", skyHorizon: "#1b2340",
    sunDir: [-0.3, 0.6, 0.75], sunColor: "#8fa8ff", sun: 0.25,
    hemiSky: "#2a3550", hemiGround: "#100c0a", hemi: 0.35,
    lamps: 1.0, patchColor: "#9fb4ff", patch: 0.08, exposure: 1.05, cityLights: 1, stars: 1,
  },
};

/**
 * Outdoors, how much of the scene's environment light is kept. It is a lit room, the same at every hour, and it
 * casts no shadows: at full strength it fills the shade on the lawn and the walls until no shadow shows.
 */
export const OUTDOOR_ENV = 0.3;

/**
 * How much of the environment light is kept outdoors under `p`: OUTDOOR_ENV by day, fading with the sky after
 * sunset to almost none at night (the environment is a lit room; by night the walls outside take the moon and
 * the lamps, and a room's light on them makes the whole front glow).
 */
export function outdoorEnv(p: Preset) {
  return OUTDOOR_ENV * (1 - 0.92 * p.stars) * Math.min(1, p.hemi / 0.5);
}

/** Cut the environment light on everything under `root` (glass keeps its reflections); the materials it cut. */
export function dimEnvironment(root: THREE.Object3D, k = OUTDOOR_ENV, into = new Set<THREE.MeshStandardMaterial>()) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const std = m as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial && !std.transparent) {
        std.envMapIntensity = k;
        into.add(std);
      }
    }
  });
  return into;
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
 * The sky dome: the preset's gradient, cloud over the whole sky as thick as the weather says (lit from inside by
 * lightning), the sun's disc and glow, and the moon with its phase.
 */
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color() },
      horizon: { value: new THREE.Color() },
      cloud: { value: new THREE.Color() },
      sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      moonDir: { value: new THREE.Vector3(0, -1, 0) },
      phase: { value: 0.5 },
      glow: { value: 1 },
      night: { value: 0 },
      cover: { value: 0 },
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
      uniform vec3 top, horizon, cloud, sunColor, sunDir, moonDir;
      uniform float glow, night, cover, flash, time, phase;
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
        // the sun: a disc and a soft glow
        float s = max(dot(d, sunDir), 0.0);
        float sunDisc = smoothstep(0.9994, 0.9997, s) * step(0.0, sunDir.y + 0.05);
        col += sunColor * (pow(s, 48.0) * glow + pow(s, 6.0) * glow * 0.15);
        col = mix(col, vec3(1.0, 0.97, 0.9), sunDisc);
        // the moon, lit on the side toward its phase
        float m = dot(d, moonDir);
        if (m > 0.9995 && moonDir.y > -0.05) {
          vec3 right = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
          vec3 up = cross(right, moonDir);
          vec2 q = vec2(dot(d, right), dot(d, up)) / 0.0316;
          float r2 = dot(q, q);
          if (r2 < 1.0) {
            float edge = cos(6.2831853 * phase) * sqrt(1.0 - q.y * q.y);
            float lit = phase < 0.5 ? step(edge, q.x) : step(edge, -q.x);
            float face = 0.85 + 0.15 * noise(q * 3.0 + 4.0);
            col = mix(col, vec3(0.86, 0.88, 0.92) * face, mix(0.08, 1.0, lit) * smoothstep(1.0, 0.85, r2) * (0.35 + 0.65 * night));
          }
        }
        col += vec3(0.75, 0.8, 0.95) * pow(max(m, 0.0), 300.0) * 0.25 * night;
        // cloud over the whole sky: thin wisps when clear, a lid in a storm, drifting slowly east
        vec2 q = d.xz / (max(d.y, 0.0) + 0.25) * 1.6 + vec2(time * 0.012, time * 0.004);
        float billow = noise(q) * 0.55 + noise(q * 2.3) * 0.3 + noise(q * 5.1) * 0.15;
        float c = smoothstep(1.0 - cover, 1.25 - cover * 0.6, billow + cover * 0.25) * smoothstep(-0.05, 0.12, d.y);
        vec3 lid = cloud * (0.75 + 0.5 * billow);
        // the side of the cloud toward the sun catches its light
        lid += sunColor * pow(s, 4.0) * 0.25 * glow * (1.0 - cover * 0.6);
        col = mix(col, lid, c);
        col += vec3(0.5, 0.55, 0.75) * flash * c * (0.3 + billow * 0.7);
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
 * Where the sun's shadow camera sits: back along the sun's direction from `mid` (the middle of the house, unless
 * you are far from it), square and deep enough to take in the whole house and garden. (At night the moon casts,
 * faintly: the shaders stay the same.)
 */
export function sunShadow(p: Preset, mid: V3 = HOUSE_MID): { position: V3; target: V3; half: number; far: number } {
  const l = Math.hypot(...p.sunDir);
  const back = 30;
  return {
    position: mid.map((c, i) => c + (p.sunDir[i] / l) * back) as V3,
    target: mid,
    half: HOUSE_R,
    far: back + HOUSE_R + LONG,
  };
}

/** Where the sun's shadow is centred for someone at (x, y, z): the house, until you are well away from it. */
export function shadowCentre(x: number, y: number, z: number): V3 {
  if (Math.hypot(x, z) < 24) return HOUSE_MID;
  // in 4 m steps, so the shadow's edge does not crawl as you walk
  const r = (v: number) => Math.round(v / 4) * 4;
  return [r(x), r(y), r(z)];
}

/** What the sky shows besides the preset: where the moon is, its phase, and the weather. */
export type SkyState = { hour: number; weather: Weather; moon: V3; phase: number };

const coarse = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

export class Daylight {
  current: Preset;
  /** the weather now (faded between states) */
  weather: Weather = WEATHER.clear;
  /** the hour of the day now, 0..24 */
  hour = 12;
  /** lightning now, 0..1 */
  flash = 0;
  private mode: LightMode = "auto";
  private weatherMode: WeatherMode = "auto";
  /** seconds since the house opened: the clock of the day and the weather */
  private elapsed = 0;
  private startHour: number;
  private date = new Date();
  private from: Preset | null = null;
  private fade = 1;
  private pinFrom: Weather | null = null;
  private pinFade = 1;
  private since = 0;
  private reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private sun = new THREE.DirectionalLight("#fff", 1);
  private hemi = new THREE.HemisphereLight("#fff", "#000", 1);
  private patches: Patch[] = [];
  private patchTex: THREE.CanvasTexture | null = null;
  private listeners: ((p: Preset) => void)[] = [];
  private mid: V3 = HOUSE_MID;
  private lastSun = new THREE.Vector3();

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, mode: LightMode = "auto", weather: WeatherMode = "auto", now = new Date()) {
    this.mode = mode;
    this.weatherMode = weather;
    this.date = now;
    this.startHour = now.getHours() + now.getMinutes() / 60;
    this.hour = this.startHour;
    this.weather = weatherAt(weather, 0);
    this.current = this.target();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(760, 32, 16), skyMaterial());
    this.sky.renderOrder = -1;
    this.sky.raycast = () => {};
    // the sky, the sun and the sky light also light the mirror the water reflects (layer 1)
    [this.sky, this.sun, this.hemi].forEach((o) => o.layers.enable(1));
    scene.add(this.sky, this.sun, this.sun.target, this.hemi);
    // real shadows from the sun: one map, drawn again only when the light or the rooms in view change
    this.sun.castShadow = true;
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

  /** The light the clock and the weather call for now (before any cross-fade). */
  private target(): Preset {
    const base = this.mode === "auto" ? cyclePreset(this.hour, this.date) : { ...PRESETS[this.mode] };
    const p = applyWeather(base, this.weather);
    // on Auto the lights round the house follow the sun's height and the cloud
    if (this.mode === "auto") p.cityLights = Math.max(p.cityLights, lightsLevel(sunAltitude(this.hour, this.date), this.weather.cover));
    return p;
  }

  /** Pin the light (morning, golden hour, night) or let the day run (auto); cross-faded over 1 s. */
  setMode(mode: LightMode, instant = false) {
    this.mode = mode;
    this.from = this.current;
    this.fade = instant || this.reduce ? 1 : 0;
    this.refresh();
  }

  /** Pin the weather, or let it run its loop (auto); eased over the same 6 s as the loop's own steps. */
  setWeather(mode: WeatherMode) {
    this.pinFrom = this.weather;
    this.pinFade = this.reduce ? 1 : 0;
    this.weatherMode = mode;
    this.refresh();
  }

  /** Show a fixed light and weather at once (the bake looks at every look a material can take). */
  preview(mode: LightMode, weather: WeatherMode) {
    this.mode = mode;
    this.weatherMode = weather;
    this.weather = weatherAt(weather, this.elapsed);
    this.pinFrom = this.from = null;
    this.fade = this.pinFade = 1;
    this.refresh();
  }

  get lightMode() {
    return this.mode;
  }
  get weatherChoice() {
    return this.weatherMode;
  }

  /** The sky besides the preset: the hour, the weather, the moon. */
  state(): SkyState {
    const phase = moonPhase(this.date);
    return { hour: this.hour, weather: this.weather, moon: moonDir(this.hour, phase, this.date), phase };
  }

  /** Centre the sun's shadow on someone at (x, y, z), and keep the sky round them. */
  follow(x: number, y: number, z: number) {
    this.sky.position.set(x, y, z);
    const c = shadowCentre(x, y, z);
    if (c[0] !== this.mid[0] || c[1] !== this.mid[1] || c[2] !== this.mid[2]) {
      this.mid = c;
      this.placeSun();
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private refresh() {
    const w = weatherAt(this.weatherMode, this.elapsed);
    this.weather = this.pinFrom && this.pinFade < 1 ? easeWeather(this.pinFrom, w, this.pinFade) : w;
    const t = this.target();
    this.current = this.from && this.fade < 1 ? mix(this.from, t, this.fade) : t;
    this.apply();
  }

  update(dt: number) {
    this.elapsed += dt;
    if (this.mode === "auto") this.hour = hourAt(this.startHour, this.elapsed);
    const u = this.sky.material.uniforms;
    u.time.value += dt;
    // lightning, only in a storm (and never for reduced motion), brightest at night
    this.flash = this.weather.bolts > 0.01 ? lightning(this.elapsed, this.current.stars > 0.5, !!this.reduce) * this.weather.bolts : 0;
    u.flash.value = this.flash * (0.4 + 0.6 * this.current.stars);
    this.hemi.intensity = this.current.hemi + this.flash * 1.2;
    if (this.fade < 1) this.fade = Math.min(1, this.fade + dt);
    if (this.pinFade < 1) this.pinFade = Math.min(1, this.pinFade + dt / 6);
    // the day and the weather move slowly: the light follows them ten times a second (five on a phone), and at once
    // while a change is fading in
    this.since += dt;
    if (this.fade < 1 || this.pinFade < 1 || this.since >= (coarse ? 0.2 : 0.1)) {
      this.since = 0;
      this.refresh();
    }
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

  private placeSun() {
    const sh = sunShadow(this.current, this.mid);
    this.sun.position.set(...sh.position);
    this.sun.target.position.set(...sh.target);
    this.sun.target.updateMatrixWorld();
    groundUniforms.shadeCentre.value.set(...this.mid);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -sh.half;
    cam.right = cam.top = sh.half;
    cam.near = 0.5;
    cam.far = sh.far;
    cam.updateProjectionMatrix();
  }

  private apply() {
    const p = this.current;
    const u = this.sky.material.uniforms;
    u.top.value.set(p.skyTop);
    u.horizon.value.set(p.skyHorizon);
    u.sunColor.value.set(p.sunColor);
    const w = this.weather;
    // the cloud: grey by day, warm at dusk, near black at night
    u.cloud.value.set(p.skyHorizon).lerp(new THREE.Color("#9aa1a9"), 0.5).multiplyScalar((0.55 + 0.45 * Math.min(1, p.hemi / 0.5)) * (1 - 0.8 * p.stars) * (1 - 0.35 * w.cover));
    u.cover.value = w.cover;
    // on Auto the discs sit where the sun and the moon really are; a pinned light shows its own sun (or moon)
    if (this.mode === "auto") {
      const s = this.state();
      (u.sunDir.value as THREE.Vector3).set(...sunAt(this.hour, this.date));
      (u.moonDir.value as THREE.Vector3).set(...s.moon);
      u.phase.value = s.phase;
    } else {
      const toward = new THREE.Vector3(...p.sunDir).normalize();
      (u.sunDir.value as THREE.Vector3).copy(p.stars > 0.5 ? new THREE.Vector3(0, -1, 0) : toward);
      (u.moonDir.value as THREE.Vector3).copy(p.stars > 0.5 ? toward : new THREE.Vector3(0, -1, 0));
      u.phase.value = 0.5;
    }
    u.glow.value = (p.sun / 2) * (1 - p.stars) * (1 - w.cover * 0.7);
    u.night.value = p.stars;
    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sun;
    // a cloudy sky softens the shadows
    this.sun.shadow.radius = 3 + 7 * w.cover;
    this.placeSun();
    // the shadow map is drawn again only once the sun has moved enough to show (a tenth of a degree)
    const dir = new THREE.Vector3(...p.sunDir).normalize();
    if (dir.angleTo(this.lastSun) > 0.0017 || this.lastSun.lengthSq() === 0) {
      this.lastSun.copy(dir);
      this.renderer.shadowMap.needsUpdate = true;
    }
    // and the trees' painted shadows out on the open ground (they redraw only once it has moved two degrees)
    paintGroundShade(p.sunDir);
    // and the night on it: the moon's faint fill, the lamps' pools
    groundNight(p);
    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = p.hemi;
    this.renderer.toneMappingExposure = p.exposure;
    this.patches.forEach((x) => this.placePatch(x));
    this.listeners.forEach((fn) => fn(p));
  }
}

/** Seconds in one day of the cycle, for the light button's label. */
export const DAY_LENGTH = DAY_SECONDS;
