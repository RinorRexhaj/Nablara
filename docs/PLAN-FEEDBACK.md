# Plan: the owner's feedback on 21 labs, and 22 labs to archive

**Status: decided. On 2026-12-29 the owner answered "Yes to all" to the eight questions in Part F.** Groups 0 to 5 are built and merged into `main`, also the second round for
`bluesky`, with waves on the shore. A second round for `phases`, whose first view follows the Moon, is described there. Group 6 is built too, and the owner has accepted it. Of the other groups nothing is built. Looked at on 2026-12-29: both parts of all 21 labs, from four sides, at the closest and
the farthest zoom, and part 2 at the size of a phone.

Numbers are marked **measured**, **sourced**, **worked out** or **proposed**.

## Summary

**What you get:** 22 labs rest and 33 stay. The 21 labs you wrote about get real places, better models and more things to drag. The physics stays live and right.

**The order:** 12 groups. After each one we stop, and you judge it.

| Group | What | Labs |
| --- | --- | --- |
| 0 | Archive | the 22 |
| 1 | Quick wins | `phases` (the shadow), `orbit`, the speed of `galaxies` and `boom` |
| 2 | The open sea, as a trial | `sailing` |
| 3 | The sea again | `ship`, `bluesky` with the real Sun |
| 4 | The real Moon | `phases`, `tides` |
| 5 | The deep sky | `blackhole`, `galaxies` |
| 6 | Sound | `boom`, `siren` |
| 7 | At home | `wifi`, `fridge` |
| 8 | Models that move | `billiards`, `engine` |
| 9 | Things on a table | `gas`, `glasses`, `doubleslit` |
| 10 | Places | `wing`, `seasons` |
| 11 | Round the Earth | `fibre`, `gps` |

**What it costs:**

- **Page size:** the real-world pages of these labs are 289 to 466 KB today (**measured**). They become 370 to 550 KB (**proposed**). The limit is 600 KB.
- **Speed: the 10% rule can't hold here.** These scenes are nearly empty today, so every real place is slower. The drone's plain field alone was about 3 times
  slower without a graphics chip (**measured**), and you accepted it. Decided instead, for these 21 labs only: no page is slower than the roller coaster, with and without a graphics chip. Without one it is the slowest page you kept (**measured**). This was question 1.
- **Downloads:** five files, about 36 MB in all, only for making our own files. Visitors never load them. The list is under "Downloads, approved on 2026-12-29".
- **Your time:** 12 stops, each with one to four labs.

**Eight questions** stood at the end, each with a pick. You said "Yes to all".

## What we found while looking

These faults aren't in the notes, or the notes had them differently.

- **`wifi`:** the router is outside the picture when the page opens. You see its glow at the left edge, not the router itself. The same on a phone.
- **`phases`:** the shadow isn't the only thing in the way. Seen from the side of the sun, Earth, the Moon and the round picture stand in a line, so a fixed place for the picture can't be right from everywhere. (An earlier version said that the Moon's orbit reaches x = 1.30. That is where the shadow ends. The orbit reaches 0.55.)
- **`wing`:** there is no landscape today, only a grey plane with lights. The arrows for lift and weight are mostly hidden inside the plane.
- **`siren`:** from behind, the houses hide the whole street, and their backs are blank.
- **`doubleslit`:** from behind, the screen is a dark plate, and the hits can't be seen.
- **`gas`:** two of the four sides show only a wall. The words "Outer wall" are cut off at the right edge. Its page draws 76,760 triangles already, nearly all of them in the molecules (**measured**).
- **`tides`:** the height numbers show through the cliff from behind.
- **`billiards`:** the table has no legs and hangs in the dark. The balls are drawn 1.15 times too large.
- **`galaxies`, `sailing`, `billiards`, `boom`, `fibre`:** the closest zoom ends in an empty place, because the camera goes to the middle and not to the thing that matters.
- **`blackhole`:** at the closest zoom the edge of the dark area is jagged.
- **`seasons`:** the page opens at midnight, so the first look is dark.
- **`engine`:** on a phone, the words over the cylinders lie behind the numbers.
- **"The idea":** in `doubleslit` there is no lamp at all; the waves start from nowhere. Its screen is black from behind. In `ship` one of the two arrows is hidden behind the block from one side. In `billiards`,
  `ship` and `gps` the closest zoom misses the thing that matters.
- **The old Moon** (`moon-face.ts`) was used by `phases` only. The brief said that the eclipse lab uses it too. The real Moon has replaced it.

## Part A: archive 22 labs

"For now" means that they come back. So nothing is deleted.

**Built on 2026-12-29**, and merged into `main`. Four things in the plan were not quite right, and are corrected in the table:

- There are no links from one lab to the next. After the last goal a lab leads to all labs, so nothing had to change there.
- "33 labs" isn't written into a test. It works the number out from the list, or bringing a lab back would take more than one line.
- `stills.ts`, which takes the pictures, also read the full list. It now follows the switch, too.
- The README's first lines asked the question of the singer's lab. A search for numbers doesn't find that.

| | What | How | It is done when |
| --- | --- | --- | --- |
| A1 | One place that says what rests | A list `ARCHIVED` beside `CATEGORIES` in `catalogue.ts`: `cat`, `balloon`, `wineglass`, `rainbow`, `microwave`, `orbital`, `reactor`, `diamond`, `snowflake`, `battery`, `fireworks`, `eclipse`, `slingshot`, `threebody`, `exoplanet`, `quake`, `hurricane`, `tsunami`, `artery`, `dizzy`, `mri`, `ct` | Taking one name out brings that lab back everywhere. A test does this with one lab |
| A2 | The site doesn't show them | Cards, menu and search read the short list. No lab page is built | A test finds no card and no link to any of the 22, and counts the labs: 33 today |
| A3 | Three subjects are empty | "Atoms and chemistry", "Earth and weather" and "The body" disappear by themselves. Seven stay: Electricity, Motion, Flight, Light, Waves, Heat, Space | Checked in the sidebar, on the page of labs and on a phone. No gap in the layout |
| A4 | Old links | `/labs/rainbow/` and its `/real-world/` show one short page: "This lab is resting. It may come back." With a button to all labs. Search engines are told to leave it out | All 44 old addresses answer with it, without JavaScript too |
| A5 | Nothing rots | Code, solvers and their tests stay. The unit tests run over all 55 labs. A switch, `NABLARA_ARCHIVED=1`, builds the site with all of them | `pnpm check` tests the 22 solvers and texts. The browser tests with the switch pass before the merge, and then by hand before each release |
| A6 | Tests that open an archived lab | `labs.spec.ts` uses rainbow, slingshot, "Earth and weather", "The body" and the search words "Jupiter" and "moon". Each moves to a lab that stays, and checks the same thing. `every-lab.spec.ts` follows the site's list. `icon.spec.ts` and `tools/search.test.ts` keep all 55 | As many checks as before |
| A7 | Texts that count | "55", "54" and "50 labs" and "ten subjects" in `CLAUDE.md`, `README.md`, `ARCHITECTURE.md`, `DESIGN.md`, `LABS.md`, `PRODUCT.md`, `ROADMAP.md` | A search for the old numbers finds only history, such as measurements with their date |
| A8 | The decisions | A new row under "Owner decided", with the date and your words. The old row about labs 3 and 4 stays as it is | The new row names the old one |

**Shared code:** `airliner.ts`, `boat.ts`, `cut-water.ts`, `bonds.ts`, `patient.ts`, `rays.ts` and `turn-arrow.ts` are used by archived labs only. They stay where they are. Pages of other labs don't load them.

**Cost:** the browser tests get shorter. The archived scenes are no longer looked at by a browser on every change. That is the risk, and A5 is the answer to it.

## Part B: the shared pieces

### 1. The open sea

**Labs:** `sailing` (trial), `ship`, `bluesky`, `phases`, `tides`.

- One module, `@nablara/scene/sea`. Settings: the waves, how rough, wind direction, Sun, sky, gusts.
- **An eighth shader, against the first version of this plan.** The owner wrote later: "the water in the lakes and rivers in the other labs is not good enough to
  be the open sea", and asked for water as real as we can make it. The old `Water` was tried beside two new ones and lost clearly. The owner decided on 2026-12-30 that the eighth shader stays.
- The corners of the water lie in even rows on the screen, up to the horizon. So the sea has no edge, and no corner is wasted. What the corners can't carry far away, a picture of
  ripples carries, and what is smaller than a dot on the screen makes the water rough.
- **Two kinds of waves.** The labs run at very different speeds, from standing still to six hours a second. Waves on that clock would be frantic or frozen.
  - *From the solver:* in `ship` the long wave (the setting `swell`), and in `tides` the level of the water. The drawn water agrees with the solver.
  - *Only drawn:* everywhere else, on a calm clock of their own. They stop with Pause and with reduced motion. The page says that they are only drawn.
- **Cost:** 25,200 triangles and 1 draw call (**worked out**), about 0.4 MB of pictures.
- **It is done when** it has no edge from any side or height, no pattern that visibly repeats, and the horizon is straight at the farthest zoom.

#### How others make the sea, and what we take

Read on 2026-12-29 and 30. We copied no code. "Our pick" is what the sea on the branch does.

| Technique | Where | Licence of its code | What it gives | What it costs | Our pick |
| --- | --- | --- | --- | --- | --- |
| Waves from a measured spectrum | [Stewart, chapter 16.4](https://geo.libretexts.org/Bookshelves/Oceanography/Introduction_to_Physical_Oceanography_(Stewart)/16:_Ocean_Waves/16.4:_Ocean-Wave_Spectra) | Formulas only | The right mix of long and short waves for the wind | Nothing | **Yes**: the North Sea's, 1973 |
| Fourier sum of many waves | [Tessendorf](https://jtessen.people.clemson.edu/reports/papers_files/coursenotes2004.pdf), [fft-ocean](https://github.com/jbouny/fft-ocean), [fftWater](https://github.com/iamyoukou/fftWater) | Notes: none given. The two others: MIT | The richest surface | 3.5 to 3.9 ms of our own work a frame on a fast computer (**measured**), far more on a Chromebook | No. It was trial C |
| A few large waves that move corners, small ones in a picture | [GPU Gems, chapter 1](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) | None seen on the page | Nearly the same look | Under 0.3 ms of our own work (**measured**) | **Yes**, 20 waves and three layers of ripples |
| Sharp crests: water also moves to and fro (Gerstner) | The same | The same | Pointed crests, flat troughs | Little | **Yes** |
| Mirror that grows toward the horizon (Fresnel), and small waves that become roughness far away | [Bruneton and others, 2010](https://evasion.inrialpes.fr/Publications/2010/BNH10). We could read [slides about it](https://cgg.mff.cuni.cz/%7Ejaroslav/teaching/2012-npgr031/prezentace/Realtime%20Realistic%20Ocean%20Lighting.pdf), not the paper | No code offered | No flicker, and a sea that is darker than the sky at the horizon | Little | **Yes**, with a formula of our own for the slopes one sees |
| The Sun's glitter from how steep the sea is | [Cox and Munk, 1954](https://data-ww3.ifremer.fr/BIB/Cox_Munk_JOSA1954.pdf), formula in [Mobley, 2015](https://misclab.umeoce.maine.edu/ftp/classes/OO2015/Readings/Mobley_PolarizedRefl_AO2015_corrected.pdf) | Formulas only | A broad path of light far away, sparks close by. Gusts turn darker by themselves | Little | **Yes** |
| Light through crests | [fftWater](https://github.com/iamyoukou/fftWater) describes one way | MIT | Greener crests against the Sun | Nothing | **Yes**, a simple rule of our own |
| Whitecaps | [Monahan's rule](https://acp.copernicus.org/articles/16/13725/2016/acp-16-13725-2016.pdf) | Formulas only | At 6 m/s only about 0.2% of the sea is white (**worked out**) | Nothing | **Yes**, and few |
| Horizon | Our photos below | | A crisp line, never lost in haze | Nothing | **Yes** |

**The real sea we compare with:** [force 3](https://commons.wikimedia.org/wiki/File:Beaufort_scale_3.jpg) and [force 4](https://commons.wikimedia.org/wiki/File:Beaufort_scale_4.jpg), photos by the US weather service with the wind
written under them. A sailing boat [against the horizon](https://unsplash.com/photos/white-sailboat-on-body-of-water-a36uvmOSjo4), [from the side](https://unsplash.com/photos/a-white-sailboat-floating-on-top-of-a-body-of-water-tT9oVxaNR8E) and
[from above, with its wake](https://unsplash.com/photos/aerial-photograph-of-white-sailboat-on-calm-body-of-water-A-KUsvLSFhg). [A video of small waves](https://commons.wikimedia.org/wiki/File:Sea_Arran1.ogv).

**The three trials**, water alone at 1440 × 900 and pixel ratio 1.5, in milliseconds a frame (**measured** 2026-12-29 on a fast Windows desktop, seen from the air):

| Trial | Without a graphics chip | With one | What it looked like |
| --- | --- | --- | --- |
| A: the old `Water` without hills | 60 | 2.3 | Like dented plastic. Its horizon is lost in the haze |
| B: 20 waves and three layers of ripples | 124 at first, **66** after work on it | 3.4 at first | Like a photo |
| C: Fourier sum, 128 × 128 waves | 137 at first, not worked on | 8.4 | A little richer far away than B at first. B then got that too |

### 2. The Sun and the Moon

**Labs:** `bluesky` and `phases` (both), `tides` (Moon), `seasons` (Sun). Trials: the Sun in `bluesky`, the Moon in `phases`.

- **The Moon** is a ball with real seas and craters. Our script paints a colour picture and a relief picture from NASA's maps, 104 KB together (**measured**). A pale version is for "The idea".
- **The Sun** is a disc that is slightly darker at its edge, with a soft glow. Near the horizon it takes its colour from the solver. No picture is needed.
- **Size:** both are half a degree wide in the real sky. That is about 10 dots on the screen, so nobody would see the Moon's shape. So it is drawn 12 times as wide in `phases` and 8 times in `tides`, and both pages say so. In `bluesky` the Sun gets its true size, and the glow makes it easy to find.
- **It is done when** the seas of the Moon lie where they do in NASA's picture, and the lit side points to the Sun at every age.

### 3. The deep sky

**Labs:** `blackhole` (trial), `galaxies`. Not `orbit` and `gps`: their plain stars are right, and they have little room.

- **It isn't one picture.** NASA's star map shows the sky from Earth. That would be wrong inside the galaxy M87, and wrong between two galaxies. So we don't download it.
**Changed later on 2026-12-30:** the owner wanted the plain stars back in `blackhole`, and a sharper sky in `galaxies`. That one is now a sheet of 64 painted galaxies, 36 KB, set into the sky one by one. What follows was the first plan.

- `blackhole` stands in the middle of M87: the smooth yellowish light of its old stars, many star clusters as small round spots, and a few galaxies of the Virgo cluster.
- `galaxies` stands between galaxies: nearly black, with small faint far galaxies of different shapes, some in groups.
- A script paints both. The pictures in the table below were only looked at. One picture for each: 28 KB and 32 KB (**measured**).
- **No new shader.** The hole's own shader looks into this picture. The even light of M87 and its small clusters are worked out in the shader, because a picture would blur where the hole magnifies it.

### 4. Sound

**Labs:** `boom` (asked for, both parts), `siren` (offered as an extra: question 6).

- Made live in the browser from the solver's numbers, not a recording. No new dependency.
- Off until the learner presses a real button, "Sound". A limit on the volume. It stops with Pause and when the page is left.
- Everything that is heard can also be seen or read, so the lab works without it.
- Sound follows the time on the screen. Where the time runs faster or slower, the page says what that does to the sound.

### 5. Dragging

**Labs:** `phases` (trial), `bluesky`, `wifi`, `billiards`.

- `handles.ts` has it already. Each drag keeps its slider and the keyboard, works with a finger, and never turns the camera at the same time.
- New: a handle that sets two values at once, for the cue. `billiards` is the trial for that one.

### 6. The airliner

**Lab:** `wing`. The plane of the lightning lab has two engines. The numbers in `wing` are those of a jet with four: 525 m² of wing and a push of 105 tonnes. So the shape of
`plane/jet.ts` gets settings for length, wing and number of engines, and `wing` uses it with four. The lightning lab must look exactly as before.

## Part C: the labs

Each lab starts with its speed being **measured**, before anything changes. It wasn't measured for this plan. In the budgets, "today" is **measured** for the real-world part,
and "then" is **proposed**. "Pictures" are those in memory. "Triangles" today leave out points and lines.
For comparison: the roller coaster has 586 KB, 49 calls, 84,682 triangles and 29.4 MB. The drone has 381 KB, 45 calls, 22,288 triangles and 17.1 MB (**measured**).

**For every lab,** it is done only when it also holds up from every side, at the closest zoom, on a phone, with the keyboard, with a finger and with reduced motion. Both goals can still be reached.

### `sailing`: the boat to the buoy

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | It sails on a lake with trees round it | The open sea. All words about a lake change, also the one for leaving it | No land from any side. No text says "lake" |
| 2 | The wind is even, and drawn as straight dashes | Mild gusts that the solver knows, like those of the wind turbine: a quarter stronger or weaker at most, the same each time. They are seen as dark patches that move over the water. Thin soft lines show the direction (question 4) | With no gusts the solver gives exactly today's answer. The average wind is the same. Both goals are reached with the old moves, or their limit is worked out again |
| 3 | The boat is very plain, and its sail is dark on dark water | A model of our own: a small boat with one mast, a white main sail and a front sail, ropes, a rudder. Code draws the sails, because their angle is a setting | You recognise the angle of the sail in the opening view and on a phone |
| 4 | Boat and buoy are too large: the boat about five times, not ten as the old page said | They stay large, or you wouldn't see them. The waves have their real size, which fits the drawn boat. The page says both | The waves are at most a third as high as the side of the drawn boat |
| 5 | The closest zoom shows only water | The camera goes along with the boat | At the closest zoom the boat fills the picture |
| 6 | The zigzag must stay readable | The path keeps its white edge | It stands out from the dark patches |

**Budget:** 304 KB → 420 KB; 13 → 30 calls; 6,294 → 50,000 triangles; 12 MB of pictures.

**Built on 2026-12-30**, and merged into `main`. All six rows hold. **Measured:** 420 KB, 27 calls, 41,797 triangles with shadows, 9 MB of pictures. Time for a frame at 1440 × 900 and pixel ratio 1.5, on a fast Windows desktop:

| | Before | Now | Roller coaster |
| --- | --- | --- | --- |
| Without a graphics chip, opening view | 16.7 ms | 81 ms | 99 ms |
| Without one, closest zoom | | 86 ms | |
| With an Intel graphics chip, opening view | 2.0 ms | 3.7 ms | 4.2 ms |
| With one, closest zoom | | 4.3 ms | |

**Changed on 2026-12-30 after the owner's look:** the run goes on after the buoy, whose lamp lights up, and also far out at sea. The Sun stands 15° high in the sky. Now it has 424 KB, 30 calls and 42,503 triangles, and takes 62 ms
without a chip (closest 75) and 3.9 to 5.3 ms with one (closest 4.3), next to 95 and 4.2 to 5.1 ms for the roller coaster (**measured**).

At the closest zoom with a chip it is level with the roller coaster, within what the numbers jump about. In every other view it is faster.

**Not measured:** a real Chromebook.

### `ship`: the steel ship

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | It floats on a square of flat sea at night | The open sea by day. The solver's waves come from the side | The water at the hull is as high as in the solver, at every wave height. A test compares them |
| 2 | It is a slice, not a ship | A whole ship: bow, stern, bridge, funnel, rails. A model of our own, 400 m long and 61 m wide, as the solver has it | You recognise a container ship from every side |
| 3 | You must see the load | The near side of the hull and the decks are clear like glass. A line marks the outside. Code draws the containers | Heavy ones, light ones and the lean are seen from both sides, also at the farthest zoom |
| 4 | The two arrows lie on top of each other | Weight on one side of the cut, the push of the water on the other. When the ship leans, one sees that they no longer line up | Both can be seen at every lean |
| 5 | A clear hull may look weak | Only the hull near you is clear. From behind it is the other side | It never flickers while turning |

**Budget:** 311 KB → 440 KB; 10 → 35 calls; 4,564 → 75,000 triangles; 12 MB of pictures.

**Built on 2026-12-30**, and merged into `main`. All five rows hold. Where the plan was wrong or open:

- **The old drawing was out of step with its solver.** The solver only knew how steep its wave is, and the water was drawn a quarter of a wave away from that. Now the solver
  says how high the water is too. Its numbers for the ship are the same as before, step for step.
- **How the two kinds of waves go together:** the small ones are always the same, those of a wind of 6 m/s, and shorter than the ship is wide. So they never look like the wave that tips it. The
  solver's wave goes up and down only, and is drawn exactly as high as it is.
- **Code draws the hull, not Blender.** The hull, its glass side, the water kept out of the hold and the tests all have to follow the same curve.
- A drawn box stands for about five containers. 20,000 single ones would be too many triangles.

**Changed on 2026-12-30 after the owner's look:** the Sun stands 15° high in the sky, behind the viewer at first, with the light of a late afternoon. "Cut open" shows a little more, so that the word "Weight" stays clear of the key
in every wave.

**Measured:** 406 KB, 35 calls, about 60,600 triangles with shadows, 8 MB of pictures. The times are under `bluesky`.

### `bluesky`: the sunset

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The world is inside a dome with a visible edge | The sky goes all round the camera, and the sea reaches to the horizon. A piece of beach carries a palm | No edge at the farthest zoom |
| 2 | The Sun is a white ball, far too large | The shared Sun, at its true size, with a glow | It turns orange and red as the solver says |
| 3 | The Sun can only be moved with a slider | Drag it anywhere in the sky. Two sliders do the same | The Sun follows a finger on a phone, and the camera stands still |
| 4 | The colours must stay right | They come from this lab's own solver, now with ozone and repeated scattering. The sea mirrors the same colours | Blue overhead with a low Sun, warm only near the horizon, and checked against a published calculation |
| 5 | "No air" and "four times the air" | Both still work, also in the mirror of the sea. Without air the sky is black with stars. Then the page adds: without air the sea would boil and freeze, and it is only drawn | Looked at in all three |
| 6 | "From above" makes no sense without a dome | A new second view: "Look at the Sun" | Both views are named by what they show |

**Budget:** 317 KB → 400 KB; 8 → 25 calls; 10,786 → 45,000 triangles; 12 MB of pictures.

**Built on 2026-12-30**, and merged into `main`. All six rows hold. Where the plan was wrong or open:

- The plan said that the sea would "boil away" without air. Water without air boils and freezes, so the page says that.
- The lab opens with the Sun at 12°, not at 55°. Higher up it is outside the picture or near the words, and nobody would find that it can be taken.
- The beach is a small bank of sand with water on every side. So it has no edge that one could see, and the Sun can set over water from every side.

**Changed on 2026-12-30 after the owner's look:**

- **The sky counts ozone and all rounds of scattering.** Before, it was olive brown overhead at sunset. Now it is blue there, and warm only near the horizon. Nothing is tinted. With four times the air there is four times the ozone too,
  so with the Sun at 5° even that sky is blue overhead.
- The Sun can be dragged sideways as well, a slider "Direction" does the same, and a palm with coconuts stands where the person stood.
- Waves break on the shore, and their foam runs up the sand and back. Before, the water just ended at the sand. The Sun's glow no longer shines through what stands before it, also in `ship` and `sailing`.

**Measured:** 481 KB, 10 calls, 67,114 triangles with shadows, 9 MB of pictures. That is 81 KB and 22,000 triangles over the budget, because of the palm, whose leaflets are real shapes, and the surf, and well
inside the limits of a page.

Time for a frame of both labs at 1440 × 900 and pixel ratio 1.5, on a fast Windows desktop (**measured**, medians; they jump by 10 to 20%):

| | `ship` before | `ship` now | `bluesky` before | `bluesky` now | Roller coaster |
| --- | --- | --- | --- | --- | --- |
| Without a graphics chip, opening view | 18.5 ms | 63 ms | 14.6 ms | 73 ms | 95 to 107 ms |
| Without one, closest zoom | | 87 ms | | 66 to 82 ms | 95 ms and more |
| With an Intel graphics chip, opening view | 2.3 ms | 3.9 to 4.9 ms | 2.4 ms | 3.1 ms | 4.5 to 5.0 ms |
| With one, closest zoom | | 6.1 to 6.7 ms | 2.2 ms | 2.9 ms | 4.8 to 5.7 ms |

With a chip, `ship` is level with the roller coaster in the opening view: 3.9 to 4.9 ms against 4.5 to 5.0. **Close up it is slower:** 6.1 to 6.7 ms against 4.8 to 5.7, measured in turns three times. It was as slow before the last changes (6.1 to 7.7).
Without a chip it is a third faster in the opening view, and 8% faster close up.
For each move of the Sun, the solver takes about 2 ms, as before, and about 5 ms once after a change of the air (**measured**).

**Beside real photos:** the [Emma Maersk](https://commons.wikimedia.org/wiki/File:2023_Emma_Maersk_-_IMO_9321483_-_by_2eight_-_9SC4259.jpg) has rust, stains and a rougher load. Ours is as clean as a model, on purpose
in part, because the colours of the load mean something. A [sunset at sea](https://commons.wikimedia.org/wiki/File:Sunset_2007-1.jpg) has clouds lit from below and deeper reds. Ours is clear, because the lab counts no clouds and no dust.

**Not measured:** a real Chromebook.

### `phases`: the shapes of the Moon

Part 1, "The idea":

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | Earth's shadow falls on the "From Earth" picture | The picture always stands to the right of Earth, as seen from wherever one looks, and it is drawn on top. **Built this way** instead of at a fixed x = 2.6, because the shadow would cross that when the scene is turned. The shadow keeps its length, because it must reach the full moon | Shadow, Moon and picture never touch, at every age of the Moon and in both views. A test works it out |
| 2 | Perhaps only the night half can be turned | **We advise against it.** The new moon and all crescents are on the day side. Without them most of the answer is gone. Instead you drag it all the way round, and the half of the orbit on the night side is marked and named (question 3) | One sees at once where the full moon and the new moon stand |
| 3 | The Moon can't be dragged | Drag it along its orbit. The slider and "Days since new moon" follow | Works with a finger, and the camera stands still |
| 4 | The Moon is a plain ball | The pale version of the real Moon, on the ball and in the round picture | The same side always faces Earth |

Part 2, "In the real world":

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 5 | A dark island with a house and cones | A beach by the open sea, by day and by night. The house goes, and later the person went too. The Moon lights a path on the water | Finished on every side |
| 6 | The Sun and the Moon are simple balls | The shared Sun and Moon | From Europe, Kenya and Australia the Moon is turned as it really is |
| 7 | They must be found quickly | The page opens on an evening with the Moon in the sky, not at noon without one | The first picture shows the Moon |

**Budget, part 2:** 315 KB → 500 KB; 7 → 35 calls; 7,376 → 60,000 triangles; 20 MB of pictures. **Part 1:** 334 KB → 420 KB.

**Built on 2026-12-30** and merged. All rows hold. Where the plan was wrong or open:

- **Part 1 can't stay under 420 KB.** Both parts of a lab load together, so the first one always carries the files of the second too. The limit of 600 KB for a page holds.
- **"From above" makes no sense where one stands on a beach.** The views are "On the beach" and "Moon", as in `bluesky`. The second one follows the Moon across the sky.
- **The first view now follows the Moon too** (second round, 2026-12-30). At first it always looked the same way. So the Moon left the picture after three seconds, and in Australia it never came in. Now one turns along
  with it from where it rises to where it sets, and waits in the east while it is down. (Since 2027-01-02 it first shows the Sun as it rises or sets.) With less motion that goes in steps. The clock runs half as fast, 30 minutes a second. One stands in one place and looks around, so this view has no zoom any more.
- The night is drawn far brighter than it is, or one would see nothing. The page says so.

**Measured,** at 1440 × 900 and pixel ratio 1.5, on a fast Windows desktop. Part 1: 485 KB, 14 calls, 23,714 triangles, 22 MB of pictures. Part 2: 477 KB, 12 calls, at most 58,342 triangles, 19 MB. The times are under `tides`.

### `tides`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The Moon in "The idea" is a plain dark ball | The pale real Moon | It is recognised as the Moon |
| 2 | In the real world there is no Moon | The real Moon stands over the open sea. **It doesn't cross the sky:** at six hours a second it would race past every four seconds, and day and night would flash. So the sky stays at dusk, and only the Moon's shape follows the days, slowly. The page says so, and also that high water here does not come when the Moon is highest | With "Moon and Sun" the largest tides come at new and full moon, as in the solver. With "Only the Moon" the Moon keeps its shape. Nothing flashes |
| 3 | The bay is made of blocks | Red-brown cliffs, a muddy ground, a few firs, and rocks that stand alone, as at the Bay of Fundy | One recognises low and high water without the numbers |
| 4 | The bay ends in the dark | The mouth opens into the shared sea | No edge toward the open sea |
| 5 | The height must stay visible | The bay stays cut open in front. Code draws the cut and the water, because the length is a slider | The water's level agrees with the solver at 100, 270 and 450 km |
| 6 | Height numbers show through the cliff | They hide when they are behind it | Looked at from eight sides |

**Budget:** 319 KB → 530 KB; 13 → 40 calls; 6,756 → 70,000 triangles; 20 MB of pictures. **Part 1:** 333 KB → 420 KB, for the Moon.

**Built on 2026-12-30** and merged. All six rows hold. Where the plan was wrong or open:

- **The waves of `bluesky` don't break here.** They follow a map of how deep the water is, and here the depth changes by metres every second. So a line of foam rides up and down the cliffs, the rocks and the outer coast with the tide, and laps to and fro a little.
- **The bay is part of the shared sea,** as a setting (`bay`). There is no ninth shader, and without the setting the shader of the other seas is the same, letter for letter (**measured**).
- **The bay lies behind a narrow land,** with the open sea on its far side. So the Moon stands over the open sea at every length of the bay.
- The end of the bay is shallow, only six metres deep, so the boat lies on the mud at the lowest water. For the solver it is 75 metres deep everywhere, and the page says so.
- The Moon stands low, 3.3° high, and the picture lies a little lower than at first. Before that, the numbers covered half of it on a phone.
- When the Sun is switched on again, the Moon gets its right shape within a second or so, and doesn't jump.

**Second round, 2027-01-02,** after a review of all labs from the feedback:

- A green valley stands in front of the cut, and the haze over the sea has the colour of the sky behind it. Before, the land there was bare and brown.
- Leafy trees instead of the firs, new rocks and a fishing boat. The Moon's road is silver, and weaker the less of the Moon is lit.
- The Moon in part 1 can be dragged. The curve shows eight days instead of sixteen.
- Part 2 now has 542 KB, 24 calls and at most 97,558 triangles, in the longest bay (**measured**). The table below was measured before that.
- Time for a frame (**measured**, medians of three, part 2, before and now, and the roller coaster now): opening view with a graphics chip 3.5, 4.0 and 6.2 ms, without one 29, 37 and 54 ms. Closest zoom with a chip 1.8, 2.0 and 2.8 ms, without one 43 and 57 ms (median of two, only now).
- The curve keeps its scale of 12 metres up and down, because the water rises that far at 300 km. So at 100 km it is almost flat.

**The largest tides:** at about 300 km the water rises 11.7 metres at the end, on day 31. A test keeps the land above every tide, at every length of the bay. The camera stays above the land, and behind the bay it stands higher, so that one looks down into it.

**Measured:** part 1 has 433 KB, 31 calls, 23,020 triangles and 17 MB of pictures. Part 2 has 450 KB, 19 calls, at most 58,480 triangles and 15 MB.

Time for a frame of both labs at 1440 × 900 and pixel ratio 1.5, on a fast Windows desktop (**measured**, medians; each page in a browser of its own, because a page that comes second in the same browser is up to half slower):

| | `phases` before | `phases` now | `tides` before | `tides` now | Roller coaster |
| --- | --- | --- | --- | --- | --- |
| Part 2 without a graphics chip, opening view | 13 ms | 49 ms | 16 ms | 50 ms | 95 ms |
| Without one, closest zoom | 12 ms | 48 ms | 14 ms | 62 ms | 87 ms |
| With an Intel graphics chip, opening view | 2.7 ms | 3.1 ms | 2.4 ms | 3.2 ms | 4.1 ms |
| With one, closest zoom | 2.1 ms | 3.3 ms | 2.0 ms | 3.2 ms | 3.6 ms |
| Part 1 without a chip, opening view | 15 ms | 15 ms | 18 ms | 17 ms | |
| Part 1 with one, opening view | 2.2 ms | 1.4 ms | 3.2 ms | 1.7 ms | |

`sailing`, `ship` and `bluesky` show the same pictures as before, dot for dot, with motion turned off (**measured**).

**Not measured:** a real Chromebook and a real phone.

### `blackhole`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The background is a few plain stars | The deep sky of M87: soft yellowish light, star clusters, a few far galaxies | It is recognised as a place, and the ring is still the brightest thing |
| 2 | The stars behind the hole aren't bent | The hole's own shader looks up the background with the bent direction | Behind the hole, spots become arcs. The bend agrees with the solver's table |
| 3 | There could be a seam at the edge of its picture | At 12 radii light is still bent by about 10° (**worked out**). So the bend goes on outside, and gets weaker with distance | No seam from any side, at any zoom |
| 4 | The edge of the dark area is jagged close up | More steps there | Smooth at the closest zoom |
| 5 | The telescopes' picture | It stays as it is. The telescopes can't see this background | Unchanged |

**Budget:** 298 KB → 380 KB; 3 → 8 calls; under 10,000 triangles; 10 MB of pictures.

**Changed on 2026-12-30, after the owner had seen it.** Rows 1 to 3 are taken back: the stars are plain again and aren't bent, because even far-off things looked warped. Row 4 and row 5 stay. New is a button that lets a star fall in. It is drawn out into a thin thread, on the exact way of each of its grains.

**Built first,** and no longer there: the hole's shader filled the whole picture instead of a square, so there was no edge that could show. The telescopes' picture is the same as before, dot for dot (**measured**). The pictures took 11.4 MB on the graphics chip.

### `galaxies`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | They travel too slowly | Twice as much time per second in both parts. The solver's step stays, so it takes twice as many steps per second | The goals come after 7 and 17 s, and after 3 and 5 s in "The idea", twice as early as before (**measured**). No picture is lost on a computer without a chip |
| 1b | One can't see where they will go (asked for by the owner after row 1) | "In the real world" shows the whole way ahead of both, for the speed chosen, and faintly the way behind them. A line joins the places of the first pass | The galaxies fly exactly along it: a test compares every place. The paths follow the slider |
| 2 | They are small far-off spots at the start | The camera starts closer, and turns so that both are seen from above rather than from the edge. Time and distance at the start stay as they are | On a phone both are seen as spirals |
| 3 | They are 800 dots each | The solver's stars stay. Around each one we draw several more points and a soft light: old yellow stars in the middle, young blue ones in the arms, dark dust between | Pulled apart, everything goes along with the solver's stars. The tails look like those of the Mice galaxies |
| 4 | Where do the arms come from? | The stars start in arms, as in the pictures of Andromeda. All of them feel the same pull as today | The test for energy passes as before |
| 5 | The background is plain | The deep sky between galaxies | It never gets brighter than the two |
| 6 | The closest zoom is empty | The camera goes to the nearer galaxy | It fills the picture |

There is no free 3D model that helps: a finished model can't be torn apart. So pictures from Hubble are the model. The page says that the extra points are only drawn.

**Budget:** 289 KB → 370 KB; 7 → 15 calls; up to 60,000 points; 10 MB of pictures.

**Built on 2026-12-30** and merged. Rows 2 to 6 hold. Where the plan was wrong or open:

- **Stars that start in arms don't stay in them.** The arms are wound up within 0.2 to 0.3 billion years, half a second of play (**measured**). So the drawn light carries the arms, as a wave that goes round slowly, and the solver's stars only start in them. The page says so.
- **They still look small at the start,** because distances and sizes are to scale and stay so. Ours is about 60 pixels wide on a desktop, and both are seen as spirals, also on a phone.
- **The camera goes along with both,** and the picture gets wider when they move apart. So both and their names stay in the part of it that no box covers, at every speed, until the end and on every screen. In "The idea" too, both stay in it.
- **No fewer points on slow computers.** That isn't needed: every view is faster than the roller coaster.
- **The owner found the sky blurry and the collision sudden.** The sky is now made of 900 single galaxies that are sharp on every screen. The two swing through each other in smaller and smaller swings, and the run slows down before it ends.
- The colours now tell old stars from young ones. Which galaxy is which is told by its name and by the colour of its path.
- "The idea" keeps its plain dots. There the stars start in arms too, and the closest zoom leads to the nearer galaxy.

**Measured** after the owner's changes: `blackhole` part 2 has 315 KB, 5 calls while a star falls in, 3,800 points and 0.2 MB of pictures. `galaxies` part 2 has 342 KB, 17 calls, 2,380 triangles, about 41,000 points at the closest zoom and 5.8 MB. Without a graphics chip, a frame of `blackhole` takes 39 ms, 48 ms with the star, and 55 ms at the closest zoom with it. A frame of `galaxies` takes 25 ms, and 82 ms at the closest zoom. The roller coaster takes 101 ms.

The table is from before these changes.

Time for a frame of part 2 at 1440 × 900 and pixel ratio 1.5, on a fast Windows desktop (**measured**, medians, each page in a browser of its own). With a graphics chip it is the time that the chip needs:

| | `blackhole` before | `blackhole` now | `galaxies` before | `galaxies` now | Roller coaster |
| --- | --- | --- | --- | --- | --- |
| Without a graphics chip, opening view | 42 ms | 64 ms | 15 ms | 29 ms | 98 ms |
| Without one, closest zoom | 41 ms | 63 ms | 14 ms | 82 ms | 91 ms |
| Without one, closest zoom while they overlap, and as one galaxy | | | | 68 to 78 ms | |
| With an Intel graphics chip, opening view | 0.8 ms | 1.9 ms | 0.7 ms | 1.8 ms | 4.1 ms |
| With one, closest zoom | 1.6 ms | 1.9 ms | 0.4 ms | 2.9 ms (2.5 to 5.3) | 3.2 ms (3.0 to 5.9) |

The chip changes its own speed, so its times jump. The last row is the middle of four runs or more for `galaxies` and the roller coaster, with the smallest and the largest. There the two are about even.

**Not measured:** a real Chromebook and a real phone.

### `boom`: the sonic boom

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | "Make the plane fly faster" | The time on the screen runs 20 times faster instead of 10. The speed of sound and the step of the solver stay (question 5) | The jet crosses the picture in half the time |
| 2 | No sound in "The idea" | The hum of the plane. It gets higher as the plane comes, and at the speed of sound the waves arrive as one bang | Heard and seen at the same moment |
| 3 | No sound in the real world | Silence, then the bang when the edge reaches the village, then the jet's rumble | The bang comes when the solver says so. A wait of 30 s lasts 1.5 s on the screen, and the page shows both |
| 4 | No sound waves come from the plane | Pale rings leave the jet one after another, grow with the speed of sound, and together form the cone | One sees that the cone is made of waves. Below the speed of sound they run ahead |
| 5 | The land is a grey disc with cones | Day, seen from high up: fields, a river, a village, some woods. A new, simple land, about 100 km wide (**worked out:** the jet flies on for 42 km, and the edge of the cone lies as far to the sides). Village and woods are drawn too large, and the page says so | Finished on every side. The orange edge lies on land until the run ends |
| 6 | The jet is very simple | A model of our own: a slim jet with pointed wings. No real type, no signs. It is drawn too large, and the page says so | It is recognised as a fast jet |
| 7 | The closest zoom shows only ground | It goes along with the jet | The jet fills the picture |

**Budget:** 302 KB → 460 KB; 8 → 40 calls; 5,054 → 55,000 triangles; 16 MB of pictures.

**Built on 2026-12-30,** and accepted by the owner on 2027-01-02. All seven rows hold. Where the plan was wrong or open:

- **The hum doesn't get higher as the plane comes.** At a steady speed its note starts high and only falls; what grows is how loud it is. So that is what one hears, and the note stands in numbers.
- **The run could end before the boom.** At high and fast settings the village never heard it, and in "The idea" at Mach 2.6 and more the listener didn't either. Both runs now go on until the boom has been there.
- **At exactly the speed of sound** nothing reaches the village before the jet does, and the first waves arrive together.

**Measured** at 1440 × 900: part 2 has 455 KB, 15 calls, 23,987 triangles and no pictures. A frame at pixel ratio 1.5 takes 44 ms without a graphics chip and 50 ms at the closest zoom; with an Intel chip about 3.5 ms. The roller coaster takes 100 ms and 4 ms.

**After the owner's look on 2027-01-02:** the land was too simple. It now has hills, fields with crop rows, woods, a river that widens into a lake, mountains in the haze and clouds. Code draws all of it. The land of the lightning lab would make the page too large. In the flat side view the hills are lower, so that the edge stays easy to read.

**Measured again:** 403 KB, at most 22 calls and 98,438 triangles, 4.1 MB of pictures. A frame takes 74 ms without a graphics chip and 78 ms at the closest zoom; with an Intel chip 4.0 and 4.1 ms. On the same day the roller coaster took 98 ms in its opening view, and 4.2 and 4.1 ms with the chip.

**After the owner's third look, the same day:** the fields lie only on the plain round the village. Round it stand green hills, and behind them mountains, without any fields. The river comes out of the mountains, winds past the village and leaves between the hills; the lake is gone. "From the side" is now an ordinary camera a little above the land. Before, nothing looked smaller far away in that view, so the hills had to be squashed. Now both views show the same land.

**Measured again:** 403 KB, at most 21 calls and 84,706 triangles. A frame takes 68 ms without a graphics chip and 3.9 ms with one, and the roller coaster 99 and 4.4 ms.

### `siren`: the ambulance

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The street is boxes and cones | A town street at night: brick and plaster houses, shops, street lamps, a kerb, parked cars without brands, a wet road that shines | Houses have four finished sides |
| 2 | From behind, the houses hide everything | The houses between you and the street sink away or turn clear | The ambulance is seen from every side |
| 3 | The ambulance is a white box | A free model, changed: no signs, no flag, no number. Orange stripe and blue light stay (question 2) | It is recognised on a phone |
| 4 | The waves are the lesson | They are the only pale lines on the ground. The street stays dark and calm | They stand out in every view |
| 5 | No sound (extra, question 6) | The tone follows the number "You hear" | The tone and the number agree. The page says that the drive is slowed, but the note is the real one |

**Budget:** 317 KB → 480 KB; 12 → 50 calls; 6,948 → 65,000 triangles; 14 MB of pictures.

**Built on 2026-12-30,** the ambulance on 2027-01-02, and accepted by the owner on that day. All five rows hold. **Row 3 is not the free model:** the owner chose one of our own, as the free one has 25,943 triangles (**sourced**) and only about 5,000 were left.

- **After a second look,** the same day: the camera looks a little along the street and goes with the ambulance, so that it is large at the start, also on a phone. Behind the houses that sink there are small squares with lawns, hedges and benches. The street goes on as plain blocks, with the rest of the town hazy beyond. The road mirrors the lit windows, the lamps and the blue light.
- **More than the budget:** 23 calls and 66,979 triangles with one row of houses, and 31 calls and 97,517 with both. All within the limits of 80 and 100,000 (**measured**), but nothing more fits into this street.
- **Measured** at 1440 × 900: 442 KB and no pictures. A frame at pixel ratio 1.5 takes 44 ms without a graphics chip and 57 ms at the closest zoom; with an Intel chip 3.7 and 3.8 ms. The roller coaster takes 100 ms and 4 ms.

**After the owner's look on 2027-01-02,** four things are new. They replace the small squares, the plain blocks and the cars described above.

- **The note is softer:** 440 Hz instead of 700, with fewer high overtones. Seven versions were made to compare.
- **The houses have rooms behind their windows,** some with lamps, curtains or a television, and now and then a light goes on or off. Shops are lit. Behind them stands the rest of the town, with tall blocks and two churches.
- **A real square:** stone slabs, a bus shelter, benches, flower beds, café tables, a fountain, bicycles, bollards, bins, and street trees with guards. A garden with lawns and a closed market were tried too. The lawns looked plain, and the stalls hid the waves.
- **Four cars instead of 14,** from a model of our own.

**Measured again:** 582 KB, 40 calls in the opening view and at most 56. At most 99,040 triangles, counted all the way round at five heights. 9.5 MB of pictures. A frame takes 63 ms without a graphics chip and 71 ms at the closest zoom; with an Intel chip 3.3 and 3.7 ms. Nothing more fits into this street.

**After the owner's third look, the same day:** the road is dry asphalt and mirrors nothing, as it doesn't rain here. Its only lights are those of the lamps and a blue one round the ambulance. Rain on a wet road was tried too. **Measured again:** 581 KB, at most 47 calls and 93,305 triangles. A frame takes 61 ms without a graphics chip and 3.4 ms with one.

### `wifi`: the router

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The home is grey blocks | Real furniture for each room, floors of wood and tiles, doors, windows. Walls stay cut at waist height | Each room is recognised without its name |
| 2 | The background is black | The flat lies in its building: the floor around it, the stairs, balconies, and the street below in the evening | Finished on every side, and darker than the flat |
| 3 | The router can only be moved with two sliders | Drag it over the floor. The sliders stay | It follows a finger from room to room, in the same steps as the sliders. Only the outer walls stop it |
| 4 | You can't see the router at the start | The camera moves back a little | It is in the first picture, also on a phone |
| 5 | Its waves aren't shown | Rings leave it all the time. Behind each wall they are paler, by as much as the solver says. They are drawn much longer than the real 6 to 12 cm, and the page says so | Rings and map agree in every room |
| 6 | The waves could hide the red dots | The rings are thin and lie under the dots | All dots can be counted |
| 7 | Reduced motion | The rings stand still | Checked |

**Budget:** 326 KB → 460 KB; 12 → 50 calls; 434 → 55,000 triangles; 10 MB of pictures.

**Built on 2027-01-02, measured:** 496 KB, 34 calls, at most 73,800 triangles with shadows, 22 MB of pictures. A frame takes 37 ms without a graphics chip and 3.0 ms with one, and the roller coaster 50 and 3.0 ms in the same run. It costs more than the budget above: the leafy trees and the roofs in the street do that. It stays under the limits for every page.

**After the owner's look and a review by a fresh session, the same day:** the flat lies inside a whole house with see-through walls and roof, under a clear evening sky. The red dots also show from above, shadows are fainter so that dark means weak, two doors no longer meet, and the words name every weak room. **Measured again:** 545 KB, 39 calls, at most 72,600 triangles with shadows, 22 MB of pictures. A frame takes 39 ms without a graphics chip, and the roller coaster 51 ms. With a chip both take 3.4 ms in the same run, and in another one 3.5 against 3.0 ms. The see-through house itself costs no time that we could measure.

### `fridge`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | It stands in the dark | A kitchen: cupboards, a worktop, a window, a tiled floor | Finished on every side |
| 2 | Its pipes are behind it, where a wall would be | It stands at the end of the row, a little away from the wall. The wall behind it is cut open | The hot pipes are seen in the opening view |
| 3 | The fridge is a box | Rounded door, handle, seals, glass shelves, drawers, light inside, a real compressor. A model of our own, because it is cut open | It is recognised from every side |
| 4 | The food is boxes | Bottles, milk, eggs, vegetables. No brands | No more than ten things |
| 5 | The person is large and dark, and hides the fridge from one side | The person goes (decided 2027-01-02) | The fridge is free from every side |
| 6 | Red and blue pipes are the lesson | Nothing else in the kitchen is red or blue | Checked in pictures |

**Budget:** 315 KB → 460 KB; 14 → 50 calls; 20,032 → 65,000 triangles; 10 MB of pictures.

**Built on 2027-01-02, measured:** 383 KB, 31 calls, at most 65,106 triangles with shadows, 18 MB of pictures. A frame takes 27 ms without a graphics chip and 2.3 ms with one. At the closest zoom it takes 3.0 ms with a chip, and the roller coaster 2.8 ms.

**After the owner's look and a review by a fresh session, the same day:** the camera stays inside the room, which now has a corner to sit in beside the kitchen. So no side is blank. The pipes are full red and blue while the pump runs, the door can be pulled by hand, the lamp is on only when the fridge is, and cold air falls out of the open door instead of specks everywhere. **Measured again:** 438 KB, 36 calls, at most 81,400 triangles with shadows, 19 MB of pictures. A frame takes 29 ms without a graphics chip and 2.3 ms with one, where the roller coaster takes 51 and 3.4 ms. The budget above had 65,000 triangles. The larger room takes more, and stays under the limit for every page.

### `billiards`: the cue ball

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | You don't see where the white ball will land | An arrow stands over the place where it will stop, with a thin line for its way. The same solver runs ahead | The ball stops under the arrow, at every setting. If it will fall into a pocket, the arrow points at that pocket. A test tries 200 shots |
| 2 | That could cost speed | It runs ahead only when a setting changed, at most once per picture | No picture is lost while dragging |
| 3 | It gives away both goals | The arrow is on, as you asked. The goals ask for more: the white ball also has to stop inside a marked ring, one ring for each goal. The red ball gets one new place, for both. Today's ring at the first touch stays, and the short line for the way of the red ball goes. So whether the red one goes in, you judge yourself | A test plays both goals. Someone new needs more than one try |
| 4 | The cue is moved only by numbers | Turn the cue round the ball to aim, pull it back for speed, and press high or low on the white ball for spin. The sliders stay | All three work with a mouse and with a finger. Let go, and it shoots only with the button or the space bar |
| 5 | The table is a flat box in the dark | A real table: wood, cloth, cushions, leather pockets, legs. The playing field is 2.54 m by 1.27 m (**sourced**) | Balls that go in fall into the pocket |
| 6 | Around it is nothing | A quiet room: wooden floor, a lamp over the table, dark walls | Finished on every side |
| 7 | The balls have rings and are too large | Real balls of 57 mm (**sourced**), shining, with a few dots on the white one so that one sees it turn | Drawn at their true size. The spin is seen |
| 8 | The closest zoom shows only cloth | It goes to the white ball | The ball fills the picture |

**Budget:** 307 KB → 420 KB; 8 → 35 calls; 9,918 → 45,000 triangles; 8 MB of pictures.

### `engine`: the pistons

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | It isn't recognised as a car's engine | A real engine around the moving parts: block, head, belt, pipes, oil pan. We found a free model with a clear block (question 2) | One says "a car engine" on a phone |
| 2 | Its parts must move with the solver | Our own pistons, rods, crank and valves stay, with better shapes. The free model gives only the fixed outside | Each part stands where the solver says, at every squeeze |
| 3 | The squeeze moves the roof of the cylinders | The head is a part of its own, and code moves it | No gap at any setting |
| 4 | All four flames must be seen | The near half of the block is cut away. The far half is solid | "In, squeeze, push, out" can be followed |
| 5 | An engine bay | A simple one: the frame, the battery, the hoses and the open bonnet, pushed back into the dark. **Not a detailed one:** the free cars with an engine bay have 85,000 to 700,000 triangles (**sourced**) and are real brands | It can be told from the engine at a glance, and doesn't hide it |
| 6 | On a phone the words lie behind the numbers | They move below the head | They can be read |

**Budget:** 319 KB → 480 KB; 32 → 55 calls; 8,038 → 70,000 triangles; 10 MB of pictures. The free block goes from 187,414 to at most 12,000 triangles.

### `gas`: heat and the flask

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The flask is a grey shape | Steel outside, a mirror inside, a cup as its lid, a seam. Cut open, so that both walls are seen | It is recognised as a flask from every side |
| 2 | The drink is a flat coloured cylinder | A surface that moves a little, a rim where it touches the wall, tea that is clear and brown | One would drink it |
| 3 | Its colour shows hot and cold | Tea steams, and ice water has ice in it. A coloured band beside it keeps red for hot and blue for cold | One tells hot from cold without colour, too |
| 4 | The molecules use most of the triangles | Simpler balls. Far fewer triangles before anything else is added | At most 30,000 for all of them, and no corners at the closest zoom |
| 5 | Two sides show only a wall | A wall that is in the way turns clear | The molecules are seen from every side |
| 6 | "Outer wall" is cut off | It moves inside the picture | Read on a phone |

The bottle is only in the real world. The solver stays as it is, and the simpler balls serve both parts.

**Budget:** 345 KB → 380 KB; 11 → 25 calls; 76,760 → 55,000 triangles; 4 MB of pictures.

### `glasses`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The eye is a grey ball with a ring | White outside, a clear bulging front, a coloured iris with fine lines, a pupil, the lens behind it, a warm red back with fine vessels, the nerve. "Slightly": no eyelid, no muscles | It is recognised as an eye, and nobody finds it unpleasant |
| 2 | Its length is a setting | Code draws it. Only the pictures on it come from a script | No gap from −1 to +2 mm |
| 3 | The lens inside is only in the words | It is drawn. In the solver all bending is at the front, and the page goes on saying so | Rays bend where the solver bends them |
| 4 | The cut and the rays are the lesson | The cut stays open to you | The meeting point is seen in both views |

**Budget:** 322 KB → 370 KB; 14 → 25 calls; 18,626 → 35,000 triangles; 4 MB of pictures.

### `doubleslit`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | "Make the light source realistic and giving out light" | This part sends electrons, not light. But an electron gun has a wire that really glows. So we draw the gun cut open: a glowing wire, a metal cup, a plate with a hole. It lights the wall and the table | The glow is seen in the opening view. The page says that the glow isn't the beam |
| 2 | In "The idea" the light comes from nowhere | A small laser lamp stands at the start of the waves, and shines on the wall with the slits. The back of the screen gets the stripes too | It is recognised as a lamp, and the waves start at it |
| 3 | From behind, the screen is dark | The hits shine through a little | Seen from every side |
| 4 | It hangs in the dark | It stands in a metal tube that is cut open, on a table in a laboratory. Little else | Finished on every side |

**Budget:** 300 KB → 370 KB; 7 → 30 calls; 626 → 35,000 triangles; 6 MB of pictures.

### `wing`: the jumbo

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The plane is made of plain shapes | The shape of the lightning lab's plane, with four engines, a longer body and the wing of 525 m². Wheels, windows, lights. White, without an airline | Size and engines agree with the solver. It is recognised as a jumbo |
| 2 | The runway is a grey strip | Real marks, edge lights, lights at the end, rubber marks, signs without names. Their spacing is looked up when it is built | It looks like a runway from the pilot's height and from above |
| 3 | "Keep the landscape at night" | We read this as: it stays night. There is no landscape today. So we add dark, flat land, a terminal with lit windows, a tower, and a town's lights far away | Finished on every side, and darker than the runway |
| 4 | The end of the runway is the goal | A row of red lights, and the number "Runway left" as today | It is seen 1,000 m before |
| 5 | The arrows are inside the plane | They start above and below it | Both can be seen from every side |

**Budget:** 308 KB → 490 KB; 10 → 50 calls; 4,076 → 65,000 triangles; 14 MB of pictures.

### `seasons`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | A dark island with cones | Open land to the horizon under a sky with daylight, dusk and night. One simple ground, not four Blender lands | Finished on every side |
| 2 | The place goes from pole to pole | The ground changes with the place: ice near the poles, meadow, dry grass, tropical green. The page says that it is only drawn, and that real places differ | No green meadow at the South Pole |
| 3 | The house and the trees fit only one place | A few plants for each ground. The house stays only on the meadow. On ice there is nothing but snow | At most a dozen things |
| 4 | The arcs of the Sun and the shadow of the pole are the lesson | They keep their colours, with a white edge by day | They stand out on all four grounds |
| 5 | The Sun is plain | The shared Sun | Its light and the shadow agree |
| 6 | The page opens at midnight | It opens in the morning | The first picture has a long shadow |

**Budget:** 323 KB → 480 KB; 6 → 40 calls; 3,796 → 55,000 triangles; 16 MB of pictures.

### `orbit`: the space station

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | Pushes and brakes are hard to notice | A flame leaves the engine, behind for a push and in front for a brake, with a short arrow and the words "+20 m/s" | Someone who isn't warned sees which of the two it was |
| 2 | The new path is hardly different | The old path stays as a dashed line. The new one is drawn at once, all the way round, and what Earth hides of it is faint. Where the two are closer than two dots of the screen, only the new one shows: after one push that is nearly everywhere in the view of the whole Earth, and one sees them part in the view that goes along. A mark shows the lowest point | One sees where the two part. The page says that the change is really this small |
| 3 | Station and capsule are simple and tiny | A lighter version of the detailed station, at most 60 KB. The full one doesn't fit: 466 + 152 + 18 KB is over the limit (**worked out**). Built: 59 KB, 4,306 triangles (**measured**) | It is recognised at the closest zoom |
| 4 | They stand at the lower edge of the picture | The camera opens with them above the middle of Earth, in the light. Exactly in the middle one would look along the orbit, and its paths would lie on top of each other. The second view, "With the capsule", rides on it: Earth is always below, and it always flies the same way | The flame is seen without zooming, also on a phone |

The Earth's size isn't changed, and the effect isn't drawn larger than it is.

**Budget:** 466 KB → 550 KB; 13 → 30 calls; 18,280 → 40,000 triangles; 16 MB of pictures. **Measured:** 85 KB more than before, so about 551 KB; 22 calls, 28,300 triangles and 22 MB of pictures.

### `fibre`: the ocean cable

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The ocean is a cut box in the dark | The real Earth behind it, with the cable from Europe to America as a bright line | It is recognised as the Atlantic |
| 2 | One can't see what happens below | In front of it a close-up: the cable on the ground of the sea, cut open, with an amplifier. Pulses of light run through it | The two are joined: two thin lines lead from a mark on the Earth to the close-up. The mark moves with the pulse |
| 3 | The strength of the light is the lesson | The curve stays, over the close-up | It agrees with the solver at 40 and at 200 km |
| 4 | Room on a phone | There the close-up takes the lower half, and the Earth the upper half | Both can be read at 375 dots |
| 5 | The other sides are blank | The Earth is finished anyway. The close-up turns with you | Looked at from eight sides |
| 6 | Cable and depth aren't to scale | The page says so. No real cable by name | In the text |

**Sizes (sourced):** the cable is about 17 mm thick in the deep sea. An amplifier is 250 to 300 mm thick and 1 to 1.6 m long.

**Budget:** 308 KB → 540 KB, because the pictures of the Earth are 190 KB; 8 → 40 calls; 2,360 → 45,000 triangles; 16 MB of pictures.

### `gps`

| | Fault | What we do | It is done when |
| --- | --- | --- | --- |
| 1 | The satellites are a box with two plates | **The model we have is a space station,** 100 m long, with rooms for people. So we try its panels and its surfaces on a small body wrapped in gold foil, with the antennas that point to Earth | You see one picture with both: the station's parts, and a satellite of our own. Then you choose |
| 2 | There are 24 of them | One shape, drawn 24 times. The ones in use are larger, as today | No more calls than today |
| 3 | Antennas and panels point anywhere | Antennas to Earth, panels to the Sun | Right for all 24, at every moment |

**Budget:** 444 KB → 500 KB; 35 → 38 calls; 19,450 → 45,000 triangles; 14 MB of pictures.

## Part D: pictures and models found online

Searched on 2026-12-29. **Pictures** are only looked at. Nothing is traced or put in as it is. "By its title" means that we haven't looked at the picture itself yet.
**Triangles, size and licence** are what the model's page says (**sourced**). The size includes its pictures. We looked at the models' preview pictures, not at the models.
"CC BY" allows changed versions in a product, and asks for the author's name in a visible place. "CC BY-SA" we use only for pictures to look at, never for a model.

| Thing | Pictures to model from | Free models | Use |
| --- | --- | --- | --- |
| Pool table, balls, cue | [A table in a quiet room](https://commons.wikimedia.org/wiki/File:Billiard_room_-_Schloss_Dagstuhl_-_DSC06182.JPG): shape, legs, lamp (CC0). [Table rules](https://www.poolroom.com/tournament-table-equipment-specifications/): real sizes | [Pool Table](https://sketchfab.com/3d-models/pool-table-animation-0f2ae181a2dd4b00a6ec25073692037f), Yanez Designs, CC BY, 5.2 MB, 17,648. [Billiard Balls](https://sketchfab.com/3d-models/billiard-balls-523ac862d2154a7e8c96b964fb7cb11f), Yanez Designs, CC BY, 0.9 MB, 15,360 | **Ourselves.** The field and the pockets must fit the solver |
| Airliner | [A four-engined jet on the runway](https://commons.wikimedia.org/wiki/File:N576UP_ANC_takeoff.jpg): body, engines, wheels (CC BY). [Sizes](https://en.wikipedia.org/wiki/Boeing_747-400): 64.4 m of span, about 525 m² of wing | [Boeing 747-100](https://sketchfab.com/3d-models/boeing-747-100-6ef67f9995d345ddaee9ec845ac10b69), Marine, CC BY, 5.8 MB, 35,512. [Boeing 747-8i](https://sketchfab.com/3d-models/boeing-747-8i-cd1977bedc32412fa1ce2cda23520b84), AF267, CC BY, 5.0 MB, 66,008 | **Ourselves,** from the lightning lab's plane. No brand, and you suggested it |
| Runway | [A runway with its lights on](https://commons.wikimedia.org/wiki/File:15_Bristol_Airport_sloped_runway_with_runway_lights_in_early_morning_-_Bristol_UK.jpg): marks, green, white and red lights (CC BY). [Approach lights in fog](https://commons.wikimedia.org/wiki/File:JetBlue_Airbus_A321_landing_lights_in_the_fog_December_2024.jpg), by its title | None needed | **Ourselves.** Lines and lights |
| Sailing boat | [A small boat under sail](https://commons.wikimedia.org/wiki/File:J24_sailboat_2637.jpg) (CC0), by its title. [Names of the sails](https://commons.wikimedia.org/wiki/File:Sloop_bermuda_rigging.svg) (CC BY), by its title. [Sizes](https://sailboat.guide/j24): 7.3 m long, 2.7 m wide | [Sailboat](https://sketchfab.com/3d-models/sailboat-546a398c655943dab83d0d5356e44405), JinnMx, CC BY, 0.3 MB, 6,950: an old boat with red sails. [Sailboat](https://sketchfab.com/3d-models/sailboat-76d0b1e24be14d2f9a524bfce3001aeb), Sergei, CC BY, 8.3 MB, 2,532 | **Ourselves.** The sails move with a setting |
| Container ship | [A large one at sea, from the side](https://commons.wikimedia.org/wiki/File:2023_Emma_Maersk_-_IMO_9321483_-_by_2eight_-_9SC4259.jpg): shape, bridge, load (CC BY-SA). [How containers stand in rows](https://en.wikipedia.org/wiki/Stowage_plan_for_container_ships). [Rails in the hold](https://commons.wikimedia.org/wiki/Category:Cell_guides), by its title. Sizes: 397 by 56 m | [Container Ship](https://sketchfab.com/3d-models/container-ship-4f7cf10593824061bfe2e36ffd823cde), LavaWave, CC BY, 1.9 MB, 20,424: empty deck. [Container Ship](https://sketchfab.com/3d-models/container-ship-aaa41cca946b4a08bc08cf692b7757be), RM02, CC BY, 35 MB, 188,711 | **Ourselves.** The hull must be clear, cut open, and as wide as the solver's |
| The eye | [A cut through the eye, with names](https://commons.wikimedia.org/wiki/File:Schematic_diagram_of_the_human_eye.svg) (CC BY-SA). [Sizes](https://pmc.ncbi.nlm.nih.gov/articles/PMC4238270): about 24 mm across | [Eyeball](https://sketchfab.com/3d-models/eyeball-photorealistic-5c4565daf20e488fad8e0e4335c5c60a), TrentPierce, CC BY, 2.3 MB, 10,582. [Free 3D Eye Model](https://sketchfab.com/3d-models/free-3d-eye-model-b2e0231d007a4e62943e3079ca1ecf9b), Johana-PS, CC BY, 0.5 MB, 3,968: a cartoon | **Ourselves.** Its length is a setting |
| Electron gun | [Drawing: wire, cup, plate, beam](https://commons.wikimedia.org/wiki/File:02_electron_gun.jpg) (free). [Details of a real one](https://commons.wikimedia.org/wiki/File:31LK3b_electron_gun_details.jpg) (CC BY-SA), by its title. [The experiment](https://physicsworld.com/a/the-double-slit-experiment/) | None that fits: the search finds weapons | **Ourselves** |
| Ambulance | [One at night, its light on the street](https://commons.wikimedia.org/wiki/File:Ambulance_with_lights_flashing_at_night.jpg) (CC0): only the light, not the shape. [A van from the side](https://commons.wikimedia.org/wiki/File:L300_Ambulance_Philippines_side_view.JPG), by its title | [Shvan '92 Ambulance](https://sketchfab.com/3d-models/shvan-92-ambulance-low-poly-model-2856dd3c61f940909dced9a5c0379484), Daniel Zhabotinsky, CC BY, 13.7 MB, 25,943: a made-up van. [Japanese Ambulance Van](https://sketchfab.com/3d-models/japanese-ambulance-van-8785bdc40ea64f19907bcefe86aabb11), Pavel Gorbachev, CC BY, 0.3 MB, 5,328: a real type | **Take the first and change it.** It isn't a real type, and far better than we would build it. At most 7,000 triangles |
| Street | Both by title: [a row of brick houses](https://commons.wikimedia.org/wiki/File:Lower_Priory_Street_-_geograph.org.uk_-_673448.jpg), [a street lamp](https://commons.wikimedia.org/wiki/File:Victorian_street_lamp,_Gloucester_Gate_Bridge_-_geograph.org.uk_-_1974261.jpg). We found no good one at night | [City pack](https://sketchfab.com/3d-models/free-low-poly-simple-urban-city-3d-asset-pack-310c806355814c3794f5e3022b38db85), Syoma Pozdeev, CC BY, 2.6 MB, 37,780: like toys. [City Kit](https://kenney.nl/assets/city-kit-suburban), Kenney, CC0: like toys | **Ourselves.** The free ones look less real |
| Fast jet, boom | [A jet with a cone of mist](https://commons.wikimedia.org/wiki/File:F-A-18C_Hornet_in_transonic_flight,_with_condensation_cones.jpg) (free). [NASA's pictures of shock waves](https://www.nasa.gov/gallery/schlieren/) | [F-22](https://sketchfab.com/3d-models/lockheed-martin-f-22-raptor-7e7b3c372e374dda98e70208d09cfdcf), andertan, CC BY, 4.7 MB, 10,955. [Concorde](https://sketchfab.com/3d-models/concorde-6d95290363474798a429a38bbf9ad49d), manilov.ap, CC BY, 2.0 MB, 32,853 | **Ourselves.** It is small on the screen, and shouldn't be a real type |
| Furnished flat, router | [A living room](https://commons.wikimedia.org/wiki/File:Living_room_(Unsplash).jpg): floor, sofa, window (CC0). [A router with four antennas](https://commons.wikimedia.org/wiki/File:ASUS_Wi-Fi_Router_(48767215803).jpg) (CC BY-SA) | [Home & Kitchen Furniture Pack](https://sketchfab.com/3d-models/home-kitchen-furniture-pack-low-poly-b4c926c392fd4844a16ae760701ecda8), Aghasonic, CC BY, 0.4 MB, 5,068. [Furniture Kit](https://kenney.nl/assets/furniture-kit), Kenney, CC0, 140 files | **Take the first and change it.** Sofa, bed, tables and kitchen in true size, small, and it serves two labs. We build the router |
| Kitchen and fridge | [An open fridge](https://commons.wikimedia.org/wiki/File:LG_refrigerator_interior.jpg): shelves, drawers, food. [A real compressor with its pipes](https://commons.wikimedia.org/wiki/File:Refrigeration_comp_and_coil.jpg) (CC BY-SA) | The furniture pack above. [Modern Refrigerator](https://sketchfab.com/3d-models/modern-refrigerator-a1d28cfa37ce4621a0c9d464655e804d), sandeep7, CC BY, 0.7 MB, 10,180: closed, with a brand | **Kitchen: the pack. Fridge: ourselves,** because it is cut open |
| GPS satellite | [A satellite over the Earth](https://commons.wikimedia.org/wiki/File:GPS_Satellite_NASA_art-iif.jpg), by NASA: gold body, two long panels, antennas (free). [More of them](https://www.gps.gov/images) | [NASA's Satellite Kit](https://github.com/nasa/NASA-3D-Resources): bodies, dishes and panels, 3 to 14 KB each; no GPS satellite | **Ourselves,** with parts of our station, as you asked |
| Vacuum flask | [A cut through the two walls](https://commons.wikimedia.org/wiki/File:Vacuum_Dewar_Flask.svg) (CC BY-SA). [A patent drawing of 1907](https://commons.wikimedia.org/wiki/File:Vacuum_flask_diagram.png), by its title | [Vacuum flask](https://sketchfab.com/3d-models/vacuum-flask-thermos-2e687201865f4a639f00b6fae1bd733c), Ahmed Galal, CC BY, 4.6 MB, 18,080. [Thermos](https://sketchfab.com/3d-models/thermos-db12f86eea324db298416aeedc7c8ef8), Toonz Media Group, CC BY, 0.5 MB, 3,708: closed | **Ourselves.** It is round, cut open, and quickly drawn |
| Car engine, engine bay | [A real one, cut open](https://commons.wikimedia.org/wiki/File:Engine_and_Gearbox_cutaway-001.jpg) (CC BY-SA). [An open engine bay](https://commons.wikimedia.org/wiki/File:2004_Mazda_RX-8_Engine_Bay.jpg) (CC BY-SA) | [Inline-4 Engine](https://sketchfab.com/3d-models/inline-4-engine-64c16a336bd74b2db337ca03bc156f7a), rafaelaraujo55, CC BY, 6.2 MB, 187,414: clear block, crank, pistons. [Low-poly animated engines](https://sketchfab.com/3d-models/low-poly-animated-engines-243837fb3a40440485c8f8c39b6742ba), Savalon, CC BY, 1.2 MB, 20,818: simple | **Take the first one's block and change it.** It is a true car engine with four cylinders and no brand. Moving parts and the bay: ourselves |
| The Moon | [NASA's CGI Moon Kit](https://svs.gsfc.nasa.gov/4720): colours and heights from a spacecraft | NASA's Moon for printers: 2 files of 12 MB, too large | **Ourselves, from the maps** |
| The Sun | [The Sun in visible light](https://svs.gsfc.nasa.gov/3988/), by its title. [Terms](https://sdo.gsfc.nasa.gov/data/rules.php): free, name the source | None needed | **Ourselves.** A disc and a glow |
| Bay of Fundy | [Rocks at high water](https://commons.wikimedia.org/wiki/File:Parc_Provincial_Hopewell_Rocks-_Sea_Stack_High_Tide-_New_Brunswick.jpg) (CC BY-SA). [The shore at low water, from above](https://commons.wikimedia.org/wiki/File:118_-_Low_Tide_in_the_Bay_of_Fundy.JPG) (free). [High and low water from space](https://www.earthobservatory.nasa.gov/images/6650/high-and-low-tides-in-bay-of-fundy), NASA: up to 17 m between them | None needed | **Ourselves.** The bay's length is a slider |
| Ocean cable | [A cable, layer by layer](https://commons.wikimedia.org/wiki/File:Submarine_cable_cross-section_3D_plain.svg) (free). [About cables](https://www.optica-opn.org/home/articles/volume_25/march_2014/features/sea_change_the_challenges_facing_submarine_optical/): 17 mm thick | None searched | **Ourselves.** Tubes in tubes |
| Galaxies | [Andromeda, by Hubble](https://images.nasa.gov/details/GSFC_20171208_Archive_e000833): where stars and dust lie. [The Mice, two that collide](https://science.nasa.gov/asset/hubble/the-mice-ngc-4676-colliding-galaxies-with-tails-of-stars-and-gas/): long tails. Both by title | None can be torn apart | **Ourselves,** from the solver's stars |
| M87 and its sky | [M87 and its jet](https://science.nasa.gov/image-detail/m87-full_jpg/). [The Virgo cluster](https://images.nasa.gov/details/PIA07906). [The band of our galaxy](https://www.eso.org/public/images/eso0932a/), by ESO: only for its look. All by title | None needed | **Ourselves.** A script paints it |

**"No AI" terms:** none of the five files below carries them on its page. Where another model does, we left it out, because there was a better one without.
**Names on models:** signs, flags, numbers and brands come off before anything gets into the project.
**Credit:** each CC BY author is named on the page of the lab, under its sources, and in `docs/ASSETS.md`.

### Downloads, approved on 2026-12-29

| | File | By | Licence | Size | For |
| --- | --- | --- | --- | --- | --- |
| 1 | `lroc_color_poles_4k.tif`, the Moon's colours | NASA | Free, name the source | 13.1 MB | `phases`, `tides` |
| 2 | `ldem_4_uint.tif`, the Moon's heights | NASA | Free, name the source | 2.1 MB | `phases`, `tides` |
| 3 | Shvan '92 Ambulance: **not used,** we built our own | Daniel Zhabotinsky | CC BY | 13.7 MB | `siren` |
| 4 | Inline-4 Engine: **not used,** we build our own | rafaelaraujo55 | CC BY | 6.2 MB | `engine` |
| 5 | Home & Kitchen Furniture Pack: **not used,** we built our own | Aghasonic | CC BY | 0.4 MB | `wifi`, `fridge` |

- Numbers 1 and 2 can be fetched without an account.
- **Numbers 3 to 5 need an account at Sketchfab.** We don't make accounts or sign in for you. You would download them and put them into a folder that we name.
- The originals stay out of the repository. Only our changed versions get in.
- If you say no to 3 to 5, we model all of it ourselves. The ambulance and the engine will then look simpler.

## Part E: the order, and what could go wrong

Each group goes the same way: measure, build, look from eight sides and on a phone, measure again, show you, stop. Each group gets its own branch, and is merged when you say yes.
A group only starts when you have judged the one before.

| Group | Labs | What could go wrong | What we do about it |
| --- | --- | --- | --- |
| 0 Archive | the 22 | Old links break. Resting labs rot | A short page for each old link. All unit tests go on. The switch builds all 55 |
| 1 Quick wins | `phases` 1 to 3, `orbit`, speed of `galaxies` and `boom` | Too fast to follow. The effect in `orbit` looks larger than it is | You judge the speed first. The size of the push stands in numbers beside the flame |
| 2 The sea | `sailing` | It is slow without a chip. The waves hide the wind. Gusts break the goals | It is the trial. If it is too slow, the ring of moving water gets smaller. Both goals are played by a test |
| 3 The sea again | `ship`, `bluesky` | Drawn waves disagree with the solver. The mirror shows the wrong colours | Tests compare the height at the hull, and the colours at four heights of the Sun |
| 4 The Moon | `phases` 4 to 7, `tides` | The Moon is turned the wrong way. The bay is too heavy | Compared with NASA's picture for three places. The bay's rocks are few shapes, used often |
| 5 Deep sky | `blackhole`, `galaxies` | A seam round the hole. The sky outshines the ring. Too many points | Pictures from all sides. The ring is always the brightest. The big soft points shrink close up, the same on every computer. The solver's stars never change |
| 6 Sound | `boom`, `siren` | It frightens someone. Browsers block it | Off at first, a limit on the volume, a real button. The lab works without it |
| 7 At home | `wifi`, `fridge` | Furniture hides the signal or the pipes | Walls and furniture stay low. Colours with a meaning are used for nothing else |
| 8 Models that move | `billiards`, `engine` | Dragging turns the camera. The free block doesn't fit our parts | The table first, then the cue. The solver's sizes win, and the block is changed to fit |
| 9 On a table | `gas`, `glasses`, `doubleslit` | The eye is unpleasant. The glow is taken for the beam | "Slightly more real" is the limit. The page says what the glow is |
| 10 Places | `wing`, `seasons` | The lightning lab changes by accident. Green is taken for something with a meaning | Its pictures are compared before and after. Arcs and shadow get a white edge |
| 11 Round the Earth | `fibre`, `gps` | Over 600 KB. Two pictures at once confuse | The size is checked first, with bare shapes. If two pictures don't work on a phone, you see both ways before we go on |

**For all of them:** if a prettier scene makes the lesson harder to see, the lesson wins. If a page goes over a limit, the scene gets simpler, not the physics.

## Part F: questions for the owner

**All eight picks are decided.** The owner answered "Yes to all" on 2026-12-29. The rows are in [DECISIONS.md](DECISIONS.md).

1. **May these pages be slower than the 10% rule allows, as long as none is slower than the roller coaster, with and without a graphics chip?** **Decided:** yes. A real place can't be as fast as an empty one. You accepted this for the drone, the turbine, the station and the skater.
2. **May free models other than trees be used, and may we have the five files?** **Decided:** yes, for the ambulance, the engine block and the furniture, and the two maps of the Moon. These gain most. All else we model ourselves.
3. **`phases`: drag the Moon only through the night half, or all the way round?** **Decided:** all the way round, with the night half marked. Otherwise the new moon and all crescents are gone.
4. **`sailing`: real gusts, or only drawn ones?** **Decided:** real, but mild. A dark patch on the water that does nothing to the boat would teach something wrong. The cost: a change to the solver, and both goals are checked again.
5. **`boom`: what does "faster" mean?** **Decided:** the jet crosses the screen twice as fast. The other way is a higher speed at the start, which also makes the cone narrower.
6. **Sound: on a button, off at first? And for `siren` too?** **Decided:** yes to both. The siren's lab is about a note that changes, so hearing it is the quickest way to understand it.
7. **`billiards`: is it all right to change the two goals?** **Decided:** yes. With your arrow the old ones are too easy.
8. **`wing`: did you mean that it should stay night, and get a landscape?** **Decided:** yes. Today there is none.

**An eighth shader** is on the branch of group 2, for the open sea. The trial showed that it is needed, and the owner decided on 2026-12-30 to keep it. For the sky none is needed, as far as we can tell now. **No new dependency** is needed.

## Checklist: your notes, one by one

| Your words | Where |
| --- | --- |
| Archive: cat, balloon, singer and glass, rainbow, microwave, atoms, eclipse, Jupiter probe, three bodies, planets we can't see, earth and weather, body | Part A |
| Cue ball: an arrow where it will land | `billiards` 1 to 3 |
| Cue ball: models for real balls and tables | `billiards` 5 to 7, Part D |
| Cue ball: control the cue with the mouse | `billiards` 4 |
| Wings: better plane, perhaps the lightning lab's | `wing` 1, Part B 6 |
| Wings: better runway | `wing` 2, 4 |
| Wings: keep the landscape at night | `wing` 3, question 8 |
| Boat: open sea | `sailing` 1, Part B 1 |
| Boat: more realistic wind | `sailing` 2, question 4 |
| Boat: better model, look online | `sailing` 3, Part D |
| Ship: open sea from the boat's lab | `ship` 1 |
| Ship: more realistic, perhaps see-through | `ship` 2, 3, 5 |
| Sunset: an open world, not inside an arc | `bluesky` 1 |
| Sunset: more realistic Sun | `bluesky` 2, Part B 2 |
| Sunset: the same sea | `bluesky` 1 |
| Sunset: drag the Sun | `bluesky` 3 |
| Glasses: a slightly more realistic eye | `glasses` 1 to 3 |
| Fibre: the Earth behind, a close-up on top | `fibre` 1, 2 |
| Double slit: a realistic source that gives out light | `doubleslit` 1, 2 |
| Ambulance: more realistic, a city | `siren` 1, 2 |
| Ambulance: a better ambulance | `siren` 3 |
| Boom: sound in both parts | `boom` 2, 3, Part B 4 |
| Boom: the plane flies faster | `boom` 1, question 5 |
| Boom: better landscape | `boom` 5 |
| Boom: sound waves from the plane | `boom` 4 |
| Wi-Fi: more realistic home | `wifi` 1 |
| Wi-Fi: no black background | `wifi` 2 |
| Wi-Fi: drag the router | `wifi` 3 |
| Wi-Fi: always show its waves | `wifi` 5 to 7 |
| GPS: better satellites, try the model we have | `gps` 1 |
| Heat: more realistic bottle and liquid | `gas` 1 to 3 |
| Fridge: a kitchen behind it | `fridge` 1, 2 |
| Fridge: a better fridge | `fridge` 3 |
| Piston: a model of a real engine or engine bay | `engine` 1 to 5, Part D. **Not done:** a detailed engine bay, because it is too heavy |
| Space station: pushes and brakes easier to notice | `orbit` 1, 2 |
| Seasons: a landscape behind it | `seasons` 1 to 3 |
| Moon: the shadow falls on the "From Earth" picture | `phases` 1 |
| Moon: only the night half can be turned | `phases` 2. **Not done as written:** question 3 |
| Moon: drag the Moon | `phases` 3 |
| Moon: a realistic Moon in 3D | `phases` 4, 6, Part B 2 |
| Moon: a landscape like the boat's, with the real Sun and Moon | `phases` 5, 6 |
| Tides: the realistic Moon | `tides` 1, 2 |
| Tides: a realistic bay, perhaps the open sea | `tides` 3, 4 |
| Black hole: stars, galaxies, clusters behind it | `blackhole` 1, 2 |
| Galaxies: travel faster | `galaxies` 1 |
| Galaxies: more realistic, look online | `galaxies` 3, 4, Part D |
| Galaxies: a background like the black hole's | `galaxies` 5 |
| Look online for models and pictures | Part D |
