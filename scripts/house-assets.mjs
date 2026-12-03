// Fetch the house's 3D models and surface textures from Poly Haven (https://polyhaven.com, all CC0: public domain,
// any use, no credit needed — https://polyhaven.com/license), shrink them for phones, and write them to
// public/house/. Also writes public/house/SOURCES.md: where each file came from and under which licence.
//
//   node scripts/house-assets.mjs            fetch what is missing and rebuild everything
//   node scripts/house-assets.mjs NAME ...   only these entries
//
// Downloads are cached in .cache/house-assets (git-ignored). Only https://api.polyhaven.com and
// https://dl.polyhaven.org are ever contacted. The list is scripts/house-assets.json.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";

const ROOT = new URL("..", import.meta.url).pathname;
const CACHE = join(ROOT, ".cache/house-assets");
const OUT = join(ROOT, "public/house");
const LIST = JSON.parse(readFileSync(join(ROOT, "scripts/house-assets.json"), "utf8"));
const HOSTS = new Set(["api.polyhaven.com", "dl.polyhaven.org"]);
const UA = { "User-Agent": "portfolio-house-assets/1.0" };

async function get(url, as) {
  const u = new URL(url);
  if (u.protocol !== "https:" || !HOSTS.has(u.hostname)) throw new Error(`refusing to fetch ${url}`);
  const res = await fetch(u, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return as === "json" ? res.json() : Buffer.from(await res.arrayBuffer());
}

async function cached(url, file) {
  if (existsSync(file)) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, await get(url));
}

async function model(e) {
  const files = await get(`https://api.polyhaven.com/files/${e.id}`, "json");
  const g = files.gltf[e.res ?? "1k"].gltf;
  const dir = join(CACHE, e.id);
  await cached(g.url, join(dir, `${e.id}.gltf`));
  for (const [p, v] of Object.entries(g.include)) await cached(v.url, join(dir, p));
  // an impostor's model is only kept in the cache: what ships is the strip of views baked from it in the dev
  // server (bakeImpostor in src/site/house/impostor.ts, saved as public/house/tex/<name>_impostor.webp)
  if (e.kind === "impostor") return [join(OUT, "tex", `${e.name}_impostor.webp`)].filter(existsSync);
  const out = join(OUT, "models", `${e.name}.glb`);
  mkdirSync(dirname(out), { recursive: true });
  const args = ["gltf-transform", "optimize", join(dir, `${e.id}.gltf`), out, "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", String(e.tex ?? 512)];
  if (e.simplify) args.push("--simplify-ratio", String(e.simplify), "--simplify-error", String(e.error ?? 0.004));
  else args.push("--simplify", "false");
  execFileSync("npx", args, { cwd: ROOT, stdio: "inherit" });
  return [out];
}

// a surface: colour, normal (GL convention) and roughness maps, square, as webp
const MAPS = { diff: "Diffuse", nor: "nor_gl", rough: "Rough" };
async function texture(e) {
  const files = await get(`https://api.polyhaven.com/files/${e.id}`, "json");
  const outs = [];
  for (const [short, key] of Object.entries(MAPS)) {
    const src = files[key]?.["1k"]?.jpg ?? files[key]?.["1k"]?.png;
    if (!src) continue;
    const raw = join(CACHE, e.id, `${short}.${src.url.split(".").pop()}`);
    await cached(src.url, raw);
    const out = join(OUT, "tex", `${e.name}_${short}.webp`);
    mkdirSync(dirname(out), { recursive: true });
    let img = sharp(raw).resize(e.tex ?? 512, e.tex ?? 512);
    // a surface that the house tints (plaster): rescale its colour so the average is near white, so the tint
    // is the colour you see, with the photo's texture on top
    if (short === "diff" && e.normalize) {
      const { channels } = await sharp(raw).stats();
      img = img.linear(channels.slice(0, 3).map((c) => 235 / c.mean), [0, 0, 0]);
    }
    await img.webp({ quality: short === "diff" ? 82 : 75 }).toFile(out);
    outs.push(out);
  }
  return outs;
}

const only = process.argv.slice(2);
const sources = [];
let total = 0;
for (const e of LIST) {
  if (only.length && !only.includes(e.name)) continue;
  const outs = e.kind === "texture" ? await texture(e) : await model(e);
  const bytes = outs.reduce((s, f) => s + statSync(f).size, 0);
  total += bytes;
  console.log(`${e.name.padEnd(24)} ${(bytes / 1024).toFixed(0).padStart(6)} KB  (${e.id})`);
}
console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB`);

// the provenance file always lists the whole list, so it never drifts from what is committed
for (const e of LIST) sources.push(`| ${e.name} | [${e.id}](https://polyhaven.com/a/${e.id}) | CC0 1.0 |`);
writeFileSync(
  join(OUT, "SOURCES.md"),
  `# Where the house's models and textures come from\n\nAll from [Poly Haven](https://polyhaven.com), licensed [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) ` +
    `(public domain: any use, commercial included, no credit required; see https://polyhaven.com/license). ` +
    `Shrunk for the web by scripts/house-assets.mjs.\n\n| file | source | licence |\n|---|---|---|\n${sources.join("\n")}\n`,
);
