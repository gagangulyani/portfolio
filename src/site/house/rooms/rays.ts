import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Preset, WindowDef } from "../daylight";
import type { V3 } from "../kit";

// Sun rays: a soft shaft of light from each window the sun shines through, down to the patch it makes on the
// floor, with a little dust drifting in the light. Faked with additive planes (a real volumetric pass is too slow
// on phones), and fading out near your eye so walking through a shaft never shows an edge.

export type Shaft = { dir: V3; length: number; strength: number };

/**
 * The shaft through `def` for the sun at `sunDir`, or null when the sun is on the inside of the window.
 * Same sums as Daylight's floor patch (sun height clamped at 0.15), so the shaft lands on the patch.
 */
export function shaftFor(def: WindowDef, sunDir: V3): Shaft | null {
  const sl = Math.hypot(...sunDir);
  const [sx, sy0, sz] = sunDir.map((v) => v / sl);
  const [nx, ny, nz] = def.normal;
  const facing = -(sx * nx + sy0 * ny + sz * nz);
  if (facing <= 0) return null;
  const y = Math.max(0.15, sy0);
  const len = Math.hypot(sx, y, sz);
  const dir: V3 = [-sx / len, -y / len, -sz / len];
  const drop = def.center[1] - def.floorY;
  return { dir, length: Math.min(5, (drop * len) / y), strength: facing };
}

const DUST = 60;

function shaftMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { color: { value: new THREE.Color() }, opacity: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float strength;
      varying vec2 vUv;
      varying float vNear;
      varying float vStrength;
      varying float vFace;
      void main() {
        vUv = uv;
        vStrength = strength;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vNear = distance(w.xyz, cameraPosition);
        // seen edge-on a sheet would be a hard line: fade it out
        vFace = abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz)));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float opacity;
      varying vec2 vUv;
      varying float vNear;
      varying float vStrength;
      varying float vFace;
      void main() {
        // soft at the sides, brightest at the window, thinning toward the floor, gone near your eye
        float side = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
        float along = mix(0.35, 1.0, vUv.y);
        float near = smoothstep(0.3, 1.5, vNear);
        float a = side * along * near * smoothstep(0.1, 0.55, vFace) * opacity * vStrength;
        gl_FragColor = vec4(color * a, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Every lit window's shaft (a soft sheet from the window to its floor patch), baked into one mesh
 * whenever the light changes, so all the rays together are a single draw call. The dust drifts in the lit shafts.
 */
export function buildRays(windows: WindowDef[], reduced: boolean) {
  const group = new THREE.Group();
  group.name = "rays";
  const mat = shaftMaterial();
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  group.add(mesh);
  // a unit quad from y 0 (the window, v = 1) to y -1 (the floor end, v = 0)
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0);
  const shafts = windows.map((def) => ({ def, shaft: null as Shaft | null }));

  // dust: a few motes, each living in one lit shaft, drifting slowly
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dg = dot.getContext("2d")!;
  const grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 32, 32);
  const dustMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: 0.025, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  group.add(dust);
  const seeds = Array.from({ length: DUST }, (_, i) => [((i * 0.6180339) % 1), ((i * 0.4142135) % 1), ((i * 0.7320508) % 1)]);
  let lit: typeof shafts = [];

  const up = new THREE.Vector3(0, 1, 0);
  const d = new THREE.Vector3();
  const n = new THREE.Vector3();
  const tx = new THREE.Vector3();
  const m = new THREE.Matrix4();
  return {
    group,
    onPreset(p: Preset) {
      const strength = p.patch * (1 - p.stars);
      const parts: THREE.BufferGeometry[] = [];
      shafts.forEach((s) => {
        s.shaft = strength > 0.01 ? shaftFor(s.def, p.sunDir) : null;
        if (!s.shaft) return;
        // a sheet as wide as the window, running from the opening along the light to the floor patch:
        // it stays inside the opening, so it never cuts through the walls beside it
        n.set(...s.def.normal);
        const across = Math.abs(n.y) > 0.5 ? tx.set(1, 0, 0) : tx.crossVectors(n, up).normalize();
        d.set(...s.shaft.dir);
        m.makeBasis(across.clone().multiplyScalar(s.def.width * 0.92), d.clone().multiplyScalar(-s.shaft.length), n);
        m.setPosition(...s.def.center);
        const g = quad.clone().applyMatrix4(m);
        g.setAttribute("strength", new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(s.shaft.strength), 1));
        parts.push(g);
      });
      mesh.geometry.dispose();
      mesh.geometry = parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry();
      parts.forEach((g) => g.dispose());
      mesh.visible = parts.length > 0;
      mat.uniforms.color.value.set(p.patchColor);
      mat.uniforms.opacity.value = strength * 0.3;
      lit = shafts.filter((s) => s.shaft);
      dustMat.color.set(p.patchColor);
      dustMat.opacity = lit.length ? Math.min(1, strength * 2) : 0;
      dust.visible = lit.length > 0;
      place(0);
    },
    update(t: number) {
      if (!lit.length || reduced) return;
      place(t);
    },
  };

  function place(t: number) {
    if (!lit.length) return;
    for (let i = 0; i < DUST; i++) {
      const s = lit[i % lit.length];
      const [u, v, w] = seeds[i];
      const along = (v + t * 0.01 * (0.5 + w)) % 1; // drifting down the light, slowly
      const sh = s.shaft!;
      const c = s.def.center;
      const spread = (u - 0.5) * s.def.width * 0.8;
      const lift = Math.sin(t * 0.3 + i) * 0.05;
      dustPos[i * 3] = c[0] + sh.dir[0] * sh.length * along + (Math.abs(s.def.normal[2]) > 0.5 ? spread : 0);
      dustPos[i * 3 + 1] = c[1] + sh.dir[1] * sh.length * along + lift;
      dustPos[i * 3 + 2] = c[2] + sh.dir[2] * sh.length * along + (Math.abs(s.def.normal[0]) > 0.5 ? spread : 0);
    }
    dustGeo.attributes.position.needsUpdate = true;
  }
}
