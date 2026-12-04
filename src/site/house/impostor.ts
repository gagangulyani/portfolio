import * as THREE from "three";
import { texture } from "./assets";
import type { V3 } from "./kit";

// Trees as impostors: a real tree model (far too heavy to ship) photographed from several sides once, at build
// time, into one strip of pictures. Each tree outside is then a single upright card that turns to face you and
// shows the picture taken from your side, so a whole row of trees is one draw call and a few hundred KB.

export type Impostor = {
  /** the strip of views, side by side, view 0 seen from +z, then turning anticlockwise seen from above */
  texture: THREE.Texture;
  views: number;
  /** the tree's size in metres at scale 1 */
  width: number;
  height: number;
};

const TAU = Math.PI * 2;

let leaves: THREE.MeshStandardMaterial | null = null;
/**
 * A clipped hedge's face: a seamless tile (laid at 0.8 m) of densely packed shrub_04 sprigs (Poly Haven, CC0), baked the
 * same way as the trees. For boxes with UVs in metres.
 */
export function hedgeMaterial() {
  if (leaves) return leaves;
  const t = texture("hedge_impostor.webp");
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / 0.8);
  t.anisotropy = 4;
  return (leaves = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
}

let jac: Impostor | null = null;
/**
 * The jacaranda (Poly Haven jacaranda_tree, CC0), baked by bakeImpostor at 8 views, 360 px tall. Its size is
 * what the bake measured. One texture, shared by every row of trees.
 */
export function jacaranda(): Impostor {
  return (jac ??= { texture: texture("jacaranda_impostor.webp"), views: 8, width: 27.0, height: 19.47 });
}

/** Which of `views` pictures (taken at bearings 0, step, 2·step...) is nearest to a camera at `bearing` (radians). */
export function viewIndex(bearing: number, views: number) {
  const k = Math.round(bearing / (TAU / views)) % views;
  return k < 0 ? k + views : k;
}

/**
 * The two pictures to show for a camera at `bearing`: view `a` (the one baked at or just before it) and the next,
 * `b`, mixed by `t`. Near a baked bearing only that view shows; across the middle of the step between two bakes it
 * crossfades, so walking past a tree never snaps its picture. The card's shader does the same sums.
 */
export function viewBlend(bearing: number, views: number) {
  const f = bearing / (TAU / views);
  const fl = Math.floor(f);
  const a = ((fl % views) + views) % views;
  const x = Math.min(1, Math.max(0, (f - fl - 0.3) / 0.4));
  return { a, b: (a + 1) % views, t: x * x * (3 - 2 * x) };
}

/** How much the crown's normal leans up from facing you: a little, so a tree is lit by the sun on your side of it. */
const CROWN_UP = 0.35;
/**
 * The normal a tree card is lit with, seen from `toCam` (level, unit, from the tree to you): mostly toward you, a
 * little up. The side of a crown you see faces you, so with the sun behind the tree it is in its own shade, a dark
 * shape against the bright sky, and with the sun behind you it is lit. The card's shader does the same sums.
 */
export function crownNormal(toCam: number[]): [number, number, number] {
  const n = [toCam[0], toCam[1] + CROWN_UP, toCam[2]];
  const l = Math.hypot(n[0], n[1], n[2]);
  return [n[0] / l, n[1] / l, n[2] / l];
}

/**
 * Photograph `model` from `views` bearings around it, level, with an orthographic camera, into one strip
 * (`size` px tall, each view as wide as the tree's footprint). Soft even light, so the card can be lit again in
 * the scene. Transparent pixels take the colour of their nearest leaf, so the strip has no dark fringe when it is
 * filtered. Dev only: the result is saved as a webp in public/house/tex.
 */
export function bakeImpostor(renderer: THREE.WebGLRenderer, model: THREE.Object3D, views = 8, size = 512) {
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  // the widest the tree is, seen from any side: twice its furthest reach from the trunk's axis
  let reach = 0;
  model.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    if (!g) return;
    const p = g.getAttribute("position");
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 7) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      reach = Math.max(reach, Math.hypot(v.x - c.x, v.z - c.z));
    }
  });
  const width = reach * 2, height = box.max.y - box.min.y;
  const cellW = Math.round((size * width) / height), cellH = size;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a8070", 1.6));
  const key = new THREE.DirectionalLight("#ffffff", 1.4);
  scene.add(key, key.target, model);
  const cam = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, reach * 4 + 1);
  const rt = new THREE.WebGLRenderTarget(cellW * views, cellH, { colorSpace: THREE.SRGBColorSpace });
  const was = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), tone: renderer.toneMapping };
  renderer.setRenderTarget(rt);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor("#000000", 0);
  renderer.clear();
  rt.scissorTest = true;
  for (let k = 0; k < views; k++) {
    const a = (k / views) * TAU;
    cam.position.set(c.x + Math.sin(a) * reach * 2, (box.min.y + box.max.y) / 2, c.z + Math.cos(a) * reach * 2);
    cam.lookAt(c.x, (box.min.y + box.max.y) / 2, c.z);
    // light from above and a little to the viewer's side, the same for every view
    key.position.copy(cam.position).add(new THREE.Vector3(0, reach * 3, 0));
    key.target.position.copy(c);
    rt.viewport.set(k * cellW, 0, cellW, cellH);
    rt.scissor.set(k * cellW, 0, cellW, cellH);
    // the renderer takes a target's viewport when the target is bound: bind it again for each view
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
  }
  const w = cellW * views, h = cellH;
  const px = new Uint8Array(w * h * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.color, was.alpha);
  renderer.toneMapping = was.tone;
  rt.dispose();
  scene.remove(model);
  dilate(px, w, h, 8);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const img = canvas.getContext("2d")!.createImageData(w, h);
  // flip: GL rows run bottom-up
  for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  canvas.getContext("2d")!.putImageData(img, 0, 0);
  return { canvas, views, width, height };
}

/** Spread the colour of opaque pixels into the transparent ones around them (alpha stays 0), `passes` px deep. */
function dilate(px: Uint8Array, w: number, h: number, passes: number) {
  for (let n = 0; n < passes; n++) {
    const src = px.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (src[i + 3] > 0 || px[i + 3] > 0) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = (yy * w + xx) * 4;
          if (src[j + 3] === 0 && !(src[j] | src[j + 1] | src[j + 2])) continue;
          px[i] = src[j];
          px[i + 1] = src[j + 1];
          px[i + 2] = src[j + 2];
          break;
        }
      }
  }
}

/** The billboard: turn each card to face the camera about its own upright axis, and show the view from that side. */
function patch(shader: THREE.WebGLProgramParametersWithUniforms, views: number) {
  const pre = /* glsl */ `
    vec4 impC = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 impD = cameraPosition - impC.xyz;
    // looking down on a tree (from the Stoa) you see the top of its crown: how far above it you are, as a slope
    float impE = clamp((impD.y - 6.0) / max(length(impD.xz), 1.0), 0.0, 1.0);
    impD.y = 0.0;
    impD = length(impD) > 1e-4 ? normalize(impD) : vec3(0.0, 0.0, 1.0);
  `;
  const vary = "varying vec2 vImpUv2;\nvarying float vImpT;\n";
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${vary}`).replace(
    "#include <map_fragment>",
    /* glsl */ `
    #ifdef USE_MAP
      diffuseColor *= mix(texture2D(map, vMapUv), texture2D(map, vImpUv2), vImpT);
    #endif
    `,
  );
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${vary}`)
    .replace(
      "#include <beginnormal_vertex>",
      // lit as the side of a crown you see: facing you, a little up (crownNormal). That is a direction in the world;
      // three turns a normal by the tree's own matrix afterwards, so turn it back by that first (or each tree, set at
      // its own angle, would be lit as if facing somewhere else)
      `${pre}\n#define IMP_PRE\n vec3 objectNormal = transpose(mat3(modelMatrix * instanceMatrix)) * normalize(impD * (1.0 - impE) + vec3(0.0, ${CROWN_UP.toFixed(2)} + impE * 2.5, 0.0));\n#ifdef USE_TANGENT\n vec3 objectTangent = vec3(1.0, 0.0, 0.0);\n#endif`,
    )
    .replace(
      "#include <project_vertex>",
      /* glsl */ `
      #ifndef IMP_PRE
      ${pre}
      #endif
      float impS = length(instanceMatrix[1].xyz);
      float impYaw = atan(-instanceMatrix[0].z, instanceMatrix[0].x);
      float impStep = 6.28318530718 / ${views.toFixed(1)};
      // the two views either side of your bearing, crossfaded across the middle of the step (as viewBlend)
      float impF = (atan(impD.x, impD.z) - impYaw) / impStep;
      float impA = mod(floor(impF), ${views.toFixed(1)});
      float impB = mod(impA + 1.0, ${views.toFixed(1)});
      vImpT = smoothstep(0.3, 0.7, fract(impF));
      vec3 impRight = vec3(impD.z, 0.0, -impD.x);
      vec3 impP = impC.xyz + impRight * transformed.x * impS + vec3(0.0, transformed.y * impS, 0.0);
      vec4 mvPosition = viewMatrix * vec4(impP, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #ifdef USE_MAP
      vMapUv = vec2((impA + uv.x) / ${views.toFixed(1)}, uv.y);
      vImpUv2 = vec2((impB + uv.x) / ${views.toFixed(1)}, uv.y);
      #endif
      `,
    );
}

/**
 * Trees at `at` (ground points), each `scales[i]` times the baked size and turned `yaws[i]`, as one draw call.
 * They cast shadows too: in the shadow pass the cards turn to face the sun, so the shadow is the tree's outline.
 */
export function impostorMesh(imp: Impostor, at: V3[], scales: number[], yaws: number[] = []) {
  const geo = new THREE.PlaneGeometry(imp.width, imp.height).translate(0, imp.height / 2, 0);
  // the baked crowns come out darker than leaves are (about 0.03 reflectance): lifted to a real canopy's 0.06
  const mat = new THREE.MeshStandardMaterial({ map: imp.texture, color: new THREE.Color(1.9, 1.9, 1.9), alphaTest: 0.5, roughness: 0.9 });
  // in the shadow pass the card turns its front to the sun, and three draws casters' back faces only by default
  mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (s) => patch(s, imp.views);
  mat.customProgramCacheKey = () => `impostor${imp.views}`;
  const depth = new THREE.MeshDepthMaterial({ map: imp.texture, alphaTest: 0.5, depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => patch(s, imp.views);
  depth.customProgramCacheKey = () => `impostor${imp.views}`;
  const mesh = new THREE.InstancedMesh(geo, mat, at.length);
  mesh.customDepthMaterial = depth;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  at.forEach((v, i) => mesh.setMatrixAt(i, m.compose(p.set(...v), q.setFromAxisAngle(up, yaws[i] ?? 0), s.setScalar(scales[i] ?? 1))));
  // the cards turn, so the box that culls them is the whole row with the crowns' reach round it
  mesh.computeBoundingSphere();
  mesh.boundingSphere!.radius += (Math.max(imp.width, imp.height) * Math.max(1, ...scales)) / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.userData.ownShadow = true;
  mesh.name = "impostors";
  return mesh;
}
