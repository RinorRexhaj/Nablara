# TESTING.md

What gets checked, at what threshold, and what has actually been run. Gate on contracts and physics first, and use pixels
last: a screenshot tells you something changed, not whether it is right.

**Status:** GitHub runs these on every push ([checks.yml](../.github/workflows/checks.yml)): lint, types, physics tests, the
asset gate, and both prototypes' tests. For a pull request, or when started by hand, it also runs the browser tests on the
built site. Commands are in [CLAUDE.md](../CLAUDE.md#commands).

**Minutes are limited.** The browser tests take about 31 of the 34 minutes that a full run is billed (**measured**, 2026-12-28),
so they run once, before a merge: `gh workflow run checks.yml --ref <branch>`. After the merge, nothing runs again if `main`
then has exactly the content that passed. If anything differs, or GitHub gives no clear answer, everything runs.

**GitHub can't block a merge here.** Branch protection on a private repository needs a paid plan, so "blocks merge" below
is our own rule: nothing merges while a check fails.

## What runs when

| Strategy | Catches | Misses | Role |
| --- | --- | --- | --- |
| Static asset checks | Scale, names, pivots, winding, budgets | Ugly but valid shapes | **Blocks merge** |
| Physics invariants and replay | Wrong solver, wrong step, non-determinism | Correct physics drawn wrongly | **Blocks merge** |
| Screenshot diffs | Broken materials, missing parts, camera regressions | Anything wrong since the first baseline | Blocks merge on shipped labs |
| Vision-model review of contact sheets | Wrong proportions, floating parts | Millimetre errors; varies between runs | Advisory, never a gate |
| Real-device profiling | Slow frames, memory growth | Correctness | **Blocks release**, not merge |
| Educator and learner sessions | Confusing views and controls | Regressions | Blocks a lab's first release |

Merge checks should finish in under 5 minutes and need no GPU (proposed).

## Asset gates

Two layers, because each misses faults the other catches. glTF splits vertices at hard edges, so holes can only be judged
on the source mesh.

| Check | Threshold | Where | Gate code | Status |
| --- | --- | --- | --- | --- |
| Manifest matches the schema | Valid | Manifest | `SCHEMA` | Tested |
| Open or non-manifold edges, flipped or zero-area faces | 0 on parts marked `closed` | Blender | `TOPOLOGY` | Tested |
| Triangles shipped against the evaluated source | Within 2% | Both | `FIDELITY` | Tested |
| Khronos validator | 0 errors | Final GLB | `KHRONOS` | Tested |
| Named parts present, under the right parent | All | Final GLB | `NODE`, `PARENT` | Tested |
| Pivots | Within 0.5 mm | Final GLB | `PIVOT` | Tested |
| Bounding box | Within 1 mm of the manifest | Final GLB | `BOUNDS` | Tested |
| World scale of named parts | 1 ± 0.0001 | Final GLB | `SCALE` | Tested |
| Signed volume | Above 0 | Final GLB | `WINDING` | Tested |
| Triangles, primitives, materials, bytes | The manifest's budget | Final GLB | `TRIS`, `PRIMS`, `MATERIALS`, `BYTES` | Tested |
| Texture memory: width × height × 4 × 4/3 bytes | The manifest's budget | Final GLB | `VRAM` | Passes on the trees and the land |
| Every point has a joint, and what else the manifest asks of it | All | Final GLB | `ATTRIBUTE`, `TOPOLOGY` | Passes on the figure, the robot, the dummy, the trees and the land |
| Shader node allowlist | No other node types | Blender | None yet | Proposed |
| Rebuild from clean | Identical hash | CI, nightly | None yet | Checked by hand on one machine, also for the trees and the land |

How the gate did on assets that were broken on purpose:

| Asset | GLB check alone | With Blender's source report |
| --- | --- | --- |
| Correct stand | Pass | Pass |
| Scaled 100× | `BOUNDS`, `SCALE`, `PIVOT` | Same |
| Part renamed to `jaw_l.001` | `NODE` | Same |
| Base inside-out | `WINDING` | Same |
| Clamp pivot moved, geometry unchanged | `PIVOT` | Same |
| Face missing from the rod | **Pass (missed)** | `TOPOLOGY` |
| Exported with default options | **Pass (missed)** | `FIDELITY` |
| Default `gltf-transform optimize` | `NODE`, `PIVOT`, `SCALE`, `PARENT` | Same, plus `FIDELITY` |
| Quantised without isolating pivots | `PIVOT`, `SCALE` | Same |

Always pass the source report to `gate.mjs`. Without it, the two missed faults ship. The report is committed beside the
GLB, because GitHub has no Blender: rebuild both together.

## Physics gates

Thresholds are proposed starting points.

| Gate | Check | Threshold | Result so far |
| --- | --- | --- | --- |
| Energy, conservative labs | Largest drift over 10 simulated minutes | 0.5% | Orbit 0.27% over 1,000 orbits, pendulum 0.06% |
| Speed in pure B | Relative drift over 100,000 steps | 10⁻¹⁰ | Pass |
| Momentum, contact labs | Before and after each collision | 0.1% | Not run |
| Energy, contact labs | Rise only; losses are expected | 1% | Free spin rose 0.36% at 120 Hz |
| Gauss's law | Flux through a random closed surface against enclosed charge | 0.1% with 500 samples | 0.0014% |
| Convergence order | Halve the step, compare errors | Within 0.2 of theory | Leapfrog 2.00 |
| Replay | State hash after identical inputs | Bitwise, same build | Pass |
| Frame-rate independence | Same tick, jittery against steady frames | Bitwise | Pass |
| Cross-browser | Final state after 60 s | Relative 10⁻⁶, non-chaotic scenes only | Not run |
| Parameter sweep | Corners and 200 random points of the slider ranges | No NaN, no blow-up, invariants hold | Lab 1 chamber: pass. Around Earth: every whole degree up to 20 reaches the air or turns back as it should. Other labs: up to 24 corners and 6 points between them, no NaN: pass |

Three rules keep these honest:

- **Don't test convergence order on a closed orbit.** After exactly one revolution, a first-order method measured as order
  2.00 because errors cancel. At 0.37 of an orbit it measured 0.99, the true value.
- **Don't gate Rapier scenes on energy conservation.** Gate momentum, and a bounded energy rise.
- **Keep an exact answer beside each solver**, and test against that instead of against a saved copy of its own output.

## Every lab, without a browser

[`labs/collection/test`](../labs/collection/test/) plays each part of each lab in the catalogue. A new lab is tested as soon
as it is in the list, and labs that rest go on being tested.

- No view opens closer to its middle, or further from it, than one can zoom there. Otherwise the scene jumps when it is first turned.
  The electric car's limit lies outside its body.
- Any settings give sound numbers and words without "NaN" or half a count.
- Going back to a moment gives the same future, bit for bit.
- The start alone reaches no goal in 12 seconds. Each goal can be reached the way the lab says, within 40.
- The words fit: titles, questions, hints, and at most 122 letters under the scene.
- Numbers in the words agree with the solver, where a sentence states a result.
- The net of the free kick swings as often as the exact answer for a skin that hangs from its upper edge. For five kicks, among them those
  that reach the lab's two goals, a low one and one into a corner, it stays behind the ball, holds together at the corners, and hangs
  still again when the ball lies.

- The free kick flies exactly as without a run-up, number for number, and until the kick the ball lies still.
- For 45 settings of the kick, the shoe touches the ball as it is drawn, within 4 mm, at the moment when the flight starts and not before, and
  moves along the aim. Until 1.4 seconds after it no shoe slides, none sinks more than 12 mm into the grass, and no leg is torn from its foot.
- A moment that is shown slowly ends by itself or when it is skipped, comes back in the next run, and never comes with motion turned off.

- The sailing boat does the same without gusts. With them, the mean wind over the whole sea is exactly the same, the wind changes by a quarter at most, and both goals
  are played with the same moves as before. The boat leans just so far that its weight holds the push. The drawn waves are at most a third as high as its side.
- In `ship` the water at the hull is as high as in the solver, at every wave height and on both sides. The hull has the solver's length and width.
- Light that is thrown about many times: what falls on a sheet of air leaves it again, to a billionth, and ozone only takes some away. A very thick sheet sends back Chandrasekhar's exact share, within
  1%. Counting 120,000 single packets of light gives the same shares, within half a percent of the light that came in. Ozone makes as much of the blue overhead as a published calculation says, within 6 points.
  No sky sends down more light than comes in.
- In `sailing` the run goes on after the buoy with the time of arrival fixed, also when a frame falls between two steps. Who comes late never gets the goal for a quick way.
- In `bluesky` the drawn waves come later the closer to the shore, are never higher than 0.78 times the depth, and break near the beach on every side. The water runs up the sand and back before the next wave, without a jump.
  The Sun and its glow are drawn before all solid things, so a palm or a ship hides them.
- In `bluesky` the sky is blue overhead and warm at the horizon with a low Sun, and turns with the Sun without changing its colours. The sky that is drawn and the one
  that the sea mirrors are compared with the same numbers, also without air. The beach ends under water on every side.
  A frame that mixes the old light with the new one is never kept. In the browser, the Sun is dragged in both views, and the camera stands still also after it is let go.
- The star that falls into the black hole is compared with exact answers: how long a fall from rest takes, how long a circle takes, and how a fall straight in gets faster and narrower. Every grain keeps its energy. Where it is seen and how its light fades are compared with the solver for light and for the gas.
- In `galaxies`, the swings of the two middles get smaller one by one, and what the camera goes by never grows. The browser tests check that the far galaxies come from their picture, and that the lab runs without it.
- The stars of `galaxies` start in two arms that trail, as many on each side. The flight of both, the energy and the goals are checked as before.
- In `galaxies`, both galaxies and their names are looked for in the free part of the picture over the whole run: at 0, 57, 100 and 150 km/s,
  in both views, on two computers, two embeds and four phones. "The idea" is checked the same way. A browser test compares the names with
  the real boxes.
- The Moon's same side always faces Earth, and its lit side points to the Sun at every age. From Europe, Kenya and Australia it is turned as it really is. The script that makes its pictures checks where its seas lie.
  In `phases` the first view keeps the Moon in the picture from where it rises to where it sets, in all three places, on a phone and in steps. It turns less than 28 degrees a second. While the Moon is down it shows the Sun as it rises or sets, and looks to the east before the Moon comes up.
- In `tides` the drawn water is as high as in the solver, to 3 cm, at 100, 270 and 450 km. The largest tides come within three days of the full or the new moon, after the time that the bay needs to swing along. Without the Sun the Moon keeps its shape.
  From eight sides and at three lengths, rays through the land say which numbers have to hide. No land stands in the open sea. The valley in front lies lower than the sea, and no tree stands in the water. In part 1 the water is highest under the Moon and on the far side, wherever the Moon is put.
- Without its settings the sea's shader has the same text as before. After a change to it, compare `sailing`, `ship` and `bluesky` dot by dot, with motion turned off.
- Without gusts the wind turbine gives the numbers from before there were any, bit for bit. After a change of the wind its blades catch up as the exact
  answer says, within 0.02%. In an even wind the blades catch what the generator makes, within 0.5%. In long gusts the mean power is that of the mean third power of the wind, within 1%. No energy is lost.
- In `generator` the land reaches the mist on every side, in eight steps all round, zoomed out as far as it goes and within the limits. No hill reaches the
  lowest place of the camera.

- The skater's rock is bare only where it is steep, never at a tree, and no edge of a crag hangs in the air.
- The space station's wheels stand where its bearings are, and no arrow of a wheel runs into the housing or the next wheel. If its file is lost, a plain station is drawn.

- In `orbit` the path that is drawn at once is the one that the capsule then flies, within a few kilometres, after pushes and brakes at several places. The words
  about one push say what the physics does, and the view that goes along stays above the ground. If the light station is lost, a plain one is drawn.
- In `phases` the shadow, the Moon and the picture "From Earth" never touch, at every age and from every side. The Moon can be led all the way round.

- No city shines where the sun is up, for four suns and three turns of Earth. Without its pictures, or when they never arrive, Earth is drawn from
  its outlines. A single town counts, also at the edge of a piece. Close to the eclipse, the camera never stands inside Earth.

## The labs that rest

22 labs rest since 2026-12-29 ([DECISIONS.md](DECISIONS.md)). So that they don't rot:

- **On every change** `pnpm test` plays them like all others, and their solvers and scenes have to pass the type check.
- **Their scenes in a browser** are looked at only with a switch, which builds the site with every lab. Do it before a merge that
  touches something shared, and before each release. It isn't part of the run on GitHub.

```powershell
$env:NABLARA_ARCHIVED = '1'; pnpm test:browser; Remove-Item Env:NABLARA_ARCHIVED
```

In Bash: `NABLARA_ARCHIVED=1 pnpm test:browser`. Afterwards run `pnpm build` once, or `dist` still holds all of them.

Without the switch, [resting.spec.ts](../apps/web/tests/resting.spec.ts) checks that no page of the site, no script and no list for
the search leads to a resting lab, and that both old addresses of each say so, also without JavaScript.
[resting.test.ts](../tools/resting.test.ts) takes a name out of the list and finds that lab everywhere again.

## Visual gates

- **Contact sheets** for every asset: four angles × three passes (lit, normals with back faces in red, wireframe). An
  inside-out base looked fine when lit and showed up only in the normals pass.
- **Screenshot diffs:** fixed seed, fixed tick, device pixel ratio 1, one pinned headless Chromium with software
  rendering. Lab 1 has one saved picture per view, except that the pole view is saved with the northern lights, one more
  of the lights in 3D, three of them from the ground and one up close, and one of a flat view turned by hand. The opening page has one, and two of Earth alone, at the end of
  the movement on a wide and on a narrow page. All are taken with the words hidden, because each system has its own font.
  On the narrow page the words also decide where the picture is, so that test gives its rows a fixed height. The test of the lights up close does the same with its line of words.
  At most 50 pixels may differ. GitHub's Linux machine and a Windows PC both stay under that with the same pictures (**measured**
  2026-12-25). An earlier limit of 0.1% was too loose: it missed a push arrow drawn 10% too long, which
  changed fewer than 170 pixels.
- **After changing how a scene looks on purpose:** look at the new pictures, then save them with
  `pnpm test:browser --update-snapshots`. Then take the stills again, for the cards, each part's first moment and browsers
  without 3D: `pnpm build && pnpm --filter @nablara/web stills`.
- **Greyscale and colour-vision variants** of each field view, reviewed when the baseline is set. The 3D views of
  both parts of lab 1 were looked at in greyscale and with red-green colour-blindness on 2026-12-25: every arrow and path,
  and the light, can still be told apart.
- **Not too many browsers at once.** The suite takes 2 minutes with 6 or with 10 of them on a computer with 20 cores, but with 10 a test of
  the opening page took 12.6 s in the middle instead of 5.6 s, and one to four tests failed in four of six runs (**measured** 2026-12-26). So a
  computer of ours uses 30% of its cores for browsers.
- **Never gate frame time on CI machines.** Their software renderer says nothing about a Chromebook.

## Release checks

On physical devices:

- Frame-rate and load-time budgets from [ARCHITECTURE.md](ARCHITECTURE.md#performance-budgets).
- Switch labs 20 times: `renderer.info.memory` returns to its first-cycle value and heap growth stays under 5 MB
  (proposed).
- Finish the core task with the keyboard only, and again with a screen reader.

## The site in the browser

These run on the built site. Any console error also fails a test.

**The opening page and the page of labs** ([opening.spec.ts](../apps/web/tests/opening.spec.ts),
[labs.spec.ts](../apps/web/tests/labs.spec.ts)):

- The words and the way in work without JavaScript, without WebGL, after a failed download and after the graphics memory is
  taken away, also while the scene is still starting. Each time the page says why, and the keyboard keeps a place.
- Pause stops all drawing and counting, and people who turn motion off start paused on the same picture every time, with the
  same numbers beside it. Nothing is drawn while the picture is out of sight or the tab is hidden.
- The picture is as sharp as the screen, up to the cap of 1.5, also after the window moves to another screen. The test
  browser has three screens for this. The same is tested in lab 1.
- The line moves by arrow keys, by a press and by a drag. The explanation opens and closes from the keyboard.
- Every lab on the site has a card in its subject, with both pictures. The whole card is a link, no words run out of it, and
  links lead to the subjects.
- The search leaves the cards that fit, and the field stays in view above them. When nothing fits, a subject brings all cards back.
  Enter goes to the best card, and Back finds what was typed.
- In a lab, every lab is under its subject in the sidebar, also without JavaScript. A subject opens over the scene, which keeps
  its size. Find gives the same labs as the page of labs, and when it can't be fetched it says so.
- Every lab has words for the search, and words that people use find the lab they mean. This runs without a browser
  ([search.test.ts](../tools/search.test.ts)).
- Turning a tablet closes an open menu, on the page of labs and in a lab.

**The way between them** ([way-in.spec.ts](../apps/web/tests/way-in.spec.ts)), at 1440 × 900 and 375 × 812 where size matters:

- Earth stays where it is while the line sweeps the page, and at the end nothing else is left. The line, the words and the
  name change in the same place.
- Earth becomes the one on the card. The browser's animation is stopped at its first and at its last moment, and the two
  Earths are laid on each other: at most 1.5 pixels apart, and nearly the same colours. At the first moment, half a pixel of
  the card is allowed, which is about two on the screen: the browser blows up a small photograph of the card there, and nobody
  sees it yet. The card's earlier picture, taken from another side, fails this.
- A key goes straight on, from either half. Back, coming back to a page the browser kept, and stopping the next page find
  everything as it was, with the keyboard on the link.
- While the page of labs or the picture on its card is slow to come, the opening page stays as it is.
- With motion off nothing is animated, into a new tab it is an ordinary link, and no other link animates.

**The tab icon** ([icon.spec.ts](../apps/web/tests/icon.spec.ts)): every page names it, and its three files are there.

**Every other lab** ([every-lab.spec.ts](../apps/web/tests/every-lab.spec.ts)), both parts, opened paused:

- It draws something, with at most 80 draw calls and 100,000 triangles, shadows included. If something shiny is in the scene, the
  first count also holds 42 draws that work out once what it reflects. So `plane` counts 78 there, with 28 in its opening view.
- At 1280 × 720, 640 × 400 and 375 × 812 the words under the scene are in view, nothing is cut off, and the key, the numbers,
  the chart, the views and the note about time don't cover each other.
- The first slider follows the keyboard, and "Reset values" puts it back.
- No console error, and no problem that axe can find.
- The kicker and the dummies in `freekick` come from their models, and when a file is lost the lab runs with simple ones. So does the robot in
  `motor`, and without its file nobody sits at the wheel, and the storm in `plane`, which is a grey ceiling without it.
- The six lands come from their files, and when one is lost or damaged a simpler place is drawn.
- In `plane` the land reaches the mist on every side, in eight steps all round, zoomed out as far as it goes and within the same limits.
  It used to end behind the viewer. From the side, that half of the land is not there. The other five were looked at by hand
  (2026-12-26).

**Taking things by hand** ([taking-hold.spec.ts](../apps/web/tests/taking-hold.spec.ts)):

- The magnet beside the compass, its north end, the compass above Earth, a magnet of the motor and the charged ball can be
  taken. The pointer shows a hand, only the right sliders follow, and the scene doesn't turn. A press beside them turns the
  scene and changes no slider.
- On a phone, the compass above Earth can be pulled past both poles and stays there, also in a turned view. [handles.test.ts](../packages/lab/test/handles.test.ts) carries it between seven places,
  seen from 144 sides, so that it never gets stuck.
- The electric car goes while it is held down, more or less as it is pulled, and rolls when it is let go or the browser takes the pointer
  away. A press beside it, on its motor close by, or on a car that fills the picture turns the view and leaves the pedal alone. A second
  finger lets go of the car, and the two then zoom. With the scene paused, holding the car starts it. The praise for a goal stays when
  the car is let go. The fingers in this test come from the browser's own tools. On a real iPhone, a person held, pulled
  and let go of the car, zoomed with two fingers and turned the view and the motor (2026-12-26). All of it worked, and no menu or
  selected text came up.
- The pieces of the motor come together once and stay together. A key ends that at once, and with motion off it doesn't play.

Not part of the checks, because it takes minutes: on 2026-12-26 a script used every slider at both ends, every choice, every
button and every view of all 108 parts while they ran, 1,581 presses in all. No error came up and no scene went blank
(**measured**). Do that again after a change to the shared scene pieces.

**Lab 1** ([charged-particle.spec.ts](../apps/web/tests/charged-particle.spec.ts)):

- From the opening page through both parts to the northern lights, with the keyboard only.
- The tabs, Back and Forward switch parts without loading a page, each part opens by its own address, and ten rounds leave
  one graphics context. The keyboard never loses its place.
- The still picture and the running lab line up, so nothing jumps when one replaces the other.
- The page without JavaScript, and a failed download that is tried again.
- No WebGL, and graphics memory taken away: both say what to do, starting again works, and the keyboard keeps its place.
- At every size, the next step, the run buttons and the words are in view without scrolling, nothing moves sideways when the
  next step appears, and the scene keeps its size when the words change, also with a wide font. Only the panel scrolls, never
  the page around it.
- A number can be typed: Enter or leaving the box applies it, Escape doesn't, and one outside the range goes to the nearest
  end and says so. "Reset values" is off until something has changed, and takes that sentence away.
- Dragging a flat view turns it into the 3D one.
- The northern lights from the ground: Back, Forward, the tab and a page loaded anew all lead where they should, and the keyboard
  never loses its place. Without the download, part 2 goes on as before. The names of the
  gases never cover each other or anything else, at four speeds and four sizes.
- The way down to them: the first time the camera goes by itself, and never again. A key keeps the learner in space, also in the middle of
  the flight, and the camera is back where it was. So does anything they do while the lights come up. The button flies there, and at once if it
  is pressed again or the scene is scrolled out of view. "See all labs" doesn't come up under a finger that presses twice. With motion off
  nobody is ever taken along, and the button changes the picture at once.
- Up close: the view has its own title and words, keeps the speed that was set, and "Back to space" and down again leads to the ground. A second press on
  a view ends the camera's way there. The ruler, the key and the time label never cover each other, at five sizes.
- The names of the arrows stand still while the arrows make a whole turn.
- Nothing is drawn while paused, or once the last light is up.
- The flat view is to scale: the circle on screen has the exact radius, within half a pixel.

**Every page**, and both parts of lab 1 also with every goal done and both explanations open, at 1440 × 900, 1280 × 720,
1024 × 768, 768 × 1024, 640 × 400, 375 × 812 and 320 × 256: nothing cut off, no sideways scrolling, and no problem that axe can find.

**On an iPhone 12 Pro Max** (2026-12-27; iOS not noted), the owner tried the labs of that day. Three things were wrong: a wait on the way to
the ground and up close in lab 1, atoms that were a bit too big up close, and a compass above Earth that wouldn't go to the poles. All three
are corrected and checked in Chromium at the phone's size, **but not yet on the iPhone**.

**Not done yet:** a screen reader used by a person, a real Chromebook or Android phone, and Firefox or Safari on a computer,
where the way to the page of labs may look different. All labs ran on one real iPhone; see [ARCHITECTURE.md](ARCHITECTURE.md#performance-budgets).

## Accessibility checks

- Every action has a DOM control that is reachable by keyboard and has a name and a value.
- The state summary matches the solver state at fixed ticks. It is a pure function, so unit-test it.
- Automated accessibility checks run on every lab page. They find only some problems, so they don't replace the manual
  pass.
