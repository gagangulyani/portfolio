# House Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove pop-in, add sun rays, replace the war with a storm at sea and a lighthouse, make the calm side gorgeous, dress the rooftop as a gig, and audit the whole house, all without slowing phones.

**Architecture:**
- The startup warm-up lives in House.ts: `compileAsync`, photo upload as each one decodes, and a `ready` promise.
- A direction-aware shader sky replaces the canvas dome in `daylight.ts`.
- `rooms/storm.ts` replaces `rooms/chaos.ts`.
- `rooms/calm.ts` gains a meadow, a windmill and a boat.
- `rooms/rays.ts` adds window light shafts.
- Pure, testable motion maths lives in `life.ts`.

**Tech Stack:** three.js 0.187, React 18, Vite 5, TypeScript, vitest 2.

**Spec:** `docs/superpowers/specs/2026-12-03-house-polish-design.md` (read the "Settled after the builder check" section).

## Global Constraints

- No new runtime dependencies. The light pool stays at 5, and every new glow is emissive or additive.
- **Phone frame time:** within +1 ms of the Task 1 baseline at each of the hall, living and rooftop stops. Method: 390×844, 4× CPU throttle, exact standing pose, wait 3 s, sample 5 s of per-frame callback time (median).
- The outside world (calm, storm and `outside.ts` together) is 40 draw calls or fewer in any view.
- Reduced motion:
  - nothing flashes;
  - swell, rain, beam, grass, windmill and dust are still or near-still;
  - the house shows without a fade.
- No attribution lines in commits. Prose in comments and captions is plain and short.

**Physics values** (real-world, so the motion reads true):

| What | Value | Note |
|---|---|---|
| Rain fall speed | 9 m/s | Terminal velocity of ~2 mm drops. Slanted 15° by the wind toward the east. |
| Ocean swell | Deep-water dispersion, `c = g·T / 2π`, wavelength `g·T² / 2π` | Two swells: T = 8 s and T = 5.3 s, crossing at 30°. Amplitudes 0.6 m and 0.3 m at the far sea. |
| Lighthouse beam | One revolution every 10 s | Constant speed. |
| Windmill sails | 12 rpm | |
| Boat | Bobs with the lake's chop, T = 3 s, 0.05 m | |
| Lightning | A strike is 2–3 flickers within 0.6 s (never more than three flashes a second: WCAG 2.3.1) | Strikes come every 6–14 s at night and every 18–30 s by day. |
| Grass | Sways at about 0.5 Hz, with gusts that travel across the meadow at 3 m/s | |

**One light source for everything:** the sun disc, floor patches, shafts and directional light all come from `preset.sunDir`.

## Review Focus

1. **Walking into any room for the first time (cold cache):** nothing appears, swaps or stutters.
   - Pinned by the Task 2 checks: no shader program created after `ready`, and the per-frame cost spike on first entry is under 8 ms.
2. **A photo whose room comes into view before the photo has loaded:** it fades up from the placeholder and never flashes.
   - Pinned by a `photoFade` unit test (Task 2) and a browser check with the network throttled.
3. **Switching light presets while standing at a window:** the shafts, floor patch, sun disc and storm mood all change together, with no shaft on a window the sun doesn't reach.
   - Pinned by `shaftFor` tests (Task 6).
4. **Reduced motion:** the storm holds a steady glow with no flash, and the sea, rain, beam, grass and dust hold still.
   - Pinned by `lightning(reduced)` tests (Task 4) and a browser check in Task 9.
5. **Phones: draw calls and GPU memory after all photos load.**
   - Draw calls are pinned by the outside call count in Task 9.
   - Memory is pinned by the `fitSize` test (Task 2, 1024 px on phones).

---

### Task 1: Measurement harness and baseline

**Files:**
- Create: `.superpowers/sdd/2026-12-03-house-polish/frame-cost.js` (git-ignored workspace; a function for chrome-devtools `evaluate_script`)

- [ ] **Step 1:** Write `frame-cost.js`:
  - an async function that places `window.__house` at the hall `[-0.3,1.62,2.2]` yaw 4° pitch 4°, living `[-5.75,1.62,1.7]` yaw 0 pitch 2°, and rooftop `[3.5,4.82,2.0]` yaw −28° pitch 2°;
  - waits 3 s, then samples 5 s of `window.__cost`;
  - returns the median, p90 and `renderer.info.render.calls` for each.
  
  It relies on an init script that wraps `requestAnimationFrame` to push the time each callback takes into `window.__cost`.
- [ ] **Step 2:** Run it on the branch head at 390×844 with a 4× throttle. Expected: three medians. Record them in the ledger as `Baseline:`.

### Task 2: No pop-in

**Files:**
- Modify: `src/site/house/House.ts` (remove the `detailLayer` call and the layer handling in `cull()`; add `ready`, `compileAsync` and photo upload)
- Modify: `src/site/house/bake.ts` (remove `detailLayer`)
- Modify: `src/site/house/bake.test.ts` (remove the `detailLayer` test)
- Modify: `src/site/house/kit.ts` (`photoPlane`: a placeholder map, fade, and downscale)
- Modify: `src/site/house/view.ts`, `src/site/house/view.test.ts` (`fitSize`, `photoFade`)
- Modify: `src/site/pages.tsx` and `src/site/site.css` (the canvas fades in on `ready`)

**Interfaces:**
- Produces:
  - `fitSize(w: number, h: number, max: number): [number, number]`, which scales down to `max` on the long side and never scales up;
  - `photoFade(age: number): number`, which returns 0..1 with smoothstep over 0.4 s;
  - `House.ready: Promise<void>`.

- [ ] **Step 1:** Write failing tests in `view.test.ts`:
  - `fitSize(4000, 3000, 1024)` → `[1024, 768]`;
  - `fitSize(800, 600, 1024)` → `[800, 600]`;
  - `photoFade(0)` → 0, `photoFade(0.4)` → 1, `photoFade(0.2)` → 0.5;
  - `photoFade(-1)` → 0, `photoFade(9)` → 1.
- [ ] **Step 2:** Run `npx vitest run src/site/house/view.test.ts`. Expected: FAIL, because `fitSize` is not exported.
- [ ] **Step 3:** Implement both in `view.ts`. Run again. Expected: PASS.
- [ ] **Step 4:** Rework `photoPlane` in `kit.ts`:
  - The material is created with a shared 1×1 dark placeholder `map`, so the shader never changes.
  - When the image decodes, draw it into a canvas at `fitSize(img, isPhone ? 1024 : 2048)`. `isPhone` means `matchMedia("(pointer: coarse)")`.
  - Set the canvas as the map and call `renderer.initTexture` on it through a `Ctx.upload(tex)` hook, so it uploads before anything shows it.
  - Then fade `mat.color` from the placeholder tone to white with `photoFade`, ticked from `House`'s loop over a list of fading materials.
  - Remove `mat.needsUpdate = true`.
- [ ] **Step 5:** In House:
  - Delete the `detailLayer` call, the layer lines in `cull()`, `bake.ts`'s `detailLayer`, and its test.
  - Before the first visible frame, make every room visible, `await this.renderer.compileAsync(this.scene, this.camera)`, then restore visibility.
  - `ready` resolves after the compile and after the ground-floor rooms' photos (hall, living, work) have loaded or failed. Cap the wait at 6 s so a slow network can't block the house.
- [ ] **Step 6:** In `pages.tsx`, the house canvas starts at opacity 0 and gets class `house-ready` when `ready` resolves. The CSS transition is 0.5 s, or none under reduced motion.
- [ ] **Step 7:** Browser check:
  - After `ready`, record `renderer.info.programs.length`, then walk the tour through every stop. Expected: no new programs.
  - Expected: the worst frame on first entering the studio and the rooftop is under 8 ms at a 4× throttle.
  - With Slow 4G network throttling, walk to the studio quickly. Expected: photos fade up, with no hard swap.
- [ ] **Step 8:** Run Task 1's measurement. Expected: within +1 ms of the baseline. If not, merge more (look at what `renderer.info` shows) before committing.
- [ ] **Step 9:** Commit `fix: nothing pops in when you enter a room`.

### Task 3: A sky that knows north from south

**Files:**
- Modify: `src/site/house/daylight.ts` (`Preset` gains `storm: string` and `stormGlow: number`; new `sunDir` values; a shader sky replaces the canvas dome)
- Modify: `src/site/house/daylight.test.ts`

**Interfaces:**
- Produces:
  - `Preset.storm` (the storm front colour);
  - `Preset.stormGlow` (0..1, lightning visibility);
  - a sky `ShaderMaterial` with uniforms `top`, `horizon`, `sunDir`, `sunColor`, `storm` and `time`.

- [ ] **Step 1:** Write failing tests:
  - morning and golden `sunDir` have z > 0.5 (south);
  - y is between 0.08 and 0.45 (low);
  - golden x < 0 (west) and morning x > 0 (east);
  - night `stormGlow` > golden > morning;
  - every preset has a `storm` colour.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Set the presets:

  | Preset | `sunDir` | `storm` | `stormGlow` |
  |---|---|---|---|
  | morning | [0.55, 0.35, 0.75] | `#5d6b7a` | 0.25 |
  | golden | [−0.5, 0.12, 0.85] | `#4a3a5c` | 0.5 |
  | night | moon at [−0.3, 0.6, 0.75] | `#0d1018` | 1 |

  Run again. Expected: PASS.
- [ ] **Step 4:** Replace the canvas sky with a `ShaderMaterial` on the same dome. Settings: `fog:false`, `depthWrite:false`, `side: BackSide`.
  - Colour is `mix(horizon, top, smoothstep(0, 0.6, dir.y))`.
  - The storm darkens toward `storm` by `smoothstep(0.1, -0.6, dir.z)` (north), up to elevation 0.5.
  - Sun disc: `smoothstep(0.9995, 0.9998, dot(dir, sunDir))`, plus a glow of `pow(max(dot, 0), 48)`, in `sunColor`. At night it draws a pale moon instead.
- [ ] **Step 5:** Browser check, at each preset from the porch (facing south) and from the garden (facing north). Expected: the sun is low in the south by day, the storm is dark in the north, and there is no seam where they meet.
- [ ] **Step 6:** Commit `feat: one sky, sun to the south and a storm to the north`.

### Task 4: The storm at sea

**Files:**
- Create: `src/site/house/rooms/storm.ts` (`buildStorm(reduced: boolean): Side`)
- Delete: `src/site/house/rooms/chaos.ts`
- Modify: `src/site/house/life.ts` (remove `CHAOS_DRONES` and `chaosDroneAt`; add `swell`, `lightning` and `beamAngle`), and `life.test.ts`
- Modify: `src/site/house/House.ts` (`buildStorm` instead of `buildChaos`)
- Modify: `src/site/house/rooms/outside.ts` (remove the city skyline and `windowsTexture`)

**Interfaces:**
- Produces:
  - `swell(x: number, z: number, t: number): number`, the height from the two-swell sum in Global Constraints;
  - `lightning(t: number, night: boolean, reduced: boolean): number`, 0..1 flash strength;
  - `beamAngle(t: number): number`, radians, `2π·t/10` modulo 2π.

- [ ] **Step 1:** Write failing tests in `life.test.ts`. Remove the chaos-drone tests.
  - **Swell:**
    - each crest moves at `g·T/2π`: a sampled crest of the T = 8 s swell advances 12.5 m ± 0.3 in 1 s;
    - `|swell|` ≤ 0.9 everywhere.
  - **Lightning:**
    - `lightning(t, false, true)` is 0 for every t (reduced motion);
    - over 600 s at night there are 43–100 strikes, each 2–3 flickers inside 0.6 s;
    - over 600 s by day there are 20–34 strikes;
    - the value is never above 1.
  - **Beam:** `beamAngle(10)` equals `beamAngle(0)`, and `beamAngle(2.5)` is π/2.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement the three functions. `lightning` uses `scheduler` for the strike times and `hash` for flicker count and timing. Run again. Expected: PASS.
- [ ] **Step 4:** Build `storm.ts`:
  - **Sea:** a plane from z −14 to −160, 64×24 segments. Vertex heights come from `swell` via `onBeforeCompile`, so it is one draw call. Colour is dark slate shading to `storm` at distance, with whitecaps where height is above 0.45, and `fog:true`.
  - **Headland and lighthouse:** a rock headland at about (−18, 0, −62), framed by the garden room's middle pane from the contact stop. Check this in the browser and adjust. The lighthouse is a white tower with a red band, a gallery and a lantern; the lantern is emissive.
  - **Beam:** two opposed additive cones, 40 m long, turning by `beamAngle`, with no real light.
  - **Storm clouds:** 6–8 large sprites in one merged billboard group, with their underside lit by `lightning() * stormGlow`.
  - **Rain:** 3 curtains, each a tall additive quad with a streak texture scrolling at 9 m/s, slanted 15°.
  - **Lightning:** during a flash, the cloud material's emissive and a sky `flash` uniform rise.
  - **Reduced motion:** the sea, rain and beam are frozen at t = 0, and the storm glow is constant.
- [ ] **Step 5:** Delete `chaos.ts`. Remove the city from `outside.ts`. Wire `buildStorm` in House.
- [ ] **Step 6:** Browser check:
  - at the contact, living and rooftop stops in each preset, the lighthouse is framed and the beam sweeps;
  - lightning is visible at night;
  - nothing robot-like or burning remains;
  - outside draw calls are 40 or fewer.
- [ ] **Step 7:** Commit `feat: a storm at sea and a lighthouse in place of the war`.

### Task 5: The calm side, gorgeous

**Files:**
- Modify: `src/site/house/rooms/calm.ts` (remove the drones, parcels and turbines; add the meadow, windmill, boat and shore)
- Modify: `src/site/house/life.ts` and `life.test.ts` (`wind`)

**Interfaces:**
- Produces: `wind(x: number, z: number, t: number): number`, a lean of −1..1. It is a 0.5 Hz sway plus a gust front moving +x at 3 m/s.

- [ ] **Step 1:** Write failing tests:
  - `|wind|` ≤ 1;
  - the gust peak found at x = 0, t = 0 appears at x = 3 at t = 1 (± 0.2 m);
  - the dominant period of `wind(0, 0, t)` is 2 s ± 0.2.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement. Run again. Expected: PASS.
- [ ] **Step 3:** Build in `calm.ts`:
  - **Meadow:** an instanced meadow between the house and the lake, z 10–30 and x −30..30. Use 4000 blades on phones (`pointer: coarse`) and 9000 elsewhere, plus 300 flower heads in 3 colours. Each is one `InstancedMesh`. A vertex shader leans the blade tips by `wind`, scaled by height.
  - **Windmill:** on the far rise, off-centre (about x 22, z 70), framed from the porch. It has 4 sails at 12 rpm.
  - **Boat:** a small boat with a lamp on the lake, bobbing on T = 3 s.
  - **Shore:** a soft sand strip.
  - **Removed:** the drones, parcels and turbines.
- [ ] **Step 4:** Browser check:
  - from the porch, the living and hall front windows, and the rooftop, at each preset: layered ridges, the sun disc low over the ridges, the meadow moving, the windmill turning, and fireflies at night;
  - outside draw calls are 40 or fewer.
- [ ] **Step 5:** Commit `feat: a meadow, a windmill and a boat on the calm side`.

### Task 6: Sun rays through the windows

**Files:**
- Create: `src/site/house/rooms/rays.ts` (`shaftFor` and `buildRays`)
- Create: `src/site/house/rays.test.ts`
- Modify: `src/site/house/House.ts` (build the rays from `ctx.windows` and update them on preset change)

**Interfaces:**
- Consumes: `WindowDef` from `daylight.ts`, and `Preset.sunDir`, `patch` and `patchColor`.
- Produces: `shaftFor(def: WindowDef, sunDir: V3): { dir: V3; length: number; strength: number } | null`.
  - `null` when the sun is on the inside of the window: `dot(sunDir, normal) >= 0`, using the same convention as `Daylight.placePatch`.
  - `dir` is `-sunDir` normalised.
  - `length` is the distance from the window centre to the floor along `dir`, capped at 5.
  - `strength` is the `facing` term from `placePatch`.

- [ ] **Step 1:** Write failing tests, using a window in the south wall facing into the room (normal −z), with the morning and golden `sunDir` from Task 3:
  - returns a shaft whose floor hit matches the patch position `placePatch` computes, within 0.05 m;
  - with a north-facing window and the same sun, it returns `null`;
  - at night (sun overhead with a negative z component) it returns `null` for south windows.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement `shaftFor`. Run again. Expected: PASS.
- [ ] **Step 3:** `buildRays`:
  - **Shafts:** each window gets one additive, `depthWrite:false` quad pair, crossed so it reads from the side. It is the window's size, stretched along `dir` to `length`, with a gradient that fades toward the floor and at the edges.
  - **Fade near the camera:** the shader fades a shaft over 1.2 m near the camera, so walking through one never shows an edge.
  - **Strength:** opacity is `patch * strength * 0.35`, and the colour is `patchColor`.
  - **Dust:** one shared `Points` with 60 motes drifting slowly inside the lit shafts. Under reduced motion they are still.
  - **Budget:** at most 6 shafts visible, the nearest, using the room culling already in place.
- [ ] **Step 4:** Browser check, at the hall, living and garden stops: morning and golden show shafts that line up with the floor patches; night shows none.
- [ ] **Step 5:** Run Task 1's measurement. Expected: within +1 ms.
- [ ] **Step 6:** Commit `feat: sun rays and dust through the windows`.

### Task 7: The rooftop gig and a quieter sky

**Files:**
- Modify: `src/site/house/rooms/rooftop.ts`
- Modify: `src/site/house/rooms/outside.ts` (stars)

- [ ] **Step 1:** Write a failing test in a new `src/site/house/rooftop.test.ts`: the exported prop footprints in `rooftop.ts` (`PROPS: { x, z, r }[]`) all keep at least 1.1 m from the mosh and mosh-phones stop positions, and all lie inside the rooftop walk rect. Run it. Expected: FAIL (no `PROPS`).
- [ ] **Step 2:** Remove the 600 crowd dots, the mesh lines and the friend spheres. Add the gig:
  - two speaker stacks either side of the stage;
  - a DJ table with a laptop and a mixer;
  - two monitor wedges, a mic stand, and a guitar on a stand;
  - three flight cases, gaffer-taped cables (flat ribbons), and a drinks cooler;
  - four potted plants on the parapet;
  - six seated or leaning silhouettes as one instanced mesh, at the parapet edges;
  - three gig posters on the dark-clad hall wall and two on the backdrop's back.
  
  Export `PROPS` for the footprints. Run the test. Expected: PASS.
- [ ] **Step 3:** Stars in `outside.ts`:
  - 450 stars with a power-law brightness (many dim, a few bright);
  - opacity fades to 0 below 12° elevation;
  - none below the storm's cloud band to the north;
  - size 1.2 px.
- [ ] **Step 4:** Browser check at night from the mosh stop. Expected: the sky is calm, nothing floats in the room, and there are no props in the walking path.
- [ ] **Step 5:** Commit `feat: a rooftop gig about to start, and a quieter night sky`.

### Task 8: Words, context loss

**Files:**
- Modify: `src/site/stoic.ts:42` ("facing the war" becomes "facing the storm")
- Modify: comments in `rooftop.ts`, `work.ts`, `outside.ts`, `calm.ts` and `citadel.ts` that say war, mech or drone
- Modify: `docs/superpowers/specs/2026-12-03-house-scenes.md` (the north is the storm)
- Modify: `src/site/house/House.ts` and `src/site/pages.tsx` (context loss)

- [ ] **Step 1:** Run `grep -rniE "\bwar\b|mech|drone|wreck" src/site`. Expected after the edits: no matches.
- [ ] **Step 2:** Context loss:
  - House listens for `webglcontextlost` on the canvas (calls `preventDefault`, stops the loop) and calls `cb.onLost()`;
  - `pages.tsx` shows an overlay: "The 3D view stopped. Tap to reload." with a button that calls `location.reload()`;
  - browser check: `renderer.forceContextLoss()` shows the overlay.
- [ ] **Step 3:** Commit `chore: the storm in words, and a way back when the 3D view drops`.

### Task 9: Whole-house audit and final checks

- [ ] **Step 1:** At every tour stop, in morning, golden and night, at 1440×727 and at 390×844, take screenshots. Also walk through every doorway and arch with the keys.
  - Look for z-fighting, objects through walls, floating props, popping, flicker, and text too small to read.
  - Fix each one. Ledger any that need a design decision.
- [ ] **Step 2:** Outside call count: in each stop's view, sum `renderer.info.render.calls` from the calm, storm and outside groups (render with only those groups visible). Expected: 40 or fewer.
- [ ] **Step 3:** Run Task 1's measurement. Expected: every stop within +1 ms of the baseline.
- [ ] **Step 4:** Full check:
  - `npx vitest run`;
  - typecheck and lint clean;
  - the tour runs all stops;
  - stick and drag work together;
  - the light button cycles all presets;
  - reduced motion: no flash, a still sea, no fade;
  - no new shader programs after `ready`.
- [ ] **Step 5:** Commit any audit fixes as `fix: audit pass` and ledger the measurements.
