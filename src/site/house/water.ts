import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Water for the lake, the river and the river's parted walls. One wave function is shared by the GPU (the surface)
// and the CPU (the boat riding it). The surface shows its depth (sandy and clear at the edge, teal, then deep
// blue-green), reflects the sky (and, on a computer, the scene, through a half-size mirror drawn only while the
// water is in view), catches a glint of the sun or the moon, and gets rain rings and shore foam.

/** Three deep-water swells: direction, wavelength (m), share of the height. */
const SWELLS = [
  { dir: [0.8, 0.6], len: 6.5, share: 0.6 },
  { dir: [-0.42, 0.91], len: 3.1, share: 0.27 },
  { dir: [0.96, -0.28], len: 1.6, share: 0.13 },
];
/** The tallest the waves get, in a storm (m). */
export const WAVE_AMP = 0.28;
const K = SWELLS.map((s) => (2 * Math.PI) / s.len);
const W = K.map((k) => Math.sqrt(9.81 * k)); // deep water: ω² = g·k

/** Water height at (x, z), time t, with the weather's wave level 0..1. */
export function waveHeight(x: number, z: number, t: number, level: number): number {
  if (!level) return 0;
  let h = 0;
  SWELLS.forEach((s, i) => (h += s.share * Math.sin(K[i] * (s.dir[0] * x + s.dir[1] * z) - W[i] * t + i * 1.7)));
  return WAVE_AMP * level * h;
}

/** The open water's surface: the waves, lifted by their own height so a trough never falls below the still level. */
export function surfaceHeight(x: number, z: number, t: number, level: number): number {
  return waveHeight(x, z, t, level) + WAVE_AMP * level;
}

const WAVES_GLSL = /* glsl */ `
  float waveAt(vec2 p, float t, float level) {
    float h = 0.0;
    ${SWELLS.map((s, i) => `h += ${s.share.toFixed(3)} * sin(${K[i].toFixed(5)} * dot(vec2(${s.dir[0]}, ${s.dir[1]}), p) - ${W[i].toFixed(5)} * t + ${(i * 1.7).toFixed(2)});`).join("\n    ")}
    return ${WAVE_AMP.toFixed(3)} * level * h;
  }
`;

/** How a 2.6 m boat at (x, z) heading `yaw` sits on the waves: height, pitch (bow up) and roll. */
export function boatPose(x: number, z: number, yaw: number, t: number, level: number) {
  if (!level) return { y: 0, pitch: 0, roll: 0 };
  const fx = Math.cos(yaw), fz = -Math.sin(yaw); // along the hull (its +x)
  const at = (along: number, across: number) => surfaceHeight(x + fx * along - fz * across, z + fz * along + fx * across, t, level);
  const bow = at(1.2, 0), stern = at(-1.2, 0), port = at(0, 0.45), star = at(0, -0.45);
  return { y: (bow + stern + port + star + at(0, 0)) / 5, pitch: Math.atan2(bow - stern, 2.4), roll: Math.atan2(port - star, 0.9) };
}

export type WaterLook = {
  time: { value: number };
  level: { value: number };
  rain: { value: number };
  sunDir: { value: THREE.Vector3 };
  sunColor: { value: THREE.Color };
  sunK: { value: number };
  skyTop: { value: THREE.Color };
  skyHorizon: { value: THREE.Color };
  light: { value: number };
  flash: { value: number };
};

/** Uniforms every water surface shares: the sky, the sun, the weather. */
export function waterLook(): WaterLook {
  return {
    time: { value: 0 },
    level: { value: 0.2 },
    rain: { value: 0 },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color() },
    sunK: { value: 1 },
    skyTop: { value: new THREE.Color() },
    skyHorizon: { value: new THREE.Color() },
    light: { value: 1 },
    flash: { value: 0 },
  };
}

const VERT = /* glsl */ `
  attribute float depth;
  uniform float time, level;
  uniform float lift, gap, wallW, drain, bedY, midZ;
  uniform mat4 textureMatrix;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vMirror;
  varying float vLift;
  varying vec2 vPileGrad;
  // the slope of smoothstep(a, b, x) at x
  float dSmooth(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return 6.0 * t * (1.0 - t) / (b - a); }
  ${WAVES_GLSL}
  #include <fog_pars_vertex>
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    // shallow water barely moves; the walls' backs slope away from the gap
    float calm = smoothstep(0.0, 1.2, depth);
    float side = abs(w.x) - gap * 0.5;
    // a mass of water held up beside the gap: level on top for a few metres, then falling away to the river's own
    // level; it tapers to nothing toward each bank, so its ends meet the shore instead of standing as a cut sheet
    float across = 1.0 - smoothstep(wallW * 0.8, wallW * 0.8 + 12.0, side), along = smoothstep(0.1, 2.6, depth);
    float pile = lift * across * step(0.0, side) * along;
    // the pile's own smooth slope, so its back is lit as a curve and not as the grid's flat facets (the depth
    // falls 0.9 m per metre toward each bank, until it reaches 3 m)
    float dDepth = depth < 2.99 ? 0.9 * sign(midZ - w.z) : 0.0;
    vPileGrad = lift * step(0.0, side) * vec2(-dSmooth(wallW * 0.8, wallW * 0.8 + 12.0, side) * sign(w.x) * along, across * dSmooth(0.1, 2.6, depth) * dDepth);
    // lifted by the waves' height, so a trough never shows the shore under the water
    w.y += (waveAt(w.xz, time, level) + ${WAVE_AMP.toFixed(3)} * level) * calm * (1.0 - min(1.0, pile)) + pile;
    // inside the gap the water drains away to below the bed; the columns at its edge make the walls' faces
    w.y = mix(w.y, bedY - 0.15, drain * (1.0 - step(0.0, side)));
    vLift = pile;
    vWorld = w.xyz;
    vDepth = depth;
    vMirror = textureMatrix * vec4(position, 1.0);
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAG = /* glsl */ `
  uniform float time, level, rain, sunK, light, flash, reflectK, gap, lift, flow;
  uniform vec3 sunDir, sunColor, skyTop, skyHorizon;
  uniform sampler2D tDiffuse;
  uniform vec2 boat;
  varying vec3 vWorld;
  varying float vDepth;
  varying vec4 vMirror;
  varying float vLift;
  varying vec2 vPileGrad;
  ${WAVES_GLSL}
  #include <fog_pars_fragment>
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  // fine ripples: two layers of noise drifting different ways (downstream too, on the river), as a normal
  vec2 ripple(vec2 p) {
    vec2 a = p * 1.7 + vec2(time * 0.25 + flow * time, time * 0.11);
    vec2 b = p * 3.9 - vec2(time * 0.17 - flow * time * 1.3, time * 0.31);
    float e = 0.08;
    float n0 = noise(a) + 0.5 * noise(b);
    float nx = noise(a + vec2(e, 0.0)) + 0.5 * noise(b + vec2(e, 0.0));
    float nz = noise(a + vec2(0.0, e)) + 0.5 * noise(b + vec2(0.0, e));
    return vec2(nx - n0, nz - n0) / e;
  }
  // a rain ring: each 0.8 m cell has a drop landing at its own moment, its ring spreading and fading
  float rings(vec2 p) {
    vec2 c = floor(p / 0.8);
    vec2 f = fract(p / 0.8) - 0.5;
    float r = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 o = vec2(hash(c + float(i) * 7.1), hash(c + 3.3 + float(i))) - 0.5;
      float age = fract(time * 1.1 + hash(c * 1.7 + float(i)));
      float d = length(f - o * 0.5);
      r += smoothstep(0.04, 0.0, abs(d - age * 0.45)) * (1.0 - age);
    }
    return r;
  }
  void main() {
    float e = 0.15;
    float h0 = waveAt(vWorld.xz, time, level);
    vec2 slope = vec2(waveAt(vWorld.xz + vec2(e, 0.0), time, level) - h0, waveAt(vWorld.xz + vec2(0.0, e), time, level) - h0) / e;
    slope += ripple(vWorld.xz) * (0.05 + 0.12 * level);
    // ripples spreading from the boat
    float bd = length(vWorld.xz - boat);
    slope += normalize(vWorld.xz - boat + 1e-4) * sin(bd * 9.0 - time * 5.0) * exp(-bd * 1.2) * 0.12 * step(0.01, length(boat));
    float rr = rings(vWorld.xz) * rain;
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 v = normalize(cameraPosition - vWorld);
    // on the walls the surface stands up: light it by its real slope
    vec3 gn = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (dot(gn, v) < 0.0) gn = -gn;
    // the faces at the gap stand upright and keep their own normal; everywhere else the pile's smooth slope
    if (abs(gn.y) > 0.2) gn = normalize(vec3(-vPileGrad.x, 1.0, -vPileGrad.y));
    // lifted water follows its own slope (with the ripples on it); only its steep faces count as the walls
    float lifted = smoothstep(0.02, 0.3, vLift);
    n = normalize(mix(n, normalize(gn + vec3(-slope.x, 0.0, -slope.y) * 0.6), lifted));
    float wall = smoothstep(0.35, 0.8, 1.0 - abs(gn.y)) * lifted;
    float ndv = max(dot(n, v), 0.0);
    float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
    // what the water reflects: the sky's gradient, or the scene through the mirror (bent by the waves)
    vec3 rd = reflect(-v, n);
    vec3 sky = mix(skyHorizon, skyTop, smoothstep(0.0, 0.6, rd.y));
    vec2 uv = vMirror.xy / vMirror.w + n.xz * 0.04;
    vec3 mirror = texture2D(tDiffuse, uv).rgb;
    vec3 refl = mix(sky, mirror, reflectK * step(vLift, 0.01));
    // the walls show their own deep colour far more than the sky
    fres *= 1.0 - 0.85 * wall;
    // the water's own colour by depth: sand showing through at the edge, teal, then deep blue-green
    vec3 sand = vec3(0.62, 0.55, 0.40), teal = vec3(0.08, 0.36, 0.38), deep = vec3(0.02, 0.10, 0.14);
    vec3 body = mix(sand, teal, smoothstep(0.0, 0.8, vDepth));
    body = mix(body, deep, smoothstep(0.8, 3.0, vDepth));
    // water piled up is deep water, however shallow the river under it
    body = mix(body, deep, lifted);
    // lit by the sun (or moon) through the surface, and by the sky
    float sunUp = max(sunDir.y, 0.0);
    body *= (0.18 + 0.55 * sunK * sunUp) * light + 0.05;
    // the piled-up water: deep green-blue in its body, light coming through only near the crest, and streaks of
    // water sliding down its faces
    float crest = smoothstep(0.55, 1.0, vLift / max(lift, 0.01));
    body = mix(body, vec3(0.015, 0.075, 0.085) * light + 0.02, wall * (1.0 - crest));
    body += vec3(0.03, 0.15, 0.15) * crest * wall * light;
    body *= 1.0 + wall * (0.35 * noise(vec2(vWorld.z * 2.2 + vWorld.x * 0.7, vWorld.y * 0.35 + time * 1.4)) - 0.15);
    vec3 col = mix(body, refl, fres);
    // the glint: a long streak when the sun (or the moon) is low
    float spec = pow(max(dot(rd, sunDir), 0.0), mix(900.0, 160.0, smoothstep(0.5, 0.05, sunDir.y)));
    col += sunColor * spec * sunK * 2.5;
    // foam: along the shore, and where the walls break at the top
    float foam = smoothstep(0.35, 0.0, vDepth) * smoothstep(0.45, 0.75, noise(vWorld.xz * 2.5 + time * 0.3));
    // a thin lip of foam along the walls' tops
    foam += smoothstep(0.93, 1.0, vLift / max(lift, 0.01)) * step(0.05, lift) * smoothstep(0.35, 0.7, noise(vWorld.xz * 5.0 - time));
    col = mix(col, vec3(0.85, 0.9, 0.92) * light, clamp(foam, 0.0, 1.0) * 0.6);
    col += vec3(0.6, 0.65, 0.7) * rr * 0.35 * light;
    col += vec3(0.5, 0.55, 0.75) * flash * 0.3;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/**
 * A water surface: a grid in the xz plane (`geo`, with a `depth` attribute in metres), drawn with the shared look.
 * With `mirror`, a half-size reflection of the scene's layer 1 is drawn into it while it is in view.
 */
export function waterSurface(geo: THREE.BufferGeometry, look: WaterLook, mirror: { width: number; height: number } | null, extra: Record<string, { value: unknown }> = {}) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: new THREE.Matrix4() },
    color: { value: new THREE.Color() },
    reflectK: { value: mirror ? 0.85 : 0 },
    lift: { value: 0 },
    gap: { value: 0 },
    wallW: { value: 3 },
    midZ: { value: 0 },
    drain: { value: 0 },
    bedY: { value: 0 },
    flow: { value: 0 },
    boat: { value: new THREE.Vector2() },
  };
  const shader = { name: "water", uniforms, vertexShader: VERT, fragmentShader: FRAG };
  let mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  if (mirror) {
    mesh = new Reflector(geo, { textureWidth: mirror.width, textureHeight: mirror.height, clipBias: 0.02, shader, multisample: 0 }) as unknown as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  } else {
    mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...shader, uniforms: THREE.UniformsUtils.clone(uniforms) }));
    // a 1x1 stand-in so the sampler is never empty
    const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    black.needsUpdate = true;
    mesh.material.uniforms.tDiffuse.value = black;
  }
  const m = mesh.material;
  m.fog = true;
  m.side = THREE.DoubleSide;
  // the shared uniforms are the same objects on every surface, so one update reaches them all
  Object.assign(m.uniforms, look, extra);
  mesh.raycast = () => {};
  mesh.userData.keep = true; // its own material and mirror: kept out of the bake
  return mesh;
}

/**
 * A grid for a water surface over x0..x1, z0..z1 (in the xz plane, y 0), with `depth(x, z)` stored per vertex.
 * `xs` gives the columns (so the river can be fine where it parts and coarse elsewhere).
 */
export function waterGrid(xs: number[], z0: number, z1: number, rows: number, depth: (x: number, z: number) => number) {
  const pos: number[] = [], dep: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const z = z0 + ((z1 - z0) * j) / rows;
    for (const x of xs) {
      // in the plane's own space (x, -z), laid flat by rotating -90° about x
      pos.push(x, -z, 0);
      dep.push(depth(x, z));
    }
  }
  const n = xs.length;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("depth", new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 4; // the walls rise up to 4 m off the plane
  return g;
}

/** An oval of water `rx` by `rz` (in the xz plane, y 0), deepest (`deep` m) in the middle, shallow at the shore. */
export function waterDisc(rx: number, rz: number, deep: number, rings = 12, segs = 56) {
  const pos: number[] = [0, 0, 0], dep: number[] = [deep], idx: number[] = [];
  for (let j = 1; j <= rings; j++) {
    const r = j / rings;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pos.push(Math.cos(a) * rx * r, Math.sin(a) * rz * r, 0);
      dep.push(deep * (1 - r * r));
    }
  }
  for (let i = 0; i < segs; i++) idx.push(0, 1 + i, 1 + ((i + 1) % segs));
  for (let j = 1; j < rings; j++)
    for (let i = 0; i < segs; i++) {
      const a = 1 + (j - 1) * segs + i, b = 1 + (j - 1) * segs + ((i + 1) % segs), c = a + segs, d = b + segs;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("depth", new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 1;
  return g;
}
