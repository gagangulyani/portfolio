# House polish: no pop-in, sun rays, a storm at sea, a real rooftop gig

Continues the house redesign on branch `house-redesign` (not merged yet).

## Intent

The owner walked the redesigned house and saw three kinds of wrongness:

- things appear as you enter a room;
- the rooftop is filled with "stars" that block the view, and its walls are bare;
- the outside looks weird.

They want it gorgeous outside, with sun rays through the windows. They want nothing weird on screen at any moment, and phones must stay smooth. The stoic idea stays: inside is what is up to you; outside is a world you do not control. The robots, mechs, drones and the war go. In their place is a storm at sea, with a lighthouse holding steady.

## Goals

1. **No pop-in.** Nothing appears, swaps or stutters when you walk into a room or turn your head. That covers furniture, photos and the first time a room's materials are drawn.
2. **Sun rays.** Soft light shafts come through the sunny windows, with a few drifting dust motes. They are gold at golden hour, pale in the morning and gone at night.
3. **The north side becomes "the storm":**
   - a dark sea with rolling swell and whitecaps;
   - a split sky: a dark storm front over the north, the calm sky over the south;
   - distant lightning that lights the clouds from inside, and rain curtains hanging from the storm;
   - a lighthouse on a rocky headland, its beam sweeping steadily, framed by the garden room's middle pane.
   
   The city, searchlights, mechs, wreck, fires, smoke, tracers, flashes and drones are removed.
4. **The south side becomes the prettiest view:**
   - a painted sky gradient with a sun disc and glow;
   - layered, haze-tinted ridges;
   - a lake with sparkle and a shore;
   - instanced meadow grass and flowers moving in the wind;
   - one focal landmark (a windmill on the far rise), a small boat on the lake, a few birds, and fireflies at dusk and night.
   
   The delivery drones and parcels are removed.
5. **The rooftop is a gig about to start:**
   - the 600 floating phone dots and the pink mesh lines go;
   - added: two speaker stacks, a DJ table (laptop and mixer), monitor wedges, a mic stand, a guitar on a stand, flight cases, taped cables, a drinks cooler, potted plants on the parapet;
   - a few seated or standing silhouettes at the edges, clear of the tour stops;
   - gig posters on the hall's clad wall and the backdrop's back.
   
   The night sky stays a calm, sparse starfield, dim near the horizon.
6. **No weird moments anywhere:**
   - a whole-house audit for z-fighting, objects poking through walls, floating props, popping and stutter, with each finding fixed or recorded;
   - the browser losing the graphics context is handled.

## Non-goals

- Post-processing passes (screen-space god rays, bloom). They are too slow on phones.
- New rooms, new pages, or changes to the site outside the house.
- KTX2 texture compression. The photos are JPEGs served by the site; changing the pipeline is a separate project.

## Anti-goals (a failure even if it works)

- Anything that pops, flickers, swaps or stutters on screen.
- The outside looking busy or cluttered through a window. Detail must read as calm layers.
- Phone frame time getting worse than now. The baseline is the last measurement on this branch at 390×844 with a 4× CPU throttle: hall 8.9 ms, living 9.4 ms, rooftop 6.4 ms. Each must stay within +1 ms of that.
- Losing the stoic reading: the storm must read as "not up to you", and the lighthouse as the steady thing.

## Constraints

- three.js 0.187 and plain WebGL. No new runtime dependencies.
- The light pool stays at 5. Every new glow is emissive or additive, never a new light.
- Reduced motion must hold:
  - swell, rain, beam and grass hold still or move very slowly;
  - no lightning flashes, just a steady dim storm glow;
  - dust motes are still.
- The outside world (both sides) gets 40 draw calls or fewer in any view.
- Lightning never flashes more than three times in any one second (WCAG 2.3.1), for every visitor.
- No attribution lines in commits.

## Approaches considered

1. **Fake shafts plus a load-time warm-up (chosen).**
   - Additive gradient planes for the rays.
   - Precompile every material behind the loading state.
   - Upload each photo's texture as soon as it decodes, before its room is visible.
   - Drop the per-room prop hiding and keep the static merge.
   
   Cheap and predictable on phones.
2. **Post-processing god rays plus distance fades.** Looks real on desktop, but it is a full-screen pass costing tens of samples per pixel. That is too slow on phones, and distance fades add overdraw.
3. **Keep the prop hiding, but fade props in over 0.3 s near doorways.** Hides the pop instead of removing it, adds transparent overdraw, and still shows motion that isn't in the world.

The owner handed over the "how", so this is my call.

## Decided

- **The storm faces north**, where the war was, so every existing north window (living, workroom, garden, studio clerestory, rooftop parapet) now frames the storm.
- **The lighthouse** sits on a headland north-west of north. The garden's middle pane frames it, and it is visible from the rooftop and through the living room's west window.
- **The calm side faces south and is seen** from the porch, the hall and living-room front windows, the rooftop and the swing.
- **The "Not up to you." plates stay** under the north windows. The Seneca plate in the garden now faces the storm. Captions, comments and the stoic place text say "storm", not "war".
- **Pop-in fix:**
  - the per-room detail layers (`detailLayer`) are removed;
  - all rooms compile up front with `renderer.compileAsync` before the first frame shows;
  - photo materials start with a 1×1 placeholder map, so loading a photo never changes the shader;
  - each decoded photo is uploaded with `renderer.initTexture` immediately, a few per frame.
- **The rooftop's crowd glow is gone.** The gig props replace it.

## Settled after the builder check (my calls)

1. **Photos:**
   - The loading state waits for the ground floor's photos (hall, living room, workroom), which are the ones you can see from the start.
   - Every other photo loads in the background, nearest room first, and is uploaded the moment it decodes.
   - If a room comes into view before its photo is ready, the photo fades up from the dark placeholder over 0.4 s by easing the material colour, never with a hard swap.
   - Photos are downscaled when they decode, to at most 1024 px on the long side on phones and 2048 px elsewhere. This caps GPU memory without changing the image files.
2. **The sun disc follows `sunDir`**, so the disc, the floor patches, the directional light and the shafts all agree. The presets' `sunDir` move so the sun sits low in the southern sky:
   - morning: south-east;
   - golden hour: south-west, just above the ridges;
   - night: none, the moon instead.
   
   That puts it in view from the south windows, the porch and the rooftop.
3. **The storm is always there; the time of day changes its mood:**
   - Morning: a slate-blue front with grey rain curtains, and rare, dim lightning seen as glows inside the clouds.
   - Golden hour: a bruised purple front whose top edges catch the sun.
   - Night: near-black, with lightning clearly visible.
   
   The sky colours depend on direction (storm over the north, the preset sky over the south). The scene fog keeps one colour, the preset horizon.
4. **The 40-draw-call cap covers the whole outside world in any one view:** calm side, storm side and `outside.ts` together.
5. **Frame-time method:**
   - Place the camera exactly at the hall, living and rooftop stops (standing pose), wait 3 s, then sample 5 s of per-frame callback time at 390×844 with a 4× CPU throttle.
   - The baseline is re-measured this way on the current branch head before any change.
   - Each step must stay within +1 ms of that baseline. Removing the prop hiding is paid for with merging if needed.
6. **Context loss:** if the browser drops the 3D context, an overlay says the 3D view stopped and offers one tap to reload. No silent rebuild.
7. **Audit:**
   - One pass: every tour stop, in all three presets, on desktop and phone, plus walking each doorway.
   - Everything visibly wrong gets fixed.
   - Only items that need a design decision are recorded, in the ledger and the final message.
8. **Scope:** `src/site/stoic.ts` may change (its "facing the war" place text). The gig posters go on the rooftop side of the hall's upper wall (the dark-clad wall) and on the back of the stage backdrop, not on the front of the house.

## Left to the builder

- Exact shapes and colour stops of the storm and calm skies, within each preset's colour script.
- Wave technique: vertex-displaced plane or scrolling normal-free gradient bands, whichever fits the budget.
- Whether rain is a scrolling-texture quad or instanced streaks.
- Exact prop placement on the rooftop, keeping 1.1 m clear around tour stops.
- Which windows get shafts in which preset. The rule is that a shaft appears on a window only when the sun shines through it, judged from the preset's `sunDir`.
