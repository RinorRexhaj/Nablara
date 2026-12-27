# Plan: landscapes and the second round of notes

**Status: steps 1 to 4 are built. The rest is proposed (2026-12-26).** The coaster's valley was the pilot:
the owner looked at it before any other lab got the new land. The plan answers the owner's seven notes of that day. They follow the order
of the labs' cards, so they are about labs 1, 3, 4, 5, 8, 9 and 10. Lab 2, the compass, got no note.

Numbers are marked **measured**, **sourced** or **proposed**. Sizes: **S** is a change inside one scene. **M** is a new scene or
a change to one solver. **L** is a new solver, or something many labs share.

## Should Blender make the landscapes?

**Yes, for the trees first, and for the land where it fills the picture. Code keeps everything that moves or changes shape.** In
the test the trees made the biggest difference. Better hills came second, and code can draw decent ones too. Blender's hills look
worn by rain and have shade under the woods. You see that most in wide views, and it costs about 75 KB for each landscape.

| | Made by | Why |
| --- | --- | --- |
| Hills, lake beds, the picture of the ground | Blender | Rain can wear the hills down, and shade under woods can be baked in. Code can't do that while a page loads |
| Trees, pines, dummies, the robot driver | Blender | Made once, used in many labs |
| Woods far away | Pictures of trees, rendered by the same script | A tree costs 4 triangles instead of 184 |
| Grass near the camera | Code | A picture of a whole valley is blurred up close |
| Roads, tracks, water, nets, fields, wind | Code | They move, or a setting changes their shape |

Every asset comes from a Python script in the repository, as [ASSETS.md](ASSETS.md) asks. Nothing has to be downloaded or bought.

**Other 3D tools and skills:** none of the skills here makes landscapes, and a search of the plugin catalogue found none either. One
plugin there offers a search over free CC0 models. Free libraries such as [Poly Haven](https://polyhaven.com/license) (CC0, sourced) offer scanned models. They
would be a download that needs the owner's OK, they come in someone else's style, and we couldn't rebuild them from a script.
The test shows that we don't need them.

### What it costs

The test put the roller coaster's park into copies of the page, outside the repository. All numbers are **measured** on one desktop
computer. Triangles and draw calls are the most in any view.

| | Today | Trees from Blender, better land by code | Trees and land from Blender | Limit |
| --- | --- | --- | --- | --- |
| Download of the page | 350 KB | 442 KB | 507 KB | 600 KB |
| Trees in the scene | 91 | 727 | 920 | |
| Triangles, with shadows | 90,864 | 94,170 | 97,374 | 100,000 |
| Draw calls | 47 | 51 | 52 | 80 |
| Memory for pictures and the shadow | 17 MB | 20 MB | 23 MB | 32 MB |
| Until land and trees are ready, without the network | nothing to load | 0.2 s | 0.1 s | |
| The same on a processor slowed 6 times | | 1.1 s | 0.9 s | |
| A frame on the graphics chip | 2.2 ms | 2.9 ms | 3.1 ms | |
| A frame without any graphics chip | 23 ms | 28 ms | 32 ms | |

- **What the 157 KB are:** 65 for the land, 73 for all trees, and 18 for the code that reads 3D files. Trees and code are the
  same in every lab, so a visitor loads them once. After that, a new landscape costs about 65 KB (75 KB since its picture is sharper).
- **Triangles are the tight limit, not the download.** Only 2,600 are left in the coaster. The other labs have more room, because their
  trees or people get cheaper.
- **A trap:** at first a frame without a graphics chip took 59 ms, because every leaf threw its own shadow and the pictures of the trees
  were filtered too finely. Now a simple round shape throws the shadow.
- **On a real iPhone** it keeps about 60 frames a second (**measured** 2026-12-26). A real Chromebook is not tested. Land that repeats without a seam came later, for the car and the plane.

**One rule has changed.** [ASSETS.md](ASSETS.md) said "flat material factors, no textures". Leaves and land need pictures. They
come from our own scripts and never from photos.

### What the pilot costs

The valley in the lab has more trees than the test, bushes, and a way around the ride. The old park is still in the lab, for when the
files don't load, so both were **measured** in the same way: on the built page, on the same computer, on 2026-12-26.

| | Old park | The valley | Limit |
| --- | --- | --- | --- |
| Download of the page | 350 KB | 515 KB | 600 KB |
| Trees and bushes | 91 | 1,343 | |
| Triangles, with shadows, at most | 90,864 | 95,888 | 100,000 |
| Draw calls, at most | 47 | 57 | 80 |
| Memory for pictures and the shadow | 17 MB | 25 MB | 32 MB |
| A frame on the graphics chip, 1440 × 900 at 1.5 | 2.2 to 2.5 ms | 2.9 to 4.2 ms | 16.7 ms |
| A frame without any graphics chip, 1280 × 720 | 27 ms | 49 ms | |

The download, the triangles and the memory of the old park are from the test above. **What got worse:** without a graphics chip the lab
falls from about 37 to about 20 frames a second. A real iPhone keeps about 60 (**measured**). A real Chromebook is still not tested.

**The hills were blurred at first**, as the owner saw. One dot of the land's picture is 1 m wide, and on the hills that is 5 to 15
dots of the screen (**measured**). Sharper filtering changed nothing, and a picture of 2048 instead of 768 dots helped little for
113 KB more. What helped is a relief of clumps, stones and creases, 46 m wide, that lies on the land again and again and that the sun
shines on. The page works it out, so it downloads nothing. The picture is also saved with less loss, for 18 KB. The clouds were
soft blobs and have billows and clear edges now, in all five labs that show them. All of it together costs 3 KB, because the picture
that stands in while the scene loads is saved coarser, 3 MB of memory, and 5 ms in a frame without a graphics chip.

### What the other five cost

**Measured** on 2026-12-26 on the built pages, on the same computer. Before → now. The most triangles are those in a full turn by hand,
which shows more than any of the views that a lab opens with. Zoomed out as far as it goes, none of the six draws more than that.

| | Skater | Car | Plane | Wind turbine | Free kick | Limit |
| --- | --- | --- | --- | --- | --- | --- |
| Its land | `alps` | `country` | `highland` | `farmland` | the coaster's `valley` | |
| Download of the page | 367 → 555 KB | 377 → 546 KB | 340 → 565 KB | 304 → 507 KB | 385 → 561 KB | 600 KB |
| Triangles, with shadows, at most | 54,950 | 90,446 → 86,072 | 101,678 → 88,264 | 70,830 | 92,210 → 64,324 | 100,000 |
| Draw calls in its views, at most | 38 | 60 | 28 | 32 | 34 | 80 |
| Memory for pictures and the shadow | 22 MB | 13 MB | 20 MB | 17 MB | 12 MB | 32 MB |
| A frame on the graphics chip, 1440 × 900 at 1.5 | 1.8 → 2.6 ms | 2.8 → 2.8 ms | 2.4 → 2.6 ms | 1.9 → 2.3 ms | 2.2 → 2.5 ms | 16.7 ms |
| A frame without any graphics chip, 1280 × 720 | 21 → 35 ms | 23 → 31 ms | 26 → 40 ms | 22 → 29 ms | 26 → 45 ms | |

- **Up to 100 KB of each page** is the picture that stands in while the scene loads.
- **What got worse:** without a graphics chip these labs draw 22 to 35 frames a second instead of 38 to 47. A real iPhone keeps
  about 60 in all of them (**measured** 2026-12-26), also in the plane with its far side finished and the car with its robot. The plane's new
  cloud and standing arrows haven't been on the phone yet.
- **The dummies made room in the free kick, but it isn't faster here.** With its seven people it drew 98,372 triangles in 42 calls. With
  six dummies it was 56,172, and with more trees it is 64,324 in 34 calls. On this computer a frame takes as long as before, with and
  without the graphics chip: most of its time goes into filling the picture. A weaker phone or laptop may gain more. That isn't
  measured.

### Scenes with land on one side

**Finish every side if it is cheap.** People turn a scene to see how it works, and a stop feels like a fault. All six landscapes were
looked at from eight sides on 2026-12-26. Only the plane's had an open end, and that is closed now.

**Limit the turning only where another side would cost too much.** Then to about 60° to each side of the opening view (proposed), with
a gentle stop, and only "In the real world". Look from where the turning ends, too. No lab needs this so far.

## Note by note

### 1. Northern lights

**Inputs that wait (M, every lab). Built.** Before, the run started again at every notch, so one drag launched the particle many times.
75 of the 176 sliders in labs 2 to 55 did that (counted), and so did lab 1.

- When you change such a value, the scene goes to its start and shows the new value: the arrow turns, the track grows. It stands
  still there, and **runs 0.3 s after your last change** (proposed), or as soon as you let go.
- The slider and its number follow your hand at once.
- Live settings, like the car's pedal, still react at once. A late pedal feels broken.
- Play, Step, Reset and leaving the page must not lose a value that is still waiting.

**From space down to the ground (L). The view from the ground is built** (2026-12-26), after the owner agreed to its look. The way down
and the view up close are built too (2026-12-27). The owner's idea: once the particle hits the air, the scene goes down to a northern
landscape, and the lights wave over the horizon. It gives the lab the ending it lacks. Today the lights are only seen from space, and
the lab says neither which gases glow nor that it starts with the Sun. It joins with the view of the gas that was already in this plan.

What happens, step by step:

1. **From space, as now.** The particle lands after 3 seconds, and 56 more follow in the next 5 (measured). The ring of light has to be seen first:
   it shows why the lights are near the poles.
2. **The way down.** The camera moves towards the green light until it fills the picture, in at most 3 seconds, and comes out under it.
   It can't fly all the way, because the map of Earth is too coarse from close by. When this was planned it was only outlines. Now one dot of it is 20 km wide.
3. **"From the ground", a new view. Built.** For now a button leads there, once a particle has landed. Night, snow, a frozen lake, stars, and the curtain over the horizon, slowly waving. The snow and
   the ice take on its colour. The lights have their true height here. From space they are drawn about twice as tall.
4. **"Up close", a new view. Built.** The air inside the curtain, high above Earth. Electrons come down along the magnet's lines and bump into gas. Oxygen that is
   hit high up waits and shines red. Lower down it gets its energy from nitrogen that was hit, and shines green. Nitrogen shines purple at once.

**Something to do on the ground.** One slider: how fast the electrons are. Faster ones get deeper into the air, so the lower edge comes down
and turns purple. Slow ones stop high up, where the glow is red. So the colours come from the physics and not from a painter. **Built**, with two goals: "Turn the sky
red" and "Make the lower edge purple".

**The physics:**

- **Where the light comes from:** the Sun sends out a wind of particles, Earth's magnet stores its energy, and when that is let go,
  electrons rain down ([NASA](https://science.nasa.gov/sun/auroras/)). Waves in the magnetic field speed them up on the way down
  ([US Department of Energy](https://www.energy.gov/science/fes/articles/source-aurora-borealis-electrons-surfing-alfven-waves)). So it isn't sunlight, and
  the lab should say "particles from the Sun, sped up by Earth's magnet".
- **Oxygen** glows green at about 100 to 200 km, and red at about 200 to 300 km. **Nitrogen** makes the purple or pink lower edge, but only where very fast electrons
  get that deep ([National Park Service](https://www.nps.gov/articles/-articles-aps-v8-i1-c9.htm)). An atom takes about 0.7 seconds to give off
  green light, and about 100 seconds for red. Low down, another bump comes first. That is why red shines only high up, and why green
  stops at about 95 km. Each gas gets its own shape too, so colour never stands alone.
- **The waving isn't wind.** The gas stays where it is. The place where the electrons come down moves, so other gas lights up
  ([Scientific American, summary](https://www.osti.gov/biblio/6485913)). It looks like a flag in the wind, so this is worth a sentence in the lab. The waves are
  drawn, like the folds and rays today, and the lab says so. Real folds move at up to 5 km/s
  ([Nowada and others](https://arxiv.org/abs/2205.00244)). At real speed they looked
  static, even at 5 km/s, so the whole sky runs ten times faster, and the page says so. Now the two waves go at 1.6 and 1 km/s of their own time (proposed),
  folds grow and go flat again, brighter patches run along the curtain, and the light comes up and changes gradually.
- **It needs a small solver of its own. Built** ([PHYSICS.md](PHYSICS.md#the-northern-lights)): air that gets thinner with height, electrons that lose energy at each hit, and atoms that
  shine after a while unless something bumps them first. Two of these have exact answers to test against. It gives the colours for each height to
  both new views.
- **A trap:** the lab's proton has about 17 million electronvolts (computed). Particles that make real northern lights have about
  1,000 to 10,000 ([NOAA handbook](https://www.ngdc.noaa.gov/stp/space-weather/online-publications/miscellaneous/afrl_publications/handbook_1985/Chptr12.pdf)).
  So the new views show electrons, and the page says that these are other particles than the one you aim.
- Sources differ on the heights of the colours, so the lab shows the heights that its own solver finds. They fit the published ones to
  within 6 km.

**The rules it has to keep:**

- **Every light marks a computed landing.** The curtain over the horizon is the piece that your own particle started. Before a landing the
  sky is dark there.
- **It can stand over the horizon.** Aurora can be seen from 1,000 km away ([NOAA](https://www.spaceweather.gov/content/tips-viewing-aurora)).
  It hangs 400 km away. Pictures showed why: from 600 km the hills hide the lower edge, and from 300 km the top is out of the picture. From 400 km
  the lower edge is about 11° above the horizon (computed).
- **The camera goes down by itself only the first time**, and any key or press ends that. **Built.** A notice comes 2.5 seconds before. After that
  it is a button, and a second press on it leads down at once. With motion off the picture changes at once, and the lights stand still until Play.
- **Nobody lands in the south.** The learner's particle gets down with an aim of 0° to 13°, always in the north (measured, every whole
  degree). Half of the others go south, and the lab can say that the same happens there.
- **Never more than three views to choose from** ([DESIGN.md](DESIGN.md)). The lab has three already. So on the ground the buttons are "Back to space",
  "From the ground" and "Up close".
- **The land has no name.** The ring in the lab passes near Copenhagen, and the real one is farther north, so a real place would be wrong.
- **You can turn all the way round**, as in every other scene.

**What it costs:** it uses the skater's mountains and frozen lake by night. They are finished on every side. All of it is 188 KB, on a page of 298 KB, and
the limit is 600 KB. It loads only after a particle has landed, so the lab opens as fast as before. A frame has 19 draw calls and 36,000 triangles
(all **measured**). If it looks too much like the skater's place, the lights get a land of their own from the same script.

**In this order:** one still picture from the ground for the owner to look at, then the solver with its tests, the view from the ground, the way down (all
built), and last the view up close, also built. After each step there is something to look at.

### 3. Electric car

- **Hold the car to drive (M). Built.** Press the car and it speeds up for as long as you hold it. Pull it forward for more, back to
  brake. Let go, and the pedal comes up, so the car rolls. The slider does the same from the keyboard.
- **The catch:** the car fills much of the picture, and dragging it used to turn the view. Now you turn the view beside the car. In the
  motor view, and zoomed in so far that no room is left beside the car, a drag on it still turns the view. Two fingers always zoom.
- **The country instead of the street (M). Built.** No houses. A road between fields, with hills and a lake behind. The road's edge repeats
  by code. The hills need the seamless land.
- **A camera that stays outside (S). Built.** Turned and zoomed in, the camera could end up inside the car's body. Now the nearest zoom has
  a limit. In the motor view, seats and driver are put away, and so are the body and the wheel on the side that you look from. So you can
  walk round the motor and see its gears.
- **A robot driver (M). Built.** A test dummy of our own design, with round joints and no face, made by script. It has the joints of the
  driver before it, so the foot still works the pedal, and its fingers close around the wheel. 3,562 triangles instead of 4,786, and
  37 KB instead of 47 (**measured**). We had hoped for 2,500: a quarter of them went into the hands.

### 4. Wind turbine

- **The lamp (S). Built.** The spikes were a drawn star with 16 rays. Instead there is an even glow, brightest at the glass and
  the same in every direction. The lamp already lit the coils and the magnet, and still does.
- **Wind (M). Built 2026-12-27.** Before, 260 straight white lines all moved alike.
  - Long, soft ribbons that swing a little, spread out in front of the blades and turn slowly behind them.
  - **Gusts that count:** the solver lets the wind rise and fall around the value you set, so the blades and the power follow. With
    no gusts it must give the same exact answer as today.
  - You see each gust cross the grass and move the trees.
  - Whirls that leave the blade tips as a spiral. Falling snow has made them visible behind a real turbine
    ([Nature Communications, 2014](https://www.nature.com/articles/ncomms5216); known from its summary, the paper still has to be
    read). These are only drawn, and the page says so. Two
    sentences there now say "evenly" and "without any whirls", and they change.
- **The land around it (M). Built, and replaced on 2026-12-27** by open country without cut sides ([PLAN-IMPROVEMENTS.md](PLAN-IMPROVEMENTS.md)). The first one: From Blender too, as the owner asked: the piece of land that the turbine stands on, with worn
  hills, woods, fields, and a stream that widens into a small lake. Before: 304 KB, 26 calls and 56,000 triangles. Now: 507 KB, 32 calls
  and 70,830 triangles, also when it is turned all round (**measured**).

### 5. Plane in a storm

- **Arrows that stay in place (M). Built.** Good catch, and it is better physics: the field belongs to the cloud and the ground, not to
  the plane. Each arrow keeps its place over the land. New ones come in ahead, bend as the plane passes, and straighten behind it. Inside
  the metal they shrink to nothing, which is what the lab is about.
- **Where they stand.** From 270 m to the side, the plane changes the field by 4% at most (worked out), and nobody sees that. So the
  arrows stand closer together in the plane's own slice, and there are fewer beside it. No arrow beside the plane stands at its height,
  or it would look as if there were a field in the cabin. From the side, only the slice shows.
- **The cost:** working the field out again for 420 arrows takes 2.4 ms a frame here (measured), and about 15 ms on a computer that is
  6 times slower (estimated). That is too much. The calm field around the plane never changes its shape, so it is worked out once as a
  table, in about 10 ms (**measured**), and read from there. During a stroke, the arrows in the slice where the lightning grows are read
  from the solver's grid, between its points.
- **Land with hills and lakes (M). Built.** Seamless land from Blender. The ground right under the plane stays low, because the solver counts
  it as flat. The old trees and hedges cost about 21,500 triangles. The far ones are pictures now, and that pays for the hills. Turned all the
  way round by hand, the old scene drew 101,678 triangles at most, and the new one drew 94,370 (**measured**, also
  zoomed out and in lightning). With the new cloud it is 88,264.
- **The far side (S). Built.** The land ended in the air behind the viewer, and the storm did too. Nobody saw it, because every view that
  the lab opens with faces the other way. Now the same land lies there once more, turned round, under the same cloud. It adds nothing
  to the download, and the side behind the viewer isn't drawn. To pay for it, what lies in thick mist got simpler on both sides: fewer
  rows in the hills, and no trees at the very back. Without a graphics chip, a frame takes 37 ms instead of 42 in the opening view,
  48 as before along the flight, and 31 instead of 26 from the far side (**measured**). You can zoom out to 12 units instead of 20, or
  you would stand in the new hills. If the files don't load, the simple land still ends on that side.
- **A cloud that looks like one (M). Built.** The storm was 372 flat balls under a grey ceiling, and you called them blobs. Now Blender
  fills a block with mist, thick and thin, sends daylight through it, and takes a picture from below. The shape of the underside comes
  from the same mist. A thin veil of it hangs right under the cloud, so that no fold has a sharp edge. It lights up during a stroke, and
  the stroke now comes out of the cloud. It starts again after 7.8 km, like the land, and no seam shows.
- **What the cloud costs:** 28 KB, 5 MB of memory for its picture, and at most 4 ms a frame without a graphics chip, from the far side
  (**measured**). It has fewer triangles than the balls. The first version took 22 ms more, mostly to keep the picture sharp from the
  side. Mist doesn't need that.

### 8. Skater

- **Trees and mountains (M). Built.** The rink is a frozen lake now, without boards and glass, because they hid the mountains. The 230
  pines cost 36,570 of the scene's 74,218 triangles. A few good pines from Blender near the rink,
  and pictures of them behind, cost far less and look better. Snowy mountains and a frozen lake come from the same script as the coaster's
  valley.
- **A mask (S). Built.** A winter mask in the colour of the costume, with goggles, fixed to the head. A smooth show mask was tried
  too and looked eerie. The figure itself stays as it is.

### 9. Roller coaster

- **The valley from the test (M). Built.** Worn hills, a lake, woods, and sharp grass near the ride. The park itself stays flat, so
  no hill reaches the track at any height. A test keeps every tree away from it. From the side, which is a flat view, the hills are
  drawn lower, or they would tower over the ride.

### 10. Free kick

- **Dummies instead of people (M). Built.** Five for the wall and one in the goal. Each person cost 9,572 triangles with the shadow, so six
  of them cost 57,432. Six dummies cost 12,432 with their shadows (**measured**). Ours is 1.8 m high. Real ones are 1.75 to 2.05 m high
  ([one maker's sizes](https://www.forza.com/uk/forza-pro-air-mannequins), seen in search results only: the page can't be read by a
  program). The kicker stays a person. A dummy that is hit rocks on its foot.
- **What got lost:** a dummy doesn't jump or dive. The lab also showed that a bend beats a keeper, who reckons with a straight
  flight. That lesson is gone. The main one stays: spin bends the ball round the wall. Both goals of the lab are as they were.
- **A better net (M). Built.** It was a flat grid of white lines. Now it has six-sided meshes, hangs from the frame in loose folds, bulges
  with the ball and swings back. At the ground it is loose, so it goes along with low balls too. Code draws it, because the ball changes its shape.
- **Trees and hills behind the stadium (M). Built.** From Blender too, as the owner asked: the pitch lies in the roller coaster's
  valley, so there is no new file. Since the dummies came there are more trees near the pitch.

## Order

1. **Quick ones:** inputs that wait, the lamp, and the skater's mask. *Built.*
2. **Pilot: the coaster's valley**, with the shared trees. You look at it before any other lab gets the new land. *Built.*
3. **The same land elsewhere:** skater, car, plane, wind turbine and free kick. *Built.*
4. **What moves in them:** the car's robot and holding the car (*built*), the plane's standing arrows and its cloud (*built*), dummies and net
   for the free kick (*built*). The turbine's gusts can wait until after step 5, because lab 1 is the first one that people open.
5. **Northern lights from the ground and up close.** The largest piece, with new physics to source and test. It starts with one still picture.

The page limit of 600 KB holds for all of them (at most 565 KB so far, **measured**). Every step ends with all tests, new
pictures for the cards, and a check of size and speed. It all stays on `feat/next-labs` until the owner says otherwise.
