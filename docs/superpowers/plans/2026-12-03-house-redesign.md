# House Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the 3D house so that:
- the ground floor is open;
- the studio upstairs stays closed;
- the Pit becomes a rooftop and "Say hi" a glass garden room;
- light from outside follows the visitor's time of day, with a button to change it;
- every room has its own look;
- the phone screen-edge problems are fixed.

**Architecture:**
- One geometry source (`plan.ts`) describes rooms, openings, walk areas and tour spots. Both the 3D builders and the movement code read from it, so walls and walking can't drift apart.
- Outside light is a `daylight.ts` module that cross-fades three presets: sky, sun, sky light, window light patches and lamp levels.
- Camera rules (field of view, phone step-back, sharpness) live in `view.ts`.
- `rooms.ts` is split into one file per room.

**Tech Stack:** three 0.187, React 18 + Vite, TypeScript, lucide-react. Vitest is added for the pure modules.

**Spec:** `docs/superpowers/specs/2026-12-03-house-redesign-design.md`

## Global Constraints

- Keep every hotspot label and link, every tour stop id, and every `RoomId` (`hall | living | work | landing | studio | mosh | contact`). Names and titles may change; ids may not (`pages.tsx` room map, saved views).
- Upper floor stays at `UP = 3.2` and eye height at `EYE = 1.62`. The ground floor stays 3.0 m tall (the upper floor sits on it).
- Light budget: 5 pooled point lights + 1 directional sun + 1 hemisphere light. No shadow maps. Window light patches are additive textured planes, not lights.
- Pixel density starts at `min(devicePixelRatio, 1.5)`. It steps to 2× only if frames average under 12 ms, and back down if they average over 20 ms.
- Field of view on tall screens: keep about 50° horizontal, vertical capped at 85°. Phone tour stops step back about 1 m.
- The camera stays at least 0.35 m from walls and jambs. Camera near plane 0.1.
- Light presets:
  - Auto bands: 05:00–15:00 Morning, 15:00–19:00 Golden hour, otherwise Night.
  - The button cycles Auto → Morning → Golden hour → Night.
  - The choice is saved in `localStorage["house-light"]`, and changes fade over 1 s.
- Living room uses the delhidevs.com look:
  - colours: background `#1b110e`, orange `#F2711A`, cream `#f7efe6`;
  - a mono uppercase ticker reading `JOIN THE GROUP ■ MEETUPS IN DELHI NCR ■ SHIP PROJECTS ■ BORN IN DELHI ■ SHARE KNOWLEDGE ■`;
  - "in person." in orange serif italic;
  - brown circles and squares;
  - hard orange offset blocks behind frames;
  - the light (cream) theme in the Morning preset.
- Fonts: canvas text uses fonts the page already loads (Gloock, Instrument Sans) or a named fallback (`Georgia` italic for the serif, `'Courier New'` for mono). Don't add font requests.
- Commit messages: conventional (`feat:`/`fix:`/`refactor:`/`test:`), ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Leaving any room mid-move by stick or keys:** you can't get stuck at an arch, door, top step or porch edge, and can't walk through glass or off the rooftop. Covered by the connectivity and edge tests (Task 1, extended in Task 6).
2. **Light button while the tour runs or a card is open:** the tour keeps going and the card stays open; only the light changes. Covered by a Task 5 check.
3. **Coming back from a page with a saved view from the old layout** (the `sessionStorage` view key): if that position isn't walkable any more, you start at the hall spot instead of stuck in a wall. Test in Task 6.
4. **Phone rotated to landscape mid-visit:** the field of view and step-back recompute; you're never placed outside the walk area. Tests in Task 2.
5. **Reduced-motion users:** presets switch instantly with no fade, and the ticker doesn't scroll. Checks in Tasks 4 and 8.

## File structure

- Create `src/site/house/plan.ts`: room boxes, openings, walk areas (built from rooms and openings, inset 0.35 m), `STAIRS`, `floorAt`, `roomAt`, `isWalkable`. Moves out of `House.ts`.
- Create `src/site/house/plan.test.ts`.
- Create `src/site/house/view.ts`: `fovFor`, `phoneSpot`, `Sharpness`. Plus `view.test.ts`.
- Create `src/site/house/daylight.ts`: preset data, `presetFor`, `nextMode`, `mix`, `Daylight` class (sky dome, skyline, sun, hemisphere, window patches). Plus `daylight.test.ts`.
- Create `src/site/house/rooms/`, holding:
  - `index.ts`: `buildHouse`, `spots`, `entry`, `stairs`, shared types, `hot`, `onWall`;
  - `hall.ts`, `living.ts`, `work.ts`, `landing.ts`, `studio.ts`, `rooftop.ts`, `garden.ts`;
  - `outside.ts`: garden lawn, trees, skyline ring.
- Delete `src/site/house/rooms.ts`; its import path `./rooms` resolves to `rooms/index.ts`.
- Modify `kit.ts`: `windowUnit`, `archTrim`. `shell` already cuts holes with `bottom`.
- Modify `House.ts`:
  - use `plan.ts` and `view.ts`;
  - ground-floor culling;
  - light pool of 5;
  - `setLightMode`;
  - near plane;
  - the still-screenshot fallback for the live MoshGrid page.
- Modify `pages.tsx` (light button), `site.css` (safe areas, button), `index.html` (`viewport-fit=cover`).

---

### Task 1: Vitest, and `plan.ts` with today's layout

**Files:**
- Create: `src/site/house/plan.ts`, `src/site/house/plan.test.ts`
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`), `src/site/house/House.ts:11-73` (move constants and functions out, import them)

**Interfaces:**
- Produces:
  - `EYE`, `UP` (numbers)
  - `type Rect = [x0, x1, z0, z1]`
  - `STAIRS: Rect`, `GROUND: Rect[]`, `UPPER: Rect[]`
  - `inRect(x, z, r): boolean`
  - `floorAt(x, z, feetY): number | null`
  - `roomAt(x, y, z): RoomId`
  - `isWalkable(x, z, feetY): boolean`
  - `reachable(from: V3, to: V3, step?: number): boolean` (grid search, 0.1 m cells, moves between neighbouring cells only if `floorAt` allows from the current floor height)

- [ ] **Step 1: Write the failing tests** in `plan.test.ts`:
  - `climbs and descends the stairs`: step `z` from 2 to −4.2 at `x = 1.62` in 0.017 m steps; `floorAt` is never null, and you end at `UP`. Reverse ends at 0.
  - `can't step off the stairs sideways`: `floorAt(0.85, z, rampAt(z))` is `null` for `z` in `[0.5, 0, -1, -2, -3]`.
  - `every tour spot is walkable`: for each of `spots`, `floorAt(x, z, y - EYE) === y - EYE` (within 0.01).
  - `every tour spot is reachable from the porch`: `reachable(entry, spot.pos)` for every spot.
- [ ] **Step 2:** `npx vitest run src/site/house/plan.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Move `EYE`, `UP`, `Rect`, `inRect`, `STAIRS`, `ramp`, `GROUND`, `UPPER`, `floorAt` and `roomAt` from `House.ts` into `plan.ts` unchanged. Add `isWalkable` and `reachable`. `House.ts` imports them.
- [ ] **Step 4:** `npx vitest run`. Expected: all pass. `npx tsc -p tsconfig.app.json --noEmit 2>&1 | grep src/site` prints nothing.
- [ ] **Step 5:** Commit: `refactor: move the walk map into plan.ts and test it`.

### Task 2: Camera rules: field of view, phone step-back, sharpness, edges

**Files:**
- Create: `src/site/house/view.ts`, `src/site/house/view.test.ts`
- Modify: `House.ts` (`resize` FOV, camera near 0.1, tour spots through `phoneSpot`, `Sharpness` fed from the frame loop), `index.html:5`, `site.css` (header, `.house-bar`, `.house-stick`, hint: `env(safe-area-inset-*)`)

**Interfaces:**
- Produces:
  - `fovFor(aspect: number): number` (vertical degrees)
  - `phoneSpot(pos: V3, yaw: number, aspect: number, walk: (x, z, feetY) => boolean): V3`
  - `class Sharpness { constructor(dpr: number); ratio: number; sample(frameMs: number, nowMs: number): number | null }` (returns the new ratio when it changes)

- [ ] **Step 1: Failing tests.**
  - `fovFor`:
    - `fovFor(1.6) === 58` and `fovFor(1.0) === 68`;
    - `fovFor(0.46)` is 85, and its horizontal view is between 44° and 47°;
    - `fovFor(0.6)` gives horizontal 50° ± 0.5;
    - never above 85 or below 58 for aspects 0.3–3.
  - `phoneSpot`:
    - `aspect >= 0.8` returns the same pos;
    - `aspect 0.46` with all-walkable returns pos moved 1.0 m opposite the look direction (`yaw 0` looks −z, so z grows by 1.0);
    - when only 0.5 m back is walkable, it moves 0.5;
    - when nothing behind is walkable, it returns the original.
  - `Sharpness(3)`:
    - starts at 1.5;
    - after 60 samples of 8 ms spread over more than 2 s, it returns 1.75, then later 2.0, and never more than `min(dpr, 2)`;
    - 60 samples of 25 ms bring it down by 0.25 each 2 s window, to no lower than 1;
    - with `dpr 1` it stays at 1.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement in `view.ts`.
  - `fovFor`:
    - aspect ≥ 1.2: 58;
    - aspect ≥ 0.8: 68;
    - otherwise `v = 2·atan(tan(25°)/aspect)`, clamped to [68, 85].
  - `phoneSpot` tries back distances 1.0, 0.75, 0.5, 0.25.
  - `Sharpness`:
    - averages the last 60 samples;
    - can change at most every 2 s;
    - moves in 0.25 steps between 1 and `min(dpr, 2)`;
    - goes up when the average is under 12 ms and down when it's over 20 ms.
- [ ] **Step 4:** Wire it into `House.ts`:
  - `resize` uses `fovFor`;
  - `new PerspectiveCamera(60, 1, 0.1, 60)`;
  - `goSpot` passes spot positions through `phoneSpot(pos, yaw, aspect, isWalkable)`, using the spot's floor;
  - `loop` feeds `Sharpness.sample(dt*1000, now)` and calls `renderer.setPixelRatio` plus `resize()` on change.
  - In `index.html`: `content="width=device-width, initial-scale=1.0, viewport-fit=cover"`.
  - In `site.css`: header top padding, `.house-bar` left and right, `.house-stick` left and bottom, and the hint top, each add the matching `env(safe-area-inset-*)`.
- [ ] **Step 5:** `npx vitest run` passes. In the browser at 390×844 (mobile, touch), the tour stops show the room with no wall edge closer than half a metre. Set the emulated safe area via DevTools (iPhone 14 Pro preset): the bar and stick sit above the home indicator. Rotate the emulation to landscape and back at a tour stop: the field of view recomputes and the camera is still on a walkable spot.
- [ ] **Step 6:** Commit: `fix: phone view, sharper rendering and notch-safe controls`.

### Task 3: Split `rooms.ts` into one file per room (no visible change)

**Files:**
- Create: `src/site/house/rooms/{index,hall,living,work,landing,studio,rooftop,garden}.ts` (`rooftop.ts` takes today's `mosh()`, `garden.ts` takes `contact()`)
- Delete: `src/site/house/rooms.ts`

**Interfaces:**
- Produces: `rooms/index.ts` exports the same names `rooms.ts` exported (`buildHouse`, `spots`, `entry`, `stairs`, types `RoomId`, `Action`, `Hot`, `LightDef`, `Room`, `Spot`, `LiveScreen`, and `Ctx`, `hot`, `onWall` for the room files). Each room file exports one `build<Name>(ctx: Ctx): Room`.

- [ ] **Step 1:** Record the baseline: `grep -c "hot(ctx" src/site/house/rooms.ts`, and the `spots` ids. Save both to the scratchpad.
- [ ] **Step 2:** Move the code. Helpers used by one room move with it (`spillTexture` and `addDoor` go to their users). `addDoorUp` goes to `index.ts` if two rooms use it.
- [ ] **Step 3:** Run the type check and lint (both clean) and `npx vitest run`. `grep -rc "hot(ctx" src/site/house/rooms/` adds up to the baseline.
- [ ] **Step 4:** In the browser, the tour runs all 16 stops and looks the same as before (spot-check 4 screenshots).
- [ ] **Step 5:** Commit: `refactor: one file per room`.

### Task 4: Daylight presets, sky and the outside world

**Files:**
- Create: `src/site/house/daylight.ts`, `src/site/house/daylight.test.ts`, `src/site/house/rooms/outside.ts`
- Modify: `House.ts` (own a `Daylight`, call `update(dt)`, `setLightMode(mode)`; the lamp pool intensity is multiplied by the preset's `lamps` value; `scene.background` comes from the sky dome)

**Interfaces:**
- Produces:
  - `type LightMode = "auto" | "morning" | "golden" | "night"`
  - `type PresetName = "morning" | "golden" | "night"`
  - `presetFor(mode: LightMode, now: Date): PresetName`
  - `nextMode(m: LightMode): LightMode`
  - `type Preset = { skyTop: string; skyHorizon: string; sunDir: V3; sunColor: string; sun: number; hemiSky: string; hemiGround: string; hemi: number; lamps: number; patchColor: string; patch: number; exposure: number; cityLights: number; stars: number }`
  - `PRESETS: Record<PresetName, Preset>`
  - `mix(a: Preset, b: Preset, t: number): Preset` (colours lerped in linear space)
  - `class Daylight { constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer); set(name: PresetName, instant: boolean): void; update(dt: number): void; current: Preset; addWindow(w: WindowDef): void }`
  - `type WindowDef = { center: V3; width: number; height: number; normal: V3; floorY: number }`
  - Rooms can register `onPreset?: (p: Preset, name: PresetName) => void` on `Room`.
  - Room builders call `ctx.windows.push(def)`; `Ctx` gains `windows: WindowDef[]`.

- [ ] **Step 1: Failing tests.**
  - `presetFor("auto", …)` at 04:59 is night; 05:00 morning; 14:59 morning; 15:00 golden; 18:59 golden; 19:00 night.
  - `presetFor("golden", any)` is golden.
  - `nextMode` cycles auto → morning → golden → night → auto.
  - `mix(a, b, 0)` deep-equals `a`, `mix(a, b, 1)` equals `b`, and `mix` at 0.5 of sun 1 and sun 3 gives 2.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement the presets with these values:
  - morning:
    - sky: top `#8fc3ff`, horizon `#f4f7ff`;
    - sun: direction `[0.8, 0.6, 0.3]`, colour `#fff4e0`, strength 1.6;
    - hemisphere: sky `#cfe3ff`, ground `#a08a70`, strength 0.9;
    - lamps 0.35; patches `#fff6e0` at 0.35; exposure 1.0; city lights 0; stars 0.
  - golden:
    - sky: top `#5b6fa8`, horizon `#ffb36b`;
    - sun: direction `[-0.9, 0.3, 0.25]`, colour `#ffb46b`, strength 2.0;
    - hemisphere: sky `#ffd2a0`, ground `#5a3a2a`, strength 0.7;
    - lamps 0.75; patches `#ffb46b` at 0.45; exposure 1.05; city lights 0.4; stars 0.
  - night:
    - sky: top `#070b1a`, horizon `#1b2340`;
    - sun (moonlight): direction `[0.3, 1, -0.5]`, colour `#8fa8ff`, strength 0.25;
    - hemisphere: sky `#2a3550`, ground `#100c0a`, strength 0.35;
    - lamps 1.0; patches `#9fb4ff` at 0.08; exposure 1.05; city lights 1; stars 1.

  `Daylight`:
  - **Sky:** a sky dome with a canvas gradient texture, radius 40, `side: BackSide`, `depthWrite: false`.
  - **Light:** one `DirectionalLight` and one `HemisphereLight`.
  - **Window patches:** one additive plane per `WindowDef`. Project the window rectangle along `-sunDir` onto the floor at `floorY`. Use a soft-edged canvas texture; opacity is the preset's `patch` value times how much the sun faces the window (`dot(normal, sunDir)` clamped to ≥ 0).
  - **Fade:** a `set` that isn't instant fades over 1 s; with reduced motion it is instant.

  `outside.ts` adds:
  - a lawn plane, x −14..14, z −16..12, at y −0.02;
  - 12 low-poly trees outside the north and side walls;
  - a skyline ring of box buildings at radius 28–34, heights 6–22 m. Their window emissive strength follows `cityLights`; stars are `Points` scaled by `stars`.
- [ ] **Step 4:** `npx vitest run` passes. In the browser, from the porch, all three presets (set from the console through the House instance, or temporarily from the URL `?light=`) show a different sky and skyline.
- [ ] **Step 5:** Commit: `feat: outside light that follows the time of day`.

### Task 4b: The calm side (south)

**Files:**
- Create: `src/site/house/life.ts` (pure motion helpers), `src/site/house/life.test.ts`, `src/site/house/rooms/calm.ts`
- Modify: `rooms/outside.ts` (add the calm group south of the house), `House.ts` (call `update(t, dt)` every frame for outside groups; skip it when the tab is hidden)

**Interfaces:**
- Consumes: `Preset` and `PresetName` (Task 4).
- Produces:
  - `type Side = { group: THREE.Group; update(t: number, dt: number): void; onPreset(p: Preset, name: PresetName): void }`
  - `buildCalm(reduced: boolean): Side`
  - in `life.ts`:
    - `loopPath(seed: number, t: number, centre: V3, radius: [number, number], height: [number, number], speed: number): V3` (smooth looping path)
    - `pulse(seed: number, t: number, every: [number, number], length: number): number` (0..1, a soft bump at random gaps)

- [ ] **Step 1: Failing tests** (`life.test.ts`):
  - `loopPath stays in its band`: for 40 seeds and 600 s at 0.5 s steps, the distance from `centre` is inside `radius`, and `y` is inside `height`.
  - `loopPath is smooth`: two calls 0.016 s apart are within 0.2 m.
  - `pulse gaps`: with `every [3, 12]` and `length 1.5`, the share of time above 0.5 is between 4% and 25%, and it is never above 1.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Build `calm.ts`, all south of z = 12:
  - rolling hills: 3 layered low-poly ridges, hazier with distance;
  - a lake plane: a `MeshStandardMaterial` with low roughness reflecting the scene environment, with slow ripples via normal-map offset;
  - 2 flocks of 9 birds each: `InstancedMesh` V-shapes, `loopPath` at radius 25–60 m, slow wing flap;
  - 3 wind turbines, rotors turning at about 0.3 rad/s;
  - 4 delivery drones gliding slowly along `loopPath` at y 15–25;
  - a tree with a swing, 9 m in front of the porch, off the walk path, swinging ±8° over 4 s;
  - 60 fireflies (`Points`) near the hedge and lake; strength 0 in morning, 0.4 at golden hour, 1 at night;
  - moonlight shimmer on the lake at night (an additive strip).
- [ ] **Step 4:** Tests pass. From the porch and the front windows, the calm side reads well in all three presets, desktop and phone.
- [ ] **Step 5:** Commit: `feat: the calm side outside the front`.

### Task 4c: The chaos side (north), with fire

**Files:**
- Create: `src/site/house/rooms/chaos.ts`
- Modify: `life.test.ts`, `rooms/outside.ts`

**Interfaces:**
- Consumes: `loopPath`, `pulse`, `Side` (Task 4b); `Preset` (Task 4).
- Produces: `buildChaos(reduced: boolean): Side`, and in `life.ts`: `scheduler(seed: number, max: number, gap: [number, number]): (t: number) => number[]` (the ids of the events active at `t`).

- [ ] **Step 1: Failing tests:**
  - `scheduler keeps it calm`: with `max 3`, the active count is never above 3 over 0–900 s at 0.1 s steps, and at least 1 event starts in any 15 s window.
  - `drones never cross the garden edge`: chaos drones from `loopPath` keep `z ≤ -12` (north of the garden) and `hypot(x, z) ≥ 14`, for all seeds and times tested.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Build `chaos.ts`, all north of z = −16:
  - **Mechs:** 4 silhouettes walking at 0.15 m/s on arcs at radius 55–75 m, 18–30 m tall, with a body sway. Plus 1 fallen mech, lying down and burning.
  - **Fire:**
    - 8 fire columns: sprites with a flickering canvas flame texture, UV scroll and scale jitter, colours `#ff6a1a` → `#ffd27a`;
    - an orange horizon glow band;
    - 200 rising embers (`Points`);
    - 2 rooftop fires in the city ring.
  - **Smoke:** 6 columns of soft sprites, leaning with a slow wind, darker by day.
  - **Events** (pooled, through `scheduler(…, 3, [3, 12])`): soft flashes, orange tracer arcs, an occasional missile trail curve.
  - **Searchlights:** 2 additive cone beams sweeping slowly; night only.
  - **Drones:** 24 swarming drones (`InstancedMesh`) with blinking lights.
  - **Clouds:** a cloud layer with undersides tinted by the fire glow (strength 0 morning, 0.5 golden, 1 night).
  - **`onPreset` levels** (fire glow / tracers / flashes / smoke / searchlights):
    - morning: 0.3 / 0.2 / 0.2 / 0.8 / 0;
    - golden: 0.7 / 0.6 / 0.6 / 0.6 / 0.3;
    - night: 1 / 1 / 1 / 0.4 / 1.
  - Mech colour follows `skyHorizon`, darkened 60%.
  - **Fog:** `scene.fog = new THREE.Fog(skyHorizon, 30, 140)`, updated per preset. Interior distances stay under 30 m, so rooms are unaffected.
  - **Reduced motion:** a static arrangement, no flashes, tracers or missiles.
  - **Cost:** no lights; emissive and additive only.
- [ ] **Step 4:** Tests pass. Screenshots from the garden room, a back window and the rooftop in all presets: dramatic but calm, nothing graphic, fire reads. Frame time on the 390×844 emulation is no worse than +1.5 ms against Task 4b.
- [ ] **Step 5:** Commit: `feat: the chaos side, with a distant burning war`.

### Task 5: Light button

**Files:**
- Modify: `src/site/pages.tsx` (bottom bar), `src/site/site.css`

**Interfaces:**
- Consumes: `House.setLightMode(mode: LightMode)`, plus `nextMode` and `presetFor` from Task 4.

- [ ] **Step 1:** Add state `mode` (initial value from `localStorage["house-light"]`, else `"auto"`).
  - A button after the speaker: class `btn btn-line btn-icon`. Icon: `SunMoon` (auto), `Sun` (morning), `Sunset` (golden), `Moon` (night).
  - `aria-label` is `Light: Auto. Tap to change` (etc.); a `title` shows the same text.
  - On click: `nextMode`, save, `api.current?.setLightMode`.
  - On mount, apply the stored mode instantly.
  - In auto mode, re-check every 60 s.
- [ ] **Step 2:** Check in the browser, desktop and 390×844:
  - each tap changes the sky within about 1 s;
  - a reload keeps the mode;
  - the bar still fits on one row at 390 px;
  - during the tour, tapping it doesn't stop the tour;
  - with a card open, the card stays open.
- [ ] **Step 3:** Commit: `feat: button to change the light`.

### Task 6: New layout: arches, windows, rooftop, garden room

**Files:**
- Modify: `plan.ts`, `plan.test.ts`, `kit.ts` (`windowUnit`, `archTrim`), `rooms/*.ts` (shell openings only, plus moving anything that now sits in an opening), `House.ts` (culling, saved-view fallback)

**Interfaces:**
- Produces:
  - in `plan.ts`: `type Opening = { wall: "n"|"s"|"e"|"w"; at: number; width: number; height: number; bottom?: number; kind: "door"|"arch"|"window"|"glass" }` and `ROOMS: Record<RoomId, { x0; x1; z0; z1; y0; h; openings: Opening[] }>`. `GROUND` and `UPPER` are now derived: room box inset 0.35, plus a rect through each door or arch (opening width minus 0.7, spanning ±0.45 across the wall).
  - in `kit.ts`: `windowUnit(width: number, height: number, frame?: THREE.Material): THREE.Group`, which is a frame, a glass pane (`MeshPhysicalMaterial`, transmission 0, opacity 0.12, roughness 0.05) and a sill, facing +z.
  - in `kit.ts`: `archTrim(width: number, height: number, mat: THREE.Material): THREE.Group`.
- Layout (all openings are on today's room boxes):
  - **Hall ↔ Living:** arch on the hall's west wall, `at 0.5`, `width 2.4`, `height 2.7`. Replaces the living door; remove its door leaf.
  - **Hall ↔ Workroom:** arch on the hall's east wall, `at 2.0`, `width 1.6`, `height 2.6`. Replaces the work door; it must stay clear of the stairs at z ≤ 1.0.
  - **Windows:**
    - Living north: two windows at x −7.0 and −4.6, width 1.3, bottom 0.5, height 2.1.
    - Workroom north: two windows at x 4.6 and 7.0, same size.
    - Living south: one window at x −5.75, width 1.6, bottom 0.9, height 1.5.
    - Workroom south: one window at x 5.75, same size.
    - Hall south: two windows at x ±1.75, width 0.7, bottom 0.9, height 1.6.
    - Landing: one window on the north wall at x 1.65, width 1.2, bottom 0.9 (on the upper floor), height 1.4.
    - Studio: north clerestory, x −5.75, width 3.0, bottom 2.2, height 0.5.
  - **Skylight:** a hall ceiling opening x 0.9..2.4, z −3.0..0.5, with a glass pane.
  - **Rooftop (`mosh`):** no ceiling. North, east and south walls are replaced by a 1.1 m parapet with a brass top rail. The west wall is the hall's (unchanged). Walk area: room box inset 0.5.
  - **Garden room (`contact`):** walls n, e, w are `glass` openings, full height minus 0.3 frame bottom and top. The door from the hall stays (`n` wall of the hall at −1.95).
- **Culling:** on the ground floor, draw hall, living and work, plus contact if its door is open. Upstairs as today. Outside and daylight are always drawn.
- **Saved view:** if `start.pos` isn't `isWalkable`, start at the hall spot.

- [ ] **Step 1: Failing tests** added to `plan.test.ts`:
  - `walk areas keep 0.35 m off walls`: every derived rect edge is at least 0.35 inside its room box, except along an opening's span.
  - `arches connect`: `reachable(hall spot, living spot)` and `reachable(hall spot, work spot)` without passing through `ROOMS.*` door points.
  - `rooftop parapet holds`: `floorAt(8.8, 0, UP)` and `floorAt(5.75, 2.9, UP)` are null.
  - `can't walk through glass`: `floorAt(-2.6, -7, 0)` is null.
  - `old saved view in a wall falls back`: a House helper `safeStart(view)` returns the hall spot for `pos [-2.5, EYE, 0.5]` only when that point isn't walkable. Write it as a pure function in `plan.ts`: `safeStart(pos: V3, fallback: V3): V3`.
  - Keep the Task 1 tests passing (spots walkable, reachable, stairs).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement `ROOMS`, the derived walk areas and `safeStart`. Room shells read their box and openings from `ROOMS`, and the window and arch helpers are placed at each opening. Move tour spots only where a test fails or the view now looks into an opening. Change only `pos` and `yaw`, never the ids.
- [ ] **Step 4:** Tests pass, typecheck and lint clean, and every `hot(ctx` count matches the Task 3 baseline. In the browser, walk porch → living → work → stairs → studio → rooftop → garden with the keys. No stuck spots, nothing clips.
- [ ] **Step 5:** Commit: `feat: open ground floor, windows, rooftop and garden room`.

### Task 7: Hall and landing interiors

**Files:**
- Modify: `rooms/hall.ts`, `rooms/landing.ts`

- [ ] **Step 1:**
  - Hall:
    - Console table 1.2 × 0.35 × 0.8 on the west wall between the living arch and the front door (z ≈ 2.2), with a round brass-framed mirror (`r 0.4`) above it at y 1.6, a plant, and a lamp (emissive shade, no pool light).
    - A bench 1.0 × 0.4 × 0.45 by the front door on the east side.
    - Two `ctx.windows` entries for the front windows, plus one for the skylight (normal `[0, -1, 0]`; floor patch on the stairs and hall floor).
  - Landing: register its window. The armchair, lamp and corkboard stay where they are.
- [ ] **Step 2:** Screenshots of the hall and reading-nook stops in all 3 presets, desktop and phone. Walk paths still pass the tests (`npx vitest run`).
- [ ] **Step 3:** Commit: `feat: furnish the hall and landing`.

### Task 8: Living room in the Delhi Devs look

**Files:**
- Modify: `rooms/living.ts`

**Interfaces:**
- Consumes: `Room.onPreset` (Task 4), `ctx.windows` (Task 4).

- [ ] **Step 1:**
  - **Focal point:** the north wall between the windows, with the big meetup photo and the record credenza and turntable under it.
  - **Seating:** the sofa away from the wall on a rug, facing the focal point; a coffee table; two armchairs angled in; a floor lamp.
  - **Walls:** `#1b110e`. Two to three brown circles and squares as flat wall shapes (`#3a241c`, `#2c1a14`). Behind each framed photo, a hard orange offset block (`#F2711A`, 0.06 m right and down).
  - **Ticker:** a 0.32 m tall strip along the south wall at y 2.55. The text is from Global Constraints, in a mono font. It scrolls via `map.offset.x` in `update`, or holds still with reduced motion.
  - **Sign:** "Developers across Delhi NCR, in person." with "in person." in orange Georgia italic.
  - **Windows:** curtains (cream, 2.6 m tall, gathered either side) and plants at the windows. Register the windows in `ctx.windows`.
  - **`onPreset`:**
    - morning: walls `#fbf5ef`, the shapes go to `#f2e4d6`, and sign text turns dark (`#1b110e`), as in the site's light theme;
    - otherwise: dark.
  - All hotspots stay (Work turntable, Play a beat speakers, Delhi Devs, Meetups, big photo).
- [ ] **Step 2:** Screenshots of the `living`, `living-records` and `living-wall` stops in all presets, desktop and phone. Hotspot labels all still respond to a tap.
- [ ] **Step 3:** Commit: `feat: living room in the Delhi Devs look`.

### Task 9: Workroom

**Files:**
- Modify: `rooms/work.ts`, `House.ts` (`updateLive`)

- [ ] **Step 1:**
  - Desk turned side-on to the north windows (screens face west or east, not toward the glass), with a task lamp. The photo gallery wall stays opposite.
  - Walls are a lighter cool slate, `#3b4652`, so daylight reads.
  - Register the windows.
  - **Live screen:** when `room !== "work"`, the live-iframe hole shows `/shots/site-moshgrid.jpg` as a still (photoPlane on the hole, toggled), instead of black.
- [ ] **Step 2:** Screenshots of the `work`, `work-photo` and `work-prints` stops, plus a hall view through the arch with the screen showing the still. In the room, the live page still loads.
- [ ] **Step 3:** Commit: `feat: workroom by the windows`.

### Task 10: Studio

**Files:**
- Modify: `rooms/studio.ts`

- [ ] **Step 1:**
  - Fabric acoustic panels (0.6 × 1.2, dark felt `#1d2420`) in a staggered row on the side walls.
  - The desk faces the east wall, with the two speakers on stands at ear height (y ≈ UP + 1.2) forming an equilateral triangle with the seat.
  - Two warm lamp pools: pool-light entries in `lights`, at most 2.
  - The clerestory window is registered (a small patch).
  - Releases, Wrapped, clips and gigs keep their walls.
- [ ] **Step 2:** Screenshots of all 4 studio stops, in night and morning.
- [ ] **Step 3:** Commit: `feat: studio as a dark, treated room`.

### Task 11: Rooftop

**Files:**
- Modify: `rooms/rooftop.ts`

- [ ] **Step 1:**
  - The poi flower and phones move onto a freestanding 3 m backdrop wall at z −4.6 (black, brass edge).
  - The "Find your friends / in the crowd." neon goes on a freestanding sign frame on the east side, facing west.
  - String lights: 4 catenary runs of small emissive bulbs between posts on the parapet.
  - A stage-like floor: dark boards with a 0.1 m raised platform under the backdrop.
  - Crowd lights scale with `1 - 0.7·(preset is morning)` through `onPreset`.
  - Room lights at most 2.
- [ ] **Step 2:** Screenshots of the `mosh` and `mosh-phones` stops in all presets, desktop and phone. You can't walk off the edge (test from Task 6).
- [ ] **Step 3:** Commit: `feat: the pit becomes a rooftop`.

### Task 12: Garden room

**Files:**
- Modify: `rooms/garden.ts`, `rooms/outside.ts`

- [ ] **Step 1:**
  - Glass walls with thin black frames.
  - Plants (6–8, varied scale), a small round table with two chairs, and the contact cards and letter on or near the table. All current hotspots stay.
  - Floor: light stone `#d8d2c4`.
  - Register the glass walls as windows.
  - Outside, beyond the north glass: trees and a low hedge.
- [ ] **Step 2:** Screenshot of the `contact` stop in all presets. Every contact card still opens its link.
- [ ] **Step 3:** Commit: `feat: say hi in a glass garden room`.

### Task 12b: The inner citadel and stoic reminders

**Files:**
- Create: `src/site/stoic.ts`, `src/site/stoic.test.ts`
- Modify: `rooms/*.ts` (place each reminder and object), `pages.tsx` (the reminder-for-today in the hint)

**Interfaces:**
- Produces:
  - `type Reminder = { id: string; text: string; author: "Marcus Aurelius" | "Epictetus" | "Seneca"; work: string; translator: "George Long" | "Richard M. Gummere"; place: string; card?: string; href?: string }`
  - `REMINDERS: Reminder[]`
  - `reminderFor(date: Date): Reminder` (the same for every visitor on a given local day)
  - `shouldShowToday(stored: string | null, date: Date): boolean`

- [ ] **Step 1: Verify every line word for word** against the public-domain sources:
  - Long's *Meditations* (Project Gutenberg #2680);
  - Long's *Discourses* and *Enchiridion* (Gutenberg #10661);
  - Gummere's Seneca, *Moral Letters* (Wikisource "Moral letters to Lucilius").

  Fetch each passage, then put the exact wording into `REMINDERS`. An ellipsis is allowed only for a cut. Keep a scratch note mapping each id to the passage it came from.
- [ ] **Step 2: Failing tests** (`stoic.test.ts`):
  - every reminder has non-empty `text`, `author`, `work`, `translator` and `place`;
  - ids are unique;
  - `reminderFor(new Date(2026, 11, 3, 9))` equals `reminderFor(new Date(2026, 11, 3, 23))`;
  - over 30 consecutive days at least 8 different reminders show;
  - `shouldShowToday(null, d)` is true, `shouldShowToday("2026-12-03", new Date(2026, 11, 3))` is false, and it is true for the next day;
  - `href` values are only the owner's blog or LinkedIn links already in `content.ts`.
- [ ] **Step 3:** Run the tests. Expected: FAIL. Then implement them.
- [ ] **Step 4: Place everything** as the spec's 2c and 2d list:
  - window plates (`"Up to you."` / `"Not up to you."`), the hourglass (it turns over every 4 minutes, a 1.5 s flip), the telescope (tap: slowly turns 180° between the sides over 6 s and back), the stoic book spines, and each reminder on its surface;
  - every one is a `hot(...)` with label = the line, blurb = `author, work`, and `href` when set;
  - plates and chalk are canvas text at legible size: at least 0.04 m cap height.
- [ ] **Step 5: Reminder for today:** on arrival, if `shouldShowToday`, the hint shows `"<text>" — <author>` for 6 s, then the usual hint returns, and today's local date is saved. With reduced motion it shows without the fade.
- [ ] **Step 6:** Tests pass. Tap every reminder in the browser and check that its card opens. Screenshots of the hall, the rooftop telescope and the garden-room plate.
- [ ] **Step 7:** Commit: `feat: the inner citadel and stoic reminders`.

### Task 13: Lights, performance and final pass

**Files:**
- Modify: `House.ts` (pool 6 → 5), any room whose `lights` list leans on the pool

- [ ] **Step 1:** Set the pool size to 5. Each ground room lists at most 2 lights (3 rooms are drawn at once). Accent layers come from emissive materials.
- [ ] **Step 2:** Measure frame time on the 390×844 emulation with 4× CPU throttle at the hall, living and rooftop stops, against the pre-redesign commit `35a98d1` run from a separate worktree (`git worktree add ../portfolio-before 35a98d1`). It must be no worse than +2 ms. Record it in the commit message.
- [ ] **Step 3:** Full check:
  - `npx vitest run`, typecheck and lint clean;
  - the tour runs all stops;
  - stick and drag work together on the phone emulation;
  - the light button works on every preset;
  - reduced motion: no fades, and the ticker holds still;
  - the `hot(ctx` count matches the baseline.
- [ ] **Step 4:** Commit: `perf: fit the redesign in the phone light budget`.
