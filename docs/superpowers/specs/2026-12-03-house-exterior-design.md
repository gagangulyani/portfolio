# House exterior: a modern North Indian house

Continues `house-redesign` (not merged). Follows the house polish (`2026-12-03-house-polish-design.md`).

## Intent

The owner wants the house beautiful from the outside too, built around how Indian houses are built. They picked
"modern North Indian" over Kerala/Laurie Baker and Rajasthani haveli: a flat-roofed terrace house in thin brick and
lime plaster, with the shading and threshold elements Indian homes share (plinth, chajja, jaali, jharokha, otla),
and the small signs of life (tulsi, toran, nameplate, bougainvillea, diyas). Calm, warm, Indian without being a costume.

## What is wrong now

- Outer walls are the back faces of the inside walls (`kit.ts` `shell`, one 6 cm box per wall), so outside each wing
  shows its interior paint: white living wing, slate workroom, black studio, beige garden room.
- The studio is culled from the porch (`House.ts` `cull`), so the left wing reads one storey tall from the front.
- No plinth, roof edge, coping, sills or shading: every wall ends in a sharp box line.
- The workroom's front wall is blank.

## Goals

1. **One exterior skin**, always drawn, a few mm outside every outer wall, with the same openings cut through it.
   - Wings (living + studio, workroom + rooftop parapet, garden room's solid parts): warm lime plaster.
   - Hall tower: thin Nanakshahi-style brick with pale lime joints (replaces the walnut cladding on its front).
   - Hall's rooftop-facing wall keeps its dark cladding and the gig posters.
2. **Base and top**
   - A sandstone plinth band (0.45 m, standing 6 cm proud) round the whole house.
   - Stone coping on every roof edge and the rooftop parapet; a thin parapet (0.6 m) round the studio and hall roofs,
     so every roof reads as a terrace (chhat).
   - A small water tank on the hall roof. Seen from the rooftop, it is the most Indian roof detail there is.
3. **Windows**: every outer window gets a sandstone surround, a sill, and a chajja (thin sunshade slab) above it.
4. **Front**
   - A jharokha (projecting screened window on stone brackets with a small dome-less flat hood) on the studio's
     front wall over the living-room window, closed with jaali shutters that glow warm at night.
   - A brick jaali panel on the workroom's blank front wall, backlit warm at night.
   - Otla: stone seats either side of the front door, under the front windows.
   - A marigold toran over the door, a tulsi planter (raised square stone pot) on the porch, the existing brass
     nameplate kept.
5. **Life**: bougainvillea (magenta) climbing one front corner of each wing and spilling over the rooftop parapet;
   diyas (small clay lamps) along the plinth by the door, lit only by the preset's `lamps` (dark by day).
6. **Back and sides** seen from the garden, the rooftop and windows get the same skin, plinth, chajjas and coping.

## Non-goals

- Changing room layout, walk map, openings or interiors. The jharokha and jaali are exterior-only (the studio and
  workroom have no window there and get none).
- Sloped roofs, arches, carved ornament, chhatris.
- New lights. Night glow is emissive only, scaled by the preset's `lamps`.

## Anti-goals

- Anything inside the house changing, z-fighting with the inner walls, or showing through from inside.
- Clutter: one climber per wing, one toran, one tulsi. Calm layers.
- Phone frame time more than +1 ms over the polish baseline (hall 7.2, living 6.3–6.5, rooftop 6.2 ms); the outside
  world's draw-call cap (40) is not raised: the skin is its own budget of 10 draw calls or fewer.
- Costume: no "Indian" clichés beyond what a real house on an Indian street has.

## Constraints

- three.js 0.187, no new dependencies. Brick, plaster and jaali textures are drawn on canvas.
- Skin meshes are static and merged by material (`mergeStatic`); jaali is alpha-tested, not blended.
- The skin is never culled with a room, so the house is whole from every stop.
- Reduced motion: nothing here moves except bougainvillea, which stays still under reduced motion.
- No attribution lines in commits.

## Approaches

1. **Modern North Indian (chosen by the owner).** Brick tower, plaster wings, chajjas, jaali, jharokha, flat
   terraces. Fits the existing flat roofs and rooftop gig.
2. Kerala / Laurie Baker: exposed brick and sloped Mangalore-tile roofs. The sloped roofs fight the rooftop terrace.
3. Rajasthani haveli: sandstone, carved jharokhas, arches, chhatris. The busiest and heaviest.

How the skin is built (my call): a new `rooms/facade.ts` builds a skin group from `ROOMS` (outer walls only, found
by which room sides face no neighbour), reusing the openings, plus the trims. A wall that is only partly outside
counts only where no neighbouring room's box covers it at that height: the hall's north wall above the garden
room (y 3.0–6.2) is outer; its west wall above the living room is not (the studio is there); its east wall above
the workroom is the rooftop's clad wall and stays as it is. Each facade is skinned full height as one face, so the
0.2 m band between a ground-floor ceiling (3.0) and the upper floor (3.2) is covered. Added to the scene beside the rooms,
not inside any room group, so culling never hides it. Rejected: repainting each room's `shell` outside (the outer
face is the same box as the inner face, so it would need a second material per wall anyway, and culling would still
hide the studio).

## Left to the builder

- Exact colours within: plaster warm off-white to pale ochre, brick terracotta, sandstone honey.
- Jharokha and jaali proportions and pattern, toran and tulsi detail, bougainvillea technique (instanced blobs).
- Otla seats may intrude into the porch walk strip; keep the walk map as is if the camera path stays clear of them.

---

# Addendum: real-world look, and rooms that load behind their doors

The owner then asked for everything to look real ("real world, not Minecraft"), going through every asset, and for
rooms behind doors to load when you reach them: the door stays shut with a loader until the room is ready, then
opens. The outside and everything visible from it must always be whole. They approved fetching assets from reliable
sources, with nothing legally risky.

## Findings (assessed from contact sheets of all 15 stops and 6 outside angles, and the code)

- Faceted low-poly organics: trees, hedges, bushes, rocks, the headland (`flatShading: true` in 9 places).
- Every surface one flat colour: walls, plaster, fabric, stone, brick. Wood is the only textured surface.
- Furniture and plants built from boxes and cylinders (`kit.ts` sofa, chair, table, plant; room files).
- No cast shadows; only blob contact shadows.
- Capsule "people" on the rooftop.

## Sources and licence (decided)

- Poly Haven only (polyhaven.com): CC0 1.0, public domain, commercial use, no credit required
  (https://polyhaven.com/license). No other source. Every file is listed with its source page in
  `public/house/SOURCES.md`, written by the fetch script so it cannot drift.
- `scripts/house-assets.mjs` fetches a fixed list (`scripts/house-assets.json`) from `api.polyhaven.com` and
  `dl.polyhaven.org` only, and shrinks it with `@gltf-transform/cli` 4.5.1 (MIT, Don McCurdy; dev dependency,
  pinned exactly; adds no `npm audit` findings). Outputs are committed; the site gains no runtime dependency
  (three.js ships GLTFLoader and the meshopt decoder).

## Realism goals

1. **Surfaces**: every wall, floor, ceiling, plinth, brick, stone, fabric and wood gets a real texture set
   (colour, normal, roughness; 512 px, 1024 px on desktop where it is seen close), scaled in metres so a brick is
   brick-sized on every wall.
2. **Real models** where Poly Haven has a fitting one: house plants, garden plants and shrubs, rocks and boulders,
   brass vases/pots, the brass diya, sofa, armchairs, coffee tables, chairs, lamps. Bespoke things the owner's story
   needs (turntable, speakers, monitors, DAW screen, corkboard, signs, photos) stay built in code but get bevelled
   edges and real materials.
3. **Trees** (no Poly Haven tree is light enough: the lightest leaf-card tree is ~195k vertices after shrinking):
   the one tree you see up close (the swing tree) is the real model, its leaf cards thinned; every other tree is
   an impostor: the real model rendered once at load from 8 angles into a texture, drawn as a camera-facing card
   that picks the nearest angle.
4. **Light**: the sun casts real shadows: one shadow map, drawn only when the light changes (static scene), 2048 px
   desktop, 1024 px phones. Room lamps stay unshadowed. Contact shadows stay under furniture.
5. **No capsule people.** The rooftop friends go; the gig reads from the gear.
6. Faceted shading is removed everywhere.

## Door-gated rooms

- Always loaded (seen from the porch, the hall, or any window you can stand at): the outside, the exterior skin,
  the hall, the landing, the living room, the workroom.
- Behind doors, loaded on demand: studio, rooftop, garden room.
- After the house shows, the gated rooms load in the background, nearest first, so on a normal connection they are
  ready before you reach their door.
- A door opens only when its room is loaded and its materials are compiled. Until then, near the door, a brass
  progress line fills along the light under the door, and a screen-reader live region says "Opening the studio…".
- Arriving straight into a gated room (back from a page, or a saved view) waits for that room before the house
  shows. The tour pauses at a shut door until it opens.
- Windows of gated rooms are real glass (reflective by day, a warm sheer glow at night), so an unloaded room is
  never seen as empty from outside.
- Loaded rooms stay loaded; nothing is unloaded.

## Budgets (my calls)

- Download: the start (always-loaded set) at most 6 MB of new assets; everything together at most 12 MB.
- Phone frame time (390×844, 4× CPU throttle, the polish method): median at most 10 ms at every stop (60 fps
  with headroom). The old +1 ms rule cannot hold with real models; this keeps 60 fps.
- Outside world draw calls: 40 cap kept; the skin has its own 10.
