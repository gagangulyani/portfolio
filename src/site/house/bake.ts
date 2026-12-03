import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const ATTRS = ["position", "normal", "uv"];

/**
 * Merge the meshes under `root` that share a material (or a `matKey`) and render layer into one mesh each, so a room of
 * small props costs a handful of draw calls instead of hundreds. Skips what `keep` names, and meshes that are
 * mirrored or transparent glass; meshes that ignore taps merge only with each other. Only call it on meshes that
 * never move again.
 */
export function mergeStatic(
  root: THREE.Object3D,
  keep: (o: THREE.Object3D) => boolean,
  matKey: (m: THREE.Material) => string = (m) => m.uuid,
) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const groups = new Map<string, { mat: THREE.Material; layers: number; ghost: boolean; list: THREE.Mesh[] }>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    // glass must sort against what is behind it; flat overlays that write no depth can share a draw call
    if (Array.isArray(m.material) || (m.material.transparent && m.material.depthWrite)) return;
    if (m.matrixWorld.determinant() < 0 || keep(m)) return;
    // hidden now means something shows it later (a load bar, a flame): merged, it would show always
    for (let p: THREE.Object3D | null = m; p && p !== root; p = p.parent) if (!p.visible) return;
    const g = m.geometry;
    if (!ATTRS.every((a) => g.getAttribute(a)) || g.morphAttributes.position) return;
    const ghost = m.raycast !== THREE.Mesh.prototype.raycast;
    const key = `${matKey(m.material)}|${m.layers.mask}|${ghost}`;
    const e = groups.get(key) ?? { mat: m.material, layers: m.layers.mask, ghost, list: [] };
    e.list.push(m);
    groups.set(key, e);
  });
  groups.forEach(({ mat, layers, ghost, list }) => {
    if (list.length < 2) return;
    const parts = list.map((m) => {
      const g = new THREE.BufferGeometry();
      ATTRS.forEach((a) => g.setAttribute(a, m.geometry.getAttribute(a).clone()));
      if (m.geometry.index) g.setIndex(m.geometry.index.clone());
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, m.matrixWorld));
      return g.index ? g.toNonIndexed() : g;
    });
    const merged = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (!merged) return;
    const one = new THREE.Mesh(merged, mat);
    one.layers.mask = layers;
    if (ghost) one.raycast = () => {};
    root.add(one);
    list.forEach((m) => m.removeFromParent());
  });
}
