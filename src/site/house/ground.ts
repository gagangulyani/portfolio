import * as THREE from "three";
import type { V3 } from "./kit";

// The open ground: the meadow, the hills, the valley floor and the mountain's foot. The sun's shadow map only
// covers the house and the ground round you (daylight.ts), so the trees out on the hills cast no shadow from it;
// instead each tree's shadow is painted, soft, into a picture of the whole valley seen from above, redrawn when
// the sun moves, and the ground takes it out of the sun's light (not the sky's). The same pass breaks up the
// grass's tiling: a second, larger sampling of the same photo and slow patches of lusher and drier grass.

/** Where the painted shadows lie: world x and z from x0, z0, `size` metres square. */
const COVER = { x0: -200, z0: -200, size: 400, px: 1024 };

/** A tree's crown: centre (x, z) on the ground, radius r, and its middle h metres up. */
export type Caster = { x: number; z: number; r: number; h: number };

/**
 * Where a tree's shadow falls with the light toward `sun`, or null at night: the crown's as an ellipse (long axis
 * along the light) reaching from where the crown's underside casts to where its top does, and the trunk's from the
 * tree's foot (x, z) to (tx, tz), where the crown's begins.
 */
export function shadowOf(c: Caster, sun: V3) {
  const [sx, sy, sz] = sun;
  if (sy <= 0.05) return null;
  const flat = Math.hypot(sx, sz);
  // how far along the ground the shadow of a point y metres up lands; a low sun's is held to four crowns long,
  // shortened as a whole so it keeps its shape
  const reach = (y: number) => (y * flat) / sy;
  const ux = flat > 1e-6 ? -sx / flat : 0, uz = flat > 1e-6 ? -sz / flat : 0;
  const rawTop = reach(c.h + 0.7 * c.r), hold = rawTop > 4 * c.r ? (4 * c.r) / rawTop : 1;
  const under = reach(Math.max(0, c.h - 0.7 * c.r)) * hold, top = rawTop * hold;
  const mid = (under + top) / 2;
  return {
    x: c.x + ux * mid,
    z: c.z + uz * mid,
    across: c.r,
    along: Math.max(c.r, (top - under) / 2 + 0.6 * c.r),
    angle: Math.atan2(uz, ux),
    tx: c.x + ux * under,
    tz: c.z + uz * under,
  };
}

const casters: Caster[] = [];
/** Add trees whose shadows the open ground shows. */
export function castOnGround(list: Caster[]) {
  casters.push(...list);
}

const white = () => {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};

/** The uniforms every ground material shares. */
export const groundUniforms = {
  groundShade: { value: white() as THREE.Texture },
  groundNoise: { value: white() as THREE.Texture },
  groundCover: { value: new THREE.Vector3(COVER.x0, COVER.z0, COVER.size) },
  // the real shadow map's middle and reach: the painted shadows fade out inside it, so none is doubled
  shadeCentre: { value: new THREE.Vector3() },
  shadeR: { value: 24 },
};

let canvas: HTMLCanvasElement | null = null;
let shadeTex: THREE.CanvasTexture | null = null;
const lastSun = new THREE.Vector3();

/** Draw the trees' shadows for light toward `sun`. Redone only once the sun has moved two degrees. */
export function paintGroundShade(sun: V3) {
  if (typeof document === "undefined") return;
  const dir = new THREE.Vector3(...sun).normalize();
  if (shadeTex && lastSun.lengthSq() > 0 && dir.angleTo(lastSun) < 0.035) return;
  lastSun.copy(dir);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = COVER.px;
    shadeTex = new THREE.CanvasTexture(canvas);
    shadeTex.colorSpace = THREE.NoColorSpace;
    shadeTex.flipY = false; // row 0 is z0, as the shader reads it
    groundUniforms.groundShade.value = shadeTex;
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, COVER.px, COVER.px);
  const k = COVER.px / COVER.size;
  for (const c of casters) {
    const s = shadowOf(c, [dir.x, dir.y, dir.z]);
    if (!s) continue;
    // the trunk's: a dark stroke from the foot to under the crown
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.strokeStyle = "rgba(0,0,0,0.55)";
    g.lineWidth = Math.max(1, 0.12 * c.r * k);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo((c.x - COVER.x0) * k, (c.z - COVER.z0) * k);
    g.lineTo((s.tx - COVER.x0) * k, (s.tz - COVER.z0) * k);
    g.stroke();
    g.translate((s.x - COVER.x0) * k, (s.z - COVER.z0) * k);
    g.rotate(s.angle);
    g.scale(s.along * k, s.across * k);
    // a crown lets some light through: dark at its heart, soft at its edge
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, "rgba(0,0,0,0.78)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.62)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, 1, 0, Math.PI * 2);
    g.fill();
  }
  shadeTex!.needsUpdate = true;
}

/** Smooth value noise, tiling every 256 texels: the patches of lusher and drier grass. */
function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  const lattice = (n: number, seed: number) => {
    const g = new Float32Array(n * n);
    let s = seed;
    for (let i = 0; i < g.length; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      g[i] = s / 4294967296;
    }
    return (x: number, y: number) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const at = (a: number, b: number) => g[(((b % n) + n) % n) * n + (((a % n) + n) % n)];
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
      const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
      return top + (bot - top) * sy;
    };
  };
  // three independent fields, one per channel, each two octaves
  const fields = [lattice(8, 11), lattice(16, 23), lattice(8, 37), lattice(16, 41), lattice(4, 53), lattice(32, 67)];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const a = fields[ch * 2], b = fields[ch * 2 + 1];
        const f1 = [8, 16, 4][ch] / N, f2 = [16, 32, 32][ch] / N;
        data[i + ch] = Math.round(255 * (0.7 * a(x * f1, y * f1) + 0.3 * b(x * f2, y * f2)));
      }
      data[i + 3] = 255;
    }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

let noiseMade = false;

/**
 * Make `mat` open ground: it shows the painted tree shadows and its grass stops repeating. Keeps whatever the
 * material already did in onBeforeCompile (the haze over the far floor).
 */
export function groundMaterial<T extends THREE.MeshStandardMaterial>(mat: T): T {
  if (!noiseMade) {
    groundUniforms.groundNoise.value = noiseTexture();
    noiseMade = true;
  }
  const before = mat.onBeforeCompile.bind(mat);
  const key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    before(sh, r);
    Object.assign(sh.uniforms, groundUniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGroundW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvGroundW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vGroundW;
        uniform sampler2D groundShade, groundNoise;
        uniform vec3 groundCover, shadeCentre;
        uniform float shadeR;`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec3 gN = texture2D(groundNoise, vGroundW.xz / 140.0).rgb;
        #ifdef USE_MAP
          // the same grass photo, sampled again larger and turned, faded in and out in slow patches: no grid
          vec2 gUv2 = mat2(0.81, -0.59, 0.59, 0.81) * vMapUv * 0.37 + vec2(0.31, 0.71);
          vec3 gAlt = diffuse * texture2D(map, gUv2).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, gAlt, smoothstep(0.3, 0.7, gN.r));
        #endif
        // lusher and drier patches, and the light and dark of uneven ground
        diffuseColor.rgb *= 0.8 + 0.4 * gN.g;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.05, 0.68), smoothstep(0.55, 0.85, gN.b) * 0.7);`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        {
          vec2 gUv = (vGroundW.xz - groundCover.xy) / groundCover.z;
          float gShade = texture2D(groundShade, gUv).r;
          if (gUv.x < 0.0 || gUv.y < 0.0 || gUv.x > 1.0 || gUv.y > 1.0) gShade = 1.0;
          // inside the real shadow map's reach the trees cast their own shadows
          gShade = mix(1.0, gShade, smoothstep(shadeR - 6.0, shadeR, length(vGroundW.xz - shadeCentre.xz)));
          reflectedLight.directDiffuse *= gShade;
          // grass and soil are matte: little of the sheen a rough plane still gets at a glancing angle
          reflectedLight.directSpecular *= gShade * 0.25;
          reflectedLight.indirectSpecular *= 0.35;
        }`,
      );
  };
  mat.customProgramCacheKey = () => key() + "|ground";
  // the bake merges look-alike materials: keep the ground's apart from plain ones
  mat.userData.surface = `${mat.userData.surface ?? ""}|ground`;
  return mat;
}
