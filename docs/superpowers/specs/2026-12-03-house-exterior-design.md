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
