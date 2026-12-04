# Mountains, the Stoa, the parted river, day and weather: plan

Revision 2: no helicopter. The parted river and a short mountain trail are the only way to the Stoa.

One plan, implemented in one pass once approved. Branch `house-redesign`, worktree `portfolio-house`. Done already and not deployed: tour card fix (e83dd22), lighting and shadows (417cb9d).

## What you asked for (with your answers)

1. **No lighthouse, no half-sky storm.** Big mountains ring the valley.
2. **The Stoa.** A museum of the Stoic philosophers and their quotes, on a ledge of the north mountain about 30 m above the valley. You reach it on foot: through the parted river, then up a short trail of stone steps.
3. **North side: a "Moses" river.** The cliff and sea go; a river crosses the valley. Walk up to the bank and the water rises into two walls, opening a path through to the foot of the mountain. It closes once you leave.
4. **Day cycle.** One full day every 6 minutes. The sun crosses the sky, dusk, then the moon (with its phase) and stars, then dawn. The light button can still pin a time.
5. **Weather for the whole sky.**
   - **The loop:** clear → cloudy → rain → storm → clearing, one step every 60 s, cross-faded.
   - **The button:** a weather button whose icon animates with each change; clicking it can pin a state.
6. **Lights round the house.** They start glowing in the evening and are fully lit at night.
7. **Fence.** The hedge carried all round the plot, with lit stone posts at the corners and at the gate.
8. **Realistic water.**
   - Colour by depth.
   - Reflections, and sun or moon glint.
   - Waves set by the weather.
   - A boat that floats on the waves.
   - The parting itself.

## The story

1. **Leaving the house.** You arrive at the house as now; the light is wherever the day has got to. At the back of the garden a gate in the hedge (lit stone posts) opens onto a path north. A stone marker reads **To the Stoa**.
2. **The river.** The path meets the river. As you near the bank the water rumbles and rises into two glassy walls, with fish shapes and light showing through them. You walk the dry bed between them. The walls close behind you once you are clear.
3. **The climb.** At the mountain foot, stone steps zigzag up the slope: three switchbacks, about 40 s on foot (less running, Shift). There are low walls on the drop side and a lamp at each turn, glowing from the evening. The house and the river open up behind you as you climb.
4. **The Stoa.** On a ledge about 30 m up stands the Stoa, a long open porch of stone columns named after the Stoa Poikile, the painted porch in Athens where Zeno taught. The word "Stoic" comes from it. Along its back wall, one bay per philosopher, in order of time:
   - Zeno of Citium
   - Cleanthes (his Hymn to Zeus)
   - Chrysippus
   - Seneca
   - Musonius Rufus (only if a public-domain translation exists)
   - Epictetus
   - Marcus Aurelius, at the end of the porch, where it looks out over the valley
5. **Reading the bays.** Each bay has a herm (a stone pillar with a carved head and the name), and **E Read** opens the quote card: the line, who wrote it, the work and the translator. A plaque at the entrance tells the porch's story in two sentences.
6. **The way back.** The same way, the river parting again. The Rooms menu and the tour can also take you there and back the same way you walk, at walking speed or by the menu's usual cut.

## Scenes and details

### A. Mountains
- **The ring.** Peaks all round the valley. The tallest, to the north, holds the Stoa about 120 m up. Near ridges are green-brown; far ones fade blue into haze.
- **Snow** on the tops, with alpenglow at dusk.
- **How they are made.** Built in code from a ridged-noise heightfield (nothing downloaded).
  - Near slopes use the existing CC0 `rock` texture on steep faces and grass on flat ground.
  - Far rings are cheap and fogged, with one mesh each.
- **The garden room's glass** frames the north peak, and the Stoa as a small lit shape high up.
- **Removed:** `storm.ts` (lighthouse, beam, storm cloud, cliff sea, boulders), its now-unused helpers in `life.ts`, and the `storm`/`stormGlow` preset fields. The citadel plate "facing the storm" gets new words.

### B. The parted river
- **The river.** It runs east–west across the valley, about 25 m north of the house, and is about 14 m wide.
- **The walls of water.** As you come within about 20 m of the crossing, the water along a 4 m strip lifts into two walls over about 3 s. The dry bed shows sand and wet stones. It closes over 3 s after you leave.
  - The walls are the same water shader on vertical sheets: a glassy front, with darker, deeper colour toward the middle.
  - A foam lip runs along the top edge, with spray and a low rumble if sound is on.
- **Beyond.** The path continues to the trail foot (section H).
- **Reduced motion:** the parting happens with a fade instead of rising walls.

### C. Day cycle (6 minutes)
- **Sun and moon.** The sun moves on a real arc (east to west through the south). The moon rises opposite and its phase comes from today's date. Stars fade in after dusk.
- **The light follows smoothly:**
  - the existing morning, golden and night presets become key points on the clock, blended continuously;
  - shadows follow the sun;
  - the shadow map is redrawn every few frames while the sun moves (about 0.25° per second), not every frame.
- **The light button:** cycles Auto (the 6-minute day) → Morning → Golden → Night, pinning the time. The icon shows sun or moon at its height.

### D. Weather (whole sky)
- **States:**
  - **Clear:** few clouds, full sun.
  - **Cloudy:** cloud cover, soft shadows.
  - **Rain:** overcast, rain round the camera everywhere, rings on the water, wet shine on paths.
  - **Storm:** dark sky, heavy rain, lightning inside the clouds, gusts in the grass.
  - **Clearing:** cloud breaking up, then back to clear.
- **Auto** moves one step every 60 s with a 6 s fade. The button's icon morphs (sun → cloud → rain → bolt → sun) as it changes. Clicking cycles Auto → Clear → Cloudy → Rain → Storm. The choice is saved; `?weather=` is there for checks.
- **What it changes:** sky cover, sun strength and shadow softness, fog, wind (grass, trees, waves), wave height, rain, lightning. Indoors you see it through the windows.

### E. Lights round the house (evening on)
- **Path bollards** (already there) and wall lanterns at the doors.
- **New:**
  - string lights along the porch;
  - lit stone posts in the hedge (corners and gate);
  - uplights under the jacarandas;
  - lamps at each turn of the trail and along the Stoa.
- **When:** they fade on from the start of golden hour to full at night, and off at dawn. Clouds and storm bring them on a little earlier.
- **Cost:** they glow as emissive surfaces with a bloom-like halo sprite. Only the few nearest you add real light (the existing pool of 5 lights), so phones stay fast.

### F. Fence
- **The hedge** goes all the way round the plot. Today it covers the front only, with a gap for the path.
- **Posts:** sandstone posts with a lamp cap at each corner, at the front gate, and at a back gate to the river path.
- **Gates:** wooden, opening as you walk through.
- **Shadows:** the hedge and posts cast shadows.

### G. Water (the lake, the river and the walls)
- **Colour by depth:** sandy and clear at the edge, teal, then deep blue-green. Darker looking down, brighter at grazing angles.
- **Reflections:** a Fresnel mix of the scene.
  - Computers: a half-resolution planar reflection (hills, trees, house, boat, mountains), drawn only while the water is in view.
  - Phones: the sky's colour only, with no extra pass. The stock three.js `Water2` reflection and refraction passes are reported to drop phones to single-digit fps.
- **Glint:** a sun streak, long at dusk; a moon streak at night.
- **Surface:** two scrolling normal maps (three.js's MIT `waternormals`), with height set by the weather (glassy when clear, choppy in a storm) and rain rings.
- **Physics, scripted (no physics engine):**
  - The boat sits on the same wave function as the surface, worked out on the CPU, so it rises, pitches and rolls with the waves and leaves ripples.
  - Shore foam and a wet-sand line.
  - The river flows (its normal maps scroll downstream).
- **Shadows:** the water receives the shadows of trees, the boat and the walls.

### H. The trail and the Stoa
- **The trail:** stone steps in three switchbacks from the river up to a ledge about 30 m above the valley, roughly 40 s on foot.
  - Low walls on the drop side and a lamp at each turn.
  - Walkable with the existing movement (stairs work like the house's stairs).
  - The trail is the only way up; the rest of the mountain cannot be walked.
- **The Stoa:**
  - **The building:** a 30 m Doric porch in the CC0 `marble` and `sandstone` textures, lit by the sun and sky, with lamps glowing from the evening.
  - **The herms:** made in code, claiming no likeness. Real CC0 museum scans could replace them later, only after each licence is checked.
  - **Loading:** the Stoa loads in the background as you near the river.
  - **Menus:** it appears in the Rooms menu and as the tour's last stop (the tour walks the river and the trail).
- **Quotes:** word for word from public-domain translations, checked against Gutenberg or Wikisource, each with its book and section, in the same format as `src/site/stoic.ts`:

  | Philosopher | Translation |
  |---|---|
  | Marcus Aurelius | George Long |
  | Epictetus | George Long |
  | Seneca | R. M. Gummere |
  | Zeno, Cleanthes, Chrysippus | R. D. Hicks's Diogenes Laertius (1925) |
  | Cleanthes' Hymn | a 19th-century public-domain version |

  No misattributed popular lines.

### I. Hold E to open
- **Holding the key.** The prompt under the dot reads **Hold E** + verb + name. Holding E (or Enter) fills a ring round the dot and a bar under the prompt over about 0.6 s; the item opens when it is full.
- **Letting go or looking away.** Releasing early, or the dot leaving the item, drains it back. Pages open in place, links in a new tab, as now.
- **Phones.** The action button is press-and-hold with the same ring.
- **Clicks unchanged.** A mouse click on an item still opens it at once (the hold is for the keyboard and the action button).
- **Reduced motion.** The ring jumps in steps instead of sweeping.
- **Accessibility.** Screen-reader users get the same: Enter held, with the live region saying "Opening Studio".
- **Tests.** The hold timer: fills over time, drains on release, fires once, resets when the target changes.

## Performance guard rails
- **Phones:**
  - no planar reflection;
  - fewer rain streaks, mountain vertices and lights;
  - the Stoa and the far mountains load only when needed.
- **Shadows:** the shadow map is redrawn at most every 4th frame during the day cycle, and at once when weather or a door changes.
- **The check:** the frame-time trace taken before and after must not get worse on the existing views.

## Code shape

| File | What |
|---|---|
| `house/sky/daycycle.ts` (new) | clock to sun and moon direction, moon phase, preset blend |
| `house/sky/weather.ts` (new) | states, 60 s loop, fade, rain, lightning, wind |
| `house/water.ts` (new) | shader, reflection (computer), shared wave function, parting walls |
| `house/rooms/mountains.ts` (new) | heightfield rings, snow, Stoa peak, trail head |
| `house/rooms/river.ts` (new) | river, parting trigger, dry bed, walls |
| `house/rooms/stoa.ts` (new) | porch, herms, quotes, the ledge |
| `house/rooms/trail.ts` (new) | trail steps, walls, lamps, walkable path to the ledge |
| `house/rooms/calm.ts` | lake uses `water.ts`; floating boat; hedge all round, posts, gates; garden lights |
| `house/daylight.ts` | driven by the day cycle and weather; storm fields removed |
| `house/House.ts` | Stoa loading, river trigger, walkable trail and ledge, shadow pacing |
| `stoic.ts` | new philosophers with sources |
| `pages.tsx`, `site.css` | weather button and animated icons; light button shows Auto day |
| `rooms/storm.ts` + tests | deleted |

**Tests first** for every pure part:
- the clock gives the sun's and moon's position and the moon's phase;
- the weather loop order and timing;
- the wave function, and the boat resting on it;
- when the parting is triggered, and how high the walls are over time;
- the walkable route runs from the back gate through the parted river and up the trail to the ledge, with no gaps;
- the Stoa ledge is flat and no peak hides the house;
- the lights' level against the time of day;
- every quote has an author, work, translator and section.

## Not in this pass
- No Stoa interior beyond the porch.
- No walking anywhere on the mountain except the trail.
- No real physics engine.
