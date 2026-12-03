# House: real-world look, Indian exterior, door-gated rooms — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the house and its surroundings look real (Poly Haven CC0 models and textures, sun shadows, no
faceted shapes), give it a modern North Indian exterior, and load the studio, rooftop and garden room behind their
doors.

**Architecture:** A build-time script fetches and shrinks a fixed list of CC0 assets into `public/house/`. At run
time `assets.ts` hands rooms placeholder groups that fill when a GLB decodes, and records which room asked, so each
room has a "ready" promise. House opens a door only when its room is ready, loads the always-visible set before the
first frame, and the gated rooms right after. A new `facade.ts` builds the exterior skin from `ROOMS`.

**Tech Stack:** three.js 0.187 (GLTFLoader, MeshoptDecoder from `three/examples`), TypeScript, Vite, vitest,
`@gltf-transform/cli` 4.5.1 (dev only), `sharp` (comes with it).

**Spec:** `docs/superpowers/specs/2026-12-03-house-exterior-design.md` (design + "Addendum: real-world look").

## Global Constraints

- Assets from Poly Haven only (CC0 1.0). `public/house/SOURCES.md` lists every one, written by the script.
- Fetch only from `https://api.polyhaven.com` and `https://dl.polyhaven.org`. No personal data in requests
  (User-Agent `portfolio-house-assets/1.0`).
- No new runtime dependencies.
- Always loaded: outside, exterior skin, hall, landing, living, work. Gated: studio, mosh (rooftop), contact (garden).
- Download budget: always-loaded set ≤ 6 MB of `public/house` files; all of `public/house` ≤ 12 MB.
- Each model ≤ 30k triangles and ≤ 450 KB after shrinking, except the swing tree (≤ 60k, ≤ 1.5 MB).
- Phone frame time (390×844, 4× CPU, median of 5 s after 3 s settle at the stop): ≤ 10 ms at every stop.
- Outside world ≤ 40 draw calls in any view (unchanged); skin ≤ 10 draw calls.
- Light pool stays 5 point lights; one directional sun light may cast shadows; its map updates only on change.
- Nothing pops: a model placeholder is never visible before its room is ready (always-loaded rooms are ready
  before the first frame; gated rooms are not drawn until their door opens).
- Reduced motion: no new motion except bougainvillea/tree sway, which stays still under reduced motion.
- No `flatShading: true` anywhere in `src/site`.
- Commits carry no attribution lines.
- Typecheck: `npx tsc --noEmit -p tsconfig.app.json`; lint `npx eslint src/site --quiet`; tests `npx vitest run`.

## Review Focus

1. A GLB that fails to load (404, decode error): its room must still become ready (door opens, placeholder stays
   empty), never a door shut forever.
2. Coming back from a page into a gated room (saved `start` view) or a tour jump into one: the room is ready before
   the house shows / before the camera enters.
3. Door gating while the door is already open and the visitor walks away and back: no re-gating, no flicker.
4. Shadow map vs culling: the map is drawn once, so it must be drawn with every room's casters visible (including
   rooms culled at that moment), or the shadows in view change after the next redraw.
5. Phone texture memory: total GPU texture size after all rooms load stays under 150 MB (read
   `renderer.info.memory` plus the inspect sizes).

---

### Task 1: Asset list and fetch

**Files:**
- Modify: `scripts/house-assets.mjs`, `scripts/house-assets.json`
- Create: `public/house/**` (generated), `src/site/house/budget.test.ts`

**Interfaces:**
- Produces: `public/house/models/<name>.glb`, `public/house/tex/<name>_{diff,nor,rough}.webp`, and in each JSON
  entry a `"rooms": RoomId[] | ["outside"]` field naming where it is used.

- [ ] **Step 1: Write `budget.test.ts`**: reads `scripts/house-assets.json` and file sizes under `public/house`:
  - every entry's output files exist;
  - sum of entries used by an always-loaded place (`outside`, `skin`, `hall`, `landing`, `living`, `work`) ≤ 6 MB;
  - sum of everything ≤ 12 MB;
  - `SOURCES.md` lists every entry name and says `CC0`.
- [ ] **Step 2:** run, expect FAIL (files missing).
- [ ] **Step 3:** fill the JSON. Pick each model by looking at its Poly Haven page thumbnail first; reject anything
  that is not a plausible object in an Indian home or garden. Surfaces: interior plaster, exterior lime plaster,
  thin red brick, sandstone, marble floor, oak floor, dark planks, deck planks, terracotta tiles, concrete roof,
  linen, velvet, leather, lawn, gravel, dark rock. Models: house plants (≥5 kinds), shrubs, boulders/rocks, a coastal
  cliff or large rock for the headland, the jacaranda, a pine or fir, sofa, armchairs, coffee and side tables,
  plastic monobloc chair (rooftop), brass vases/pots, brass diya, ceramic vases, books, desk lamp.
  Thin leaf cards of the jacaranda with a custom step: keep every 3rd leaf island, scale it 1.5× (script option
  `"thinLeaves": 3`).
- [ ] **Step 4:** `node scripts/house-assets.mjs`; tune `simplify`/`tex` until the budgets hold; run tests, PASS.
- [ ] **Step 5:** commit `feat(house): CC0 asset list and fetch output`.

### Task 2: Runtime assets with per-room readiness

**Files:**
- Create: `src/site/house/assets.ts`, `src/site/house/assets.test.ts`
- Modify: `src/site/house/rooms/index.ts` (scope each room's build), `src/site/house/House.ts`

**Interfaces:**
- Produces:
  - `model(name: string, opts?: { shadow?: boolean }): THREE.Group` — empty group now, filled with a clone of the
    GLB scene when loaded; meshes get `castShadow`/`receiveShadow` per opts.
  - `surface(name: string, o: { color?: string; roughness?: number; repeat?: number }): THREE.MeshStandardMaterial`
    — same material object, maps set when loaded.
  - `assets.scope(id: string, fn: () => T): T` — records requests made inside `fn` under `id`.
  - `assets.ready(id: string): Promise<void>` — resolves when every request under `id` settled (loaded or failed).
  - `assets.start(ids: string[]): void` — begins fetching those scopes (nothing fetches before `start`).
  - `assets.progress(id: string): number` 0..1.
  - `uvMetres(geo: THREE.BufferGeometry, scale = 1)` in `kit.ts`: rescale a BoxGeometry's UVs so one UV unit is
    one metre on every face.

- [ ] **Step 1: tests** (stub the loader with a fake `load(url) => Promise<THREE.Group>`):
  - `model` returns an empty group; after the loader resolves it has the clone's children;
  - two `model("x")` calls fetch once;
  - `ready("studio")` waits for only the studio's requests;
  - a rejecting load still resolves `ready` and leaves the group empty;
  - nothing is fetched before `start`;
  - `uvMetres` on a 2×1×0.5 box gives a +z face UV span of 2×1.
- [ ] **Step 2:** FAIL. **Step 3:** implement (GLTFLoader + `MeshoptDecoder` from
  `three/examples/jsm/libs/meshopt_decoder.module.js`; textures via `TextureLoader`, colour map sRGB, wrap repeat,
  anisotropy 4). **Step 4:** PASS.
- [ ] **Step 5:** wire: `buildHouse` builds each room inside `assets.scope(room id)`, outside/sides/skin inside
  `assets.scope("outside")`. House `ready` also waits `assets.ready` for the always-loaded set (and the start
  room if gated); after `ready`, `assets.start(gated, nearest first)`. Typecheck, tests, commit
  `feat(house): runtime assets with per-room readiness`.

### Task 3: Doors that wait for their room

**Files:**
- Modify: `src/site/house/House.ts`, `src/site/house/rooms/shared.ts` (progress line under the door),
  `src/site/pages.tsx` (live region), `src/site/house/view.ts` (pure helper)
- Test: `src/site/house/view.test.ts`

**Interfaces:**
- Produces: `doorGoal(near: boolean, ready: boolean, a: number): 0 | 1` in `view.ts`: opens only when near and
  ready; once open (a > 0.5) stays governed by `near` alone. Callback `onLoading(text: string | null)`.

- [ ] **Step 1: tests:** shut and not ready stays 0; near and ready 1; open door with ready flipping never
  re-gates; far always 0.
- [ ] **Step 2–4:** FAIL, implement, PASS. Each gated door gets a brass line along its light strip whose
  `scale.x = progress`; near a not-ready door `onLoading("Opening the studio…")`, cleared when it opens. Paths
  (`goTo`, tour) wait at the door's outside point until `ready`. A compile pass (`compileAsync` on that room's
  group) runs when its assets settle, before `ready` counts as true.
- [ ] **Step 5:** browser check: throttle network to Slow 4G, start in hall, walk to studio door: line fills, door
  opens, no stutter. Commit `feat(house): doors open when their room has loaded`.

### Task 4: Surfaces everywhere

**Files:** Modify `kit.ts` (`shell` takes surface materials; `floorMat` uses `surface`), every room file's walls,
floors, ceilings, rugs, upholstery; `outside.ts` lawn/paths; `calm.ts` shore/meadow ground; `storm.ts` cliff.
Test: `src/site/house/kit.test.ts`.

- [ ] **Step 1: test:** `shell` with a surface material applies `uvMetres` so a 6 m wall shows 6 UV units.
- [ ] **Step 2–4:** FAIL, implement, PASS. Every wall/floor/ceiling uses a surface tinted to its current colour
  (keep each room's palette: same hue, now with texture). Remove every `flatShading: true`
  (`grep -rn flatShading src/site` empty).
- [ ] **Step 5:** contact sheet of all stops in 3 presets; commit `feat(house): real surfaces`.

### Task 5: The Indian exterior skin

**Files:** Create `src/site/house/rooms/facade.ts`, `src/site/house/facade.test.ts`; modify `House.ts` (add it,
never culled), `hall.ts` (remove walnut front cladding).

**Interfaces:** `buildFacade(): { group: THREE.Group; onPreset(p: Preset): void }`;
`outerFaces(): { wall: "n"|"s"|"e"|"w"; room: RoomId; from: number; to: number; y0: number; y1: number }[]` (pure).

- [ ] **Step 1: tests** on `outerFaces`: the hall's north wall is outer only for y 3.0–6.2; the hall's west wall
  has no outer face; the hall's east face above the workroom is excluded (rooftop clad wall); living south is outer
  0–3.0 and studio south 3.2–6.2 merge into one face 0–6.2; every face lies on the house boundary.
- [ ] **Step 2–4:** FAIL, implement, PASS: skin 4 mm outside each outer face with openings cut (reuse the shell's
  cut logic, exported from `kit.ts`), brick on the hall, lime plaster on the wings, sandstone plinth (0.45 m,
  6 cm proud), stone coping and 0.6 m parapets on studio and hall roofs, water tank on the hall roof, window
  surrounds + sills + chajjas, the jharokha on the studio front over the living window, the brick jaali on the
  workroom front (alpha-tested, emissive glow × `lamps`), otla seats, marigold toran, tulsi planter, bougainvillea
  (instanced bracts, sway off under reduced motion), diyas (emissive × `lamps`). Merge static by material.
- [ ] **Step 5:** contact sheet of the 6 outside angles in 3 presets plus porch and rooftop stops; draw calls of the
  skin ≤ 10 (`renderer.info.render.calls` with only the skin visible); commit `feat(house): modern North Indian exterior`.

### Task 6: Sun shadows

**Files:** Modify `daylight.ts`, `House.ts`. Test `daylight.test.ts`.

- [ ] **Step 1: test:** `shadowFor(preset)` returns `null` at night and a light direction equal to `sunDir`
  otherwise; the ortho bounds cover x -10..10, z -14..9.
- [ ] **Step 2–4:** FAIL, implement, PASS: `renderer.shadowMap.enabled`, `autoUpdate = false`, PCFSoft; the sun
  light casts (2048 desktop, 1024 coarse); `needsUpdate = true` on preset change and when a gated room becomes
  ready. Big static meshes and furniture cast; small clutter does not.
- [ ] **Step 5:** frame time at hall, living, rooftop on phone settings; shader program count constant across
  presets; commit `feat(house): sun shadows`.

### Task 7: Real nature outside

**Files:** Create `src/site/house/impostor.ts` (+ test); modify `outside.ts`, `calm.ts`, `storm.ts`.

**Interfaces:** `bakeImpostor(renderer, model: THREE.Object3D, views = 8, size = 512): { texture; aspect; height }`
and `impostorMesh(imp, positions: V3[], scales: number[]): THREE.Mesh` (one draw call, picks the view per tree in
the vertex shader from the camera angle).

- [ ] **Step 1: test** the view pick: `viewIndex(angle, 8)` maps camera bearing to the nearest of 8 views, wraps.
- [ ] **Step 2–4:** FAIL, implement, PASS. Replace: icosahedron trees → impostors of the jacaranda and the
  pine/fir; swing tree → the thinned jacaranda model; hedges → instanced shrub model; garden maple/pine → real or
  impostor; basin rocks and headland → rock/cliff models; flower clumps → flower models; lawn → grass surface.
- [ ] **Step 5:** contact sheets (6 outside angles + garden + porch + rooftop, 3 presets); outside draw calls ≤ 40;
  commit `feat(house): real trees, shrubs and rocks outside`.

### Task 8: Real props in the always-loaded rooms

**Files:** `hall.ts`, `living.ts`, `work.ts`, `landing.ts`, `kit.ts` (`plant`, `sofa`, `chair`, `table` become
model-backed or are replaced at each call site).

- [ ] **Step 1: test** in `kit.test.ts`: `plant(kind)` returns a group whose first child is a `model()` placeholder
  of the named kind, placed with its base at y 0.
- [ ] **Step 2–4:** FAIL, implement, PASS. Walk each room file top to bottom; every object either becomes a CC0
  model, or stays built in code with `rbox` edges and a surface material. Keep positions, footprints and hot
  targets; check each against its contact-sheet view.
- [ ] **Step 5:** contact sheet of hall/living/work/landing stops ×3; frame times; commit.

### Task 9: Real props in the gated rooms; rooftop people removed

**Files:** `studio.ts`, `rooftop.ts`, `garden.ts`; `rooftop.test.ts` (friends gone, props still clear of stops).

- [ ] Same method as Task 8. Rooftop: delete `FRIENDS` and their instanced mesh; plastic monobloc chairs instead.
  Gated rooms' outer windows get glass (`MeshPhysicalMaterial`, low roughness, env reflections) and a sheer
  curtain or jaali behind, so from outside an unloaded room shows sky reflection by day and a warm glow at night.
- [ ] Contact sheets, frame times; commit.

### Task 10: Audit and measure

- [ ] Contact sheets: every stop × 3 presets, desktop and phone; 6 outside angles. Fix anything wrong.
- [ ] Frame times at every stop (phone settings) ≤ 10 ms median; outside draw calls ≤ 40; skin ≤ 10.
- [ ] Network: Slow 4G, cold cache: time to first frame and bytes before first frame (≤ 6 MB new); gated rooms
  arrive in background; door line shows only when ahead of the download.
- [ ] Shader programs constant across presets and after every gated room loads (`renderer.info.programs.length`).
- [ ] `grep -rn flatShading src/site` empty; `SOURCES.md` complete; typecheck, lint, tests green.
