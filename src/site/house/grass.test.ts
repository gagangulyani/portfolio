import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { clump } from "./rooms/calm";

// the width of every triangle that stands on the ground (two corners at y 0): a blade's root
function roots(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position");
  const out: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const low = [i, i + 1, i + 2].filter((k) => p.getY(k) === 0).map((k) => new THREE.Vector3().fromBufferAttribute(p, k));
    if (low.length === 2) out.push(low[0].distanceTo(low[1]));
  }
  return out;
}

describe("grass clump", () => {
  it("has thin blades, a few centimetres wide, not broad spikes", () => {
    const r = roots(clump());
    expect(r.length).toBeGreaterThanOrEqual(4); // at least four blades
    r.forEach((w) => expect(w).toBeLessThanOrEqual(0.03));
  });

  it("bends each blade (more than one segment up it)", () => {
    const p = clump().getAttribute("position");
    const heights = new Set<string>();
    for (let i = 0; i < p.count; i++) heights.add(p.getY(i).toFixed(3));
    // root, a bend, and tips: more than just base and tip heights
    expect(heights.size).toBeGreaterThan(5);
  });

  it("shades like the lawn it grows from: its normals lean up, so no blade shows as a flat dark or bright facet", () => {
    const n = clump().getAttribute("normal");
    for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0.6);
  });
});
