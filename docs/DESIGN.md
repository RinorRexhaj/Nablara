# DESIGN.md

How a lab looks, behaves and stays usable by everyone. Apart from the choices marked as the owner's, these are working
defaults: no learner has tested them yet.

## Principles

1. **Guide by what the scene allows, not by instructions.** If a learner needs a tutorial, fix the lab.
2. **Constrain the camera and the handles.** Free movement in 3D is where learners get lost.
3. **Show one idea at a time.** Everything on screen helps explain it or gets removed.
4. **Never let 3D distort a measurement.** Compare and measure in flat views or in the HUD.

## The look: Drawn and real

The opening page, the page of labs and both parts of [lab 1](../labs/charged-particle/) show it. Exact values are in
[tokens.css](../packages/controls/src/tokens.css), and a test checks their contrast.

**Chosen by the owner.** Ask before changing these:

- **One calculation, shown two ways.** "The idea" is always a drawing on a pale workbench. "In the real world" is always
  the real place, such as the night sky in lab 1. Cards and the opening page repeat that pair.
- **A real place can be by night or by day.** Night is dark, with pale lines. Day has a sky, the sun, shadows and grass
  (`day: true` in a lab's `index.ts`). By day are `freekick`, `generator`, `skater`, `coaster`, `motor`, `drone`, `sailing`, `boom` and, under a storm, `plane`.
- **A real place has an interesting background:** a landscape, a street or a park that belongs to the example. It needs no
  crowd and no small details. It is paler and quieter than what the lab is about, and never hides it.
- **The interface is black, white and grey.** If something is coloured, it is physics.
- **One dark interface.** There is no light theme at launch.
- **Headings use Barlow**, served from our own files.
- **Earth is drawn with real coastlines**, from Natural Earth's outlines. In the real world it also has terrain, lakes, and city lights by night.

**Working defaults.** These came with the prototype and the owner has not approved them one by one. The same goes for the
reserved colours, the arrow names, and the sidebar and tab rules further down.

- **Only the scene changes between the parts.** Controls keep their place and their look.
- **Text uses the device's own font.**
- **Corners** are 4 px on controls and square on scenes.
- **Every control answers in the same way.** Under the mouse it gets one step lighter, pressed two steps. The main button
  stays solid and gets darker. The keyboard's place has a white ring. Nothing moves or grows.
- **A control that is off** is faint, keeps its place for the keyboard, and says why. Only "Reset values" uses it so far.
- **Two control heights:** 44 px for buttons people press often, 36 px for the rest. The small ones take a touch a little
  outside their edge.

## Interaction rules

| Element | Rule | How to check it |
| --- | --- | --- |
| Camera | Two or three named presets: "3D", and one or two flat views that show the idea best. Where one stands in a place and looks at the sky, both are named by what they show (`bluesky`, `phases`). Orbit has no roll and a clamped pitch. Dragging an object never orbits. Where a thing is so large that the camera could get inside it, the view limits how close one can zoom | The core task can be finished without orbiting |
| Projection | Set by the preset: "3D" has perspective, and the flat views are orthographic and to scale. Turning a flat view by hand goes back to 3D | In orthographic presets, on-screen lengths match state within 1 px |
| Section cut | A capped clip plane that snaps to symmetry planes | No see-through shells at any snap position |
| Direct manipulation | A thing that can be taken moves along a line, on a plane, on a ball or anywhere in the sky, and changes one or two settings that also have a slider. The pointer becomes a hand over it. Where the way isn't obvious, a line shows it while the thing is held. A thing can also be its own pedal: it acts while it is held, and stops when it is let go. If it fills the picture, a press on it turns the view | No drag moves an object along the view direction. The slider follows, keeps its steps, and stops where it ends |
| Depth cues | A drop line and ground shadow for every free object | Two objects at different depths are told apart in a still image |
| Readouts in the scene | At most three, at the top right, for what the learner tries to reach. One small chart at the bottom right, for something that has to be seen over time | Legible at the default preset on an 11.6-inch screen. They cover neither the key nor each other |
| Arrows in the scene | Named in plain words, beside a small arrow drawn like the one it names. The names never turn with the arrows: they stand above the turn, clear of the arrows where there is room, and move only as the turn itself moves along. Length is in proportion to the value. If the values differ too much for that, the length grows more slowly and the lab says so | Over one turn the names stay in place, or only glide along |
| Readouts in the HUD | Anything compared, recorded or plotted | Each in-scene value also has a text twin in the DOM |
| Reset and scrub | Same seed and inputs give the same state | State hash matches after reset and after seek |

Whether learners do better with presets only, orbit only, or both is unknown (U1). Presets are the default until the
camera study runs.

## Accessibility contract

A canvas exposes nothing to a keyboard or a screen reader, so **every lab ships a parallel set of real DOM controls**.
This is part of done, not a later pass.

- **Keyboard:** each draggable is a focusable slider or 2D-move control with arrow keys, larger steps on Page Up and Page
  Down, and a text value.
- **Pointer:** every drag also has a single-pointer alternative, as
  [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) requires.
- **State summary:** a pure function turns solver state into a sentence, for example "Proton moving right at 2.0 m/s.
  Field points toward you. Force points down." It updates a polite live region when the situation changes in kind, not on
  every frame.
- **Directions:** summaries name directions relative to the current preset and also as axes, because "left" changes when
  the camera moves.
- **Motion:** every lab can be paused and stepped. One press of Step moves by an amount the learner can see, not by one solver
  step. Respect `prefers-reduced-motion` for anything decorative.
- **Target:** WCAG 2.2 AA for all controls and text.

## Colour and field visuals

- **Each colour has one job in every lab.** Steel blue is a field, and whatever is carried along by a flow. Pink with + is
  positive. Teal with − is negative. Orange is a push. Ink on the bench, or white in the dark, is the direction of travel.
  Red is hot, or too much.
- **Two or three things of the same kind**, such as the stars in `threebody` (which rests), may use pink, steel blue and teal to be told
  apart. Nothing in that lab has a charge.
- **Real light has its real colour**, and so do a few things that people know by theirs, such as blood. The colour of a
  wavelength comes from [`colour.ts`](../packages/sim/src/colour.ts).
- **Green is light, or by day grass and trees.** Light comes from the sky or from a lamp that is green. Green is never a
  button, a tick or an arrow. In lab 1, every light marks one computed landing. From the ground
  it is the learner's own, so nobody gets down there before a particle has landed.
- **The camera moves by itself only in two places.** One is the first way down to the northern lights in lab 1. It says so before, and any key or
  press stops it. The other is the close-up after a goal in the free kick: a button and Escape skip it, and so does taking hold of the scene.
  Neither ever happens for people who turn motion off. Between "From the ground" and "Up close" it moves too, but only when asked.
- **It may go along with one thing that moves**, as with the drone in `drone` and the boat in `sailing` (`kit.follow`). It only slides, and never turns or zooms by
  itself. So the thing stays where it was in the picture, and zooming leads to it. In `galaxies` it leads to the nearer of the two. This stays on for people who turn motion off, because
  otherwise the thing leaves the picture. In `orbit`, the view "With the capsule" also turns with it (`kit.ride`), because what is below has to
  stay below. It is never the view that a lab opens with.
- **By day, paths and arrows have the bench's colours with a white edge**, so that they stand out from grass, sky and people
  alike. The words over the scene stand on pale plates.
- **The light has the shape of the real aurora:** folded curtains along the magnet's lines, sharp and green at the lower
  edge, with rays that fade to red. The folds and rays are drawn, not computed, and the page says so. From the ground, the colour at
  each height is computed. There each gas also has a shape: a dot for oxygen, and a square on its corner for nitrogen.
  Up close they look as they are: one ball for an atom of oxygen, two for nitrogen.
- **Sign** is carried by hue and a glyph (+, −, arrowhead), never hue alone.
- **Magnitude** is carried by lightness and length.
- **A field may move.** Needles swing into place as real ones do, and lines bend while something turns, because the solver works
  that out. Marks that run along a line only show its direction, and the lab says that nothing flows there.
- **Line density never carries magnitude alone.** Flat slices of a 3D field get the spacing wrong, so learners would read
  a false strength.
- Every field view must still read in greyscale and with common colour-vision differences.

## Materials

- Plain material colours with no textures by default. A map drawn from outline data, like Earth's land, is the exception.
- **Metal shines, plastic is matte and dull yellow, glass is clear** ([`finish.ts`](../packages/scene/src/pieces/finish.ts)),
  where people have to tell them apart or know the thing by its shine.
- **Car paint and windows mirror a sky and hills that are drawn, not the scene.** They do it more the flatter you look at them, as real ones do.
  The lab says so. The car is pale as a pearl, and its lines of light are white and red, because every other colour already means something.
- **A clear sky by day** follows how air scatters sunlight, as in `bluesky`, and each lab gives it the place of its sun. With a low sun (`whole`), ozone and all rounds of scattering count too. Its haze must stay darker than
  white lines that mean something, such as the wind.
- **The open sea is `@nablara/scene/sea`.** It goes to the horizon on every side. Its waves are only drawn, at their real size and speed on a clock of their
  own, and the lab says so. For people who turn motion off they stand still, also after Play. The water of lakes and rivers stays the older `Water`.
  A long wave of a solver can run under them (`swell`), and is then exactly as high as the solver says. `shine` gives the sea another light, such as a sunset.
  Where there is a beach (`shore`), waves slow down, stand up and break on it. Water never just ends at the sand.
  Where the sea glitters, the Sun stands in the sky too (`Orb`), low enough that one sees it when looking there from close over the water.
  A bay with a tide of its own can be a part of it (`bay`), cut open toward the viewer.
- **The Sun or the Moon in the sky is an `Orb`** from `@nablara/scene/pieces`: its true size, and a glow so that one finds it. Where the shape of the Moon matters, it is drawn larger, and the page says how much.
- **The Moon is always the real one** (`@nablara/scene/moon`), and a pale one in "The idea". Its same side faces Earth, and its lit side points to the Sun.
- **One low, warm sun, soft shadows and the colours of film** are on trial in `motor` only. Every colour with a meaning stays as it is there.
- One shared library of 8 to 12 materials across all labs, so they look like one product.
- Apparatus stays quiet and neutral. The physics gets the colour.
- **By day, things keep the colours that people know**: grass, shirts, a sky. No shirt has the colour of an arrow or a path,
  and nobody wears the colours of a real club on purpose. What is far away is paler.
- **People are clean, softly lit figures with real shapes, not photos.** They are always dressed, and drawn from one model
  ([ASSETS.md](ASSETS.md#the-figure)). The kicker in `freekick` and the skater in `skater` are such figures, dummies stand in the wall of `freekick`, and a robot drives the car in `motor`. All other labs still have the plain
  person made of tubes, or none.

## Layout and states

- Everything works at 640 × 400, the smallest embed.
- **The scene is the largest thing on the page.** What is happening is said directly under it,
  with room for three lines, so the scene keeps its size when the words change. Where a lab has little width, the words
  stand above the buttons. The scene also says how much time is slowed down at that moment, or that it isn't.
- **Moving things stay inside the scene.** Where a particle starts near an edge, the scene leaves room there for its arrows.
- **Left sidebar: where am I?** A strip with an icon and a word for each place, chosen by the owner from four prototypes: the way
  home, Find, all labs, and the subjects. A subject without a lab isn't there, so today there are seven. It looks the same on every page, and the place where you are is marked.
  - **In a lab a subject opens a column** with its labs and their questions. The column lies over the scene, so the scene never
    changes its size. Escape, the cross or a press beside it closes it.
  - **On the page of labs a subject leads down to its cards**, and the strip marks the subject in view.
  - The strip is 84 px wide, and 64 px in windows less than 1300 px wide. There a wider one would push the words under the scene
    above the buttons, and the scene would lose height.
  - On small screens the strip is behind a menu button, with the labs of the open subject beside it.
- **Right sidebar: what can I do?** In this order: the lab's question, one sentence, controls, things to try, what is
  simplified, the rule.
- **Phones, from top to bottom:** the question, the tabs, the scene, what is happening, the panel, and the run buttons where
  a thumb reaches. Only the panel scrolls. What the lines mean is a fold in the panel there, and in small embeds.
- **Every value can be set in two ways:** a slider, and a number to type. A number outside the range goes to the nearest
  end, and a line says what the range is. "Reset values" brings back the starting ones.
- **A new run waits until the value settles.** While someone drags a slider or holds an arrow key, the scene shows the new
  value and its start, and nothing moves yet. The run begins 0.3 s after the last change, or at once when the slider is let go.
  Values that act while the scene runs don't wait: there the learner should see the answer under their finger.
- **The two parts are two wide tabs above the scene**, in the same place in every lab and at every size. The open tab takes
  the colour of the scene, and a finished part shows a tick. The tabs are links, because each part has its own address.
- **A learner can start with either part.** When the first is finished, "Next part" leads to the second.
- **The next step has one place: the end of the bar with the run buttons.** It is always in view and never covers anything.
- **A goal counts only after the learner has done something.** What runs on arrival can't tick one, and doesn't look as if
  it should have.
- **A goal means what its words say.** Anything that looks like it counts, and a near miss gets a hint on what to change.
- **The first sentence says what the learner is looking at**, before it asks for anything.
- **Never a dead end.** What isn't built yet is plain text that says so, or isn't shown at all. Today every lab in the list
  works. An old link to a lab that rests leads to a short page: "This lab is resting. It may come back." Its button leads to all labs.
- **The way in**, chosen by the owner: opening page, page of labs, lab. A lab has no start screen of its own.
- **Opening page:** a live scene that runs by itself, with a pause button. For people who turn motion off it waits, paused.
  The words and the button never wait for the 3D.
- **From there to the page of labs**, chosen by the owner. It takes about a second and a half, in this order:
  1. The line sweeps the page. Earth doesn't move.
  2. At the end of the sweep the magnet's lines fade and the particles sink into Earth.
  3. Earth goes to its place in the lab's card, where it is the Earth in the picture: same side, same light, same size.
  4. The rest of the page comes in while Earth is still on its way.

  The words never leave before the next page is here. A press or a key goes straight to the end. For people who turn motion
  off, without 3D, in a new tab and when the next page is slow to come, it simply opens. No other link has a transition like
  this one.
- **One sun:** Earth is lit from the same side on the opening page, on the card and in the lab.
- **Page of labs:** the labs stand under their subjects, as the owner asked. On top is a field that narrows the cards. Where the strip is hidden, links to the subjects stand below the field. Each lab has a
  small card with a picture of both parts, its question, and what to do in it. The whole card is the link. The size of the
  cards is a working default.
- **Finding a lab:** the same words find the same labs everywhere. On the page of labs the cards themselves narrow, and in a lab
  Find opens a column with a list. Ctrl+K or ⌘K goes there from any place. Enter leads to the best lab.
  - It looks in the labs' own words and in everyday words written for each lab, so "football" finds the free kick.
  - When nothing fits it says so, and a press on a subject brings all cards back.
  - What was typed on the page of labs comes back with the Back button. It stays in the history of that tab. It is never sent
    or stored anywhere else.
- **Opening a lab:** the words and a still picture show at once, then the running lab takes their place without anything
  moving. For people who turn motion off it opens paused. Only a lab embedded in another site waits for a press.
- **A part may arrive:** its settings run once from other ones to the start, in at most three seconds, while time stands still.
  Any key or press ends that at once, and with motion off it doesn't happen. So far only the motor does it, to show its pieces.
- **A view may have its own time**, as the close view of the car's motor has. The note about time then changes with the view.
- **Loading:** procedural geometry first, authored apparatus when it arrives.
- **Errors:** WebGL unavailable, WebGL context lost, and asset failed to load each need a plain message that says what the
  learner can do next.

## Writing

- Plain language, short sentences, no unexplained symbols.
- Every quantity shows its unit.
- Labels name the thing ("Magnetic field"), not the variable, and leave the symbol to
  the optional detail.
- Assume no physics background. Explain in everyday words first, then name the concept.
- Keep equations out of the main view. Offer them as optional detail.
- The product is written **Nablara**, never "nablara" or "NABLARA".

## Sound

`boom` and `siren` can be heard. The sound is made live in the browser from the solver's numbers ([sound.ts](../packages/lab/src/sound.ts)); nothing is recorded.

- **Off until somebody presses "Sound".** It is a real button beside the views, for mouse, finger and keyboard.
- **A limit on the volume** that a test checks: no sample leaves the page above 0.3 of what the loudspeakers can do.
- **It stops** with Pause, at the end of a run, when the part changes, and when the page is left or hidden. A note under the button says so for a few seconds.
- **Everything that is heard can also be seen or read,** so the lab works without it.

## Not decided yet

- [ ] Logo. The ∇ triangle is an obvious candidate. The tab icon, a globe half drawn and half real, doesn't decide it. Wait for the trademark check before paying for one.
- [ ] A light theme. Wait until learners ask for one.
- [ ] The text font. Each device uses its own today, so line lengths differ a little.
- [ ] The material library itself.
- [ ] Sound that stands for numbers (sonification). It helps some learners, but it needs its own design. The sounds of a place are built, see below.
