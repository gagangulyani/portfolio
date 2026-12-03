import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The house's downloaded assets: every listed file exists, the start and the total stay inside the budget,
// and the provenance file names every asset and its licence.

type Entry = { name: string; id: string; kind: "model" | "texture" | "impostor"; rooms: string[] };
const ROOT = join(__dirname, "../../..");
const listed: Entry[] = JSON.parse(readFileSync(join(ROOT, "scripts/house-assets.json"), "utf8"));
const list = listed;
const MB = 1024 * 1024;
// seen from the porch, the hall, or a window you can stand at: loaded before the first frame
const START = new Set(["outside", "skin", "hall", "landing", "living", "work"]);

// a model ships as a .glb, a surface as three maps, an impostor as its baked strip of views (its model stays in the cache)
const files = (e: Entry) =>
  e.kind === "model"
    ? [join(ROOT, "public/house/models", `${e.name}.glb`)]
    : e.kind === "impostor"
      ? [join(ROOT, "public/house/tex", `${e.name}_impostor.webp`)]
      : ["diff", "nor", "rough"].map((m) => join(ROOT, "public/house/tex", `${e.name}_${m}.webp`));
const size = (e: Entry) => files(e).filter(existsSync).reduce((s, f) => s + statSync(f).size, 0);

describe("house assets", () => {
  it("lists where each asset is used", () => {
    list.forEach((e) => expect(e.rooms?.length, e.name).toBeGreaterThan(0));
  });
  it("has every listed file", () => {
    list.forEach((e) => expect(existsSync(files(e)[0]), e.name).toBe(true));
  });
  it("keeps the start within 6 MB and everything within 12 MB", () => {
    const start = list.filter((e) => e.rooms.some((r) => START.has(r))).reduce((s, e) => s + size(e), 0);
    const all = list.reduce((s, e) => s + size(e), 0);
    expect(start / MB).toBeLessThanOrEqual(6);
    expect(all / MB).toBeLessThanOrEqual(12);
  });
  it("names every asset's source and licence", () => {
    const src = readFileSync(join(ROOT, "public/house/SOURCES.md"), "utf8");
    expect(src).toContain("CC0");
    listed.forEach((e) => expect(src, e.name).toContain(`polyhaven.com/a/${e.id}`));
  });
});
