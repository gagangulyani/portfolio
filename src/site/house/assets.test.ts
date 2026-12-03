import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Assets, uvMetres } from "./assets";

// a loader whose loads resolve (or fail) only when the test says so
function fakeLoader() {
  const asked: string[] = [];
  const pending = new Map<string, { ok: (v: unknown) => void; fail: (e: Error) => void }>();
  const wait = (url: string) =>
    new Promise((ok, fail) => {
      asked.push(url);
      pending.set(url, { ok, fail });
    });
  return {
    asked,
    loader: {
      model: (url: string) => wait(url) as Promise<THREE.Object3D>,
      texture: (url: string) => wait(url) as Promise<THREE.Texture>,
    },
    finish(url: string, v: unknown = new THREE.Group().add(new THREE.Mesh())) {
      pending.get(url)!.ok(v);
    },
    fail(url: string) {
      pending.get(url)!.fail(new Error("404"));
    },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("assets", () => {
  it("hands out an empty group that fills when the model loads", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const g = a.scope("hall", () => a.model("plant"));
    expect(g.children.length).toBe(0);
    a.start(["hall"]);
    f.finish("/house/models/plant.glb");
    await a.ready("hall");
    expect(g.children.length).toBe(1);
  });

  it("stands a model on its base, at the asked height", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const g = a.scope("hall", () => a.model("pot", { height: 1 }));
    a.start(["hall"]);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1)); // spans y -1..1
    f.finish("/house/models/pot.glb", new THREE.Group().add(m));
    await a.ready("hall");
    g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    expect(b.min.y).toBeCloseTo(0);
    expect(b.max.y).toBeCloseTo(1);
  });

  it("fetches a model once however many times it is placed", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    a.scope("hall", () => [a.model("plant"), a.model("plant")]);
    a.scope("living", () => a.model("plant"));
    a.start(["hall", "living"]);
    expect(f.asked.filter((u) => u.endsWith("plant.glb")).length).toBe(1);
  });

  it("is ready per room: a room waits only for its own loads", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    a.scope("hall", () => a.model("vase"));
    a.scope("studio", () => a.model("mic"));
    a.start(["hall", "studio"]);
    f.finish("/house/models/vase.glb");
    let studio = false;
    void a.ready("studio").then(() => (studio = true));
    await a.ready("hall");
    await tick();
    expect(studio).toBe(false);
    expect(a.progress("studio")).toBe(0);
    f.finish("/house/models/mic.glb");
    await a.ready("studio");
    expect(a.progress("studio")).toBe(1);
  });

  it("is still ready when a load fails, leaving the group empty", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const g = a.scope("studio", () => a.model("mic"));
    a.start(["studio"]);
    f.fail("/house/models/mic.glb");
    await a.ready("studio");
    expect(g.children.length).toBe(0);
  });

  it("fetches nothing before start", () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    a.scope("studio", () => [a.model("mic"), a.surface("oak")]);
    expect(f.asked).toEqual([]);
  });

  it("gives a surface its maps when they load", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const m = a.scope("hall", () => a.surface("oak", { color: "#ffffff", tile: 2 }));
    expect(m.map).toBeNull();
    a.start(["hall"]);
    ["diff", "nor", "rough"].forEach((k) => f.finish(`/house/tex/oak_${k}.webp`, new THREE.Texture()));
    await a.ready("hall");
    expect(m.map).not.toBeNull();
    expect(m.normalMap).not.toBeNull();
    expect(m.map!.repeat.x).toBeCloseTo(0.5); // one texture tile covers 2 m
  });

  it("hands out a texture at once and gives it its picture when it loads, under the room that asked", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const t = a.scope("outside", () => a.texture("tree_impostor.webp"));
    expect(t.image).toBeFalsy();
    a.start(["outside"]);
    const pic = { width: 8, height: 1 };
    const src = new THREE.Texture();
    src.image = pic;
    f.finish("/house/tex/tree_impostor.webp", src);
    await a.ready("outside");
    expect(t.image).toBe(pic);
    expect(t.version).toBeGreaterThan(0);
  });

  it("plants a model many times as one instanced mesh per part, each part keeping its place in the model", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const at = [new THREE.Matrix4().makeTranslation(1, 0, 0), new THREE.Matrix4().makeTranslation(-1, 0, 0), new THREE.Matrix4()];
    const g = a.scope("outside", () => a.instances("shrub", at));
    a.start(["outside"]);
    const src = new THREE.Group();
    const leaves = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    leaves.position.y = 2;
    src.add(leaves, new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
    f.finish("/house/models/shrub.glb", src);
    await a.ready("outside");
    const parts = g.children as THREE.InstancedMesh[];
    expect(parts).toHaveLength(2);
    expect(parts.every((p) => p.isInstancedMesh && p.count === 3)).toBe(true);
    const m = new THREE.Matrix4();
    parts[0].getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeCloseTo(1);
    // the leaves' own lift is in the geometry
    parts[0].geometry.computeBoundingBox();
    expect(parts[0].geometry.boundingBox!.min.y).toBeCloseTo(1.5);
  });

  it("plants compressed models at their true size (quantized positions scaled by their node)", async () => {
    const f = fakeLoader();
    const a = new Assets(f.loader);
    const g = a.scope("outside", () => a.instances("shrub", [new THREE.Matrix4()]));
    a.start(["outside"]);
    // as meshopt ships it: positions as normalized 16-bit integers, the real size in the node's scale
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Int16Array([0, 0, 0, 32767, 32767, 32767, -32767, 0, 0]), 3, true));
    const mesh = new THREE.Mesh(geo);
    mesh.scale.setScalar(3);
    f.finish("/house/models/shrub.glb", new THREE.Group().add(mesh));
    await a.ready("outside");
    const part = g.children[0] as THREE.InstancedMesh;
    part.geometry.computeBoundingBox();
    expect(part.geometry.boundingBox!.max.x).toBeCloseTo(3);
    expect(part.geometry.boundingBox!.min.x).toBeCloseTo(-3);
  });

  it("is ready at once for a room that asked for nothing", async () => {
    const a = new Assets(fakeLoader().loader);
    a.start(["landing"]);
    await a.ready("landing");
    expect(a.progress("landing")).toBe(1);
  });
});

describe("uvMetres", () => {
  it("makes one UV unit one metre on every face of a box", () => {
    const g = uvMetres(new THREE.BoxGeometry(2, 1, 0.5));
    const uv = g.getAttribute("uv");
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z; 4 vertices each. The +z face spans 2 x 1.
    const us = [16, 17, 18, 19].map((i) => uv.getX(i));
    const vs = [16, 17, 18, 19].map((i) => uv.getY(i));
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(2);
    expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(1);
  });
});
