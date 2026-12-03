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
