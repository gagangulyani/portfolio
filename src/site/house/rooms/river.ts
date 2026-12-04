import * as THREE from "three";
import { instances, surface, uvTimes } from "../assets";
import { PART_NEAR, RIVER, partLevel, wallHeight } from "../outdoor";
import { setRiverOpen } from "../plan";
import { waterGrid, waterSurface, type WaterLook } from "../water";
import type { Preset } from "../daylight";
import { hash } from "../life";
import type { Side } from "./calm";

// The river across the valley north of the house, between the back gate and the mountain. Walk up to its bank
// and the water along the path rises into two walls, the bed draining dry between them, so you can cross; once
// you are clear of it, the walls fall back and the river closes.

/** The crossing's middle line: x 0, from the south bank to the north. */
const crossingDistance = (x: number, z: number) => Math.hypot(x, z > RIVER.south ? z - RIVER.south : z < RIVER.north ? z - RIVER.north : 0);

export function buildRiver(look: WaterLook, reduced: boolean, mirror: { width: number; height: number } | null): Side & { level(): number } {
  const group = new THREE.Group();
  group.name = "river";
  const W = 440;

  // the bed: sand and stones, and the banks sloping down to it
  const bedMat = surface("gravel", { color: "#9c8a6a", tile: 1.6 });
  const bed = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(W, RIVER.south - RIVER.north - 2 * RIVER.bank + 0.4), W, 11), bedMat);
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, RIVER.bed, RIVER.mid);
  group.add(bed);
  const bankMat = surface("gravel", { color: "#8a7f62", tile: 1.6 });
  bankMat.side = THREE.DoubleSide; // the north bank faces away from the plane's front
  for (const s of [1, -1]) {
    const len = Math.hypot(RIVER.bank, RIVER.bed);
    const bank = new THREE.Mesh(uvTimes(new THREE.PlaneGeometry(W, len), W, len), bankMat);
    bank.rotation.x = -Math.PI / 2 - s * Math.atan2(-RIVER.bed, RIVER.bank); // each falls toward the middle
    const edge = s > 0 ? RIVER.south : RIVER.north;
    bank.position.set(0, RIVER.bed / 2, edge - (s * RIVER.bank) / 2);
    group.add(bank);
  }
  // wet stones along the way across
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const stones: THREE.Matrix4[] = [];
  for (let i = 0; i < 26; i++) {
    const side = hash(91, i) < 0.5 ? -1 : 1;
    const x = side * (1.4 + hash(92, i) * 0.5), z = RIVER.south - RIVER.bank - hash(93, i) * (RIVER.south - RIVER.north - 2 * RIVER.bank);
    const k = 2 + hash(94, i) * 3;
    stones.push(m.clone().compose(p.set(x, RIVER.bed, z), q.setFromEuler(e.set(0, hash(95, i) * 6, 0)), sc.set(k, k * 0.6, k)));
  }
  group.add(instances("rock-small", stones));

  // the water: fine columns where it parts (the faces of its walls are the columns at the gap's edge), coarse elsewhere
  const g = RIVER.gap / 2;
  const half = [g, g + 0.05, g + 0.3, g + 0.7, g + 1.2, g + 2, g + 3, g + 4, g + 5, g + 6.5, g + 8, g + 9.5, g + 11, g + 12.5, g + 14, 18, 30, 50, 80, 120, 170, 220];
  const xs = [...half.map((x) => -x).reverse(), -g + 0.05, -g * 0.5, 0, g * 0.5, g - 0.05, ...half];
  const depth = (_x: number, z: number) => Math.min(3, 0.1 + 0.9 * Math.min(RIVER.south - z, z - RIVER.north));
  const water = waterSurface(waterGrid(xs, RIVER.south + 0.2, RIVER.north - 0.2, 44, depth), look, mirror, {
    gap: { value: RIVER.gap },
    flow: { value: 0.12 },
    bedY: { value: RIVER.bed },
    midZ: { value: RIVER.mid },
    lift: { value: 0 },
    drain: { value: 0 },
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = RIVER.water;
  group.add(water);
  const u = water.material.uniforms;

  group.traverse((o) => {
    o.raycast = () => {};
    o.layers.enable(1);
  });
  // the mirror shows the scene, not the water itself
  water.layers.disable(1);

  let level = 0;
  return {
    group,
    level: () => level,
    update(_t, dt, viewer) {
      if (!viewer) return;
      const d = crossingDistance(viewer.x, viewer.z);
      level = reduced ? (d < PART_NEAR ? 1 : 0) : partLevel(level, d, dt);
      // reduced motion: the walls stand at once, but fade in rather than rise
      u.lift.value = wallHeight(level);
      u.drain.value = level;
      setRiverOpen(level > 0.85);
    },
    onPreset(_p: Preset) {},
  };
}
