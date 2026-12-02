# House redesign: architecture, daylight, interiors, screen edges

Date: 2026-12-03. Status: awaiting owner approval.

## Intent

The home page is a walkable 3D house (`src/site/house/`). Today it reads as closed dark boxes: seven rooms, no windows, dark walls, lamp light only, and four of the rooms are the same mirrored 6.5 × 8 m box. The owner wants it to feel like a real home that daylight comes into, laid out the way an interior designer would lay it out, and easier to move around, especially on phones.

**Mood (owner's choice): each room is its own world.** Every room gets a strong identity of its own (palette, materials, light) that matches what it is about, and walking through the house means walking through his interests one by one. To stop it feeling like separate film sets, shared bones tie the rooms together: the same window style, the same sky outside, brass details, and walnut floors on the ground floor.

Room identities, as a starting point for the builder:

- **Hall:** warm, cream walls and walnut, the gallery of him.
- **Living:** Delhi Devs orange and brown, lively, community.
- **Workroom:** cool slate and daylight, focused, the screens glowing.
- **Landing:** quiet, library green and paper.
- **Studio:** dark and moody, acoustic, warm pools of lamp light.
- **Rooftop Pit:** black and neon, a gig at night.
- **Say hi conservatory:** green and glass, open and light.

## Goals

1. **Architecture "A": open ground floor, closed rooms upstairs.**
   - Ground: Living, Hall and Workroom connected by wide arches, so each room can be seen from the next.
   - Back (north) walls of Living and Workroom get tall windows onto a garden. The front (south) façade gets windows either side of the front door.
   - "Say hi" becomes a glass garden room (conservatory) behind the hall, reached through the hall's back door.
   - Upstairs: the Studio stays a closed, darker room, with a door and a high, narrow window (clerestory). The landing reading nook gets a window. The Pit becomes an open-air rooftop terrace (no ceiling, a low wall round the edge, the city skyline).
   - A skylight over the stairwell.
   - Rooms differ in size and ceiling height by purpose (builder's call within the plan below).
2. **Outside light that follows the visitor's local time.**
   - Presets: Morning (cool, bright, sun from the east), Golden hour (warm, low sun from the west), Night (dark blue sky, city lights, lamps up, windows glow from outside).
   - The sky and skyline seen through every window match the preset.
   - Each window throws a soft light patch on the floor and walls, in the window's shape and coloured by the preset.
2b. **Life outside: a calm side and a chaos side, with the house as the line between them.**
   - **Calm side, south (the front, where you arrive):**
     - rolling hills, and a still lake mirroring the sky;
     - birds in slow flocks, wind turbines turning;
     - a few delivery drones gliding;
     - a tree with a gently moving swing ("do them anyway", from the owner's post on the child in you);
     - fireflies and moonlight on the lake at night;
     - soft colours, slow repeating motion, nothing burns.
   - **Chaos side, north (the back, beyond the garden):**
     - a distant robot war: 3–4 giant mechs walking very slowly, and one fallen mech, wrecked and burning;
     - **fiery:** flickering fire columns, burning patches along the horizon, rising embers, an orange glow band, the undersides of the clouds lit orange at golden hour and night, and one or two city rooftops quietly burning;
     - smoke columns leaning in the wind;
     - soft flashes, slow orange tracer arcs, now and then a missile trail;
     - searchlights sweeping at night;
     - busy drone swarms with blinking lights.
   - **Where they meet:**
     - the garden room: a peaceful garden with the war beyond it;
     - the rooftop: turn around and the world changes.
     - The back windows of the living room, workroom, landing and studio see the chaos; the front windows see the calm.
   - **Calm and chaotic at once:**
     - small things happen often, nothing big happens at once: at most 2–3 chaos events at a time, with random gaps of 3–12 s;
     - everything far away and silent;
     - the chaos never comes closer: drones turn back at the garden's edge, and fire stays on the horizon.
   - **Both sides keep moving in every light setting, day and night:**
     - morning: smoke, haze and dark drone specks;
     - golden hour: silhouettes against orange, and fire starts to show;
     - night: fire glow, tracers, searchlights and blinking lights on the chaos side; fireflies and moonlight on the calm side.
   - **Depth:** layered vista (near garden → middle city → far horizon → sky), with haze in the horizon colour (three.js `Fog`, tuned per preset), so far layers fade and feel quiet.
   - **Reduced motion:** both sides hold still, with no flashes.

2c. **The inner citadel: stoicism woven into the house.** The owner writes about stoicism (posts on anger and anxiety "the stoic way", drawing on *Breakfast with Seneca*), purpose, and the child in you. The house is the stoic "inner citadel": the world outside can be at war, and what happens inside is yours. It's shown, never preached:
   - **Up to you / not up to you** (Epictetus, *Enchiridion* 1): small brass plates under the windows, "Up to you." on the calm side and "Not up to you." on the chaos side.
   - **View from above** (Marcus Aurelius): a brass telescope on the rooftop. Tap it and it slowly turns between the two sides.
   - **Memento mori:** an hourglass on the hall console that turns over every few minutes. Stoic books on the reading-nook shelf (*Meditations*, *Letters from a Stoic*, *Enchiridion*, *Breakfast with Seneca*) open the owner's stoic posts.

2d. **Stoic reminders around the house.** Each one is written onto the room itself (a plate, the mirror, a pinned note, chalk). Tapping it opens a card with the line, the author and the work, plus a link to the owner's related post where one exists.
   - **Lines and places** (exact wording checked against the public-domain translation during the build):
     - **Front door lintel:** "Look within. Within is the fountain of good." Marcus Aurelius, *Meditations* 7.59.
     - **Hall mirror:** "First say to yourself what you would be; and then do what you have to do." Epictetus, *Discourses* 3.23.
     - **Hall hourglass:** "Nothing … is ours, except time." Seneca, *Letters* 1.
     - **Window plates:** "Up to you." / "Not up to you." The card reads: "Of things some are in our power, and others are not." Epictetus, *Enchiridion* 1.
     - **Living room, by the meetup photo:** "Men exist for the sake of one another." Marcus Aurelius, *Meditations* 8.59. Links the meetup posts.
     - **Workroom monitor note:** "Hold every hour in your grasp." Seneca, *Letters* 1.
     - **Reading-nook book card:** "Men are disturbed not by the things which happen, but by the opinions about the things." Epictetus, *Enchiridion* 5. Links the anger post.
     - **Studio acoustic panel, in chalk:** "The universe is transformation: life is opinion." Marcus Aurelius, *Meditations* 4.3.
     - **Rooftop phone sticker:** "The soul is dyed by the thoughts." Marcus Aurelius, *Meditations* 5.16. Links the social media anxiety post.
     - **Rooftop telescope:** the "look down from above" passage, Marcus Aurelius, *Meditations* 9.30 (shortened with an ellipsis).
     - **Garden-room plate facing the war:** "We suffer more often in imagination than in reality." Seneca, *Letters* 13. Links the anxiety post.
     - **Studio door:** "Since it is possible that thou mayest depart from life this very moment, regulate every act and thought accordingly." Marcus Aurelius, *Meditations* 2.11.
   - **Translations:** George Long (Marcus Aurelius 1862, Epictetus 1877) and Richard M. Gummere (Seneca, 1917). Only these public-domain texts. If a line doesn't match its source word for word, use the source's wording.
   - **Small type:** found, not pushed.
   - **Reminder for today:** the first time a visitor arrives each local day, the hint at the top of the house shows one of these lines for about 6 s and then fades. The line is picked from the date, so everyone sees the same one that day. The day is remembered in `localStorage["house-reminder-day"]`. With reduced motion it shows without the fade.

3. **Light button.**
   - A sun/moon button in the bottom bar, next to the speaker.
   - Tapping cycles Auto → Morning → Golden hour → Night.
   - The choice is saved in `localStorage` and fades in over about 1 s.
   - Auto: 05:00–15:00 Morning, 15:00–19:00 Golden hour, otherwise Night.
4. **Interior-designer pass.** One focal point per room, main furniture facing it, walkways kept clear (about a third of the floor open), light in layers: daylight, then lamps, then accents. Per room:
   - **Hall:**
     - Console table with a mirror.
     - Bench by the front door.
     - The runner rug stays.
     - Skylight over the stairs.
     - The stair photo wall stays.
   - **Living** (focal point: record credenza with turntable, and the big meetup photo):
     - The sofa sits away from the wall on a rug, facing the focal point.
     - Coffee table, two armchairs for a conversation group, a floor lamp.
     - Curtains and plants by the garden windows.
   - **Workroom:**
     - Desk side-on to the window (no screen glare), task lamp.
     - The photo gallery wall stays opposite.
     - Project screens, including the live MoshGrid iframe, stay where you can see them on arrival.
   - **Landing:** armchair, side table and lamp under the new window. The notes board and bookshelf stay.
   - **Studio:**
     - Acoustic panels.
     - Desk facing the wall, with the speakers in a triangle at ear height.
     - Releases wall and gig photos stay.
   - **Pit, now the rooftop:**
     - String lights and a stage-like floor.
     - The poi-flower logo on a freestanding sign wall, with the phones beside it.
     - "Find your friends / in the crowd." neon, and the crowd lights.
   - **Say hi, now the conservatory:** glass walls, plants, a small table with the letter/contact cards.
5. **Screen-edge fixes:**
   - **Walls clipping when close:** the camera always stays at least 0.35 m from walls and door jambs (walk areas pulled in), and the near plane goes to 0.1.
   - **Jagged edges:** render at up to 2× pixel density, stepping down automatically to 1.5× and then 1× if frames take over 20 ms. Keep MSAA.
   - **Notch and home bar:** add `viewport-fit=cover` to the viewport meta tag, and pad the header, bottom bar, stick and hint with `env(safe-area-inset-*)`. Today `env()` returns 0 on iPhone because `viewport-fit=cover` is missing.
   - **Stretching at the sides on phones:** follow the common convention for tall screens.
     - Keep a minimum side-to-side (horizontal) view of about 50°, and let the vertical view grow to meet it. Lower its top limit from 92° to about 85° (`House.ts` `resize`).
     - On phones (narrow screens), every tour stop puts the camera about 1 m further back along its view direction, kept inside the walk area, so nothing sits right at the stretched edges.

## Non-goals

- No real-time shadows.
- No sound from the outside world, and no fighting that comes near the house.
- Nothing graphic: no people hurt, no blood. The war is machines, fire and smoke far away.
- No quotes from modern copyrighted translations, and no invented quotes.
- No new content, pages or routes.
- No change to the page cards or to what any hotspot links to.

## Anti-goals (a failure even if it works)

- Phones getting choppy. Target: smooth on a mid-range phone, no drop from today.
- Losing any hotspot, link, photo, tour stop, or the live MoshGrid iframe.
- Breaking the guided tour, the room map, tap-to-walk, the stick, or back-navigation (coming back from a page puts you where you left).
- Getting stuck, or falling through floors or off the stairs or the rooftop.

## Constraints from the code today

- `rooms.ts` builds each room with `shell({...})` and hard-coded coordinates. `House.ts` hard-codes walk areas (`GROUND`, `UPPER`, `STAIRS`), `roomAt`, `floorAt`, door points and the stairs route. Tour spots live in `rooms.ts` `spots`. Every wall move means updating all of these together.
- **Culling** (`House.cull`) draws only the current room plus the hall and landing, plus any room whose door is open. Open arches break that assumption: the ground floor has to draw Living, Hall and Workroom together. Upstairs can stay door-gated.
- **Lights:** a fixed pool of 6 point lights moves to the nearest lamps, so shaders don't recompile. The sun and sky light are added as two fixed lights (directional plus hemisphere), never per window. The window light patches are textured additive planes, not lights.
- The Workroom's live MoshGrid iframe (`mountLive`) is positioned in 3D from a "hole" mesh and shown only when `room === "work"`.
- The walk check lives in `floorAt`. The stairs logic was just fixed (the railing keeps you on the stairs, and the top-step gap is closed). Keep that behaviour.

## Approaches considered

- **Outside light:**
  - (1) Golden-hour fake, fixed time of day.
  - (2) Real sun with shadow maps and area lights: heavy on phones (about 4–5 live lights is the budget).
  - (3) Same as 1, but following the visitor's local time.
  - **Owner picked 3, plus a button to change it.**
- **Architecture:**
  - (A) Open ground floor, closed rooms upstairs, rooftop Pit, glass garden room.
  - (B) Keep the boxes and just add windows, a skylight and wider doors.
  - **Owner picked A.**

## Calls made after the builder check

- **Lights:** the pool of point lights drops from 6 to 5, plus one directional sun light and the existing hemisphere (sky) light. That's about today's total of 7. Extra light layers come from glowing (emissive) materials and painted light patches, not more lights.
- **Pixel density:** start at today's 1.5×. Step up to 2× only when frames stay fast (under about 12 ms), and step back down if they go over 20 ms. The owner's real phone, using the dev server's network URL, is the real check, because the emulated phone doesn't slow the graphics chip.
- **Ground-floor drawing:** with three rooms drawn at once, merge static geometry per room where it's cheap to do so, and keep upstairs culled behind its doors.
- **Live MoshGrid page:** stays live only inside the Workroom, as today. Seen from the Hall or Living through the arches, its screen shows a still screenshot instead of going blank.

## Decided by the owner

- Lighting approach 3, plus a customise button.
- Architecture A.
- Full re-architecture is allowed.
- All four screen-edge issues are in scope.
- Mood: each room its own world.
- Field of view: follow the common convention, with the step-back on phones described above.

## Calls made by me (correct if wrong)

- The button cycles presets, rather than opening a picker. Auto time bands as above.
- The rooftop follows the time preset too; the neon and the flower glow in every preset; the crowd lights get dimmer in Morning.
- Say hi becomes the conservatory; the Pit becomes the rooftop.
- Layout specifics, sizes, colours and furniture models are the builder's call within this doc.

## Left to the builder

Exact dimensions, window sizes and placement, palette adjustments (lighter walls where daylight enters), furniture geometry, sky and skyline art, light-patch shapes per preset, the new walk areas and tour spot positions, and the order of work.

## Verification

- Walk simulation script (like the stairs check) over the new walk areas:
  - No stuck spots on the main routes: porch → every room, and up and down the stairs.
  - No way through walls, off the stairs or off the rooftop.
- Browser screenshots of every tour stop in all three presets, on desktop and on an emulated phone (390×844).
- Every hotspot from today is still present and clickable. Compare the list of `hot(` labels before and after.
- Frame time on the emulated phone with CPU throttling, compared before and after.
- Typecheck and lint clean for `src/site`.
