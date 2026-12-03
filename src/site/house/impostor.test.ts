import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { crownNormal, impostorMesh, viewBlend, viewIndex } from "./impostor";

describe("viewIndex", () => {
  const step = (Math.PI * 2) / 8;
  it("picks the view baked nearest the camera's bearing", () => {
    expect(viewIndex(0, 8)).toBe(0);
    expect(viewIndex(step, 8)).toBe(1);
    expect(viewIndex(step * 0.49, 8)).toBe(0);
    expect(viewIndex(step * 0.51, 8)).toBe(1);
    expect(viewIndex(step * 3, 8)).toBe(3);
  });
  it("wraps all the way round, and below zero", () => {
    expect(viewIndex(Math.PI * 2, 8)).toBe(0);
    expect(viewIndex(step * 7.6, 8)).toBe(0);
    expect(viewIndex(-step, 8)).toBe(7);
    expect(viewIndex(-Math.PI, 8)).toBe(4);
    expect(viewIndex(Math.PI * 6 + step * 2, 8)).toBe(2);
  });
});

describe("viewBlend", () => {
  const step = (Math.PI * 2) / 8;
  it("shows one view, unblended, near the bearing it was baked at", () => {
    expect(viewBlend(0, 8)).toEqual({ a: 0, b: 1, t: 0 });
    expect(viewBlend(step * 0.2, 8).t).toBe(0);
    expect(viewBlend(step * 2, 8)).toMatchObject({ a: 2, t: 0 });
  });
  it("crossfades into the next view between two bakes, so walking past a tree never snaps its picture", () => {
    const mid = viewBlend(step * 0.5, 8);
    expect(mid.a).toBe(0);
    expect(mid.b).toBe(1);
    expect(mid.t).toBeCloseTo(0.5);
    expect(viewBlend(step * 0.8, 8).t).toBe(1);
    // continuous: a hair either side of the middle differs by a hair
    expect(Math.abs(viewBlend(step * 0.499, 8).t - viewBlend(step * 0.501, 8).t)).toBeLessThan(0.02);
  });
  it("wraps past the last view to the first, and below zero", () => {
    expect(viewBlend(step * 7.5, 8)).toMatchObject({ a: 7, b: 0 });
    expect(viewBlend(-step * 0.5, 8)).toMatchObject({ a: 7, b: 0 });
  });
});

describe("crownNormal", () => {
  const unit = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const golden = unit([-0.5, 0.12, 0.85]); // a low evening sun
  const flat = unit([golden[0], 0, golden[2]]);
  const away = flat.map((x) => -x);
  it("turns a tree with the sun behind it dark: the side you see gets no sun (a silhouette)", () => {
    expect(dot(crownNormal(away), golden)).toBeLessThanOrEqual(0);
  });
  it("lights a tree with the sun behind you", () => {
    expect(dot(crownNormal(flat), golden)).toBeGreaterThan(0.7);
  });
  it("faces you more than the sky, so the shaded side is not lit like a lawn by the sky", () => {
    // a hemisphere light gives a face (1 + n.y) / 2 of the sky's colour
    expect((1 + crownNormal(away)[1]) / 2).toBeLessThan(0.7);
  });
  it("is near the edge of the light, not deep in shade, under a high sun from behind", () => {
    const noon = unit([0.3, 1.2, 0.4]); // about 65 degrees up
    const f = unit([noon[0], 0, noon[2]]);
    expect(dot(crownNormal(f.map((x) => -x)), noon)).toBeGreaterThan(-0.3);
  });
});

describe("impostorMesh", () => {
  it("draws its cards into the sun's shadow from the side facing the sun", () => {
    // in the shadow pass each card turns its front to the sun; three draws only a caster's back faces there
    // unless told otherwise, so a front-only card would cast no shadow at all
    const mesh = impostorMesh({ texture: new THREE.Texture(), views: 8, width: 4, height: 5 }, [[0, 0, 0]], [1]);
    expect((mesh.material as THREE.Material).shadowSide).toBe(THREE.DoubleSide);
  });
});
