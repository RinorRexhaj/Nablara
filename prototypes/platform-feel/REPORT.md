# How Nablara should look and feel

25 December 2026. Throwaway prototype.

**Chosen by the owner: "Drawn and real".** It shows one calculation two ways: as a pale drawing on a workbench, and as the
real place. Your two-part rule becomes the look of the whole platform, so people can see where they are without
reading a label.

To see it, run `npm ci` and then `npm run dev` in this folder and open <http://localhost:5182>. That page links to all
three directions and every page and state. Pictures are in [screenshots/](screenshots/).

## The three directions

| | What it is | For | Against |
| --- | --- | --- | --- |
| **1. Drawn and real** (chosen) | One calculation, split down the middle: a drawing on the left, the night sky on the right. Every page repeats that pair. The interface has no colour, so colour always means physics. | Explains the product in one picture. The two parts can't be confused. Works for any topic. | Two scenes to design for every lab. The plain interface depends on good scenes. |
| **2. Filings** | A daylight poster: huge black type and thousands of compass needles that swing into line with Earth's field. One red. Controls sit in a tray under the scene, with no sidebars. | The boldest first impression, and the brightest. | Tied to magnets. The two parts look alike. The tray eats height on small screens. |
| **3. Tracks** | An old particle-detector photograph: dotted tracks on black, typed labels, one amber. The scene fills the page. | The most atmosphere. | Feels like a research archive, which can put off beginners. Typed text is slow to read. |

Directions 2 and 3 have an opening page and one lab screen each. Their part switch is only a picture.

## What I found

**Other sites** (visited 25 December 2026)

| Site | Works | Doesn't | For Nablara |
| --- | --- | --- | --- |
| [Bartosz Ciechanowski, Moon](https://ciechanow.ski/moon/) | One idea per scene. Words are coloured like the thing they name | A long article; the 3D waits below the text | Tie words to colours in the scene |
| [NASA Eyes](https://eyes.nasa.gov/apps/solar-system/) | The scene is the page, with a live clock | Tiny labels overlap | Say it is live. Keep labels few |
| [earth.nullschool.net](https://earth.nullschool.net/) | Real data is the whole opening | Explains nothing; controls are hidden | Let physics be the picture, then add words and a button |
| [Chrome Music Lab](https://musiclab.chromeexperiments.com/Experiments) | Big pictures, play first | Tiles have no names or questions | Lead with a picture and a question |
| [The Deep Sea](https://neal.fun/deep-sea/) | Clear in one glance, one action | Made for one topic only | Give the opening page one move |
| [Fireflies](https://ncase.me/fireflies/) | A live simulation you can touch at once | Small text over a moving scene | Keep the scene away from the text |
| [PhET](https://phet.colorado.edu) (quality benchmark) | The same frame every time, good filters, keyboard support | The catalogue is mostly nouns; many controls at once | Same frame, but questions first and fewer controls |
| [oPhysics](https://ophysics.com/em7.html) (same topic as lab 1) | Covers the same idea in full | Symbols and powers of ten first; nothing moves until Start | What to avoid for beginners |

**Lab 1, seen as a first-time visitor.** *Good:* the opening question and one skill ("Aim") that carries across both parts. *Confusing:* green means button, success and aurora; the two parts
look the same; the explanation is far from the action; the goals are below the fold on phones; and the ending never
returns to the question. The aurora was a painted ring. In this prototype every light marks where a computed particle
landed.

## Answers to your questions

- **First five seconds.** Feel: "this is real and it is moving". Understand: "I can change it". So the opening page is
  a live scene, one sentence and one button.
- **Left sidebar: where am I?** All labs, with their number and whether they are built. It closes to a strip of numbers
  inside a lab. On small screens it becomes a menu button.
- **Right sidebar: what can I do?** In this order: one sentence, controls, things to try, what is simplified, the rule.
  "What is happening" moved out of it, to directly under the scene. On phones the controls scroll below the scene,
  which stays in view.
- **Moving between parts.** Two wide tabs above the scene, in the same place in every lab and at every size. The open
  tab takes the colour of the scene below it. Finishing part 1 brings up a button to part 2.
- **Should the parts look different?** Yes, in the scene only. "The idea" is always the pale bench. "In the real world"
  is always the real place. The controls never move.
- **Dark or light?** One dark interface for launch. The two parts already give a light scene and a dark one.

## Colour, type and layout

- **The interface is black, white and grey.** If something is coloured, it is physics.
- **Reserved colours:** steel blue for the field, pink with + for positive, teal with − for negative, orange for a push,
  and ink or white for direction of travel. **Green is only the light of the sky.** It is never a button or a tick.
- **Type:** Barlow, a road-sign style, for headings on every device. Text uses the device's own font.
- **Layout:** the scene is always the largest thing. Corners are 4 px on controls and square on scenes. Every value is
  in one file, [src/tokens.css](src/tokens.css), which the pages and 3D scenes share.

## Checks

Machine: Lenovo 83F3 laptop, Core Ultra 7 255HX, built-in Intel graphics, 165 Hz screen, Windows 11, Chrome 159. Every
number is **measured** unless marked.

| Check | Result |
| --- | --- |
| Download, compressed with Brotli | Opening page 169 KB; Explore 126 KB; running lab 227 KB. The budget in ARCHITECTURE.md is 600 KB (**proposed**) |
| Words and button on the opening page | 8 KB (gzip), before any 3D loads |
| Frame time at 1440 × 900 | 6.1 ms on all five live scenes (pixel ratio 1), the limit of this screen. Our code uses 0.1 to 0.3 ms of it (median) |
| Same, processor slowed 6 times | Still 6.1 ms; our code uses 1.9 to 2.4 ms (median). This does not slow the graphics chip, so it is **not** a Chromebook result |
| Text contrast | Lowest colour pair 4.81 to 1. Against the real pixels behind it, all page text passes. Labels that move inside the scene can dip for a moment when they cross something |
| Keyboard only | Opening page to glowing sky works, with focus always visible |
| Greyscale | Signs, arrow names, arrow shapes and the two parts still tell apart without colour |
| Other states | Reduced motion, no WebGL and a lost 3D scene all behave. Nothing is drawn when paused, off screen or in a hidden tab |
| Sizes | 20 pages and states at 1440 × 900, 1280 × 720, 640 × 400 and 375 × 812: no sideways scroll, cut-off text or console errors |
| Tests | Type check passes. 12 tests pass, including lab 1's 4 physics tests and 3 for the map |

**Known simplification:** the ring of light lands near Copenhagen. On a calm night the real one is farther north, near
Tromsø. Lab 1 starts its particle 3 Earth radii out, and real ones come from farther away. The lab says so.

**Not done or not checked:** no learner has tried it. No Chromebook, real phone, Mac, Firefox or Safari was used. No
screen reader was run. The embed was tried in a test page, not in a real learning platform. The lab can pause but not
step, and its spoken summary doesn't give directions yet; DESIGN.md asks for both. Pictures for labs 2 to 5 are drawings, not
simulations. Lab 4 shows a Newton's cradle only as a stand-in; PRODUCT.md still leaves that choice open.

## What the owner decided

All on 25 December 2026. The rules are now in [DESIGN.md](../../docs/DESIGN.md#the-look-drawn-and-real) and the reasons in
[DECISIONS.md](../../docs/DECISIONS.md).

| Question | Answer | What changed |
| --- | --- | --- |
| Which direction? | Drawn and real | Filings and Tracks stay here to look at, and go no further |
| One free heading font? | Yes | Barlow, one 23 KB file, under the [Open Font License](src/fonts/OFL.txt) |
| One dark interface at launch? | Yes | Nothing to change |
| Coastlines on Earth? | Yes | Land from Natural Earth, which is public domain. The map is turned so that the poles of Earth's magnet are in the right place |
| "Science you can steer"? | Fine for now | Kept as a working default |
