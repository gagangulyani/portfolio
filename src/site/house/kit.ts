import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { palette, roundRect, walnutTexture } from "../three/textures";
import { surface, uvMetres } from "./assets";
import { fitSize, photoFade } from "./view";

// Small building kit for the house: boxes, rooms with door openings, doors, frames, signs, furniture.

export type V3 = [number, number, number];

export const M = {
  std: (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  brass: () => new THREE.MeshStandardMaterial({ color: palette.brass, roughness: 0.3, metalness: 1 }),
  walnut: () => new THREE.MeshStandardMaterial({ map: walnutTexture(Math.random() * 10), roughness: 0.55 }),
  glow: (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false }),
};

export function box(w: number, h: number, d: number, mat: THREE.Material, pos: V3, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(...pos);
  parent?.add(m);
  return m;
}

export function rbox(w: number, h: number, d: number, r: number, mat: THREE.Material, pos: V3, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
  m.position.set(...pos);
  parent?.add(m);
  return m;
}

export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, pos: V3, parent?: THREE.Object3D, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(...pos);
  parent?.add(m);
  return m;
}

// ---------- canvas helpers ----------
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Soft dark ellipse that stands in for a real-time shadow under furniture. */
let shadowTex: THREE.Texture | null = null;
export function contactShadow(w: number, d: number, pos: V3, parent: THREE.Object3D, strength = 0.55) {
  shadowTex ??= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, "rgba(0,0,0,1)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: strength, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(pos[0], pos[1] + 0.004, pos[2]);
  parent.add(m);
  return m;
}

// ---------- lazy images ----------
/** A plane that shows a photo, cropped to cover, loaded when `load()` is called. Resolves once it shows (or failed). */
export type Lazy = { load: () => Promise<void> };

type Fade = { mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial; from: THREE.Color; at: number };
/**
 * Who a photo belongs to, fixed when the photo is made. A house owns its photos: `upload` sends each texture to its
 * GPU at once (so the first frame that shows it doesn't stall), `max` caps the long side in pixels (phones keep
 * less), and they fade up through its `tickPhotos`. Once `disposed`, late arrivals upload nothing. Photos made
 * outside a house (the page-header minis) use `plain`: no upload hook, no fade, full colour on arrival.
 */
export type PhotoOwner = { upload: (t: THREE.Texture) => void; max: number; fade: boolean; fading: Fade[]; disposed: boolean };
export function photoOwner(upload: (t: THREE.Texture) => void, max: number): PhotoOwner {
  return { upload, max, fade: true, fading: [], disposed: false };
}
const plain: PhotoOwner = { upload: () => {}, max: 2048, fade: false, fading: [], disposed: false };
/** The owner new photos take; a house sets it while it builds its rooms and puts `plain` back after. */
export const photos: { owner: PhotoOwner; plain: PhotoOwner } = { owner: plain, plain };
// every photo material starts with this map, so a photo arriving later never changes the shader
let blank: THREE.DataTexture | null = null;
function blankMap() {
  if (!blank) {
    blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    blank.colorSpace = THREE.SRGBColorSpace;
    blank.needsUpdate = true;
  }
  return blank;
}
const WHITE = new THREE.Color("#ffffff");
/** Ease arrived photos up from their placeholder tone; call once a frame with the time in seconds. */
export function tickPhotos(owner: PhotoOwner, now: number) {
  const fading = owner.fading;
  for (let i = fading.length - 1; i >= 0; i--) {
    const f = fading[i];
    if (f.at < 0) f.at = now; // starts on the first frame after it arrived
    const k = photoFade(now - f.at);
    f.mat.color.copy(f.from).lerp(WHITE, k);
    if (k >= 1) fading.splice(i, 1);
  }
}

export function photoPlane(url: string, w: number, h: number, lazy: Lazy[], opts: { emissive?: boolean } = {}) {
  const map = blankMap();
  const owner = photos.owner;
  const mat = opts.emissive
    ? new THREE.MeshBasicMaterial({ color: "#222", map, toneMapped: false })
    : new THREE.MeshStandardMaterial({ color: "#2a2520", map, roughness: 0.55 });
  mat.userData.lazy = true; // its photo arrives later: never stand in for a look-alike material
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  let done: Promise<void> | null = null;
  lazy.push({
    load: () =>
      (done ??= new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous"; // photos from another site: without it the canvas is tainted and WebGL refuses it
        img.decoding = "async";
        img.src = url;
        // decode off the main thread first, so putting it on the wall doesn't stall a frame
        img.decode().then(
          () => {
            show(img);
            resolve();
          },
          () => resolve(),
        );
      })),
  });
  const show = (img: HTMLImageElement) => {
    if (owner.disposed) return; // its house is gone: make no texture nobody will free
    const [cw, ch] = fitSize(img.naturalWidth, img.naturalHeight, owner.max);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    canvas.getContext("2d")!.drawImage(img, 0, 0, cw, ch);
    const tex = new THREE.CanvasTexture(canvas);
    const a = cw / ch;
    const target = w / h;
    if (a > target) {
      tex.repeat.set(target / a, 1);
      tex.offset.set((1 - tex.repeat.x) / 2, 0);
    } else {
      tex.repeat.set(1, a / target);
      tex.offset.set(0, (1 - tex.repeat.y) / 2);
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    owner.upload(tex);
    mat.map = tex;
    if (owner.fade) owner.fading.push({ mat, from: mat.color.clone(), at: -1 });
    else mat.color.copy(WHITE);
  };
  return mesh;
}

/** Framed picture hung on a wall. The group faces +Z; rotate it to face into the room. */
export function framed(url: string, w: number, h: number, lazy: Lazy[], frame: "walnut" | "brass" | "black" | "canvas" = "walnut") {
  const g = new THREE.Group();
  if (frame === "canvas") {
    // gallery-wrapped canvas: the photo is the object
    box(w, h, 0.04, M.std("#1a1612"), [0, 0, 0.02], g);
    const p = photoPlane(url, w, h, lazy);
    p.position.z = 0.041;
    g.add(p);
    return g;
  }
  const b = 0.045;
  const fm = frame === "brass" ? M.brass() : frame === "black" ? M.std("#111", 0.4) : M.walnut();
  rbox(w + b * 2, h + b * 2, 0.035, 0.008, fm, [0, 0, 0.0175], g);
  const matW = w * 0.9;
  const matH = h * 0.9;
  box(w, h, 0.002, M.std(palette.paper, 0.95), [0, 0, 0.036], g);
  const p = photoPlane(url, matW, matH, lazy);
  p.position.z = 0.0385;
  g.add(p);
  return g;
}

/** A sign drawn with canvas: text on a coloured plate. */
export function sign(
  lines: { text: string; font: string; color: string; y: number }[],
  w: number,
  h: number,
  bg: string | ((g: CanvasRenderingContext2D, w: number, h: number) => void) | null,
  px = 1024,
) {
  const ph = Math.round((px * h) / w);
  const tex = canvasTex(px, ph, (g) => {
    if (typeof bg === "function") bg(g, px, ph);
    else if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, px, ph);
    }
    g.textBaseline = "middle";
    lines.forEach((l) => {
      g.fillStyle = l.color;
      g.font = l.font;
      // shrink a line that would run off the edge
      const room = px * 0.88;
      const wide = g.measureText(l.text).width;
      if (wide > room) g.font = l.font.replace(/(\d+)px/, (_, n) => `${Math.floor((+n * room) / wide)}px`);
      g.fillText(l.text, px * 0.06, ph * l.y);
    });
  });
  // lit partly by itself, so text stays readable in dim corners
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: !bg, roughness: 0.6, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.55 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/** A die-cut sticker: text on a pill, circle or rectangle with a white border. */
export function sticker(text: string, bg: string, fg: string, w: number, h: number, shape: "pill" | "circle" | "rect" = "pill") {
  const px = 512;
  const ph = Math.round((px * h) / w);
  const tex = canvasTex(px, ph, (g) => {
    const path = (inset: number) => {
      g.beginPath();
      if (shape === "circle") g.ellipse(px / 2, ph / 2, px / 2 - inset, ph / 2 - inset, 0, 0, Math.PI * 2);
      else roundRect(g, inset, inset, px - inset * 2, ph - inset * 2, shape === "pill" ? ph / 2 - inset : 18);
    };
    g.fillStyle = "#fbf8f1";
    path(2);
    g.fill();
    g.fillStyle = bg;
    path(14);
    g.fill();
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const lines = text.split("\n");
    let size = Math.min((ph * 0.62) / lines.length, 120);
    g.font = `800 ${size}px 'Instrument Sans', sans-serif`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    const room = shape === "circle" ? px * 0.7 : px * 0.8;
    if (widest > room) {
      size = Math.floor((size * room) / widest);
      g.font = `800 ${size}px 'Instrument Sans', sans-serif`;
    }
    lines.forEach((l, i) => g.fillText(l, px / 2, ph / 2 + (i - (lines.length - 1) / 2) * size * 1.05));
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45, alphaTest: 0.5 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/** Neon text: bright unlit text with a faint halo. */
export function neon(text: string, color: string, w: number, h: number, font = "700 120px 'Instrument Sans', sans-serif") {
  const px = 1024;
  const ph = Math.round((px * h) / w);
  const tex = canvasTex(px, ph, (g) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = font;
    // shrink the font until the text fits with room for the glow
    const fit = Math.min(1, (px * 0.88) / g.measureText(text).width);
    if (fit < 1) g.font = font.replace(/(\d+)px/, (_, n) => `${Math.floor(Number(n) * fit)}px`);
    g.shadowColor = color;
    g.shadowBlur = 40;
    g.fillStyle = color;
    g.fillText(text, px / 2, ph / 2);
    g.shadowBlur = 0;
    g.fillStyle = "#ffffff";
    g.globalAlpha = 0.85;
    g.fillText(text, px / 2, ph / 2);
  });
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }),
  );
}

// ---------- rooms ----------
export type Door = { wall: "n" | "s" | "e" | "w"; at: number; width: number; height: number; bottom?: number };

/**
 * Room shell from x0..x1, z0..z1, floor at y0, walls h tall. Walls sit just inside the boundary so that
 * neighbouring rooms never overlap. Openings are left for doors.
 */
export function shell(opts: {
  x0: number; x1: number; z0: number; z1: number; y0: number; h: number;
  wall: THREE.Material; floor?: THREE.Material | null; ceiling?: THREE.Material | null; doors?: Door[];
  skirting?: THREE.Material;
  /** which walls to build (default all four) */
  walls?: Door["wall"][];
}) {
  const g = new THREE.Group();
  const { x0, x1, z0, z1, y0, h } = opts;
  const t = 0.06;
  const W = x1 - x0;
  const D = z1 - z0;
  if (opts.floor !== null) {
    const fm = opts.floor ?? floorMat(W, D);
    uvMetres(box(W, 0.1, D, fm, [(x0 + x1) / 2, y0 - 0.05, (z0 + z1) / 2], g).geometry);
  }
  if (opts.ceiling) uvMetres(box(W, 0.1, D, opts.ceiling, [(x0 + x1) / 2, y0 + h + 0.05, (z0 + z1) / 2], g).geometry);

  const sides: { wall: Door["wall"]; from: number; to: number; fixed: number; alongX: boolean; inward: number }[] = [
    { wall: "n", from: x0, to: x1, fixed: z0, alongX: true, inward: 1 },
    { wall: "s", from: x0, to: x1, fixed: z1, alongX: true, inward: -1 },
    { wall: "w", from: z0, to: z1, fixed: x0, alongX: false, inward: 1 },
    { wall: "e", from: z0, to: z1, fixed: x1, alongX: false, inward: -1 },
  ];
  sides.filter((s) => !opts.walls || opts.walls.includes(s.wall)).forEach((s) => {
    const doors = (opts.doors ?? []).filter((d) => d.wall === s.wall).sort((a, b) => a.at - b.at);
    const seg = (a: number, b: number, yb: number, yt: number) => {
      if (b - a < 0.001 || yt - yb < 0.001) return;
      const len = b - a;
      const mid = (a + b) / 2;
      const off = s.fixed + (s.inward * t) / 2;
      const m = s.alongX
        ? box(len, yt - yb, t, opts.wall, [mid, y0 + (yb + yt) / 2, off], g)
        : box(t, yt - yb, len, opts.wall, [off, y0 + (yb + yt) / 2, mid], g);
      // UVs in metres, offset by the segment's place on the wall and its height, so the texture runs on unbroken
      // across the pieces cut around doors and windows
      uvMetres(m.geometry, s.alongX ? a : -b, y0 + yb);
      return m;
    };
    // doors may overlap along the wall at different heights (upper and lower floor), so cut per column
    const cuts = Array.from(new Set([s.from, s.to, ...doors.flatMap((d) => [d.at - d.width / 2, d.at + d.width / 2])])).sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i];
      const b = cuts[i + 1];
      const mid = (a + b) / 2;
      const holes = doors
        .filter((d) => mid > d.at - d.width / 2 && mid < d.at + d.width / 2)
        .map((d) => [d.bottom ?? 0, (d.bottom ?? 0) + d.height] as const)
        .sort((x, y) => x[0] - y[0]);
      let y = 0;
      holes.forEach(([hb, ht]) => {
        seg(a, b, y, hb);
        y = ht;
      });
      seg(a, b, y, h);
    }
    if (opts.skirting) {
      const off = s.fixed + s.inward * (t + 0.01);
      const len = s.to - s.from;
      const mid = (s.from + s.to) / 2;
      if (s.alongX) box(len, 0.1, 0.02, opts.skirting, [mid, y0 + 0.05, off], g);
      else box(0.02, 0.1, len, opts.skirting, [off, y0 + 0.05, mid], g);
    }
  });
  return g;
}

/** The default floor: real oak planks, each texture copy covering 2 m (UVs are in metres). */
export function floorMat(_w?: number, _d?: number) {
  return surface("oak", { color: "#9a7a62", tile: 2, roughness: 0.8 });
}

/** A hinged door leaf with a brass handle. Returns the pivot to rotate (0 = closed). */
export function doorLeaf(width: number, height: number, color = "#2a1f18", paint?: string) {
  const pivot = new THREE.Group();
  const leaf = new THREE.Group();
  // painted doors read as doors even in dim light; bare walnut is for the front door
  const mat = paint ? M.std(paint, 0.55) : new THREE.MeshStandardMaterial({ map: walnutTexture(7), color, roughness: 0.6 });
  const panel = paint ? M.std(new THREE.Color(paint).multiplyScalar(0.72).getStyle(), 0.6) : M.std("#1d1510", 0.7);
  box(width - 0.02, height - 0.02, 0.045, mat, [width / 2, height / 2, 0], leaf);
  // panels, both faces
  [0.28, 0.72].forEach((fy) => {
    box(width * 0.62, height * 0.32, 0.01, panel, [width / 2, height * fy, 0.027], leaf);
    if (paint) box(width * 0.62, height * 0.32, 0.01, panel, [width / 2, height * fy, -0.027], leaf);
  });
  cyl(0.012, 0.012, 0.13, M.brass(), [width - 0.09, height * 0.47, 0.06], leaf).rotation.x = Math.PI / 2;
  pivot.add(leaf);
  return pivot;
}

/** Brass plaque with two lines of text. */
export function plaque(title: string, sub: string, w = 0.62, h = 0.2) {
  const g = new THREE.Group();
  rbox(w, h, 0.02, 0.01, M.brass(), [0, 0, 0.01], g);
  const s = sign(
    [
      { text: title, font: "400 108px Gloock, Georgia, serif", color: "#24180a", y: 0.38 },
      { text: sub, font: "600 58px 'Instrument Sans', sans-serif", color: "#3d2a10", y: 0.77 },
    ],
    w * 0.94,
    h * 0.86,
    // polished gold face, brightest at the top where the little lamp above shines on it
    // (painted in, since bare metal with nothing to reflect renders nearly black)
    (c, pw, ph) => {
      const down = c.createLinearGradient(0, 0, 0, ph);
      down.addColorStop(0, "#f6dc92");
      down.addColorStop(0.55, "#d8b15c");
      down.addColorStop(1, "#a9823a");
      c.fillStyle = down;
      c.fillRect(0, 0, pw, ph);
      const pool = c.createRadialGradient(pw / 2, -ph * 0.2, 0, pw / 2, -ph * 0.2, pw * 0.55);
      pool.addColorStop(0, "rgba(255,246,214,0.75)");
      pool.addColorStop(1, "rgba(255,246,214,0)");
      c.fillStyle = pool;
      c.fillRect(0, 0, pw, ph);
    },
  );
  s.position.z = 0.021;
  g.add(s);
  // picture light: brass arm and hood over the plate, glowing underneath
  const lw = Math.min(w * 0.55, 0.5);
  box(0.016, 0.016, 0.1, M.brass(), [0, h / 2 + 0.05, 0.05], g);
  rbox(lw, 0.03, 0.045, 0.01, M.brass(), [0, h / 2 + 0.05, 0.11], g);
  box(lw * 0.92, 0.004, 0.028, M.glow("#ffe6b0"), [0, h / 2 + 0.034, 0.11], g);
  return g;
}

// ---------- furniture ----------
export function sofa(color: string, w = 2.2) {
  const g = new THREE.Group();
  const fab = M.std(color, 0.95);
  rbox(w, 0.42, 0.9, 0.06, fab, [0, 0.33, 0], g);
  rbox(w, 0.55, 0.22, 0.06, fab, [0, 0.68, -0.34], g);
  rbox(0.2, 0.32, 0.9, 0.06, fab, [-w / 2 + 0.1, 0.62, 0], g);
  rbox(0.2, 0.32, 0.9, 0.06, fab, [w / 2 - 0.1, 0.62, 0], g);
  const seats = Math.round(w / 0.75);
  for (let i = 0; i < seats; i++) {
    const sw = (w - 0.4) / seats;
    rbox(sw - 0.02, 0.14, 0.62, 0.05, fab, [-w / 2 + 0.2 + sw * (i + 0.5), 0.6, 0.08], g);
  }
  [-w / 2 + 0.12, w / 2 - 0.12].forEach((x) =>
    [-0.36, 0.36].forEach((z) => cyl(0.018, 0.012, 0.12, M.brass(), [x, 0.06, z], g)),
  );
  return g;
}

export function table(w: number, d: number, h: number, top: THREE.Material, legs: THREE.Material = M.brass()) {
  const g = new THREE.Group();
  rbox(w, 0.04, d, 0.01, top, [0, h - 0.02, 0], g);
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => cyl(0.018, 0.014, h - 0.04, legs, [sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06)], g, 12)),
  );
  return g;
}

export function chair(color: string) {
  const g = new THREE.Group();
  const fab = M.std(color, 0.9);
  cyl(0.03, 0.03, 0.42, M.std("#222", 0.4, 0.6), [0, 0.25, 0], g);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.3, 0.025, 0.04, M.std("#222", 0.4, 0.6), [Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15], g);
    leg.rotation.y = -a;
  }
  rbox(0.5, 0.08, 0.48, 0.03, fab, [0, 0.48, 0], g);
  rbox(0.48, 0.55, 0.07, 0.03, fab, [0, 0.82, 0.24], g);
  return g;
}

export function plant(scale = 1) {
  const g = new THREE.Group();
  cyl(0.16, 0.12, 0.32, M.std("#d9cfbd", 0.9), [0, 0.16, 0], g);
  const leaf = M.std("#2f5a3a", 0.8);
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leaf);
    l.scale.set(0.5, 1.6, 0.18);
    const a = (i / 9) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.12, 0.62 + (i % 3) * 0.12, Math.sin(a) * 0.12);
    l.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
    g.add(l);
  }
  g.scale.setScalar(scale);
  return g;
}

/** A computer monitor with a photo for a screen. Faces +Z. */
export function monitor(url: string, w: number, h: number, lazy: Lazy[]) {
  const g = new THREE.Group();
  rbox(w + 0.03, h + 0.03, 0.03, 0.008, M.std("#141414", 0.4, 0.3), [0, 0, 0], g);
  const s = photoPlane(url, w, h, lazy, { emissive: true });
  s.position.z = 0.0155;
  g.add(s);
  cyl(0.02, 0.02, 0.22, M.std("#2a2a2a", 0.3, 0.8), [0, -h / 2 - 0.11, -0.04], g);
  box(0.24, 0.015, 0.16, M.std("#2a2a2a", 0.3, 0.8), [0, -h / 2 - 0.215, -0.04], g);
  return g;
}

export function keyboard(w = 0.44) {
  const g = new THREE.Group();
  rbox(w, 0.02, 0.14, 0.006, M.std("#1e1e1e", 0.6), [0, 0.01, 0], g);
  box(w - 0.03, 0.006, 0.11, M.std("#d8d2c4", 0.8), [0, 0.022, 0], g);
  return g;
}

/** A piano / MIDI keyboard. */
export function pianoKeys(octaves = 4) {
  const g = new THREE.Group();
  const whiteW = 0.023;
  const n = octaves * 7;
  const W = n * whiteW;
  rbox(W + 0.08, 0.06, 0.26, 0.01, M.std("#1b1b1b", 0.5), [0, 0.03, 0], g);
  const white = new THREE.InstancedMesh(new THREE.BoxGeometry(whiteW - 0.002, 0.018, 0.14), M.std("#f2eee6", 0.5), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    m.makeTranslation(-W / 2 + whiteW * (i + 0.5), 0.069, 0.05);
    white.setMatrixAt(i, m);
  }
  g.add(white);
  const pattern = [1, 1, 0, 1, 1, 1, 0];
  const blacks: number[] = [];
  for (let i = 0; i < n - 1; i++) if (pattern[i % 7]) blacks.push(i);
  const black = new THREE.InstancedMesh(new THREE.BoxGeometry(whiteW * 0.6, 0.02, 0.09), M.std("#111", 0.4), blacks.length);
  blacks.forEach((i, k) => {
    m.makeTranslation(-W / 2 + whiteW * (i + 1), 0.08, 0.025);
    black.setMatrixAt(k, m);
  });
  g.add(black);
  // knobs and pads
  for (let i = 0; i < 8; i++) cyl(0.009, 0.009, 0.012, M.brass(), [-W / 2 + 0.03 + i * 0.04, 0.066, -0.09], g, 12);
  return g;
}

/** Camera on a tripod. */
export function tripodCamera() {
  const g = new THREE.Group();
  const leg = M.std("#1c1c1c", 0.4, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const l = cyl(0.012, 0.01, 1.45, leg, [Math.cos(a) * 0.22, 0.7, Math.sin(a) * 0.22], g, 8);
    l.rotation.set(Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16);
  }
  const cam = new THREE.Group();
  rbox(0.14, 0.1, 0.08, 0.012, M.std("#161616", 0.5), [0, 0, 0], cam);
  cyl(0.035, 0.038, 0.1, M.std("#0e0e0e", 0.3, 0.5), [0, 0, 0.09], cam).rotation.x = Math.PI / 2;
  cyl(0.03, 0.03, 0.005, M.std("#3b5a7a", 0.1, 0.9), [0, 0, 0.142], cam).rotation.x = Math.PI / 2;
  box(0.04, 0.02, 0.03, M.std("#161616"), [0.04, 0.06, 0], cam);
  cam.position.set(0, 1.47, 0);
  g.add(cam);
  return g;
}

export function bookshelf(w: number, h: number, colors: string[]) {
  const g = new THREE.Group();
  const wood = M.walnut();
  const d = 0.32;
  box(w, 0.03, d, wood, [0, h, 0], g);
  box(0.03, h, d, wood, [-w / 2, h / 2, 0], g);
  box(0.03, h, d, wood, [w / 2, h / 2, 0], g);
  box(w, h, 0.02, M.std("#1a130e", 0.9), [0, h / 2, -d / 2], g);
  const shelves = Math.round(h / 0.38);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const books: { pos: THREE.Vector3; h: number; t: number; c: number; tilt: number }[] = [];
  for (let s = 0; s < shelves; s++) {
    const y = (s * h) / shelves;
    box(w, 0.025, d, wood, [0, y + 0.012, 0], g);
    let x = -w / 2 + 0.04;
    while (x < w / 2 - 0.08) {
      const t = 0.025 + Math.random() * 0.03;
      const bh = 0.2 + Math.random() * 0.1;
      if (Math.random() < 0.08) {
        x += 0.08;
        continue;
      }
      books.push({ pos: new THREE.Vector3(x + t / 2, y + 0.025 + bh / 2, 0.01), h: bh, t, c: Math.floor(Math.random() * colors.length), tilt: 0 });
      x += t + 0.003;
    }
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.std("#ffffff", 0.75), books.length);
  const col = new THREE.Color();
  books.forEach((b, i) => {
    sc.set(b.t, b.h, 0.22);
    pos.copy(b.pos);
    m.compose(pos, q, sc);
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, col.set(colors[b.c]));
  });
  g.add(inst);
  return g;
}

/** A corkboard with paper notes pinned to it (texture drawn on canvas). */
export function corkboard(notes: string[], w: number, h: number) {
  const tex = canvasTex(1400, Math.round((1400 * h) / w), (g) => {
    const W = g.canvas.width;
    const H = g.canvas.height;
    g.fillStyle = "#a57a4f";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(${60 + Math.random() * 60},${40 + Math.random() * 30},20,0.25)`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    const cols = 4;
    const rows = Math.ceil(notes.length / cols);
    const cw = W / cols;
    const ch = H / rows;
    notes.forEach((n, i) => {
      const cx = (i % cols) * cw + cw / 2;
      const cy = Math.floor(i / cols) * ch + ch / 2;
      g.save();
      g.translate(cx, cy);
      g.rotate((((i * 37) % 9) - 4) * 0.012);
      g.fillStyle = i % 3 === 0 ? "#f3e7c8" : i % 3 === 1 ? palette.paper : "#e8dcc0";
      g.shadowColor = "rgba(0,0,0,0.35)";
      g.shadowBlur = 14;
      g.shadowOffsetY = 6;
      g.fillRect(-cw * 0.4, -ch * 0.38, cw * 0.8, ch * 0.76);
      g.shadowColor = "transparent";
      g.fillStyle = "#1a140e";
      g.font = "400 28px Gloock, Georgia, serif";
      wrap(g, n, -cw * 0.34, -ch * 0.2, cw * 0.68, 32, 5);
      g.fillStyle = i % 2 ? "#c0392b" : palette.brass;
      g.beginPath();
      g.arc(0, -ch * 0.33, 10, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  });
  const g = new THREE.Group();
  box(w + 0.06, h + 0.06, 0.03, M.walnut(), [0, 0, 0.015], g);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.45 }));
  p.position.z = 0.031;
  g.add(p);
  return g;
}

function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "…");
  }
  lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
}

/** A DAW-like screen: coloured clips on tracks with waveforms. */
export function dawScreen() {
  return canvasTex(1024, 512, (g) => {
    g.fillStyle = "#16181c";
    g.fillRect(0, 0, 1024, 512);
    const colors = ["#C9A45C", "#47A37B", "#D9734B", "#6C8CD5", "#B06AB3", "#C9A45C"];
    for (let t = 0; t < 6; t++) {
      const y = 40 + t * 76;
      g.fillStyle = "#22252b";
      g.fillRect(0, y, 1024, 70);
      g.fillStyle = "#2d3138";
      g.fillRect(0, y, 120, 70);
      let x = 130 + ((t * 53) % 90);
      while (x < 1000) {
        const len = 120 + ((x * 7 + t * 31) % 200);
        g.fillStyle = colors[t];
        g.globalAlpha = 0.85;
        roundRect(g, x, y + 6, Math.min(len, 1010 - x), 58, 6);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = "rgba(0,0,0,0.45)";
        g.beginPath();
        for (let k = 0; k < Math.min(len, 1010 - x); k += 3) {
          const a = Math.abs(Math.sin((x + k) * 0.05 + t) * Math.sin((x + k) * 0.013)) * 24;
          g.moveTo(x + k, y + 35 - a);
          g.lineTo(x + k, y + 35 + a);
        }
        g.stroke();
        x += len + 30;
      }
    }
    g.fillStyle = "#e9e3d6";
    g.fillRect(560, 30, 2, 470);
  });
}

/**
 * A window for a wall opening `width` x `height`: slim frame, faint glass and a sill. Its origin is the middle of
 * the opening's bottom edge, in the wall plane; the room is toward +z. The sill is named "sill" (glass walls drop it).
 */
export function windowUnit(width: number, height: number, frame: THREE.Material = M.brass()): THREE.Group {
  const g = new THREE.Group();
  const f = 0.045;
  box(width, f, 0.1, frame, [0, f / 2, 0], g);
  box(width, f, 0.1, frame, [0, height - f / 2, 0], g);
  box(f, height, 0.1, frame, [-width / 2 + f / 2, height / 2, 0], g);
  box(f, height, 0.1, frame, [width / 2 - f / 2, height / 2, 0], g);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(width - f * 2, height - f * 2),
    new THREE.MeshPhysicalMaterial({ color: "#dfe9f2", transmission: 0, transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false }),
  );
  pane.position.set(0, height / 2, 0);
  pane.raycast = () => {};
  g.add(pane);
  const sill = box(width + 0.12, 0.04, 0.2, M.walnut(), [0, -0.02, 0.1], g);
  sill.name = "sill";
  return g;
}

/**
 * Casing for an arch `width` x `height`: an inverted U that frames the opening and rounds its top corners into an
 * arch. Origin at the middle of the opening's bottom edge, in the wall plane; it is thick enough to cover both
 * walls of a shared wall.
 */
export function archTrim(width: number, height: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const t = 0.09;
  // the inside edge stands 1.5 cm proud of the wall's own reveal, so the two faces never fight for a pixel
  const outer = width;
  width -= 0.03;
  height -= 0.015;
  const r = Math.min(0.55, width / 2);
  const s = new THREE.Shape();
  s.moveTo(-outer / 2 - t, 0);
  s.lineTo(-outer / 2 - t, height + t);
  s.lineTo(outer / 2 + t, height + t);
  s.lineTo(outer / 2 + t, 0);
  s.lineTo(width / 2, 0);
  s.lineTo(width / 2, height - r);
  s.ellipse(-width / 2, 0, width / 2, r, 0, Math.PI, false, 0);
  s.lineTo(-width / 2, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -0.09);
  g.add(new THREE.Mesh(geo, mat));
  return g;
}

/** Rotation about y that turns a window or arch (built facing +z) to face into a room through `wall`. */
export const faceInto = (wall: Door["wall"]) => (wall === "n" ? 0 : wall === "s" ? Math.PI : wall === "w" ? Math.PI / 2 : -Math.PI / 2);
