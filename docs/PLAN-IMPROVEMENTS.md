# Plan: the improvements, one after another

**Status: approved by the owner on 2026-12-27.** It covers every open item in [IMPROVEMENTS.md](IMPROVEMENTS.md), and the turbine's gusts, ribbons
and whirls in [PLAN-LANDSCAPES.md](PLAN-LANDSCAPES.md). The northern lights are left out.

**The goal:** someone who opens a lab thinks that it looks real, and understands the physics faster than before. A note is met when the fault
is gone. It is exceeded when the scene also holds up from every side, at the closest zoom and on a phone.

## The order

| Step | What | Then |
| --- | --- | --- |
| 1 | Quick fixes: the car's motor and front wheels, the plane's gaps and lightning, the free kick's net. *Built 2026-12-27* | go on |
| 2 | The car as a trial: light, filmic colours, surfaces, darker corners, the detailed car. One picture after each. *Built 2026-12-27* | **stop for the owner** |
| 3 | Free kick: a real-looking ball, the run-up, a closer look at the goal. *Built 2026-12-27* | **stop for the owner** |
| 4 | Wind turbine: the river, the land and the sky, gusts, ribbons and whirls. *Built 2026-12-27. Slower than allowed, and the owner keeps it* | done |
| 5 | Space station: a detailed station, and its wheels inside it. *Built 2026-12-27, slower than allowed. The owner keeps it* | go on |
| 6 | Earth: terrain and city lights. *Built 2026-12-27, with three maps that the owner allowed to download* | go on |
| 7 | The light and the surfaces in the other daylight labs, one at a time. *Approved 2026-12-27: "Yes, one by one"*. *Built, all of them* | go on |

The list has more notes on the plane's shape than step 1 names: wings that blend into the body, round front edges, and windows that lie on the skin.
They belong to the same shape, so they are done with the gaps.

## Where we start

All **measured** on 2026-12-27 on one desktop computer, on built pages, part 2 of each lab. The most calls and triangles are over all views and one full turn. Speed is one frame in
the opening view: with the graphics chip at 1440 × 900 and pixel ratio 1.5, without it at 1280 × 720. The car drives at full pedal.

| | Download | Draw calls | Triangles, with shadows | Pictures in memory | With a chip | Without a chip |
| --- | --- | --- | --- | --- | --- | --- |
| Car | 548 KB | 67 | 87,998 | 13 MB | 3.6 ms | 31.7 ms |
| Plane | 567 KB | 78 | 88,264 | 20 MB | 2.9 ms | 38.1 ms |
| Free kick | 563 KB | 34 | 64,324 | 13 MB | 2.6 ms | 44.1 ms |
| Wind turbine | 509 KB | 32 | 70,830 | 17 MB | 2.3 ms | 29.9 ms |
| Space station | 321 KB | 27 | 30,900 | 16 MB | 1.2 ms | 14.4 ms |
| Skater | 558 KB | 38 | 54,950 | 22 MB | 3.1 ms | 34.4 ms |
| Roller coaster | 519 KB | 57 | 90,744 | 25 MB | 3.1 ms | 50.0 ms |
| Limit | 600 KB | 80 | 100,000 | 32 MB | 10% slower at most | 10% slower at most |

Measured twice, the same page differs by at most 1% without a chip, and by up to 10% with one. So the numbers without a chip decide, and those with a chip are
taken as the middle of three.

**What is tight:** the car has room for 12,000 triangles, 13 calls and 3 ms. The plane has room for two calls. So new parts join shapes that are drawn anyway, and
what nobody sees gets simpler first.

## What we found while looking

Looked at on 2026-12-27, from the opening view, the closest zoom, the far side and a phone.

- **Car:** more floats than the front wheels. The seats, the dashboard, the mirrors and the box above the motor touch nothing, and the spokes don't reach the rim.
- **Plane:** the tail ends in a hole, and nearly all of the cockpit glass is inside the body.
- **Plane:** the time label is wrong during the flash. It says "Real time" while the lightning still stands. The page works the label out from a blend of two moments, and
  only when the sentence below the scene changes.
- **Free kick:** from the opening view the net bulges straight away from the viewer. So a deeper bulge alone wouldn't show. The net also has to move across the picture.

## What came out

All **measured** like the numbers above, in turns with the old page.

| Item | Download | Draw calls | Triangles, with shadows | Without a chip | |
| --- | --- | --- | --- | --- | --- |
| Car: motor and front wheels | 549 KB | 68 | 95,742 | 33.1 ms (31.5 before) | *Built 2026-12-27* |
| Plane: shape, lightning, label | 568 KB | 78 | 97,324 | 39.3 ms (38.2 before) | *Built 2026-12-27* |
| Free kick: net | 564 KB | 34 | 64,324 | 44.2 ms (43.5 before) | *Built 2026-12-27* |

**Step 2, the car as a trial.** Each row is the whole page after that part. The last column compares it with the page from before, in turns, with a graphics chip; the same page twice
differs by up to 5%.

| Part | Download | Draw calls | Triangles, with shadows | Pictures in memory | Without a chip | With a chip |
| --- | --- | --- | --- | --- | --- | --- |
| Before the trial (step 1) | 549 KB | 68 | 95,742 | 13 MB | 33.1 ms (31.5 before) | 1% slower |
| 1. Light: one warm sun, 35° high, soft shadows | 549 KB | 66 | 94,520 | 13 MB | 30.2 ms (31.3) | 4% slower |
| 2. Colours of film | 549 KB | 66 | 94,520 | 13 MB | 31.1 ms (31.5) | 6% slower |
| 3. Surfaces: road, meadow, tracks | 550 KB | 67 | 93,082 | 24 MB | 32.2 ms (31.4) | 2% slower |
| 4. Darker corners | 565 KB | 68 | 94,264 | 24 MB | 32.3 ms (31.3) | 5% slower |
| 5. The detailed car | 589 KB | 65 | 85,336 | 24 MB | 31.3 ms (31.1) | 5% slower |
| 6. Trees and grass by the road | 587 KB | 67 | 81,554 | 25 MB | 36.0 ms (33.9), 6% slower | 2 to 6% slower |

- **Part 6 came after the stop.** The owner liked the car, but not the grass and the trees along the road, and wanted new trees in the snow too. For the road they are
  made from a free honey locust, and for the skater and the northern lights from a free spruce with our own snow ([ASSETS.md](ASSETS.md#trees-and-land)). The meadow has four kinds of tufts, drawn by code.
  The skater's page went from 558 to 571 KB and from 54,950 to 52,358 triangles. It is 1% slower with a chip and 4% faster without one. The northern lights
  from the ground are 4% faster without a chip. With one, the page runs steadily, but the comparison didn't work: without a frame limit the old page crashes, too.
- **How speed is compared now:** the chip changes its own speed when it has little to do, so single times jump by half. Both pages now run without a limit and in
  16 short turns, each alone. A turn in which something else held the chip, at more than twice the shortest time, is left out. Part 6 is compared with the page from before the whole task.
- **A fault of part 1, found and corrected in part 6:** far out behind a wall, the ground at the camera's feet was missing, because it belongs to the land that is left out
  behind the viewer.
- **What made room:** the land that lies behind the viewer is left out, the shadow is worked out only when it changes, the old body went, and the paint and the glass got a
  small shader of their own instead of three.js's, which cost almost three times as much.
- **A mistake on the way:** the shade in part 4 was stored upside down at first, light in the corners and dark in the open. It is corrected in part 5, and a test checks it.
- **Found by looking once more:** the solid hood hid the motor, the energy dots and the springs in the view "From the front", so that view now stands further to the side. The block
  that throws the car's shadow was open in front, and its shadow had a hole. It is closed, and a test checks it. The sun on the glass was a white oval, and is now a small bright spot.
- **For the other labs:** the surfaces cost 11 MB of pictures in memory. The skater has 10 MB left below the limit, and the coaster 7. So they need smaller pictures, or to share
  the ones they have.
- **Not good enough yet:** the download is 11 KB below the limit. From close by, one can see that the outlines of the lamps have corners. The paint mirrors a sky and hills that are drawn, not the
  trees that pass. Right beside a tree or straight above it, one sees that its leaves lie on flat cards. Zoomed far out, a tree that
  passes in front of the car is gone for a moment, all at once.
- **Not checked:** a real Chromebook, and this car on a real phone.

**Step 1.**

- **Car:** its motor is always drawn 60 times slower, and the label says so. Each front wheel hangs from a frame by two arms, a damper and a spring, with a brake
  behind it. The seats, the dashboard, the mirrors and the electronics box are joined as well.

- **Plane:** each wing is one skin from the body to its upright tip, with a round front edge and a thin back edge, and it bends softly into the body. The engines hang
  from mounts, the tail is closed, and all windows lie on the skin. A test checks that every part is joined, and that the outline is the solver's.
- **Lightning:** a third faster. A middling stroke takes 2.6 seconds instead of 3.4, and it is the same lightning as before, square by square. Compared with the speed of real
  lightning ([US National Weather Service](https://www.weather.gov/safety/lightning-science-initiation-stepped-leader)), 150 strokes were 77 to 770 times slower, 143 in the
  middle (**measured**). So the label says "Over 70 times slower" instead of "Hundreds of times slower", which wasn't true for the fast ones.
- **The time label** follows the physics at once, in every lab. Before, it said "Real time" during the whole flash.
- **Net:** the ball takes it along, the strings around the ball are drawn together, the lower edge lifts, and then all of it swings back for about two seconds. In the
  opening view about 20 times as many pixels change as with the old net (28,501 instead of 1,340 over 11 steps of the first goal's kick, **measured**). The strings swing
  as often as the exact answer for a hanging chain says, within 3%. For a moment at the impact some strings are up to 15% too long, and with a low ball a cord at the ground is.
  **Not good enough yet:** on a phone the goal is a quarter of the picture's width in the opening view, so the net stays small there. The closer camera in step 3 is for that.

**Step 3, the free kick.** The same kick on the old page and the new one, in turns (**measured** 2026-12-27). A part of the kick that the old page didn't have
is compared with the old flight.

| | Before | Now |
| --- | --- | --- |
| Download | 563 KB | 567 KB |
| Draw calls | 34 | 34 |
| Triangles, with shadows | 64,324 | 64,284 |
| Pictures in memory | 12.5 MB | 13.9 MB |
| Run-up, without a chip and with one | – | 2% and 5% faster than the old flight |
| Flight, without a chip and with one | 47.5 ms and 1.9 ms | 1% slower, 7% faster |
| After the goal, without a chip and with one | 49.1 ms and 1.9 ms | 9% slower, 17% slower (2.2 ms) |

- **Ball:** twelve panels with sunk seams that swing to and fro, and dark and grey blades beside some of them. The pattern is worked out when the page opens, so it
  costs no download. While it does, the chip is asked for 76 drawings in one picture, to prepare what the ball reflects.
- **Kick:** it changes with aim, height, speed and spin. The skin under the hems of the clothes is tucked in further, because it came through the cloth when the hips
  and knees bent that far. The skater wears the same clothes.
- **Not good enough yet:** the face doesn't move, and the kicker shows nothing when the ball misses. The close-up is more than 10% slower with a graphics chip.

**Step 4, the wind turbine** (**measured** 2026-12-27, in turns with the old page).

| | Before | Now |
| --- | --- | --- |
| Download | 511 KB | 583 KB |
| Draw calls | 32 | 36 |
| Triangles, with shadows | 70,830 | 85,068 |
| Pictures in memory | 16.7 MB | 19.7 MB |
| Without a chip | 28.0 ms | 42.8 ms (**53% slower**) |
| With a chip | 1.6 ms | 2.1 ms (**34% slower**) |

- **Why it is slower:** before, half of the picture was empty sky. Now it is land, trees and mist. Without a chip, the first version took 49 ms. Of these, the leaves took 8,
  the far trees 6, the ribbons and whirls 6, and the shadows 4. All of them got simpler since. The free kick takes as long (43 ms), and the coaster longer (49 ms).
- **River:** it runs fast where it is narrow and slowly where it is wide, because as much water passes everywhere. Threads of light run with the current, and waves a
  little slower.
- **Wind:** a ribbon is the way that its air goes in six seconds, so it is shorter behind the blades. How far the air turns there is worked out from what the blades take.
- **Not good enough yet:** the trees in the mist stand still, and the shadows of trees don't sway with them.

**Step 5, the space station** (**measured** 2026-12-27, in turns with the old page).

| | Before | Now |
| --- | --- | --- |
| Download | 323 KB | 403 KB |
| Draw calls | 27 | 25 |
| Triangles | 30,900 | 56,424 |
| Pictures in memory | 16.4 MB | 16.4 MB |
| Without a chip | 14.1 ms | 18.9 ms (**33% slower**) |
| With a chip | 0.74 ms | 0.92 ms (between **31 and 53% slower** in several runs) |

- **Why it is slower:** without a chip, Earth takes half of the time, and it did so before. The station takes about 8 ms. Step 6 changes Earth, and may win some of it back.
- **Wheels:** they stand in the middle of the beam, which is cut open. Each one spins in a frame that tips over on two bearings. The tray above the station and its lines are gone.
- **Left out:** shadows that the Sun throws from one part on another. They would cost still more time.
- **Sides:** the housing's walls are low, so the wheels and their arrows can be seen through a whole turn. The station stays in the picture as it turns.
- **Found on the way:** stars shone through Earth. They are drawn first now, in every lab.

**Step 6, Earth** (**measured** 2026-12-27, in turns with the old pages).

| | Download | Pictures in memory | Without a chip | With a chip |
| --- | --- | --- | --- | --- |
| Lab 1, in space | 301 → 426 KB | 10.7 → 13.4 MB | 2% slower | 4% slower |
| Orbit | 293 → 432 KB | 10.7 → 13.4 MB | 3% slower | the same |
| Compass | 330 → 464 KB | 10.7 → 13.4 MB | 2% slower | the same |
| Eclipse | 295 → 433 KB | 10.7 → 13.4 MB | 2% slower | the same |
| Satellites | 278 → 410 KB | 10.7 → 13.4 MB | 2% slower | 2% slower |
| Earthquakes | 278 → 410 KB | 10.7 → 13.4 MB | 5% slower | 2% slower |
| Pendulum | 299 → 379 KB | 10.7 MB, as before | 2% slower | the same |
| Opening page | 187 → 319 KB | 21.3 → 24.0 MB | not timed | not timed |
| Space station | 403 → **590 KB** | 16.4 → 19.0 MB | **13% faster** | 3% faster |

- **Space station:** its Earth looks up one picture for each dot where it used to look up five, so it got faster. Its page has only 10 KB left.
- **City lights:** the pieces of open sea are left out. Before that, they made some labs up to 11% slower. The times with a chip are from before that.
- **"The idea" pays for it too,** because both parts load together: 80 to 185 KB more. The space station's page with "The idea" has 548 KB.
- **Waiting:** on a connection of 4 Mbit/s, a page starts 0.1 to 0.5 seconds later. After four seconds without the pictures it starts anyway.
- **Memory:** the lights take one byte for each dot. With four, lab 1 would have gone over the limit of 32 MB. With its ground and its close view
  open it has 31.9 MB, so nothing more fits there.
- **The station against the one before step 5:** 16% slower without a chip, where it was 33% before its Earth got faster.
- **Lakes:** the outlines had none, so with terrain Lake Victoria was a grey patch. The 21 largest are traced from NASA's picture.
- **Found on the way:** in six scenes one could zoom into the inside of Earth. The camera now stops outside. For the eclipse, Earth stands beside the middle,
  so the camera keeps off its ball and still comes close to the black spot.
- **Not good enough yet:** at the closest zoom the terrain is soft, because one dot of the map is 20 km wide. The coasts of the globe are still the coarse outlines.

**Step 7, the roller coaster** (**measured** 2026-12-27, in turns with the old page).

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 522 KB | 526 KB | 600 KB |
| Draw calls | 57 | 51 | 80 |
| Triangles with shadows, hill of 30 m as at the start | 90,744 | 84,822 | 100,000 |
| The same at the most: hill of 60 m, teardrop loop | **101,008** | 98,702 | 100,000 |
| Pictures in memory | 25.0 MB | 27.6 MB | 32 MB |
| Without a chip | 49.2 ms | 48.7 ms (the same) | 10% slower |
| With a chip | 2.7 ms | 2.7 ms (the same) | 10% slower |

- **Light:** the car's warm sun, 35 degrees high, and the colours of film. The sky gives more light than at the car, or the rails would be nearly black.
- **Surfaces:** the meadow has dry and lush patches, and short grass along the path. The path is gravel with a ragged edge. The steel shines a little.
- **Trees:** the honey locusts of the car's road. With 40 hill trees that have leaves, the page had 108,074 triangles. Now 6 have leaves, and the rest are pictures.
- **What made room:** the ties under the rails throw no shadow, because they are thinner than one dot of it. The round crowns that throw the trees' shadows are no longer drawn
  in the picture itself, where nobody saw them.
- **An old fault, corrected:** with a tall hill, the last legs had no shadow, because the sun of the lab didn't reach that far.
- **Not done on purpose:** darker corners and a new train. The tufts of the car's road would be too small to see here.
- **Not good enough yet:** zoomed far out and low, one sees streaks on the ground in front. They are the relief of the land, and without it the hills are blurry. The train and its riders are still simple shapes.

**Step 7, the free kick** (**measured** 2026-12-27, in turns with the old page, at the same moments of the same kick).

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 568 KB | 560 KB | 600 KB |
| Draw calls | 34 | 34 | 80 |
| Triangles, with shadows | 64,284 | 61,722 | 100,000 |
| Pictures in memory | 13.9 MB | 14.5 MB | 32 MB |
| With a chip: opening view | 1.85 ms | 1.93 ms (4% slower) | 10% slower |
| With a chip: run-up, flight, close-up | 1.83, 1.83, 2.06 ms | 1.92, 1.90, 2.07 ms (at most 5% slower) | 10% slower |
| Without a chip: opening view, flight, close-up | 43.5, 48.5, 55.1 ms | 42.7, 47.7, 54.2 ms (about the same) | 10% slower |

- **Light and trees:** the coaster's, with the same look of the valley. No crown reaches over the pitch or into the stand (calculated).
- **Pitch:** short blades instead of the meadow's grass, mown bands with soft edges, small differences everywhere, and thin grass in front of the goal and at the penalty spot.
- **Surfaces:** posts and dummies shine a little.
- **Farthest zoom:** 38 m instead of 160 m. Beyond the pitch the camera came down on the ground of the valley, which is a blur from so near.
- **What made room:** trees with leaves are drawn in eight groups by direction, so those out of sight cost nothing, and fewer on the hills have leaves. A pitch of fewer, wider
  triangles made the opening view about 4% faster with a chip.
- **Against the very first page,** the close-up was already 17% slower with a chip since step 3. This step adds about 1%, so it is still over the limit.
- **Not good enough yet:** the stand and its people are flat pictures, and show it from the side.

**Step 7, the skater** (**measured** 2026-12-27, in turns with the old page).

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 573 KB | 566 KB | 600 KB |
| Draw calls | 35 | 39 | 80 |
| Triangles, with shadows | 52,358 | 45,016 | 100,000 |
| Pictures in memory | 23.1 MB | 23.4 MB | 32 MB |
| With a chip: opening view, from above | 2.17, 2.15 ms | 2.36, 2.30 ms (9% and 7% slower) | 10% slower |
| Without a chip: opening view | 32.4 ms | 32.5 ms (about the same) | 10% slower |
| The scene is there: with a chip, without | 0.48, 0.80 s | 0.63, 1.09 s | None |

- **Against the very first page** it is 12% slower with a chip in the opening view, and 11% from above. That is a little over the limit. Without a chip it is 3% faster.
- **Ice:** trees, mountains and sky show in it, softly. That picture is taken once, in the first three frames. All at once, one frame had 121 draw calls. The skater's own mirror image is drawn live, as before.
- **Marks and snow:** the marks of the blades are thin and run out at their ends. The wind has blown streaks of snow over the ice.
- **Light:** a low, warm sun with blue shadows, and the colours of film.
- **Farthest zoom:** 13 m instead of 20 m. From farther away the camera stood inside a tree.
- **The blades stay simple:** real metal needs a picture of its own light, and the scene started 0.15 s later with a chip and 0.3 s without one.
- **The northern lights use the same land,** and keep their own look.
- **Not good enough yet:** the skater's clothes are smooth shapes without folds.

**Step 7, the plane** (**measured** 2026-12-27, in turns with the old page).

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 572 KB | 566 KB | 600 KB |
| Draw calls: opening view, most found on a turn around it with strokes | 39, 43 | 39, 43 | 80 |
| Triangles with shadows, in the same views | 83,358, 93,102 | 83,358, 89,170 | 100,000 |
| Pictures in memory | 20.1 MB | 19.1 MB | 32 MB |
| With a chip: opening view, from the side | 2.50, 2.50 ms | 2.39, 2.60 ms (about the same) | 10% slower |
| Without a chip: opening view | 41.5 ms | 40.9 ms (about the same) | 10% slower |

- **Against the very first page**, measured again on its own: 3% slower with a chip in the opening view, 1% faster from the side, and 3% slower without a chip. Differences this small are within the spread between runs.
- **Light:** low and pale, from under the edge of the cloud, with the colours of film. The arrows leave film out, or their blue would be nearly black.
- **Fields:** tracks of tractors and uneven growth, along one side of each field.
- **Mist:** the hills far away used to stand over the mist as flat, greenish bands. Now they fade into it.
- **The metal skin** mirrors a dark cloud above and a bright gap at the horizon.
- **Farthest zoom:** 9.5 units instead of 12. From the height of the cloud up, the cloud isn't drawn, because one saw only its torn edges. A stroke then comes from the top of the picture.
- **The trees stay the old ones.** From so high up nobody could tell, and there is little room for the bigger new ones.
- **Not good enough yet:** the fields near the plane have straight, hard edges, and no hedges as the land behind them has.

**Step 7, the wind turbine** (**measured** 2026-12-27, in turns with the old page, while no other tests ran).

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 585 KB | 588 KB | 600 KB |
| Draw calls | 35 | 36 | 80 |
| Triangles, with shadows | 78,348 | 78,140 | 100,000 |
| Pictures in memory | 19.7 MB | 20.3 MB | 32 MB |
| With a chip | 2.07 ms | 2.34 ms (**13% slower**) | 10% slower |
| Without a chip | 41.7 ms | 40.3 ms (about the same) | 10% slower |

- **Against the very first page**, whose picture was half empty sky, it is 47% slower with a chip and 43% without.
- **What the trees cost:** with our own trees instead of the free ones it is 4% slower with a chip, and the same without.
- **Light:** a low, warm sun from the side, with the colours of film. Hills, woods and houses have a dark side now, and the mist is pale instead of blue.
- **The turbine:** its blades have a round root and turn from steep to flat on their way out, as real ones do. The house of the machine and the nose are smooth.
- **Trees:** the free ones from the car's road, as the owner chose. All on the hills are pictures now, and up to 240 m away they bend in the gusts, as far as the simpler trees there did before.
- **The fields were blurry from some sides**, as the owner saw on a phone. One dot of the ground's picture was 1.3 m wide at 170 m and 2.4 m at 250 m, and
  the relief of clumps ended 126 m from the turbine. Now the dots go where fields still show, and the relief lies on all of the land (**measured** 2026-12-27: 595 KB, as many
  triangles and draw calls as before, 2.36 → 2.33 ms with a graphics chip, 40.8 → 42.3 ms without).
- **The river** began in a dark gully among trees, and the owner saw only patches of it. Now it runs from mist to mist through an open valley. With fewer trees beside it the page is lighter:
  580 KB instead of 595, 73,284 triangles instead of 78,140, 2.34 to 2.20 ms with a chip and 41.7 to 40.5 ms without (**measured**, in turns).
- **From above** a picture that stands upright is only a thin star. So up to 240 m from the turbine every tree also has its crown lying flat, which bends with it.
- **Lit windows** leave the colours of film out. Those bleached their yellow, which the key explains.
- **Not good enough yet:** from straight above, the edges of the crowns are ragged. The trees in the mist still stand still.

## Rock, snow and metal

*Built 2026-12-28.*

**The skater's mountains** (**measured** 2026-12-28, in turns with the old page). The download is counted a little more strictly here than in the tables above, so compare only within this one.

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 588 KB | 566 KB | 600 KB |
| Draw calls: normal, most at the start | 38, 71 | 40, 61 | 80 |
| Triangles with shadows: normal, most at the start | 46,916, 94,850 | 52,608, 85,270 | 100,000 |
| Pictures in memory | 24.6 MB | 27.4 MB | 32 MB |
| With a chip: opening view | 2.18 ms | 2.34 ms (7% slower) | 10% slower |
| With a chip: from behind | 1.95 ms | 2.18 ms (**12% slower, over the limit**) | 10% slower |
| Without a chip: opening view, from behind | 34.7, 34.4 ms | 36.0, 34.2 ms (4% slower, the same) | 10% slower |
| The scene is there: with a chip | 0.21 s | 0.29 s | None |

- **Rock:** layers of broken rock with ledges, cracks and their own relief, and an uneven outline against the sky. Before, it was a dark blur on smooth cones.
- **Snow:** it lies on ledges and flatter ground. Its relief is drifts and fine grain, where it used to look like fur in the shade.
- **What made room:** the picture of the land holds only snow, and the far sides of the hills are no longer drawn.
- **Against the very first page** the opening view was already 12% slower with a chip. This adds 7%, so it is about 20% now (calculated), over the limit of 10%.
- **Over the limit:** the view from behind is 12% slower with a chip, 0.2 ms for each picture. The readings with a chip are medians of 18 old and 12 new ones, and single sets of
  six put the opening view between 4% and 10%. The owner chooses whether to keep it.
- **Not good enough yet:** the mirrored land in the ice is still coarse, and the bank at the shore is a plain step of snow.

**The mountains under the northern lights** (**measured** 2026-12-28, in turns with the old page). They are the same mountains, so they got the same rock and snow.

| | Before | Now | Limit |
| --- | --- | --- | --- |
| Download, with the way down to the ground | 654 KB | 626 KB | 600 KB for the page |
| Draw calls | 16 | 18 | 80 |
| Triangles | 33,486 | 35,723 | 100,000 |
| Pictures in memory, all three views | 31.9 MB | 31.9 MB | 32 MB |
| With a chip: opening view, turned around | 4.36, 1.59 ms | 4.46, 1.58 ms (2% slower, the same) | 10% slower |
| Without a chip: opening view | 38.1 ms | 38.1 ms (the same) | 10% slower |
| Longest stop on the way down, slowed 4 times: pressed at once, after a wait | 0.24, 0.18 s | 0.27, 0.17 s | None |

The rock and the snow are worked out in small pieces while the learner is still in space. Made at once, they stopped the picture for 0.60 s. Who comes down before they are ready sees the hills a moment later.

**The station's metal:** from its usual distance it already looked right. Close up, the wheels looked like plastic. Now they and their frames shine like steel. It costs nothing that can be
measured (17.2 ms before, 17.3 ms now without a chip), and no download.

**Not checked:** a real phone, a real Chromebook, and whether the rock shimmers while the camera turns.

## The glow

*Built 2026-12-27.* Soft light around the electric car's lamps and around the plane's lightning. The other lamps found in the code of the real scenes have one, or a drawn beam. Lit windows have none.

- **The car:** a small glow along the line of light in front, and a red one along the strip behind while it brakes. It shows only from where the lamp can be seen.
- **The lightning:** it had a glow, but as single spots, and in the view from the side there was none. Now it is even along the whole stroke, in both views, and it
  fades with the flash.
- **Without redrawing the screen:** each glow is one draw of soft dots.

**Measured** in turns with the old page, at the moment the glow shows:

| | With a chip | Without a chip | Download | Draw calls, opening view |
| --- | --- | --- | --- | --- |
| Braking car, from behind | 3% slower | 9% slower (41.6 to 45.5 ms; 2 to 10% in single rounds) | 592 KB (591) | 68 (67) |
| Plane during a stroke | the same | about the same (two rounds) | 567 KB (567) | 39 (39) |

## The car of the future

*Built 2026-12-27.* The owner wanted the car's structure to look futuristic, after a picture, and to keep its hollow spots. The design is our own.

- **Body:** one smooth skin with a crest over each wheel, a dome of dark glass, one long clear panel in each side, and hardly any gaps. No mirrors or handles.
- **Wheels:** closed discs with five dark slots, so that one sees them turn. At speed the slots melt into a ring.
- **Light:** one white line round the front, one red line behind, and a thin white one along each side. The picture had teal and yellow lines. Here those colours mean something else. The first lines were flat, and the owner saw them as paper glued on. Now each is a round bar in a channel that is pressed into the body.
- **Glass:** only the side toward the viewer is drawn. With both, the far glass lay over or under the near one, and hard edges showed in the roof.
- **Not like the picture:** the car is taller, because the driver, four seats and the springs have to fit.

| **Measured**, in turns with the old page | Before | Now | Limit |
| --- | --- | --- | --- |
| Download | 592 KB | 594 KB | 600 KB |
| Draw calls | 68 | 68 | 80 |
| Triangles, with shadows | 81,594 | 84,196 | 100,000 |
| With a chip | 2.43 ms | 2.41 ms | 10% slower |
| Without a chip | 32.8 ms | 32.3 ms | 10% slower |
| From the front, with a chip | 2.47 ms | 2.51 ms | 10% slower |
| From the front, without | 35.3 ms | 35.4 ms | 10% slower |

The times are from before the round lamps. In turns with that page, the new one takes 2.43 to 2.48 ms with a chip, and 32.3 to 32.4 ms without (**measured**, opening view).

## How each item is checked

Every item is looked at in the running scene, from the same places as the pictures from before. What moves is compared as a film. Then all checks run, and
the numbers above are measured again, in turns with the old page.

| Item | It is done when |
| --- | --- |
| Motor | It can be seen turning in every view at 20 and at 150 km/h, also on a phone, and the page says how much slower it is drawn |
| Front wheels | Visible parts lead from the battery to each wheel, from low down and from close by, and nothing else floats |
| Plane's shape | No gap at the closest zoom from six sides. The outline is still the solver's |
| Lightning | About a third faster. The same seed gives the same lightning as before. The label fits at every moment, and a test checks it |
| Net | More of the goal changes in the opening view than before, counted in pixels. No string gets more than a little longer |
| The look of the car | One picture and one row of numbers after each part |
| Kick | At the moment the flight starts, the foot is at the ball, for every setting. A test checks it |
| Goal camera | Escape, its button, a view or taking hold of the scene ends it. It never comes when motion is off |
| Turbine | With no gusts the solver gives today's exact answer. The land has no visible edge from any side |
| Station | No part ends in the air, from six sides |
| Earth | City lights only on the night side, in every lab that shows Earth |

**The Chromebook** needs a real one. The owner gets a list of what to open and what to look for, and it isn't done without a result.
