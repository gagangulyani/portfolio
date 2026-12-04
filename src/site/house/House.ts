import * as THREE from "three";
import { LightPool } from "./lightpool";
import { loadFraction } from "../boot";
import { houseAssets, surface, uvTimes } from "./assets";
import { buildFacade } from "./rooms/facade";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CSS3DObject, CSS3DRenderer } from "three/examples/jsm/renderers/CSS3DRenderer.js";
import { isPlaying, secondsSinceKick } from "@/lib/beat";
import { buildHouse, entry, spots, stairs, type Action, type Hot, type LightDef, type LiveScreen, type Room, type RoomId, type Spot, type Ctx } from "./rooms";
import { photoOwner, photos, tickPhotos, type PhotoOwner, type V3 } from "./kit";
import { EYE, STAIRS, UP, floorAt, inRect, roomAt, safeStart, standsIn } from "./plan";
import { inHouse, spineRoute, type P3 } from "./outdoor";
import { roomsShown, Sharpness, doorGoal, fovFor, phoneSpot, reducedJump, stopAt } from "./view";
import { Daylight, castsShadow, dimEnvironment, lampLevel, outdoorEnv, type LightMode, type Preset, type SkyState } from "./daylight";
import { WEATHER_KEY, readWeather, type WeatherMode } from "./sky/weather";
import { buildOutside } from "./rooms/outside";
import { buildCalm, gusts, type Side } from "./rooms/calm";
import { buildMountains } from "./rooms/mountains";
import { buildRiver } from "./rooms/river";
import { buildGrounds } from "./rooms/grounds";
import { groundUniforms } from "./ground";
import { buildStoa } from "./rooms/stoa";
import { buildRain } from "./rooms/rain";
import { buildAir } from "./rooms/air";
import { waterLook } from "./water";
import { buildRays } from "./rooms/rays";
import { mergeStatic } from "./bake";
import { GuideTrail, walkPace } from "./guide";
import { DepthOfField, dofGoal, dofStep } from "./dof";
import { RUN, holdStep, inReach, mouseLook, stickLook, verbFor, type Hold } from "../controls";

/** Seen from the porch, the hall or a window you can stand at: loaded before the house shows. */
const ALWAYS = ["outside", "skin", "hall", "landing", "living", "work"];
/** Behind doors: loaded after the house shows, and their doors open once they are in. */
export const GATED: RoomId[] = ["studio", "mosh", "contact"];
const DOOR_NAME: Partial<Record<RoomId, string>> = { studio: "studio", mosh: "rooftop", contact: "garden room" };

// A walkable house. You move between "spots" (tour stops), tap the floor to walk, drag to look,
// or use WASD / arrow keys (on a computer a click takes the mouse for game-style look, Esc gives it back). Paths between rooms go through doors and up the stairs.

const SPEED = 2.6;

type Callbacks = {
  onHover: (h: { label: string; blurb: string } | null, x: number, y: number) => void;
  onSpot: (s: Spot | null) => void;
  /** a thing was used; `direct` when by E, Enter, a click while the mouse is taken or a phone's prompt: go straight there */
  onAction: (a: Action, label: string, blurb: string, direct: boolean) => void;
  onTour: (on: boolean) => void;
  onRoom: (id: RoomId) => void;
  /** The browser dropped the 3D context; the loop has stopped. */
  onLost: () => void;
  /** the 3D context came back after being lost, and the view runs again */
  onRestored?: () => void;
  /** a door is waiting for its room to load ("Opening the studio…"), or null when none is */
  onLoading?: (text: string | null) => void;
  /** what the dot in the middle is on, within reach: something to use ("Open", "Studio"), or null */
  onAim?: (a: { verb: string; label: string; action: Action } | null) => void;
  /** walking you to a room you picked ("The Stoa"), or null once there or once you take over */
  onHeading?: (title: string | null) => void;
  /** the mouse was taken (game-style look) or given back (Esc) */
  onLock?: (locked: boolean) => void;
  /** holding E (or the phone's action button) to open: how full the ring is, 0..1 */
  onHold?: (progress: number) => void;
};

/** Seconds the tour waits at each stop. */
const DWELL = 7;
export type View = { pos: V3; yaw: number; pitch: number; room: RoomId };

export const LIGHT_KEY = "house-light";
/** The weather the visitor picked (or ?weather= for checks), else the loop. */
export function readWeatherMode(): WeatherMode {
  try {
    return readWeather(new URLSearchParams(window.location.search).get("weather") ?? localStorage.getItem(WEATHER_KEY));
  } catch {
    return "auto";
  }
}

/** The light the visitor picked (or ?light= for checks), else the clock. */
export function readLightMode(): LightMode {
  try {
    const v = new URLSearchParams(window.location.search).get("light") ?? localStorage.getItem(LIGHT_KEY);
    return v === "morning" || v === "golden" || v === "night" ? v : "auto";
  } catch {
    return "auto";
  }
}

/** What a material looks like: two that match draw the same. With `full`, also what presets may change. */
function look(m: THREE.Material, full: boolean) {
  const x = m as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
  const parts: unknown[] = [m.type, x.color?.getHexString(), x.emissive?.getHexString(), x.emissiveIntensity, x.roughness, x.metalness];
  parts.push(x.map?.uuid, m.side, m.opacity, m.toneMapped, x.flatShading, m.vertexColors, x.fog, m.depthWrite, m.blending);
  // a real surface gets its maps after this runs: tell surfaces apart by what they will be (texture and tiling)
  parts.push(m.userData.surface, x.alphaMap?.uuid, m.alphaTest);
  if (full) parts.push(m.visible, x.map?.offset.x, x.map?.offset.y);
  return parts.join("|");
}

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class House {
  private renderer: THREE.WebGLRenderer;
  // a live web page on the workroom monitor: an iframe in a CSS 3D layer behind the canvas
  private css = new CSS3DRenderer();
  private cssScene = new THREE.Scene();
  private live: (LiveScreen & { frame: HTMLIFrameElement; loaded: boolean }) | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
  private sharp = new Sharpness(window.devicePixelRatio || 1);
  private rooms: Room[];
  private hots: Hot[] = [];
  private hitTargets: THREE.Object3D[] = [];
  private ray = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private raf = 0;
  /** Resolves once every material is compiled and the ground floor's photos are up (or after 6 s at most). */
  ready: Promise<void>;
  private isReady = false;
  /** the rooms whose files the house waits for before it shows, and whether its shaders are compiled yet */
  private firstRooms: string[] = [];
  private compiled = false;
  private shadowKey = "";
  private rays: ReturnType<typeof buildRays>;
  private running = false;
  private lost = false;
  private photoOwner: PhotoOwner;
  private visible = true;
  private onScreen = true;
  private cleanups: (() => void)[] = [];
  private reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // view
  private pos = new THREE.Vector3(...entry);
  private yaw = 0;
  private pitch = 0;
  private path: { to: THREE.Vector3; yaw?: number; pitch?: number }[] = [];
  private arriveSpot: Spot | null = null;
  /** the room you are being walked to, and the dots on the floor showing the way */
  private heading: string | null = null;
  private guide = new GuideTrail();
  private turnGoal: { yaw: number; pitch: number } | null = null;
  private keys = new Set<string>();
  /** On-screen stick for touch: x steps sideways, y walks (-1 forward). Looking is a drag on the house. */
  private stick = { x: 0, y: 0 };
  /** On-screen look stick for touch, each axis -1..1 (y down): turns the view at a steady rate while held. */
  private look = { x: 0, y: 0 };
  /** Shift held: run */
  private run = false;
  /** the mouse is taken: it looks, and a click uses what the dot in the middle is on */
  private locked = false;
  /** taken without the browser's pointer lock (it refused): the cursor hidden over the house, Esc gives it back */
  private soft = false;
  private wantLock = false;
  /** what the dot is on, checked ten times a second rather than every frame */
  private aim: Hot | null = null;
  private aimWait = 0;
  private doors: { pivot: THREE.Object3D; open: number; a: number; at: THREE.Vector3[]; room: RoomId; name: string }[] = [];
  /** rooms you may enter: everything not behind a door, plus gated rooms once loaded and compiled */
  /** reduced motion: a tour cut waiting at a loading room's door for the room */
  private cutTo: THREE.Vector3 | null = null;
  /** a gated room's outside windows, curtained, drawn while the room itself is not */
  private blinds = new Map<RoomId, THREE.Group>();
  private entered = new Set<RoomId>(["hall", "living", "work", "landing", "stoa"]);
  private loadingSaid: string | null = null;
  private room: RoomId = "hall";

  // tour
  private touring = false;
  private tourIndex = -1;
  /** The stop you were last sent to, and where that put you (a step back from it on a phone). */
  private sent: { i: number; at: V3 } | null = null;
  private dwell = 0;

  // pointer
  private drag: { id: number; x: number; y: number; lx: number; ly: number; moved: boolean } | null = null;
  private hoverAt: { x: number; y: number } | null = null;
  private hovered: Hot | null = null;

  constructor(private host: HTMLElement, private cb: Callbacks, start?: View) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    r.setPixelRatio(this.sharp.ratio);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    const cssEl = this.css.domElement;
    cssEl.style.cssText = "position:absolute;inset:0;pointer-events:none;display:none";
    host.appendChild(cssEl);
    r.domElement.style.position = "relative";
    host.appendChild(r.domElement);
    this.renderer = r;
    // every photo made while the house builds is this house's: uploaded to its GPU, faded up by its loop
    this.photoOwner = photoOwner((t) => r.initTexture(t), window.matchMedia?.("(pointer: coarse)").matches ? 1024 : 2048);
    photos.owner = this.photoOwner;
    // if the browser drops the 3D context (GPU reset, too many tabs), stop and say so, and come back by ourselves
    // when it gives the context back: three.js remakes its state and uploads meshes and pictures again as they are
    // next drawn; the room light made on the GPU is made again here
    r.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
      this.updateRunning();
      this.cb.onLost();
    });
    r.domElement.addEventListener("webglcontextrestored", () => {
      this.makeEnvironment();
      this.lost = false;
      this.updateRunning();
      this.cb.onRestored?.();
    });
    // dev only: lets browser checks place the camera and switch the light
    if (import.meta.env.DEV) (window as unknown as { __house?: House }).__house = this;

    this.makeEnvironment();
    // outside light: sky, sun or moon, sky light, window patches; follows the visitor's clock unless they pick one
    // the visitor's saved choice (or ?light= for checks) applies at once, with no fade
    this.lightMode = readLightMode();
    this.daylight = new Daylight(this.scene, r, this.lightMode, readWeatherMode());
    const assets = houseAssets();
    // what you see from the start, plus the room you start in: these files download while the house is built
    const startRoom = start ? roomAt(...safeStart(start.pos, spots[0].pos)) : "hall";
    const first = [...ALWAYS, ...(GATED.includes(startRoom) ? [startRoom] : [])];
    this.firstRooms = first;
    assets.start(first);
    const outside = assets.scope("outside", () => buildOutside());
    this.scene.add(outside.group);
    this.daylight.onChange((p) => outside.onPreset(p));
    this.stars = outside.stars;
    // outside: the meadow and the lake, the mountains, the river, the grounds and their lights, the trail and the Stoa
    const ctx: Ctx = { hots: this.hots, windows: [] };
    const phone = window.matchMedia?.("(pointer: coarse)").matches;
    // a computer's water shows the scene in a half-size mirror; a phone's shows the sky's colours only
    const mirror = phone ? null : { width: 1024, height: 576 };
    const look = this.water;
    const grounds = assets.scope("outside", () => buildGrounds());
    const stoa = assets.scope("outside", () => buildStoa(ctx));
    this.river = assets.scope("outside", () => buildRiver(look, this.reduce, mirror));
    this.sides = assets.scope("outside", () => [buildCalm(this.reduce, look, mirror), buildMountains(), this.river, grounds, stoa]);
    this.outLamps = [...grounds.lights, ...stoa.lights];
    this.stoaGroup = stoa.group;
    this.rain = buildRain(!!phone);
    this.scene.add(this.rain.object);
    this.air = buildAir(!!phone);
    this.scene.add(this.air.object);
    this.scene.add(this.guide.mesh);
    this.daylight.onChange((p) => {
      const u = look;
      this.sunDir.set(...p.sunDir).normalize();
      this.sunColor.set(p.sunColor);
      u.sunDir.value.set(...p.sunDir).normalize();
      u.sunColor.value.set(p.sunColor);
      u.sunK.value = Math.min(1.4, p.sun / 2.6);
      u.skyTop.value.set(p.skyTop);
      u.skyHorizon.value.set(p.skyHorizon);
      u.light.value = Math.min(1.2, 0.25 + p.hemi * 0.9 + p.sun * Math.max(0, p.sunDir[1]) * 0.25);
      this.rain.tint(new THREE.Color(p.skyHorizon).lerp(new THREE.Color("#c9d1da"), 0.5));
      // rain and cloud close the distance in
      const w = this.daylight.weather;
      const fog = this.scene.fog as THREE.Fog | null;
      if (fog) {
        fog.near = 60 - 40 * w.rain;
        fog.far = 520 - 330 * Math.max(w.rain, (w.cover - 0.6) * 0.8);
      }
    });
    // the outside of the house: never culled with a room, so the house is whole from everywhere
    const facade = assets.scope("skin", () => buildFacade(GATED));
    this.scene.add(facade.group);
    // kept out of the bake: each shows only while its room is not drawn
    facade.blinds.forEach((b) => this.scene.add(b));
    this.blinds = facade.blinds;
    this.daylight.onChange((p) => facade.onPreset(p));
    // haze in the horizon colour: the valley and the far mountains fade and feel quiet; rooms are all closer than 30 m
    this.scene.fog = new THREE.Fog("#000", 60, 520);
    this.daylight.onChange((p) => (this.scene.fog as THREE.Fog).color.set(p.skyHorizon));
    this.sides.forEach((side) => {
      this.scene.add(side.group);
      this.daylight.onChange((p) => side.onPreset(p));
    });

    this.rooms = buildHouse(ctx);
    photos.owner = photos.plain;
    ctx.windows.forEach((w) => this.daylight.addWindow(w));
    // sun rays through the same windows, aimed at the same floor patches
    const rays = buildRays(ctx.windows, this.reduce);
    this.scene.add(rays.group);
    this.daylight.onChange((p) => rays.onPreset(p));
    this.rays = rays;
    this.rooms.forEach((room) => room.onPreset && this.daylight.onChange((p) => room.onPreset!(p)));
    if (ctx.live) this.mountLive(ctx.live);
    // A fixed pool of lights, moved to wherever you are. Keeping the count constant avoids shader recompiles,
    // and lighting only nearby rooms keeps phones fast.
    for (let i = 0; i < 5; i++) {
      const pl = new THREE.PointLight("#fff", 0, 1, 1.4);
      this.pool.push(pl);
      this.scene.add(pl);
    }
    this.rooms.forEach((room) => {
      this.scene.add(room.group);
      // doorways stay with the hall (always drawn), so a shut door is still there when its room is culled
      if (room.group !== this.rooms[0].group)
        room.group.children.filter((c) => c.userData.doorway).forEach((c) => this.rooms[0].group.add(c));
      if (room.door?.pivot) {
        const d = room.door;
        this.doors.push({ pivot: d.pivot!, open: d.open ?? 1.75, a: 0, at: [d.inside, d.outside, ...(d.near ?? [])].map((p) => new THREE.Vector3(...p)), room: room.id, name: DOOR_NAME[room.id] ?? room.name });
      }
    });
    // porch outside the front door
    // the porch: terracotta tiles, as on a North Indian verandah (the photo is dark: lifted to fired clay's colour)
    const porch = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(6, 6), 6, 6), assets.scope("outside", () => surface("terracotta", { color: new THREE.Color(3.3, 3.1, 3), tile: 1.2, roughness: 0.9 })));
    porch.rotation.x = -Math.PI / 2;
    porch.position.set(0, -0.01, 6);
    this.scene.add(porch);
    this.porch = { pos: [0, 2.9, 4.4], color: "#ffcf94", intensity: 6, distance: 7, outside: true };

    this.hots.forEach((h, i) => h.obj.traverse((o) => (o.userData.hot = i)));
    this.bake([...this.rooms.map((r) => r.group), ...this.sides.map((s) => s.group), outside.group, facade.group], ctx.live?.hole);
    this.scene.traverse((o) => {
      if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine) o.raycast = () => {};
    });
    this.shadowFlags();
    // outdoors the light is the sun and the sky; models arrive later, so again once their files are in
    const outdoors = [outside.group, facade.group, ...this.sides.map((s) => s.group), porch];
    // the environment light outdoors follows the sky: kept by day, all but gone at night
    // (three ignores a material's envMapIntensity when the light comes from scene.environment, using the scene's
    // own intensity for all; so each outdoor material takes the map itself, and its own intensity with it)
    const envMap = this.scene.environment;
    let envK = this.scene.environmentIntensity * outdoorEnv(this.daylight.current);
    const outMats = new Set<THREE.MeshStandardMaterial>();
    const dim = () => {
      outdoors.forEach((g) => dimEnvironment(g, envK, outMats));
      outMats.forEach((m) => {
        if (m.envMap) return;
        m.envMap = envMap;
        m.needsUpdate = true;
      });
    };
    dim();
    this.daylight.onChange((p) => {
      envK = this.scene.environmentIntensity * outdoorEnv(p);
      outMats.forEach((m) => (m.envMapIntensity = envK));
    });
    void Promise.all([assets.ready("outside"), assets.ready("skin")]).then(dim);
    // the house's outside walls stop the dot from reaching through them; the Stoa and the marker take taps
    this.hitTargets = [...this.rooms.map((r) => r.group), facade.group, this.stoaGroup];
    // what the water's mirror shows (layer 1): the house's outside, the trees, and the lights
    [facade.group, outside.group].forEach((g) => g.traverse((o) => o.layers.enable(1)));
    this.pool.forEach((l) => l.layers.enable(1));
    this.scene.traverse((o) => {
      const ref = o as THREE.Mesh & { isReflector?: boolean; getReflectionCamera?: (c: THREE.Camera) => THREE.Camera };
      if (ref.isReflector && ref.getReflectionCamera) ref.getReflectionCamera(this.camera).layers.set(1);
    });

    // photos are uploaded the moment they decode; phones keep them smaller
    const { shown: groundFloor, rest: morePhotos } = this.queuePhotos();
    // compile every material now, behind the fade-in, so no room (and no light preset) stutters the first time
    // you see it: everything is shown for the pass, including what the starting light hides (stars, rays)
    // Models and textures first (a material that gets its maps later needs a different shader), for what you can
    // see from the start, plus the room you start in. The rooms behind doors follow once the house is showing.
    const later = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
    const arrived = Promise.race([Promise.all(first.map((id) => assets.ready(id))), later(20000)]);
    const compiled = arrived
      .then(() => {
        const restore = this.showAll();
        const p = r.compileAsync(this.scene, this.camera).catch(() => {});
        restore();
        return p;
      })
      .then(() => this.warm())
      .then(() => {
        this.compiled = true;
      });
    this.ready = Promise.all([compiled, Promise.race([groundFloor, later(6000)])]).then(() => {
      this.isReady = true;
      morePhotos();
      this.renderer.shadowMap.needsUpdate = true;
      if (GATED.includes(startRoom)) this.entered.add(startRoom);
      // capped, so a fetch that stalls on a bad network cannot keep a door shut for good
      GATED.forEach((id) => assets.ready(id, 60000).then(() => this.prepareRoom(id)));
      // the rooms behind doors, nearest first
      const near = (id: RoomId) => new THREE.Vector3(...spots.find((s) => s.room === id)!.pos).distanceTo(this.pos);
      assets.start([...GATED].sort((x, y) => near(x) - near(y)));
    });

    this.camera.rotation.order = "YXZ";
    if (start) {
      // coming back from a page: stand where the visitor left
      // (a view saved before the layout changed may now be inside a wall: start in the hall then)
      const at = safeStart(start.pos, spots[0].pos);
      const kept = at === start.pos;
      this.pos.set(...at);
      this.yaw = kept ? start.yaw : spots[0].yaw;
      this.pitch = kept ? start.pitch : spots[0].pitch;
    } else if (this.reduce) {
      const s = spots[0];
      this.pos.set(...s.pos);
      this.yaw = s.yaw;
      this.pitch = s.pitch;
      this.arrive(s);
    } else {
      this.yaw = 0;
      this.pitch = 0.02;
      const s = spots[0];
      this.path = [{ to: new THREE.Vector3(0, EYE, 4.2) }, { to: new THREE.Vector3(0, EYE, 2.6) }, { to: new THREE.Vector3(...s.pos), yaw: s.yaw, pitch: s.pitch }];
      this.arriveSpot = s;
      this.introWait = 0.9;
    }

    this.bindInput();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => {
      this.onScreen = e.isIntersecting;
      this.updateRunning();
    });
    io.observe(host);
    const vis = () => {
      this.visible = document.visibilityState === "visible";
      this.updateRunning();
    };
    document.addEventListener("visibilitychange", vis);
    this.cleanups.push(() => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
    });
    this.resize();
    this.updateRunning();
  }

  private introWait = 0;
  private size = { w: 1, h: 1 };
  // depth of field while you pay attention to something (computers only: it is a second pass over the picture)
  private dof = window.matchMedia?.("(pointer: coarse)").matches ? null : new DepthOfField();
  private dofLevel = 0;
  private focus = 3;
  private focusGoal = 3;
  private still = 0;
  private atSpot = false;
  // light shafts toward a low sun (computers only, with the depth of field's pass)
  private sunDir = new THREE.Vector3(0, 1, 0);
  private sunColor = new THREE.Color();
  private sunUv = new THREE.Vector2();
  private raysLevel = 0;
  private sunSeen = new THREE.Vector3();
  private pool: THREE.PointLight[] = [];
  // which lamp each light in the pool shows, fading as lamps come and go
  private lamps = new LightPool<LightDef>(5, 0.45);
  private daylight: Daylight;
  private lightMode: LightMode = "auto";
  private sides: Side[] = [];
  private river!: ReturnType<typeof buildRiver>;
  private rain!: ReturnType<typeof buildRain>;
  private air!: ReturnType<typeof buildAir>;
  // how wet the ground is: rain wets it over half a minute, it dries over a few
  private wet = 0;
  private water = waterLook();
  private outLamps: LightDef[] = [];
  private stoaGroup!: THREE.Object3D;
  private stars: THREE.Object3D | null = null;
  /** holding E or the phone's action button */
  private holding = false;
  private hold: Hold = { progress: 0, fired: false };
  private holdOn: Hot | null = null;
  private porch: LightDef;
  private litKey = "";

  /** Show only the rooms you can see, and give the light pool to the nearest lamps. */
  private mountLive(l: LiveScreen) {
    const PX = 1280; // the page lays out at desktop width, then is scaled down onto the screen
    const frame = document.createElement("iframe");
    frame.title = "MoshGrid website";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = `width:${PX}px;height:${Math.round((PX * l.h) / l.w)}px;border:0;background:#000`;
    const obj = new CSS3DObject(frame);
    l.hole.updateWorldMatrix(true, false);
    l.hole.matrixWorld.decompose(obj.position, obj.quaternion, obj.scale);
    obj.scale.multiplyScalar(l.w / PX);
    this.cssScene.add(obj);
    const live = { ...l, frame, loaded: false };
    frame.addEventListener("load", () => (live.loaded = true));
    this.live = live;
  }

  /** Show the live page only in its room, once it has loaded; load it the first time you walk in. */
  private updateLive() {
    const l = this.live;
    if (!l) return;
    const here = this.room === "work";
    if (here && !l.frame.src) l.frame.src = l.url;
    // the layer sits behind the opaque canvas, so it can render while loading; the hole reveals it once loaded
    l.hole.visible = here && l.loaded;
    this.css.domElement.style.display = here ? "" : "none";
    if (here) this.css.render(this.cssScene, this.camera);
  }

  private cull() {
    const open = this.rooms.filter((r, i) => {
      const d = r.door?.pivot && this.doors.find((x) => x.pivot === r.door!.pivot);
      return d && d.a > 0.01 && i > 0;
    });
    const show = roomsShown(this.room, this.pos.y - EYE < 1.6, open.map((r) => r.id));
    this.rooms.forEach((r) => (r.group.visible = show.has(r.id)));
    this.blinds.forEach((b, id) => (b.visible = !show.has(id)));
    // the sun's shadow map is drawn only when something changes: a hidden room casts nothing, so redraw it
    const shown = [...show].sort().join();
    if (shown !== this.shadowKey) {
      this.shadowKey = shown;
      this.renderer.shadowMap.needsUpdate = true;
    }
    const key = [...show].sort().join() + Math.round(this.pos.x) + "," + Math.round(this.pos.z) + "," + Math.round(this.pos.y);
    if (key === this.litKey) return;
    this.litKey = key;
    const cands: LightDef[] = [this.porch, ...this.outLamps];
    this.rooms.forEach((r) => r.group.visible && cands.push(...r.lights));
    const here = this.pos;
    const w = (l: LightDef) => {
      const d = Math.hypot(l.pos[0] - here.x, l.pos[1] - here.y, l.pos[2] - here.z);
      const same = roomAt(l.pos[0], l.pos[1] + EYE - 1, l.pos[2]) === this.room;
      // the porch light washes the whole front of the house: from the garden it counts for more than a bollard
      return d - (same ? 6 : 0) - (l === this.porch ? 6 : 0);
    };
    cands.sort((a, b) => w(a) - w(b));
    this.lamps.want(cands);
  }

  /** Put each slot's lamp in its light, at its fading strength (all at once before the house shows, or with reduced motion). */
  private lightLamps(dt: number) {
    if (this.reduce || !this.isReady) this.lamps.settle();
    const p = this.daylight.current;
    this.lamps.step(dt).forEach((s, i) => {
      const pl = this.pool[i];
      const l = s.id;
      if (!l) return void (pl.intensity = 0);
      pl.position.set(...l.pos);
      pl.color.set(l.color);
      pl.distance = l.distance;
      pl.intensity = l.intensity * lampLevel(l, p) * s.level;
    });
  }

  /**
   * Merge everything that never moves into one mesh per material, room by room. What moves is found by running
   * every room's animation at several moments (with the beat on) and every light preset, and seeing which meshes
   * moved, blinked or swapped material. Those, plus tappable things, doors and the live screen, stay as they are.
   */
  private bake(roots: THREE.Object3D[], live?: THREE.Object3D) {
    const moved = new Set<THREE.Object3D>();
    const changed = new Set<THREE.Material>();
    const state = (o: THREE.Object3D, root: THREE.Object3D) => {
      let shown = "";
      for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) shown += p.visible ? 1 : 0;
      return o.matrixWorld.elements.map((e) => e.toFixed(4)).join() + shown + ((o as THREE.Mesh).material as THREE.Material).uuid;
    };
    const snap = () => {
      const m = new Map<THREE.Object3D, string>();
      const mats = new Map<THREE.Material, string>();
      roots.forEach((r) => {
        r.updateMatrixWorld(true);
        r.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          m.set(o, state(o, r));
          if (!Array.isArray(mesh.material)) mats.set(mesh.material, look(mesh.material, true));
        });
      });
      return { m, mats };
    };
    const base = snap();
    const check = () => {
      const now = snap();
      now.m.forEach((v, o) => v !== base.m.get(o) && moved.add(o));
      now.mats.forEach((v, mt) => v !== base.mats.get(mt) && changed.add(mt));
    };
    for (const t of [0.7, 4.3, 13.9, 37.1, 121.3, 240.9]) {
      this.rooms.forEach((r) => r.update?.(t, 0.1, 1));
      this.sides.forEach((side) => side.update(t, 0.1));
      check();
    }
    const was = { light: this.daylight.lightMode, weather: this.daylight.weatherChoice };
    (["morning", "golden", "night"] as const).forEach((n) =>
      (["clear", "storm"] as const).forEach((w) => {
        this.daylight.preview(n, w);
        check();
      }),
    );
    this.daylight.preview(was.light, was.weather);
    // look-alike materials share a draw call, unless something recolours them or a photo is still on its way
    const key = (mt: THREE.Material) => (changed.has(mt) || mt.userData.lazy ? mt.uuid : look(mt, false));

    // inside each tappable thing first: its still parts merge, and stay tappable through their parent
    this.hots.forEach((h, i) =>
      mergeStatic(h.obj, (o) => moved.has(o) || this.hotOf(o) !== this.hots[i] || o === h.obj, key),
    );
    this.hots.forEach((h, i) => h.obj.traverse((o) => (o.userData.hot = o.userData.hot ?? i)));
    const fixed = new Set<THREE.Object3D>(moved);
    const hold = (o?: THREE.Object3D) => o?.traverse((x) => fixed.add(x));
    this.hots.forEach((h) => hold(h.obj));
    this.doors.forEach((d) => hold(d.pivot));
    hold(live);
    // what moves on its own (a gate's leaves) or draws itself (water with a mirror)
    roots.forEach((r) => r.traverse((o) => o.userData.keep && hold(o)));
    roots.forEach((r) => mergeStatic(r, (o) => fixed.has(o), key));
  }

  // ---------- public ----------
  /** Pick the outside light: "auto" lets the day pass (six minutes a day); the others hold it. */
  setLightMode(mode: LightMode) {
    this.lightMode = mode;
    this.daylight.setMode(mode);
  }
  /** Pick the weather: "auto" runs its loop, a minute a step; the others hold it. */
  setWeather(mode: WeatherMode) {
    this.daylight.setWeather(mode);
  }
  /** The hour, the weather and the moon now (for the bar's buttons). */
  sky(): SkyState {
    return this.daylight.state();
  }
  /** Where the visitor stands and looks, to come back to later. */
  view(): View {
    return { pos: [this.pos.x, this.pos.y, this.pos.z], yaw: this.yaw, pitch: this.pitch, room: this.room };
  }

  goSpot(id: string) {
    const s = spots.find((x) => x.id === id);
    if (!s) return;
    // tall phones: stand a step back so the room fits, if the floor behind allows it
    const feet = s.pos[1] - EYE > 1.6 ? UP : 0;
    const a = this.camera.aspect;
    const pos = phoneSpot(s.pos, s.yaw, a, standsIn(s.room, feet));
    this.routeTo(new THREE.Vector3(...pos), s.yaw, s.pitch);
    this.arriveSpot = s;
    this.sent = { i: spots.indexOf(s), at: pos };
    this.heading = s.title;
    this.cb.onHeading?.(s.title);
  }

  startTour() {
    this.touring = true;
    this.cb.onTour(true);
    this.tourIndex = this.here();
    this.tourNext();
  }

  stopTour() {
    if (!this.touring) return;
    this.touring = false;
    this.cb.onTour(false);
  }

  step(dir: 1 | -1) {
    const here = this.here();
    const base = here >= 0 ? here : this.tourIndex;
    const i = (base + dir + spots.length) % spots.length;
    this.tourIndex = i;
    this.goSpot(spots[i].id);
  }

  private here() {
    return stopAt([this.pos.x, this.pos.y, this.pos.z], spots.map((s) => s.pos), this.sent);
  }

  /** Share of the tour's wait left at this stop: 1 while walking or just arrived, 0 when it moves on. */
  tourLeft() {
    if (!this.touring) return 0;
    if (this.path.length || this.arriveSpot) return 1;
    return Math.max(0, this.dwell / DWELL);
  }

  private tourNext() {
    this.tourIndex = (this.tourIndex + 1) % spots.length;
    this.goSpot(spots[this.tourIndex].id);
  }

  // ---------- movement ----------
  /** The way between two points inside the house: through doors and up or down the stairs (the end not included). */
  private indoorWay(start: THREE.Vector3, target: THREE.Vector3) {
    const from = roomAt(start.x, start.y, start.z);
    const to = roomAt(target.x, target.y, target.z);
    const byId = (id: RoomId) => this.rooms.find((r) => r.id === id)!;
    const v = (p: V3) => new THREE.Vector3(...p);
    const pts: THREE.Vector3[] = [];
    const isHall = (id: RoomId) => id === "hall" || id === "landing" || id === "stoa";
    const fromUp = start.y - EYE > 1.6;
    const toUp = target.y - EYE > 1.6;
    if (from !== to) {
      if (!isHall(from)) {
        const d = byId(from).door!;
        pts.push(v(d.inside), v(d.outside));
      }
      if (fromUp !== toUp) {
        if (toUp) pts.push(v(stairs.bottom), v(stairs.top));
        else pts.push(v(stairs.top), v(stairs.bottom));
      }
      if (toUp && (to === "studio" || to === "landing")) pts.push(v(stairs.landing));
      if (!isHall(to)) {
        const d = byId(to).door!;
        pts.push(v(d.outside), v(d.inside));
      }
    }
    return pts;
  }

  /**
   * Walk to a point, going through doors and up or down the stairs as needed; outside, round the house by the
   * paths, through the gates, across the river and up the trail.
   */
  private routeTo(target: THREE.Vector3, yaw?: number, pitch?: number) {
    this.cb.onSpot(null);
    this.arriveSpot = null;
    const to = roomAt(target.x, target.y, target.z);
    const isHall = (id: RoomId) => id === "hall" || id === "landing" || id === "stoa";
    const byId = (id: RoomId) => this.rooms.find((r) => r.id === id)!;
    const outFrom = !inHouse(this.pos.x, this.pos.z), outTo = !inHouse(target.x, target.z);
    const feet = (p: THREE.Vector3): P3 => [p.x, p.y - EYE, p.z];
    const eye = (p: P3) => new THREE.Vector3(p[0], p[1] + EYE, p[2]);
    // the front door, inside and out; and the back door, out of the garden room onto the deck
    const hallSide = new THREE.Vector3(0, EYE, 2.2), porch: P3 = [0, 0, 4.4];
    const backSide = new THREE.Vector3(0, EYE, -8.2), deck: P3 = [0, 0, -9.9];
    // across the garden room clear of the tall plant by its door
    const pastPlant = new THREE.Vector3(-0.5, EYE, -6.3);
    let pts: THREE.Vector3[];
    if (!outFrom && !outTo) pts = this.indoorWay(this.pos, target);
    else if (outFrom && outTo) pts = spineRoute(feet(this.pos), feet(target)).slice(1, -1).map(eye);
    else {
      // whichever door makes the shorter walk; the back one only once the garden room is in
      const inside = outFrom ? target : this.pos, outside = feet(outFrom ? this.pos : target);
      const way = (door: THREE.Vector3, step: P3) => {
        const indoor = [...this.indoorWay(inside, door), door];
        const outdoor = spineRoute(step, outside).map(eye);
        return [...indoor, ...outdoor].reduce((d, p, i, all) => (i ? d + p.distanceTo(all[i - 1]) : d), inside.distanceTo(indoor[0]));
      };
      const back = this.canEnter(backSide.x, backSide.y, backSide.z) && way(backSide, deck) < way(hallSide, porch);
      const [door, step] = back ? [backSide, deck] : [hallSide, porch];
      const via = back ? [pastPlant] : [];
      if (!outFrom) pts = [...this.indoorWay(this.pos, door), ...via, door, ...spineRoute(step, feet(target)).slice(0, -1).map(eye)];
      else pts = [...spineRoute(feet(this.pos), step).slice(1).map(eye), door, ...via, ...this.indoorWay(door, target)];
    }
    pts.push(target);
    if (this.reduce) {
      const ready = this.canEnter(target.x, target.y, target.z);
      const door = isHall(to) ? undefined : byId(to).door!.outside;
      this.pos.set(...reducedJump(target.toArray(), ready, door));
      if (yaw !== undefined) this.yaw = yaw;
      if (pitch !== undefined) this.pitch = pitch;
      this.path = [];
      // still loading: stand at the door; walk() makes the cut once the room is ready
      this.cutTo = ready ? null : target.clone();
      if (ready) this.afterArrive();
      return;
    }
    this.path = pts.map((p, i) => (i === pts.length - 1 ? { to: p, yaw, pitch } : { to: p }));
  }

  private afterArrive() {
    if (this.arriveSpot) this.arrive(this.arriveSpot);
  }

  private arrive(s: Spot) {
    this.atSpot = true;
    this.cb.onSpot(s);
    this.arriveSpot = null;
    this.dwell = DWELL;
  }

  /** Walking, turning or looking around: the picture is changing, so this is no time to resize it. */
  private moving() {
    return this.path.length > 0 || this.keys.size > 0 || !!this.drag || this.stick.x !== 0 || this.stick.y !== 0 || this.look.x !== 0 || this.look.y !== 0 || !!this.turnGoal;
  }

  private walk(dt: number) {
    if (this.cutTo) {
      if (!this.canEnter(this.cutTo.x, this.cutTo.y, this.cutTo.z)) return;
      this.pos.copy(this.cutTo);
      this.cutTo = null;
      this.afterArrive();
      return;
    }
    if (this.introWait > 0) {
      this.introWait -= dt;
      return;
    }
    const seg = this.path[0];
    // a walk through a door waits at the door until the room behind it is ready
    if (seg && !this.canEnter(seg.to.x, seg.to.y, seg.to.z)) {
      this.yaw += angDiff(this.yaw, Math.atan2(-(seg.to.x - this.pos.x), -(seg.to.z - this.pos.z))) * Math.min(1, dt * 5);
    } else if (seg) {
      const d = seg.to.clone().sub(this.pos);
      const flat = Math.hypot(d.x, d.z);
      const len = d.length();
      // a long way is walked faster, easing back near the end
      let left = len;
      for (let i = 1; i < this.path.length; i++) left += this.path[i].to.distanceTo(this.path[i - 1].to);
      const stepLen = SPEED * walkPace(left) * dt;
      if (flat > 0.25) {
        const heading = Math.atan2(-d.x, -d.z);
        this.yaw += angDiff(this.yaw, heading) * Math.min(1, dt * 5);
        this.pitch += (0 - this.pitch) * Math.min(1, dt * 3);
      }
      if (len <= stepLen) {
        this.pos.copy(seg.to);
        this.path.shift();
        if (!this.path.length) {
          if (seg.yaw !== undefined) this.turnGoal = { yaw: seg.yaw, pitch: seg.pitch ?? 0 };
          this.afterArrive();
        }
      } else this.pos.addScaledVector(d, stepLen / len);
    } else if (this.keys.size || this.stick.x || this.stick.y) {
      const f = (this.keys.has("w") || this.keys.has("arrowup") ? 1 : 0) - (this.keys.has("s") || this.keys.has("arrowdown") ? 1 : 0) - this.stick.y;
      const s = (this.keys.has("d") ? 1 : 0) - (this.keys.has("a") ? 1 : 0) + this.stick.x;
      const turn = (this.keys.has("arrowleft") ? 1 : 0) - (this.keys.has("arrowright") ? 1 : 0);
      this.yaw += turn * dt * 1.8;
      if (f || s) {
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        const v = SPEED * 0.8 * (this.run ? RUN : 1) * dt;
        const nx = this.pos.x + (fx * f - fz * s) * v;
        const nz = this.pos.z + (fz * f + fx * s) * v;
        const feet = this.pos.y - EYE;
        const tryMove = (x: number, z: number) => {
          const fl = floorAt(x, z, feet);
          if (fl === null || !this.canEnter(x, fl + EYE, z)) return false;
          this.pos.set(x, fl + EYE, z);
          return true;
        };
        // slide along walls
        if (!tryMove(nx, nz) && !tryMove(nx, this.pos.z)) tryMove(this.pos.x, nz);
      }
    }
    if (this.look.x || this.look.y) {
      const t = stickLook(this.look.x, this.look.y, dt);
      this.yaw += t.yaw;
      this.pitch = THREE.MathUtils.clamp(this.pitch + t.pitch, -0.9, 0.9);
    }
    if (this.turnGoal) {
      const k = Math.min(1, dt * 3.5);
      this.yaw += angDiff(this.yaw, this.turnGoal.yaw) * k;
      this.pitch += (this.turnGoal.pitch - this.pitch) * k;
      if (Math.abs(angDiff(this.yaw, this.turnGoal.yaw)) < 0.002) this.turnGoal = null;
    }
  }

  // ---------- input ----------
  private bindInput() {
    const el = this.renderer.domElement;
    el.style.touchAction = "none";
    el.tabIndex = 0;
    el.setAttribute("aria-label", "A 3D house. Drag to look around, tap the floor to walk, or use WASD and the arrow keys; E uses what the dot in the middle is on.");
    const down = (e: PointerEvent) => {
      if (this.locked) {
        // the mouse is taken: a click uses what the dot is on, or walks to the floor under it
        if (e.button === 0) this.clickAt(el.clientWidth / 2, el.clientHeight / 2, true);
        return;
      }
      if (this.drag) return; // one finger looks; others (the stick) do their own thing
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (this.locked) {
        const t = mouseLook(e.movementX, e.movementY);
        if (t.yaw || t.pitch) this.userTookOver();
        this.yaw += t.yaw;
        this.pitch = THREE.MathUtils.clamp(this.pitch + t.pitch, -0.9, 0.9);
        return;
      }
      const rect = el.getBoundingClientRect();
      this.hoverAt = e.pointerType === "mouse" ? { x: e.clientX - rect.left, y: e.clientY - rect.top } : null;
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
      if (!d.moved) {
        d.moved = true;
        this.userTookOver();
      }
      const k = e.pointerType === "mouse" ? 0.004 : 0.006;
      // relative to the last move, so it adds to turning from the stick or keys instead of fighting it
      this.yaw += (e.clientX - d.lx) * k;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - d.ly) * k, -0.9, 0.9);
      d.lx = e.clientX;
      d.ly = e.clientY;
      this.turnGoal = null;
      el.style.cursor = "grabbing";
    };
    const up = (e: PointerEvent) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      el.style.cursor = "";
      if (d.moved) return;
      const rect = el.getBoundingClientRect();
      const opened = this.clickAt(e.clientX - rect.left, e.clientY - rect.top);
      // a computer's click also takes the mouse for game-style look, unless it opened something to read or click
      if (e.pointerType === "mouse" && !opened) this.lockMouse();
    };
    const lockChange = () => {
      const real = document.pointerLockElement === el;
      if (real) this.soft = false;
      if (real || !this.soft) this.looking(real);
    };
    // the browser would not lock the pointer: look with the mouse anyway, the cursor hidden, until Esc
    const lockError = () => {
      if (!this.wantLock) return;
      this.wantLock = false;
      this.soft = true;
      this.looking(true);
    };
    const cancel = (e: PointerEvent) => {
      if (this.drag?.id === e.pointerId) this.drag = null;
    };
    const leave = () => {
      this.hoverAt = null;
    };
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!this.onScreen || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === "escape" && this.soft) return this.releaseMouse();
      if (k === "shift") return void (this.run = true);
      // E and Enter press a focused button (the bar's, a card's) unless the mouse is looking; moving always works,
      // even with the focus left on a button just clicked
      // held, not pressed: the ring round the dot fills, and what it is on opens when it is full
      if (k === "e" || k === "enter") {
        if (e.repeat || (t !== el && t !== document.body && !this.locked)) return;
        if (!this.aim) return;
        e.preventDefault();
        this.holding = true;
        return;
      }
      if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) return;
      e.preventDefault();
      if (!this.keys.size) this.userTookOver();
      this.path = [];
      this.keys.add(k);
    };
    const ku = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "e" || k === "enter") this.holding = false;
      if (k === "shift") this.run = false;
      this.keys.delete(k);
    };
    const blur = () => {
      this.keys.clear();
      this.holding = false;
      this.run = false;
      if (this.soft) this.releaseMouse();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("pointerleave", leave);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    document.addEventListener("pointerlockchange", lockChange);
    document.addEventListener("pointerlockerror", lockError);
    this.cleanups.push(() => {
      document.removeEventListener("pointerlockchange", lockChange);
      document.removeEventListener("pointerlockerror", lockError);
      this.releaseMouse();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerleave", leave);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
    });
  }

  /**
   * Draw the whole house once while the canvas is still hidden: every mesh and texture goes to the GPU now,
   * not on the first frame you walk into a room.
   */
  private warm() {
    const restore = this.showAll();
    const culled: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (o.frustumCulled) {
        o.frustumCulled = false;
        culled.push(o);
      }
    });
    this.renderer.render(this.scene, this.camera);
    culled.forEach((o) => (o.frustumCulled = true));
    restore();
  }

  /**
   * Who takes part in the sun's shadow: every lit surface receives it; walls, floors, furniture and models cast it.
   * Flat planes (ground, glass, labels), specks and grass and flowers (castsShadow) do not, so the one shadow
   * pass stays cheap. Set before the first compile, so no shader changes later.
   */
  private shadowFlags() {
    const size = new THREE.Vector3();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || Array.isArray(mesh.material) || o.userData.ownShadow) return;
      const lit = (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial || (mesh.material as THREE.MeshLambertMaterial).isMeshLambertMaterial;
      mesh.receiveShadow = !!lit;
      if (!lit || mesh.geometry.type === "PlaneGeometry" || mesh.material.transparent) return;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox!.getSize(size).multiply(mesh.getWorldScale(new THREE.Vector3()));
      mesh.castShadow = castsShadow(Math.max(size.x, size.y, size.z), !!(mesh as THREE.InstancedMesh).isInstancedMesh);
    });
  }

  /**
   * A room behind a door has loaded: compile its shaders and upload its textures while the door is still shut,
   * then let it open. Nothing about the room is new to the GPU when you walk in.
   */
  private async prepareRoom(id: RoomId) {
    if (this.photoOwner.disposed || this.entered.has(id)) return;
    const room = this.rooms.find((r) => r.id === id)!;
    const was = room.group.visible;
    room.group.visible = true;
    const restore = this.showAll();
    const p = this.renderer.compileAsync(room.group, this.camera, this.scene).catch(() => {});
    restore();
    room.group.visible = was;
    await p;
    if (this.photoOwner.disposed) return;
    room.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || Array.isArray(m)) return;
      [m.map, m.normalMap, m.roughnessMap, m.emissiveMap].forEach((t) => t && this.renderer.initTexture(t));
    });
    this.entered.add(id);
    // its models are in: draw them into the sun's shadow
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** You may stand at (x, y, z): not inside a room whose door is still waiting for it to load. */
  private canEnter(x: number, y: number, z: number) {
    return this.entered.has(roomAt(x, y, z));
  }

  /**
   * Show every object in the scene (hidden rooms, and what the current light hides); returns the undo. Lights stay
   * as they are: a pooled light switched on would compile every material for a light count never used.
   */
  private showAll() {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible && !(o as THREE.Light).isLight) {
        o.visible = true;
        hidden.push(o);
      }
    });
    return () => hidden.forEach((o) => (o.visible = false));
  }

  /**
   * Photos load nearest room first, a few at a time, and only when the browser is idle,
   * so walking around stays smooth. Distance is from where you are now, so it follows you.
   */
  private queuePhotos() {
    const anchor = new Map(this.rooms.map((r) => [r.id, new THREE.Vector3(...spots.find((s) => s.room === r.id)!.pos)]));
    const pending = this.rooms.flatMap((room) => room.lazy.map((item) => ({ room: room.id, item })));
    let busy = 0;
    let stopped = false;
    // Safari has no requestIdleCallback
    const idle = (fn: () => void) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 500 }) : window.setTimeout(fn, 50));
    const cost = (id: RoomId) => {
      const a = anchor.get(id)!;
      return a.distanceTo(this.pos) + (Math.abs(a.y - this.pos.y) > 1.6 ? 6 : 0); // other floor: further than it looks
    };
    const pump = () => {
      if (stopped) return;
      pending.sort((x, y) => cost(x.room) - cost(y.room));
      while (busy < 4 && pending.length) {
        const next = pending.shift()!;
        busy++;
        next.item.load().then(() => {
          busy--;
          idle(pump);
        });
      }
    };
    this.cleanups.push(() => (stopped = true));
    // what you can see from the start: wait for these before showing the house (each loads once); the rest
    // wait until it shows, so they don't take the bandwidth the first rooms' files need
    const first = new Set<RoomId>(["hall", "living", "work"]);
    const shown = Promise.all(this.rooms.filter((r) => first.has(r.id)).flatMap((r) => r.lazy.map((l) => l.load()))).then(() => {});
    return { shown, rest: pump };
  }

  /** Touch stick, each axis -1..1. */
  setStick(x: number, y: number) {
    const was = this.stick.x || this.stick.y;
    if ((x || y) && !was && !this.keys.size) {
      this.userTookOver();
      this.path = [];
    }
    this.stick = { x, y };
  }

  /** Take the mouse for game-style look (the bar's button; a click on the house does the same). Esc gives it back. */
  lockMouse() {
    const el = this.renderer.domElement;
    // the keys go to the house, not the button that was pressed to get here
    el.focus({ preventScroll: true });
    if (this.locked) return;
    if (!el.requestPointerLock) {
      this.soft = true;
      return this.looking(true);
    }
    this.wantLock = true;
    void Promise.resolve(el.requestPointerLock()).catch(() => {});
  }

  /** Give the mouse back. */
  releaseMouse() {
    if (document.pointerLockElement === this.renderer.domElement) return document.exitPointerLock();
    if (!this.soft) return;
    this.soft = false;
    this.looking(false);
  }

  private looking(on: boolean) {
    this.wantLock = false;
    this.locked = on;
    const el = this.renderer.domElement;
    if (on) {
      this.hoverAt = null;
      this.drag = null;
      this.cb.onHover(null, 0, 0);
    }
    el.style.cursor = on && this.soft ? "none" : "";
    this.cb.onLock?.(on);
  }

  /** Touch look stick, each axis -1..1 (y down). */
  setLook(x: number, y: number) {
    if ((x || y) && !this.look.x && !this.look.y) this.userTookOver();
    this.look = { x, y };
  }

  private userTookOver() {
    this.atSpot = false;
    this.stopTour();
    this.introWait = 0;
    if (this.path.length) this.path = [];
    this.cutTo = null;
    this.turnGoal = null;
    this.cb.onSpot(null);
  }

  private pick(x: number, y: number) {
    // the canvas's size as of the last resize: reading it from the page here would force a layout every pick
    const ndc = new THREE.Vector2((x / this.size.w) * 2 - 1, -(y / this.size.h) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    this.ray.far = 14;
    return this.ray.intersectObjects(this.hitTargets, true)[0];
  }

  private hotOf(o: THREE.Object3D | undefined): Hot | null {
    let n: THREE.Object3D | null = o ?? null;
    while (n) {
      if (n.userData.hot !== undefined) return this.hots[n.userData.hot as number];
      n = n.parent;
    }
    return null;
  }

  /** Use a thing: go to its spot, or open what it shows. True if that put up something to read or click. */
  private use(h: Hot, direct = false) {
    this.cb.onHover(null, 0, 0);
    if ("spot" in h.action) {
      this.stopTour();
      this.goSpot(h.action.spot);
      return false;
    }
    if ("note" in h.action) h.action.tap?.();
    this.cb.onAction(h.action, h.label, h.blurb, direct);
    // the speakers and the record player just play; a sleeve's card has a button, so it gives the mouse back
    if ("beat" in h.action || ("play" in h.action && !h.action.href)) return false;
    // its card has buttons: give the mouse back to press them
    this.releaseMouse();
    return true;
  }

  /** The phone's action button held down (or let go): fills the same ring as holding E. */
  holdStart() {
    if (this.aim) this.holding = true;
  }
  holdEnd() {
    this.holding = false;
  }

  /** Use what the dot in the middle is on at once. False if it is on nothing. */
  interact() {
    if (!this.aim) return false;
    this.use(this.aim, true);
    return true;
  }

  /** A click or tap at (x, y) on the canvas. True if it opened something to read or click. */
  private clickAt(x: number, y: number, direct = false) {
    const hit = this.pick(x, y);
    if (!hit) return false;
    const h = this.hotOf(hit.object);
    if (h) return this.use(h, direct);
    // walk to a spot on the floor
    if (!hit.face) return false;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (n.y < 0.8) return;
    const p = hit.point;
    const level = p.y > 1.6 ? UP : 0;
    const fl = floorAt(p.x, p.z, level === UP && !inRect(p.x, p.z, STAIRS) ? UP : level);
    if (fl === null || Math.abs(p.y - fl) > 0.15) return false;
    this.stopTour();
    this.turnGoal = null;
    this.routeTo(new THREE.Vector3(p.x, fl + EYE, p.z));
    return false;
  }

  // ---------- loop ----------
  private resize() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    const px = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.dof?.setSize(px.x, px.y);
    this.air?.resize(px.y, this.camera.fov);
    this.css.setSize(w, h);
    const a = w / h;
    this.camera.aspect = a;
    this.camera.fov = fovFor(a);
    this.camera.updateProjectionMatrix();
    this.render(0);
  }

  /** The soft room light every surface reflects, made on the GPU. */
  private makeEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    pmrem.dispose();
  }

  private updateRunning() {
    const on = this.visible && this.onScreen && !this.lost;
    if (on === this.running) return;
    this.running = on;
    if (on) {
      this.clock.getDelta();
      const loop = () => {
        const raw = this.clock.getDelta();
        const ratio = this.sharp.sample(raw * 1000, performance.now(), this.moving());
        if (ratio !== null) {
          this.renderer.setPixelRatio(ratio);
          this.resize();
        }
        this.render(Math.min(raw, 0.05));
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    } else cancelAnimationFrame(this.raf);
  }

  private render(dt: number) {
    const t = this.clock.elapsedTime;
    // the intro walk waits until the house is ready and showing
    if (this.isReady) this.walk(dt);
    // the guide: gone once you are there, or once you take over and the walk is dropped
    if (this.heading && !this.path.length && !this.cutTo) {
      this.heading = null;
      this.cb.onHeading?.(null);
    }
    if (this.heading || this.guide.mesh.count) this.guide.show(this.pos.toArray(), this.heading ? this.path.map((p) => p.to.toArray()) : [], EYE, t);
    tickPhotos(this.photoOwner, t);

    // tour dwell
    if (this.touring && !this.path.length && !this.arriveSpot && this.dwell > 0) {
      this.dwell -= dt;
      if (this.dwell <= 0) this.tourNext();
    }

    // doors open as you come near
    let waiting: string | null = null;
    this.doors.forEach((d) => {
      const near = d.at.some((p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 2.4 && Math.abs(p.y - this.pos.y) < 1.5);
      const ready = this.entered.has(d.room);
      const goal = doorGoal(near, ready, d.a);
      const bar = d.pivot.userData.loadBar as THREE.Object3D | undefined;
      if (bar) {
        bar.visible = near && !ready;
        if (bar.visible) bar.scale.x = Math.max(0.02, houseAssets().progress(d.room));
      }
      if (near && !ready) waiting = `Opening the ${d.name}…`;
      d.a += (goal - d.a) * Math.min(1, dt * (this.reduce ? 60 : 3));
      d.pivot.rotation.y = (d.pivot.userData.base ??= d.pivot.rotation.y) + d.open * d.a;
    });
    if (waiting !== this.loadingSaid) {
      this.loadingSaid = waiting;
      this.cb.onLoading?.(waiting);
    }

    const room = roomAt(this.pos.x, this.pos.y, this.pos.z);
    if (room !== this.room) {
      this.room = room;
      this.cb.onRoom(room);
    }
    this.cull();

    const beat = isPlaying() ? Math.exp(-secondsSinceKick() * 7) : 0;
    this.rooms.forEach((r) => r.update?.(t, dt, beat));
    this.daylight.update(dt);
    this.daylight.follow(this.pos.x, this.pos.y, this.pos.z);
    this.sides.forEach((side) => side.update(t, dt, this.pos));
    // the weather on the water, the grass and the rain round you
    const w = this.daylight.weather;
    const wu = this.water;
    wu.time.value = this.reduce ? 0 : t;
    wu.level.value = w.waves;
    wu.rain.value = w.rain;
    wu.flash.value = this.daylight.flash;
    gusts.value = w.wind;
    this.rain.update(t, this.pos, w.rain, w.wind, this.daylight.flash, this.reduce);
    this.wet = Math.min(1, Math.max(0, this.wet + (w.rain > 0.05 ? (dt * w.rain) / 25 : -dt / 150)));
    groundUniforms.groundWet.value = this.wet;
    const fog = this.scene.fog as THREE.Fog | null;
    this.air.update(t, this.pos, this.sunDir.y, w.sun, w.rain, fog ? fog.color : this.sunColor, this.reduce);
    if (this.stars) {
      this.stars.position.copy(this.pos);
      const sm = (this.stars as THREE.Points).material as THREE.PointsMaterial;
      sm.opacity = this.daylight.current.stars * (1 - w.cover);
      this.stars.visible = sm.opacity > 0.01;
    }
    this.rays.update(t);
    this.lightLamps(dt);

    // subtle head bob while walking
    const walking = this.path.length > 0 || (this.keys.size > 0 && dt > 0);
    const bob = walking && !this.reduce ? Math.sin(t * 9) * 0.012 : 0;
    this.camera.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    // what the dot in the middle is on, within reach
    this.aimWait -= dt;
    if (this.aimWait <= 0 && this.cb.onAim) {
      this.aimWait = 0.1;
      const hit = this.pick(this.size.w / 2, this.size.h / 2);
      // what is in the middle of the view is what you look at: the focus, when there is depth of field
      this.focusGoal = hit ? hit.distance : 12;
      const h = hit && inReach(hit.distance) ? this.hotOf(hit.object) : null;
      if (h !== this.aim) {
        this.aim = h;
        this.cb.onAim(h ? { verb: verbFor(h.action), label: h.label, action: h.action } : null);
      }
    }
    // holding to open: the ring fills while held on the same thing, drains when let go, starts again on a new one
    if (this.holding || this.hold.progress > 0) {
      const was = this.hold.progress;
      this.hold = holdStep(this.hold, dt, this.holding && !!this.aim, this.holdOn !== this.aim);
      this.holdOn = this.aim;
      if (this.hold.fired && this.aim) {
        this.holding = false;
        this.hold = { progress: 0, fired: false };
        this.use(this.aim, true);
      }
      if (this.hold.progress !== was) this.cb.onHold?.(this.hold.progress);
    }

    // hover
    if (this.hoverAt && !this.drag) {
      const hit = this.pick(this.hoverAt.x, this.hoverAt.y);
      const h = hit ? this.hotOf(hit.object) : null;
      if (h !== this.hovered) {
        this.hovered = h;
        this.renderer.domElement.style.cursor = h ? "pointer" : "";
      }
      this.cb.onHover(h ? { label: h.label, blurb: h.blurb } : null, this.hoverAt.x, this.hoverAt.y);
    } else if (this.hovered) {
      this.hovered = null;
      this.cb.onHover(null, 0, 0);
    }

    // nothing is drawn until every shader is compiled (off the main thread where the browser can): a draw before
    // that would compile them all at once, here, and freeze the page for seconds behind the loading screen
    if (this.compiled) {
      const moving = this.moving();
      this.still = moving ? 0 : this.still + dt;
      this.dofLevel = dofStep(this.dofLevel, dofGoal({ moving, aiming: !!this.aim, atSpot: this.atSpot, still: this.still }), dt);
      this.focus += (this.focusGoal - this.focus) * Math.min(1, dt * 6);
      // light shafts when the sun is low, in a clear sky, and in (or near) the view
      let raysGoal = 0;
      if (this.dof && this.sunDir.y > 0.01) {
        // a point toward the sun inside the far plane, so it projects; ahead if the sun is in front of the camera
        this.camera.getWorldDirection(this.sunSeen);
        const ahead = this.sunSeen.dot(this.sunDir) > 0.1;
        this.sunSeen.copy(this.camera.position).addScaledVector(this.sunDir, this.camera.far * 0.5).project(this.camera);
        this.sunUv.set(this.sunSeen.x * 0.5 + 0.5, this.sunSeen.y * 0.5 + 0.5);
        const onScreen = 1 - Math.min(1, Math.max(0, Math.max(Math.abs(this.sunSeen.x), Math.abs(this.sunSeen.y)) - 1) / 0.6);
        const low = 1 - Math.min(1, Math.max(0, (this.sunDir.y - 0.12) / 0.45));
        raysGoal = ahead ? 0.8 * low * onScreen * this.daylight.weather.sun : 0;
      }
      this.raysLevel += (raysGoal - this.raysLevel) * Math.min(1, dt * 2);
      // exploring with the sun high, it is never drawn at all: the plain picture, at no extra cost
      if (this.dof && (this.dofLevel > 0.01 || this.raysLevel > 0.01))
        this.dof.render(this.renderer, this.scene, this.camera, this.focus, this.dofLevel, this.raysLevel, this.sunUv, this.sunColor);
      else {
        this.dof?.idle();
        this.renderer.render(this.scene, this.camera);
      }
    }
    this.updateLive();
  }

  /** How far the house is from showing, 0..1, for the loading screen's bar. */
  loadProgress() {
    const files = this.firstRooms.length ? this.firstRooms.reduce((t, id) => t + houseAssets().progress(id), 0) / this.firstRooms.length : 0;
    return loadFraction(files, this.compiled);
  }

  dispose() {
    this.photoOwner.disposed = true;
    this.dof?.dispose();
    cancelAnimationFrame(this.raf);
    this.running = false;
    this.cleanups.forEach((c) => c());
    // the shared asset store would otherwise hold this whole scene through its requests
    houseAssets().clear();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.geometry) return;
      m.geometry.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => {
        (mt as THREE.MeshStandardMaterial).map?.dispose();
        mt?.dispose();
      });
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.css.domElement.remove();
  }
}
