import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { outerFaces } from "./rooms/facade";

const faces = outerFaces();
const on = (room: string, wall: string) => faces.filter((f) => f.room === room && f.wall === wall);

describe("outerFaces", () => {
  it("skins the hall's north wall only above the garden room", () => {
    const f = on("hall", "n");
    expect(f).toHaveLength(1);
    expect(f[0].y0).toBeCloseTo(3.0);
    expect(f[0].y1).toBeCloseTo(6.2);
  });
  it("leaves the hall's west wall alone (the living room and studio are there)", () => {
    expect(on("hall", "w")).toHaveLength(0);
  });
  it("leaves the hall's east wall alone (the workroom, then the rooftop's clad wall)", () => {
    expect(on("hall", "e")).toHaveLength(0);
  });
  it("runs one face up the living room and studio front, across the floor between them", () => {
    const f = faces.filter((x) => x.wall === "s" && x.from === -9);
    expect(f).toHaveLength(1);
    expect(f[0].y0).toBeCloseTo(0);
    expect(f[0].y1).toBeCloseTo(6.2);
  });
  it("runs the workroom front up into the rooftop parapet", () => {
    const f = faces.filter((x) => x.wall === "s" && x.from === 2.5);
    expect(f).toHaveLength(1);
    expect(f[0].y1).toBeCloseTo(3.2 + 1.1);
  });
  it("only skins walls on the house's edge", () => {
    faces.forEach((f) => {
      const edge = f.wall === "n" ? [-5, -9].includes(f.at) : f.wall === "s" ? f.at === 3 : f.wall === "w" ? [-9, -2.5].includes(f.at) : [9, 2.5].includes(f.at);
      expect(edge, `${f.room} ${f.wall} at ${f.at}`).toBe(true);
    });
  });
  it("carries each face's openings with absolute heights (the landing window over the stairs)", () => {
    const w = on("hall", "n")[0].openings;
    expect(w).toHaveLength(1);
    expect(w[0].bottom).toBeCloseTo(3.2 + 0.9);
  });
  it("names the room behind each opening, so a gated room's windows can be curtained while it is not loaded", () => {
    const kinds = (room: string) => faces.flatMap((f) => f.openings.filter((o) => o.room === room).map((o) => `${o.kind} ${f.wall}`)).sort();
    expect(kinds("studio")).toEqual(["window n"]);
    expect(kinds("contact")).toEqual(["door n", "glass e", "glass n", "glass n", "glass w"]);
    expect(kinds("mosh")).toEqual([]);
  });
});

describe("blinds", () => {
  it("draws each gated room's curtained windows in at most three draw calls (glass, bars, sheer)", async () => {
    const { buildBlinds } = await import("./rooms/facade");
    const mat = () => new THREE.MeshBasicMaterial();
    const blinds = buildBlinds(["studio", "contact"], { pane: mat(), bar: mat(), sheer: mat() });
    for (const id of ["studio", "contact"] as const) {
      let meshes = 0;
      blinds.get(id)!.traverse((o) => (o as THREE.Mesh).isMesh && meshes++);
      expect(meshes, id).toBeLessThanOrEqual(3);
    }
  });
});
