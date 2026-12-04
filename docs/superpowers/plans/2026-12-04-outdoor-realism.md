# Outdoor realism: stairs, mountains, water, edges — plan

Status: **plan only, nothing implemented.** Waiting on the decisions at the end.

## How this was found

- 29 fixed-camera screenshots of the outside (every stair flight and turn from above, below and the side; mountains in all
  directions; golden hour; night; meadow edges; a high overview), taken with headless Chrome on the real GPU
  (`ANGLE Metal, Apple M1`). Mountain views re-shot once with weather fixed to clear, after the first set was mis-aimed.
  Files: `../portfolio/.betatest/review/`.
- Three critic subagents, each given only the pictures and the scene's facts, not my opinions:
  - level designer on the stairs and trail: **3.5/10**
  - environment artist on the mountains and outdoors: **3/10**
  - graphics QA sweep: **22 defects** (2 blockers, 10 major, 10 minor)
- Two research subagents (sources in `scratchpad/research-graphics.md` and `research-players.md`):
  - realistic terrain, stair building rules and a graphics QA checklist
  - what players and early developers miss
  - **Reddit could not be read:** the search tool is blocked from it, and the direct fetch was denied. Player-side
    sources are GDC write-ups, Polycount, the three.js forum and HN threads on 3D portfolios.
- My own look at the shots, plus the code behind each finding.

## What is wrong

Tags: [V] seen in a screenshot or the code, with the receipt. [I] inferred.

### Stairs and trail (blocker)

1. **Turns are box heaps, not landings** [V, shots 04, 06]. The two parapets and the landing's side and front walls
   collide in mid-air. A tan slab sticks out of turn 1 over the grass. Cause [V, `stoa.ts` trail block]: each flight's
   parapet is one sloped box running from first step to last, and the landing adds two more boxes that overlap it.
2. **Flights sit on the slope like planks** [V, 01, 06, 13]. The sawtooth underside shows, and the bottom flight runs out
   over the meadow past the mountain's foot (13).
3. **Terrain cuts through the treads** in a sawtooth near the top, and a flat green plane overlaps the parapet [V, 12].
   Cause [I]: `northHeight` sets the trail's height only within 1.4 m of the centreline, which is narrower than the steps
   and the parapet.
4. **The material reads as wood or cardboard, not stone** [V, 03–12]. Treads, risers and parapet are all the same
   flat brown.
5. **The proportions break real stair rules** [V by arithmetic: 20.6 m per flight, 7.5 m rise, 0.55 m treads]:
   - about 37 steps of 20 cm rise per flight, with no rest
   - real rules [research: gov.scot, ArchDaily]: two risers plus one tread at about 63 cm (here about 95 cm), at most
     12–18 risers between landings, every riser in a flight the same
6. **Start and finish are unclear.**
   - The foot of the trail is a slanted parapet box wedged into the ground [V, 02].
   - At the top, a parapet stub stands alone in front of the stoa [V, 11].
   - The stoa's terrace drops straight onto the slope with nothing at its edge [V, 11, 19].
7. **The climb is monotonous** [V, 03, 05, 08, 10]: four identical chutes, rock wall on one side and sky on the other.
   The beta test timed porch to stoa at 72 s [V, earlier].
8. **Black at night** [V, 24]: the flights render pure black. Cause [V, code]: the lamp pools added earlier light only
   the ground material, not the steps.
9. **Toy lamps** [V, 02, 06]: a white cube on a black stick.

### Mountains (major)

10. **The far range is a curtain** [V, 15]:
    - one even-height wall standing straight up at the valley edge
    - no foothills, no lead summit
    - vertical streaks down every face, green smears
11. **No sense of light** [V, 14, 15]: flat shading, no lit side and shadow side, no self-shadowing, so neither the shape
    nor the sun reads.
12. **Haze is wrong** [V, 15, 18]:
    - Both rings are the same grey.
    - A green glow sits at the base of the mountains.
    - Cause [V, `House.ts:247`]: a linear `THREE.Fog` from 60 to 520 m, plus a per-material clamp.
13. **The near mountain is a symmetrical cone** [V, 13, 14]. Its rock texture has hand-sized cracks on a 130 m face, and
    it has no cliff bands, gullies or scree.
14. **Black vertical smears on the near mountain** [V, 14, 29]. Cause [V, `ground.ts:22-47`]:
    - Tree and bush shadows are painted flat in x/z as if the ground were level at y=0.
    - The mountain samples that paint, so on a steep face a blob stretches downhill, away from its bush.
15. **Bright green stripes run across near-vertical rock** [V, critic, 19, 27], and snow looks like icing (height only).
    Both confirmed again in clear weather (critic round 2: 3.5/10), as was the green glow at the mountain base, so the
    glow is the fog or vertex colour, not the weather.
15b. **The near mountain meets the river bank in a dead-straight line** [V, 14, 21], like a set wall. It should break
     into loose rock and grass at the water.
15c. **Backlit trees render solid black** [V, 15], and at night the far snow peak is brighter than any lamp-lit wall
     [V, 23].

### Water, edges, misc

16. **From a distance the river reads as a broken slab** [V, 01, 25]: two tall blue walls with hard-edged waterfall
    sheets. It is the deliberate parting-water effect, which the beta tester liked, but from afar it looks like broken
    geometry. The river is also a ruler-straight canal [V, 13, 29].
17. **Invisible walls** at |x|=30 and z=40 [V, 26, 27; `outdoor.ts:108`]. Nothing visible stops you, and a path ends at
    the edge for no reason (27).
18. **Reflection artefacts** on the pond and river: a stepped cut-out, a hard dark band, offset windows [V, QA D11, D12].
19. **Tree shadows float** a gap away from the trunks [QA D13, "possible"].
20. **The WebGL context was lost** once after 20 fast jumps round the world in a fresh headless session [V, first shot
    run]. The second run did not repeat it, and memory stayed flat (840 geometries, 332 textures) [V]. The beta tester
    saw it twice too. Cause unknown [I].

## Plan

The order is by what you see most for the least risk. Every phase ends with the same gate (below).

### Phase 0. A shot harness in the repo, before any change

- Move the screenshot script into `scripts/shots/` (puppeteer-core plus system Chrome, a fixed camera list including the
  29 shots, weather pinned).
- `npm run shots` writes `shots/<name>.png`.
- A before/after compare page puts each pair side by side.
- Why: every claim about the stairs or mountains gets checked against the same frames, not by memory.

### Phase 1. Stairs rebuilt as masonry (fixes 1–9)

- **Layout.** Keep the Z and the 30 m climb, but redo the steps:
  - 50 risers of 15 cm per flight, treads about 41 cm (the pitch is fixed by the layout at about 20°)
  - a mid-flight rest landing every 16–17 risers, so each flight becomes 3 runs with 2 rests
  - the first step at the true foot of the slope; nothing runs out over the meadow
- **Body.** Each run is one solid stone mass from the treads down into the ground, so no underside shows.
  - Uphill side: a low retaining wall, so the cut into the slope looks built.
  - Downhill side: a 0.9 m parapet with a lighter coping stone, one continuous path that wraps each landing's outer
    corner with mitred joints (no overlapping boxes), and newel posts at both ends.
- **Landings.** One slab per turn, about 2.4 × 2.4 m, flush with the last tread of one run and the first tread of the
  next.
- **Ground fit.**
  - `northHeight` cuts a corridor 1 m wider than the parapet: the terrain sits 5 cm under the treads inside it and
    blends to the rough slope over 3 m outside it.
  - Tests sample both edges of every run and landing: the terrain is never above a tread, a step never floats more than
    5 cm above the terrain, and no parapet sits more than 30 cm above the terrain at its foot.
- **Ends.**
  - Foot: a wide first step between two posts, with the path widening into it.
  - Top: the last run ends flush on a small stone forecourt, and the parapet turns into a low balustrade along the
    ledge edge.
  - The stray stub goes.
- **Material.** Grey-ochre limestone with block joints (the stoa's stone, mapped in metres), slightly darker risers,
  lighter coping.
- **Light.** A proper lantern on a post at every landing and rest, and low step lights in the parapet at night. Steps
  use the same lamp pools as the ground, so they are not black.
- **Interest.** A stone bench at each rest, one framed view back to the house (a gap in the parapet), rock outcrops and
  a small tree beside two of the runs. Optional: a short plaque on the middle rest.
- **Feel.** Collision stays a smooth ramp. The camera already rides the ramp, so no stepping bob. The fast walk on long
  guided trips stays.

### Phase 2. Mountains (fixes 10–15)

- **Shape: far rings.**
  - Design the silhouette: 3 or 4 named lead summits at chosen bearings, saddles between them, and a foothill band
    rising from the valley floor.
  - Erosion-like detail at build time: Quilez's derivative noise, or the runevision erosion filter, which gives
    branching gullies and sharp ridges plus a ridge mask for colour.
  - Higher row density near the crest, where the silhouette is.
- **Shape: near mountain.** Make it uneven: two cliff bands, gullies running down the face, scree fans below the cliffs.
  Keep it fitted exactly to the trail and the ledge; the existing tests stay.
- **Light.**
  - Per-pixel lighting with real normals.
  - Bake into vertex colours: sky-visibility (ambient occlusion) and a sun shadow found by marching over the heights.
    Recompute the sun shadow when the light preset changes, off the main thread.
  - Result: each ridge gets a lit side and a shadow side.
- **Colour rules from real terrain.**
  - grass only below about 30°, with a crisp edge where rock begins
  - scree at 33–40° below cliffs
  - snow only on ground flatter than about 45° and above the snow line, deeper in gullies, with rock showing through on
    ridges
  - a tree line that is a gradual band
  - rock strata
  - colours set in linear space
- **Haze.**
  - Replace the linear fog with exponential haze faded per colour channel: deep blue in the middle distance, paler
    further out, never paler than the sky behind.
  - Height fog: thicker low down. Warm tint looking toward the sun. About 1/255 dither against banding.
  - Each ring is visibly lighter and bluer than the one in front.
  - Rain and storm keep thickening it as now.
- **Ground shadows on slopes.**
  - Painted shadows land on the real terrain height: march from the canopy along the sun ray to where it meets
    `northHeight`.
  - Steep faces skip painted shadows altogether.
  - Bushes stay off slopes over about 35° and grow in clusters.
- **Texture.** Larger-scale rock on the near mountain, projected from two axes so steep faces don't stretch, and blended
  to hide tiling.
- **Mountain's foot.** An uneven fringe of loose rock and grass where it meets the river bank, not a straight edge.
- **Trees and night.**
  - Backlit trees get sky fill and translucency, so they stop going solid black.
  - At night, snow and rock take the moon's level, so no peak outshines the lamps.
- **Optional, your call:** use real elevation data for the far rings instead of noise. One AWS Terrarium tile of real
  mountains, baked at build time into a small height file (about 200 KB). Real ridges and real erosion, at the cost of
  a fixed, real place.

### Phase 1b. Your music in the house (asked for during the stairs work; runs after the stairs)

- **Source:** your DistroKid releases, `~/music projects/distrokid/<release>/` — 14 releases, 57 tracks, about 1.7 GB of
  WAV. Read only: no folder is moved or renamed. Never icecream, sim-ran or mothers day 2026. Using it on the site is
  your instruction for this use.
- **Encode:**
  - ffmpeg to AAC-LC at 128 kb/s `.m4a`, which plays in every browser including iOS Safari. About 1 MB a minute,
    about 150 MB in all.
  - Normalise loudness to about -14 LUFS so tracks sit at the same level.
  - The files go to `public/music/audio/<album>/<nn>.m4a`, with a generated `tracks.json` (album, number, title,
    length, cover).
  - Albums without a cover in `public/music` get a typographic sleeve.
  - **Repo weight:** about 150 MB of audio in git. Git LFS is the fallback if that is a problem.
- **One audio engine for the house:**
  - Streamed, never preloaded. Started only by a tap or key, never on load.
  - Positional: the sound comes from the speakers in the room you're in, quieter through walls and outdoors.
  - Respects mute.
  - Lock-screen controls on phones (Media Session).
- **The turntable works.**
  - Hold to play. The platter spins up, the tonearm swings onto the record, and the label shows the album cover.
  - Hold again to stop: the arm lifts and the platter slows.
  - When a track ends, the next one plays.
- **Wall vinyls are playable.**
  - Each sleeve on the wall is a hot item: "Hold to play `<album>`".
  - The record moves to the turntable and plays from track 1.
  - The card shows the album, its track list (tap a track to play it) and a link to stream it.
- **The HUD's "Play a beat" becomes a small music control:** play/pause, next, and now playing.
- **Tests:**
  - manifest built from the folders, no excluded titles
  - every track file exists and is under its size budget
  - the player state machine: idle, loading, playing, paused, next track
  - no audio before a user gesture

### Phase 2b. Atmosphere and weather on the land (asked for during the stairs work)

- **Light shafts (god rays)** through the trees and the stoa's columns at low sun.
  - Cheap screen-space radial blur from the sun's position, using a downsampled occlusion buffer.
  - Only on when the sun is low and on screen. Off on phones.
- **Particles**, all instanced points with one draw each:
  - dust motes in sunbeams
  - pollen over the meadow by day
  - fireflies at night (some already exist)
  - rain streaks and splashes in rain and storm
  - mist wisps over the river at dawn
- **Fog.**
  - Height fog in the valley: thicker low down and at dawn, lifting by midday, heavier in rain.
  - The exponential haze from phase 2 shares its settings.
- **The land answers the weather and the lights.**
  - Wet ground under rain: darker albedo, lower roughness, puddles in hollows (masked by noise and slope) that mirror
    the sky and the lamps.
  - It dries out slowly after rain.
  - Stone steps and the path go dark and glossy when wet.
  - Lamp pools stretch into streaks on wet ground at night.
  - Grass and trees sway harder in wind and storm.
- **Gate as for every phase, plus:** frame time unchanged on phones, with particles and shafts scaled down or off.

### Phase 3. Water reads right, edges have reasons (fixes 16–19)

- **River.**
  - Keep the parting effect, but walls only rise within about 15 m of you.
  - From afar the surface lies flat just under the bank, with a dark wet edge.
  - The waterfall sheets get soft edges and foam.
- **Optional, your call:** bend the river with sloping banks and gravel bars.
- **Meadow edges.** Every edge you can reach gets a visible cause: a dry-stone wall with a gate-less gap at the path, a
  hedge, and a rise of ground. The collider stays only as a backup. The path that ends at the edge turns into the wall's
  gap.
- **Reflections.** Fix the reflection camera's clipping and resolution (the stepped cut-out and dark band). Shadow
  `normalBias` up so tree shadows touch their trunks.

### Phase 4. Stability

- Reproduce the context loss with the harness: the 29-shot route run 5 times in one session. Log
  `webglcontextlost`, render-target sizes (water reflection, depth of field) and `renderer.info` per jump.
- Handle `webglcontextrestored` by rebuilding in place instead of "Tap to reload".

### Later, from the player research (not this round unless you want it)

- Ambient sound: river heard before it's seen, wind, birds by day, insects at night.
- A visible "back to spawn" and "plain site" link.
- A reduced-motion option.
- Landmarks every about 30 s of walking.

## Gate for every phase

1. Unit and geometry tests (new ones per phase), `tsc`, `eslint`, build.
2. `npm run shots` for the before/after compare. Then the same three critic subagents re-score blind, given only the
   pictures. Target: stairs ≥ 7/10, mountains ≥ 6.5/10, no blocker or major QA defects left in the touched area.
3. Phone check at 390×844. Frame time from a trace on the tour route: no new long frames over 50 ms, draw calls within
   +10%.
4. Then merge and deploy, as usual.

## Graphics QA checklist (run on every shot set)

- **Geometry and placement:**
  - z-fighting (flicker stripes)
  - holes and back faces
  - seams between meshes and at the ring's 0/2π join
  - objects floating or buried
  - steps meeting the ground
  - parapet and landing joins
  - scale against eye height (1.62 m) and doors (2.1 m)
- **Shadows:**
  - acne (`bias` / `normalBias`)
  - peter-panning (shadows floating off their objects)
  - missing contact shadows
  - painted shadows on slopes
  - light leaks through walls
- **Textures:**
  - stretching on steep faces
  - visible tiling at eye height and on far slopes
  - shimmer (mipmaps, anisotropy)
- **Shading:**
  - wrong or faceted normals
  - flat lighting with no lit/shadow side
  - colour space of vertex colours
  - blown highlights or crushed blacks
  - the night: everything walkable is lit by something
- **Atmosphere:**
  - every ring paler and bluer than the one before
  - no peak paler than the sky
  - no green or odd-tinted fog
  - no fog bands (dither)
  - no gap at the horizon
  - materials that skip the fog
- **Distant objects:**
  - level-of-detail and impostor pops
  - billboard lighting matching the scene
  - silhouettes reading as triangles
- **Water:** edge artefacts, reflection clipping, how it reads from afar.
- **World:** each reachable edge has a visible reason, and no invisible blockers or walk-through solids.
- **Stability:** context loss over a long session, and memory flat over 5 laps.
- **Phone:** precision (highp positions), frame time, overlays clear of the view.

## Decisions for you

1. **Stairs:** proper masonry with 2 rest landings per flight (recommended), or keep the current steepness and only
   rebuild the walls and landings?
2. **Far mountains:** better procedural (recommended first; cheaper, no asset), or real elevation data from a real
   range?
3. **River:** keep the straight canal and only fix how the parting reads, or bend it into a natural river (more work:
   bridge, banks, tests)?
4. **Order:** stairs, then mountains, then water and edges, then stability (recommended), or another?
