import * as THREE from "three";
import { surface, uvTimes } from "../assets";
import { impostorMesh, jacaranda } from "../impostor";
import { castOnGround, groundMaterial } from "../ground";
import { southHill, treeCrown } from "./calm";
import { FOOT, LEDGE, LEDGE_Y, RIVER, SLOPE } from "../outdoor";
import { FOOTPRINTS, trailGap, trailGround } from "../trail";
import type { Preset } from "../daylight";
import { hash } from "../life";
import type { Side } from "./calm";

// Mountains round the valley, built here from noise (nothing downloaded). To the north, past the river, the near
// mountain: its front a steady slope the trail climbs in switchbacks to the ledge the Stoa stands on, a cliff
// behind, and the snowy peak above. All round, further rings of peaks fading blue into the haze.

/** Smooth value noise, 0..1. */
function noise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const h = (a: number, b: number) => hash(a * 0.137 + 3.1, b * 1.731 + 7.7);
  const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Ridged noise, 0..1: sharp crests, like eroded rock. */
export function ridged(x: number, z: number, octaves = 5) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise(x * f, z * f) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};


/** The north mountain's height at (x, z). Exactly the trail's height along the trail, and flat on the ledge. */
export function northHeight(x: number, z: number) {
  const u = FOOT - z;
  // south of the foot the valley is level, but for the bank the first flight is built up on
  if (u <= 0) return trailGap(x, z) < 6 ? Math.max(0, trailGround(x, z, 0)) : 0;
  // the front: the slope the trail climbs, up to the ledge, then a cliff behind it; it falls away to either side
  let front = u < (LEDGE_Y / SLOPE) ? SLOPE * u : u <= FOOT - LEDGE.z1 + 0.6 ? LEDGE_Y : LEDGE_Y + (u - (FOOT - LEDGE.z1 + 0.6)) * 2.6;
  front = Math.min(front, 150) * (1 - smooth(24, 52, Math.abs(x)));
  const peak = 128 * Math.exp(-((x / 58) ** 2 + ((z + 128) / 42) ** 2));
  let h = Math.max(front, peak);
  // rough rock everywhere except near the trail and on the ledge
  const trail = trailGap(x, z);
  const onLedge = x > LEDGE.x0 - 1.5 && x < LEDGE.x1 + 1.5 && z < LEDGE.z0 + 1 && z > LEDGE.z1 - 0.6;
  // the rock stays smooth for a few metres either side of the trail, so no spur stands against its walls
  const rough = onLedge ? 0 : smooth(2, 9, trail) * smooth(0, 6, u);
  h += (ridged(x * 0.03, z * 0.03) - 0.35) * 22 * rough * smooth(0, 30, h);
  // gullies and spurs running down the face, the way water cuts it: rounded, not spiked
  const g = ridged(x * 0.11 + 5, z * 0.022, 3);
  h += (Math.sqrt(g) - 0.65) * 4 * rough * smooth(2, 14, h);
  // the trail cut into it, with its banks
  if (trail < 6) h = trailGround(x, z, h);
  // the ledge is flat, except where the last flight climbs past its front, held back by the terrace wall
  if (onLedge && x > LEDGE.x0 - 0.5 && x < LEDGE.x1 + 0.5 && z < LEDGE.z0 + 0.5 && trail > 0.4) h = LEDGE_Y - 0.02;
  // and nothing of the trail's banks rises over the terrace
  if (x > LEDGE.x0 - 0.5 && x < LEDGE.x1 + 0.5 && z < LEDGE.z0 + 0.5 && z > LEDGE.z1 - 0.6) h = Math.min(h, LEDGE_Y - 0.02);
  return Math.max(0, h);
}

/** Lambert/Standard material with the scene's fog, held back so far peaks keep their shape in the haze. */
function hazy<T extends THREE.Material>(mat: T, keep = 0.82): T {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <fog_fragment>",
      `#ifdef USE_FOG
        float fogF = smoothstep(fogNear, fogFar, vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(fogF, ${keep.toFixed(2)}));
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => "hazy" + keep;
  return mat;
}

type Palette = { rock: string; dark: string; warm: string; grass: string; scrub: string; snow: string };
const NEAR: Palette = { rock: "#716b64", dark: "#3f3a35", warm: "#86705a", grass: "#6a8546", scrub: "#4f6236", snow: "#f2f5f9" };
const FAR: Palette = { rock: "#6c6f78", dark: "#454852", warm: "#7a7268", grass: "#5f7550", scrub: "#4c5d45", snow: "#eef2f8" };

/**
 * Colour by height, steepness and the lie of the rock: grass on gentle ground and scrub in patches on the lower
 * slopes, rock in layered bands (some warmer, iron-stained) with dark gullies, and snow on the tops, lying only
 * where it is not too steep to hold.
 */
function paint(geo: THREE.BufferGeometry, snowLine: number, pal: Palette) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const C = (h: string) => new THREE.Color(h);
  const rock = C(pal.rock), dark = C(pal.dark), warm = C(pal.warm), grass = C(pal.grass), scrub = C(pal.scrub), snow = C(pal.snow);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), up = n.getY(i), x = p.getX(i), z = p.getZ(i);
    // layered rock: bands that wander with the noise
    const band = Math.sin(y * 0.55 + noise(x * 0.05, z * 0.05) * 5);
    c.copy(rock).lerp(warm, smooth(0.35, 0.9, band) * 0.6 * noise(x * 0.02 + 9, z * 0.02));
    // gullies: the creases of the ridged noise run dark
    c.lerp(dark, smooth(0.45, 0.85, 1 - ridged(x * 0.045 + 3, z * 0.045 + 1, 3)) * 0.75);
    c.lerp(dark, (noise(x * 0.4, z * 0.4) - 0.5) * 0.25);
    // green where it is gentle enough to hold soil, and scrub in patches lower down
    const low = 1 - smooth(snowLine * 0.35, snowLine * 0.7, y);
    c.lerp(grass, smooth(0.66, 0.88, up) * low);
    c.lerp(scrub, smooth(0.5, 0.75, noise(x * 0.07, z * 0.07)) * smooth(0.35, 0.55, up) * low * 0.85);
    const line = snowLine + (noise(x * 0.04, z * 0.04) - 0.5) * 30;
    c.lerp(snow, smooth(line, line + 12, y) * smooth(0.3, 0.62, up));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/** Points from a to b `step` apart, `fine` apart inside [f0, f1]. */
function ticks(a: number, b: number, step: number, f0: number, f1: number, fine: number) {
  const out: number[] = [];
  for (let v = a; v < b - 1e-6; ) {
    out.push(v);
    v += v >= f0 - 1e-6 && v < f1 ? fine : step;
    if (v > f0 && out[out.length - 1] < f0) v = Math.max(v - (v - f0), f0);
  }
  out.push(b);
  return out;
}

/**
 * The ground as a grid `step` apart, denser (`fine`) over the window `dense` round the trail, where the steps,
 * walls and banks change height within a metre and a coarse grid would draw slope across the treads.
 */
function grid(x0: number, x1: number, z0: number, z1: number, step: number, height: (x: number, z: number) => number, dense?: { x0: number; x1: number; z0: number; z1: number; fine: number }) {
  const xs = dense ? ticks(x0, x1, step, dense.x0, dense.x1, dense.fine) : ticks(x0, x1, step, 0, 0, step);
  const zs = dense ? ticks(z0, z1, step, dense.z0, dense.z1, dense.fine) : ticks(z0, z1, step, 0, 0, step);
  const pos = new Float32Array(xs.length * zs.length * 3), uv = new Float32Array(xs.length * zs.length * 2), idx: number[] = [];
  let k = 0;
  for (const z of zs)
    for (const x of xs) {
      const y = height(x, z);
      pos.set([x, y, z], k * 3);
      // texture in metres, stretched less on the steep faces
      uv.set([x, -z + y * 0.6], k * 2);
      k++;
    }
  const n = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/**
 * The far peaks' height, before they are faded in and out at the ring's edges. The ground is pushed about by a
 * slow noise first, so the ridges wander and branch the way eroded ones do rather than lining up on the noise's
 * grid; and it carries no detail finer than the ring's points are apart (6-12 m), which would only alias into
 * streaks and spikes.
 */
export function farHeight(x: number, z: number, seed: number) {
  const wx = x + (noise(x * 0.004 + seed, z * 0.004) - 0.5) * 90;
  const wz = z + (noise(x * 0.004 - 7, z * 0.004 + seed) - 0.5) * 90;
  return 20 + 160 * ridged(wx * 0.0075 + seed, wz * 0.0075 - seed, 4);
}

/** A ring of peaks round the valley, `r0`..`r1` from the house, built on a polar grid. */
function ring(r0: number, r1: number, segs: number, rings: number, seed: number) {
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    // rings closer together near the inside edge, where the foothills are seen closest
    const k = (j / rings) ** 1.3;
    const r = r0 + (r1 - r0) * k;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // rising from the valley floor through foothills to the crests, then falling away behind them; the ridges
      // are noise over the ground itself, so spurs and valleys run in every direction, not only round the ring
      const env = smooth(0, 0.45, k) * (1 - smooth(0.75, 1, k)) * (0.45 + 0.55 * noise(x * 0.004 + seed, z * 0.004));
      const y = j === 0 ? -1 : farHeight(x, z, seed) * env;
      pos.push(x, y, z);
    }
  }
  const n = segs + 1;
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < segs; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function buildMountains(): Side {
  const group = new THREE.Group();
  group.name = "mountains";

  // the valley floor out to the mountains, open where the river runs
  const floorMat = groundMaterial(hazy(surface("lawn", { color: "#93ad7a", tile: 6 }), 0.9));
  const south = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(1400, 700), 1400, 700), floorMat);
  south.rotation.x = -Math.PI / 2;
  south.position.set(0, -0.07, RIVER.south + 350);
  const north = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(1400, 700), 1400, 700), floorMat);
  north.rotation.x = -Math.PI / 2;
  north.position.set(0, -0.07, RIVER.north - 350);
  group.add(south, north);

  // the north mountain, with the trail's bench and the ledge in it
  const rock = groundMaterial(hazy(surface("rock", { color: "#ffffff", tile: 5, normal: 0.3, bumpsOnly: true })));
  rock.vertexColors = true;
  // not drawn inside the trail's stone, which goes metres deep there: no slope ever shows over a step
  {
    const before = rock.onBeforeCompile.bind(rock), key = rock.customProgramCacheKey.bind(rock);
    const rects = FOOTPRINTS.map((r) => new THREE.Vector4(r.cx, r.cz, r.ux, r.uz)), sizes = FOOTPRINTS.map((r) => new THREE.Vector2(r.hl, r.hw));
    rock.onBeforeCompile = (sh, r) => {
      before(sh, r);
      sh.uniforms.trailRects = { value: rects };
      sh.uniforms.trailSizes = { value: sizes };
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\nuniform vec4 trailRects[${rects.length}];\nuniform vec2 trailSizes[${rects.length}];`)
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          for (int i = 0; i < ${rects.length}; i++) {
            vec2 d = vGroundW.xz - trailRects[i].xy;
            if (abs(dot(d, trailRects[i].zw)) < trailSizes[i].x && abs(dot(d, vec2(-trailRects[i].w, trailRects[i].z))) < trailSizes[i].y) discard;
          }`,
        );
    };
    rock.customProgramCacheKey = () => key() + "|trail-cut";
  }
  // the rock photo is too dark to carry colour: its bumps stay, the paint (grass, rock, snow) is the colour
  const ng = grid(-140, 140, -190, FOOT + 5, 2.5, northHeight, { x0: -16, x1: 16, z0: -67, z1: FOOT + 5, fine: 0.4 });
  paint(ng, 92, NEAR);
  const near = new THREE.Mesh(ng, rock);
  near.userData.ownShadow = true;
  near.userData.keep = true;
  near.receiveShadow = true;
  group.add(near);

  // the rings of far peaks, one mesh each, flat-lit by the sky and fading into the haze
  // the further ring sinks deeper into the haze, the way distance pales real mountains; the snow lies lower than
  // on the near peak, so their tops read as high country from the valley
  for (const [r0, r1, seed, keep] of [[150, 330, 1.3, 0.7], [300, 620, 4.7, 0.84]] as const) {
    const g = ring(r0, r1, 320, 44, seed);
    paint(g, 90, FAR);
    const m = new THREE.Mesh(g, hazy(new THREE.MeshLambertMaterial({ vertexColors: true }), keep));
    m.userData.ownShadow = true;
    m.userData.keep = true; // its colours live in a vertex attribute the bake would drop
    group.add(m);
  }

  // trees scattered over the valley floor, either side of the house and across the river
  const trees: [number, number, number][] = [];
  for (let i = 0; trees.length < 46 && i < 400; i++) {
    const x = (hash(81, i) - 0.5) * 260, z = (hash(82, i) - 0.5) * 220 - 20;
    const clear = Math.abs(x) < 34 && z > -48 && z < 44; // the plot, the meadow, the river crossing, the trail
    const river = z < RIVER.south + 2 && z > RIVER.north - 2;
    // standing on the ground where it is: the south hills rise under some of them
    if (!clear && !river && northHeight(x, z) < 1) trees.push([x, southHill(x, z) - 0.15, z]);
  }
  const treeScale = trees.map((_, i) => 0.3 + hash(83, i) * 0.15);
  group.add(impostorMesh(jacaranda(), trees, treeScale, trees.map((_, i) => hash(84, i) * 6.28)));
  castOnGround(trees.map(([x, , z], i) => treeCrown(x, z, treeScale[i])));

  // scrub and small trees clinging to the mountain's lower slopes, clear of the trail and the ledge
  const bush: [number, number, number][] = [];
  for (let i = 0; bush.length < 90 && i < 2000; i++) {
    const x = (hash(85, i) - 0.5) * 120, z = FOOT - 2 - hash(86, i) * 50;
    const y = northHeight(x, z);
    if (y < 1 || y > 55 || trailGap(x, z) < 3.5) continue;
    if (x > LEDGE.x0 - 3 && x < LEDGE.x1 + 3 && z < LEDGE.z0 + 3) continue;
    // more of them low down, where there is soil
    if (hash(87, i) > 1 - y / 70) continue;
    bush.push([x, y - 0.3, z]);
  }
  const bushScale = bush.map((_, i) => 0.09 + hash(88, i) * 0.1);
  group.add(impostorMesh(jacaranda(), bush, bushScale, bush.map((_, i) => hash(89, i) * 6.28)));
  castOnGround(bush.map(([x, , z], i) => treeCrown(x, z, bushScale[i])));

  group.traverse((o) => {
    o.raycast = () => {};
    // the water's mirror shows the mountains
    o.layers.enable(1);
  });
  return {
    group,
    update() {},
    onPreset(_p: Preset) {},
  };
}
