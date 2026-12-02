# House redesign: scene brief

How each scene should look, and why. It adds to `2026-12-03-house-redesign-design.md` and is binding for Tasks 6–13 wherever the plan leaves a visual choice open.

## The idea that holds it together

The house is the stoic **inner citadel**. Outside, the world is split:
- in front, calm country;
- behind, a distant war.

> **Superseded for the north (2026-12-03, house polish):** the war is gone. The north side is now a storm at sea with a lighthouse holding steady on a headland (see `2026-12-03-house-polish-design.md`). Read "war" below as "the storm": same stoic meaning, the world you do not control. The mech, city, drone and wreck pictures no longer exist.

Inside, everything is warm, lived-in and yours. A visit follows one arc:
1. Arrive from the calm side.
2. Pass through a narrow threshold into a tall, bright hall.
3. Live in rooms that see the chaos only through glass.
4. Sit at the seam (the garden room) where both are in view.
5. Climb to the roof and see the whole world from above, neither side owning you.

The arc is never explained. It's built into where things are, the way *Gone Home* and *What Remains of Edith Finch* let a house tell its story through objects and let the visitor fill the gaps ([Gone Home](https://www.gamedeveloper.com/design/how-i-gone-home-i-s-design-constraints-lead-to-a-powerful-story), [Edith Finch analysis](https://www.rpgfan.com/feature/narrative-design-analysis-what-remains-of-edith-finch/), [closure in Gone Home](https://dl.digra.org/index.php/dl/article/download/2943/2927/2986)). The quotes are the only words, and they're small.

## Visual references, and what each one gives us

**Simon Stålenhag** ([CNN](https://amp.cnn.com/cnn/style/article/simon-stalenhag-sci-fi-art/index.html), [City AM](https://www.cityam.com/?p=279041)):
- Everyday foregrounds (a field, a road, a kitchen window) with giant machines behind, painted calm and distant even after disaster.
- The machines are "forgotten neighbours", not invaders.
- **Rule:** every view of the war has something ordinary and close in front of it: a plant on the sill, a chair, a mug, a hedge.

**Howl's Moving Castle** ([Wikipedia](https://en.wikipedia.org/wiki/Howl%27s_Moving_Castle_(film)), [ecocritical essay](https://repository.lboro.ac.uk/articles/Taoism_Shintoism_and_the_ethics_of_technology_an_ecocritical_review_of_Howl_s_Moving_Castle/9344636/files/16953662.pdf), [colour notes](https://colorculture.org/?p=6527)):
- A warm home holding steady against a war outside.
- Peaceful scenes use gentle contrast; war scenes push contrast up.
- **Rule:** interiors are soft and low-contrast with warm lamps. The chaos outside is the only place with hard darks and bright fire.

**Game composition** ([Level Design Book on composition](https://https-book_leveldesignbook_com.proxy.bugsmash.io/process/blockout/massing/composition), [Game Developer: composition](https://gamedeveloper.com/design/composition-in-level-design), [Kitfox lighting tutorial](https://80.lv/articles/lighting-tutorial-creating-realistic-environment-concept-art), [focal points](https://www.visualcomfort.com/inspiration/how-to-create-focal-points-using-interior-design-techniques/)):
- Use sightlines, not "leading lines".
- One focal point per room, with its own light.
- Repeating lights along a path give rhythm toward the focus.

**Warm in, cool out** ([Unity atmospheric lighting](https://unity.com/blog/how-to-create-atmospheric-environments-on-a-budget), [Roblox indoor lighting](https://create.roblox.com/docs/tutorials/use-case-tutorials/lighting/enhance-indoor-environments), [Season art direction](https://www.unrealengine.com/en-US/tech-blog/creating-the-illustrative-look-of-season-using-unreal-engine), [Blender Studio colour script](https://studio.blender.org/blog/wing-it-from-concept-to-render/)):
- Ambient tint sets the mood.
- A colour script carries the mood through a sequence (here, room to room and preset to preset).

**Cozy, not cluttered** ([Kitfox: Designing for Coziness](https://medium.com/kitfox-games/designing-for-coziness-d33d2519a59e), [Hozy breakdown](https://80.lv/articles/breakdown-come-on-studio-on-creating-the-cozy-sandbox-game-hozy/), [Krea: lived-in rooms](https://www.krea.ai/blog/cozy-interior-design-what-makes-a-space-feel-warm-calm-and-lived-in), [Livingetc: scale](https://livingetc.com/advice/6-steps-to-a-cozy-clutter-free-home)):
- Clutter is about competition, not quantity. Group props, no matching pairs, no tiny scattered objects.
- Things look used: a book face down, headphones on the desk, a plant that has grown.

**Distant VFX** ([stylized smoke shapes](https://80.lv/articles/making-anime-inspired-stylized-3d-explosions-with-jangafx-s-embergen), [readable effects](https://80.lv/articles/creating-stylized-combat-vfx-in-the-zelda-style/), [atmospheric perspective](https://blog.runevision.com/2025/06/notes-on-atmospheric-perspective-and.html)):
- Shape first: big, simple forms and a reduced palette.
- Haze in the horizon colour, so far things are lighter, flatter and quieter.

**Threshold and garden room** ([engawa, Living Etc](https://www.livingetc.com/advice/japanese-engawa), [engawa, Houzz](https://www.houzz.com/magazine/design-workshop-how-the-japanese-porch-makes-a-home-feel-larger-stsetivw-vs~34439424), [glass rooms](https://granddesignsmagazine.com/renovate/extend/glass-verandas-and-glass-rooms)):
- The engawa is a roofed in-between zone, part house and part garden, for pausing.

**Architecture that carries meaning** ([Alphr: games and architecture](https://www.alphr.com/games/1002937/from-dark-souls-to-manifold-garden-how-games-tell-stories-through-architecture), [ArchDaily](https://www.archdaily.com/974690/how-video-game-architecture-is-speaking-to-you/%7B%7Burl%7D%7D)):
- Compression then release: a low, narrow passage that opens into a big space.
- Philosophy works best as a felt experience (the *Outer Wilds* way), not stated text (the *Talos Principle* way) ([what makes a game philosophical](https://kksgandhi.github.io/personal_site/what_makes_a_game_philosophical.html), [Dark Souls and Stoic ethics](https://dl.digra.org/index.php/dl/article/view/2424)).

**3D portfolios on the web** ([three.js walkable house](https://discourse.threejs.org/t/davesocozy-my-art-portfolio-and-print-shop-as-a-3d-house-you-walk-through/95566.md), [Hotel Komaiha](https://discourse.threejs.org/t/hotel-komaiha-my-resume-as-a-walkable-art-deco-hotel-100-procedural-no-models-textures-or-audio-files/95810.md), [Client City](https://discourse.threejs.org/t/client-city-a-walkable-3d-portfolio-city-built-with-three-js/95487), [r/webdev feedback](https://redlib.hackliberty.org/r/webdev/comments/1lhxpob/i_am_building_my_portfolio_website_id_appreciate)):
- The usual complaints are slow loads and unclear phone navigation.
- Keep content close to the entrance, keep the controls obvious, and defer heavy things.

## Rules for every scene

1. **One focal point per room, with its own light.** Furniture faces it, and the walkway to it stays clear (at least 0.9 m).
2. **Every window is a picture.**
   - Place it so it frames something specific: back windows frame a piece of the war, front windows a piece of the calm.
   - The sill holds one ordinary thing (Stålenhag's rule).
   - Frames are brass and slim.
3. **Colour script:**
   - interiors warm (2700 K lamps, wood, cream);
   - calm side cool green and blue;
   - chaos side dark silhouettes with orange fire.
   - Night makes the contrast strongest; morning softens everything.
4. **Values:**
   - interiors are mid-values with soft contrast;
   - the only true blacks are the mech silhouettes and the studio;
   - the only true brights are the fires and the focal lamps.
5. **Props are grouped in threes.** No two identical objects side by side. Each room has one "someone was just here" detail.
6. **Reminders** sit at reading height or on a surface you look at anyway (mirror, sill, desk note), never floating. Brass plates are 0.24 × 0.07 m.
7. **Phones:** nothing important hides behind furniture from the phone step-back spots. Text has a cap height of at least 0.04 m.

## Scene by scene

### Porch and front (the calm side; first impression)

**What you see:**
- A wood-clad façade, warm porch lamp, a brass name plate and an open door with a warm hall glimpsed inside.
- Behind you: the lawn, the hedge with a gap, the swing tree off to the right, the lake, the turbines on the far ridge.

**Composition:**
- The door is the focal point, lit by the porch lamp; repeated garden path lights lead to it (rhythm).
- The swing tree sits on the right third, so it frames the turn back toward the calm.

**Philosophy:** you begin where things are peaceful. The lintel reads "Look within. Within is the fountain of good." Marcus Aurelius 7.59, carved, small.

**Add:**
- 4 low path lights (emissive, no real lights);
- 2 planters by the door;
- a doormat;
- a bench under the front window.

### Hall (the threshold: compression, then release)

**What you see:**
- You enter under the low landing (2.9 m), then step into the double-height stair hall with the skylight over the stairs.
- The gold name plate and big portrait are ahead.
- The photo salon climbs the stairs.

**Composition:**
- Compression at the door, release under the skylight.
- The portrait is the focal point (picture light).
- Arches open left (living) and right (workroom) at 2.4 and 1.6 m wide, so you see warm rooms beyond: invitation by sightline.

**Philosophy:**
- The mirror over the console reads "First say to yourself what you would be; and then do what you have to do." It's etched, and you read it over your own reflection.
- The hourglass on the console turns every 4 minutes.

**Props in threes:** console (mirror, hourglass, bowl with keys), bench by the door (shoes, tote bag, umbrella), runner rug.

### Living room (community; the Delhi Devs look)

**What you see:**
- Brown walls (`#1b110e`) and orange accents (`#F2711A`).
- The meetup photo over the credenza, with an orange offset block behind it.
- The "Developers across Delhi NCR, *in person.*" sign.
- The ticker running along the top of the wall.
- The sofa on a rug facing the wall.
- Two north windows either side of the photo.

**Window pictures:**
- The west window frames the lighthouse on its headland, beam sweeping.
- The east window frames the open sea under the storm front, rain curtains hanging from it.
- On the sills: a trailing plant (west) and a stack of meetup name badges (east).

**Composition:** the photo is the focal point, with a wall washer above it. The windows are equal and symmetric, so the war reads as a backdrop and not the subject.

**Philosophy:** "Men exist for the sake of one another." Marcus Aurelius 8.59, on a plate under the photo. Community is the answer to chaos.

**Morning:** the room switches to the site's light theme: cream walls, dark text, a sun patch on the rug.

**Lived-in:** a mug on the coffee table, a book face down, a lanyard over the armchair.

### Workroom (focused, daylit)

**What you see:**
- Slate-blue walls.
- The desk side-on to the north window (no glare), with screens showing MoshGrid live.
- The photography wall opposite, and big prints on the south wall.

**Window picture:**
- The north window, beside the desk, frames the storm over the sea, with lightning inside the clouds.
- You work with the chaos at the edge of your vision and not in front of you. That's the stoic posture.
- The sill holds a cactus and a coffee cup.

**Composition:** the screens are the focal point (they glow); the desk lamp is the key light.

**Philosophy:** a note pinned to the monitor: "Hold every hour in your grasp." Seneca, Letter 1.

**Lived-in:** headphones on the desk, a notebook open, sticky notes on the monitor bezel.

### Garden room, "Say hi" (the seam; the engawa)

**What you see:**
- A glass room with slim frames and a roofed deck edge.
- In front, a peaceful garden: hedge, flowers, a small stone basin.
- Beyond, the storm at sea, with the lighthouse in the middle pane: the clearest view of it in the house.
- Two chairs face the glass, with a low table holding the letter and contact cards.

**Composition:**
- The glass wall is the focal point: the view is the art.
- Chairs face out, the way an engawa is for pausing.
- Plants sit inside the glass, so the garden seems to come in.

**Philosophy:**
- The plate facing the war reads "We suffer more often in imagination than in reality." Seneca, Letter 13.
- The chaos is in full view and it can't come in. The garden in front stays untouched.

**Light:** this is the only room where outside light dominates. The lamps here stay low.

### Reading nook / landing (reflection)

**What you see:**
- Green walls, the pinned notes board, an armchair and a lamp.
- A bookshelf with the stoic books: *Meditations*, *Letters from a Stoic*, *Enchiridion*, *Breakfast with Seneca*.
- A small high window over the stairs looking north at the clouds lit orange from below.

**Philosophy:**
- A card in a book: "Men are disturbed not by the things which happen, but by the opinions about the things." Epictetus, *Enchiridion* 5.
- Tapping the shelf opens the owner's stoic posts.

**Lived-in:** a book open face down on the armchair arm, a teacup, a throw blanket.

### Studio (inward; 3 AM)

**What you see:**
- Dark, closed and treated: acoustic panels at the first reflection points, backlit with a warm glow.
- The desk between speakers placed in a triangle.
- The releases wall and gig photos.
- One high, narrow window: a slit of night sky and a searchlight beam passing now and then. Chaos reduced to a sliver.

**Composition:** the DAW screen and the speaker glow are the focal point. The rest falls off into darkness. This is the one room with true blacks inside.

**Philosophy:**
- Chalk on a panel: "The universe is transformation: life is opinion." Marcus Aurelius 4.3.
- On the door: "…regulate every act and thought accordingly." Marcus Aurelius 2.11.

**Lived-in:** a coffee mug ring on the desk, cables coiled, a hoodie on the chair.

### Rooftop, the Pit (view from above; the release)

**What you see:**
- An open roof with a 1.1 m parapet and string lights zig-zagging overhead.
- The poi flower on a stage wall, the MoshGrid phones, the crowd of phone lights.
- 360° of world: calm to the south, war to the north.

**Composition:**
- The flower is the focal point (it faces south, toward the calm, so the war is behind the stage).
- The telescope stands at the north parapet as a second point you discover.
- String lights give warm rhythm overhead against the cool sky ([rooftop references](https://www.summerengine.com/asset-store/chibi-rooftop-neon-skyline-ce081f4c.md)).

**Philosophy:** the telescope's plate carries the "view from above" (Marcus Aurelius 9.30). Tap it and it slowly turns from the war to the calm. Up here neither side owns you.

**Lived-in:** a crate of drinks by the stage, a jacket on the parapet.

### The calm side (south)

- Layered depth: lawn and hedge (near), then the lake and swing tree (middle), then three hazier ridges with turbines (far).
- Slow, repeating motion only: birds, turbine blades, the swing, fireflies.
- Nothing points at the house. Nothing burns.

### The storm side (north)

- Layered depth: the clifftop (near the garden edge), then the sea with rolling swell and whitecaps, then the lighthouse on its headland to the north-west, then rain curtains and the storm front over the horizon.
- The storm sky stays darker than the calm sky in every preset. The lighthouse lantern is the steady bright.
- **Pacing:** lightning every 6–14 s at night, 18–30 s by day; the beam turns once every 10 s. Nothing graphic, no sound, nothing comes closer than the cliff edge.

## What changes in the build

1. **Task 6 (layout):** place windows by the pictures above: living room west/east north windows, the workroom north window beside the desk, the garden room's full glass north wall, the landing's high north window, the studio's narrow slit. Front windows face the calm.
2. **Every window gets a sill prop** (Stålenhag's rule).
3. **Porch:** path lights, planters, bench. **Hall:** compression under the landing is kept, and the props are grouped in threes.
4. **Interior post-look:** soft contrast. Fire stays the only hard bright.
5. **Rooftop:** the flower faces south, and the telescope stands at the north parapet.
