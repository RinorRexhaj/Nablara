# DECISIONS.md

What was decided, why, and what would change it. Add new rows at the top of the right table.

- **Owner decided:** made by the owner. Don't change it without asking.
- **From the brief:** the owner's starting assumption. Treat it as fixed unless there is a strong reason to raise it.
- **Working default:** recommended by the December 2026 architecture investigation and not separately approved by the
  owner. Build on it, and raise it if the evidence changes.

## Owner decided

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-26 | **The names of the arrows stand still.** They used to sit at the tips and turn with them. | Asked for by the owner: words that spin are very hard to follow. Each name now has a small arrow like its own, because its place no longer says which arrow it means. |
| 2026-12-26 | **Once the sky glows, the other particles come in faster.** | Asked for by the owner. The learner's own particle has to be slow enough to follow. The others only have to be seen arriving. |
| 2026-12-26 | **The lights have the shape of real aurora, at a height that fits Earth.** | Asked for by the owner: plain sheets of light looked too simple. The rule that each light marks a computed landing stays. |
| 2026-12-25 | **From the opening page, Earth goes to its place in the lab's card.** The line sweeps the page, the particles sink into Earth, Earth moves, and the page comes in around it. The steps are in DESIGN.md. | Chosen by the owner from four prototypes on the branch `feat/opening-transition`. The others were the sweep alone, the whole picture moving to the card, and the camera riding in. A close-up of Earth and lines flying outward were tried and dropped. |
| 2026-12-25 | **Only a lab that works gets a card on the page of labs.** The others are short rows under "Not built yet". | Chosen by the owner from sketches of this and of equal cards. What can be opened leads, "Not built yet" is said once, and the page is half as long on a phone (**measured**: 1,027 px instead of 2,027 px). |
| 2026-12-25 | **One look for the controls, and the next step in the bar under the scene.** Details are in DESIGN.md. | Chosen by the owner from sketches. A note in the panel used to cover the controls, and on a phone no control was fully in view when a lab opened. |
| 2026-12-25 | **The way in: opening page, then a page of preview cards, then straight into the lab.** A lab has no start screen of its own. | Chosen by the owner. The cards already show what a lab is, so a second preview was one press too many. Click to start stays only for labs embedded in someone else's page. |
| 2026-12-25 | **Scenes are plain three.js; React draws the controls.** No React Three Fiber. | Approved by the owner. It saves about 70 KB per lab page (measured), and both prototypes worked without it. Replaces the earlier default of React Three Fiber. |
| 2026-12-25 | **The tools:** pnpm, Vite, TypeScript 7, Node's test runner, Playwright with axe, Biome, and GitHub Actions. | Approved by the owner. pnpm keeps 3D and page code out of the physics package. Node already ran our tests, so no test library was needed. All are free to use. |
| 2026-12-25 | **The look is Drawn and real:** a pale drawing for "The idea", the real place for "In the real world", and an interface with no colour. Rules are in DESIGN.md. | Chosen by the owner from three prototypes. It makes the two-part rule visible on every page, and leaves colour free to mean physics. The cost: every lab needs two scene designs. |
| 2026-12-25 | **One dark interface at launch.** No light theme yet. | One theme to build and test. The two parts already give a light scene and a dark one. |
| 2026-12-25 | **Headings use Barlow**, one weight, served from our own files. | Without a font file, headings looked different on every device. It is under the Open Font License, which allows this. |
| 2026-12-25 | **Earth is drawn from Natural Earth's outlines** (1:110m land). | Without coastlines it looked like a blue ball. The data is [public domain](https://www.naturalearthdata.com/about/terms-of-use/). It is a drawing, not a physics result, so the live-only rule still holds. |
| 2026-12-25 | **Every lab has two parts: the idea, then a real-world example running on the same physics.** For lab 1 that is the northern lights. Rules are in PRODUCT.md. | The owner's idea. The real example gives curious people a reason to care, and part 1 gives them what they need to understand it. The cost: about two scenes per lab. |
| 2026-12-25 | **The audience is anyone curious.** Less notation, no assumed physics background, no ties to a course. | Chosen by the owner over high school and first-year university. It widens the reach, and means labs must explain themselves without a teacher. |
| 2026-12-25 | **The product is called Nablara**, from nabla (∇). | Chosen by the owner after "Vectra" clashed with Vectora, a browser-based STEM simulation product, and with trademark listings for software. A web search found no product called Nablara. The trademark registers have not been searched. |
| 2026-12-25 | **Every lab computes its physics live in the browser**, with its own solver. No imported or precomputed results. | The learner can change any value and get a real answer. The cost: field labs need shapes with an axis of symmetry for now. |
| 2026-12-25 | **PhET is a quality benchmark only.** Nablara presents scientific simulations in 3D and copies nothing from PhET. | Different product, original content. Its licence is therefore not a constraint; its trademark still is. |

## From the brief

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12 | **TypeScript in the browser, with three.js** (React Three Fiber or plain). | The owner's assumed stack. |
| 2026-12 | **Apparatus comes from an automated Blender pipeline**, scripted or driven by an agent. | The owner's assumed asset pipeline. The bake-off in ROADMAP can still stop agent-made modelling. |

## Working defaults

| Date | Decision | Why | What would change it |
| --- | --- | --- | --- |
| 2026-12-26 | **The curtains are 0.15 Earth radii high, about 950 km.** They used to be 0.34. | The real lights reach from about 100 km to about 500 km (**sourced**, [NASA](https://science.nasa.gov/earth/earth-observatory/auroras-dancing-in-the-night)). At true height they would be under 10 pixels high on a laptop. The lab says they are about twice as tall. | A view that goes closer to the pole |
| 2026-12-26 | **The other particles fly four times as fast to watch**, so time is slowed 2 times instead of 8. They set off over about two and a half seconds. | It is the same physics with more steps in each frame, never longer ones. The label in the scene changes with it. If they all left at once, the ring would be over in a second. | It is too much for a Chromebook (S2) |
| 2026-12-26 | **Part 2 starts at 90°**, where the particle only circles above the equator. It used to start at 50°. | At 50° it was already trapped, which is the first goal, and nothing was ticked. | Learners don't find the slider |
| 2026-12-26 | **A spiral counts as tight when its turns are under 5.5 cm in radius and under 10 cm apart.** Before, only the radius and a range of aims counted. | The old rule refused closely wound coils and accepted loose waves. Two limits also mean that no single slider is enough. | People who think they made one and get no tick |
| 2026-12-26 | **In part 2 the scene stands a little left of the middle.** | The particle starts on the right, and its arrows were cut off there. Moving the picture keeps Earth's size, and the scene still turns about Earth. | A view with something important on the left |
| 2026-12-26 | **The movement to the page of labs starts only once that page and its picture are here.** If that takes more than a second, the page opens without the movement. | The movement takes the words away. On a slow connection it left Earth alone on a dark page for up to 8 seconds, with nothing to press (**measured**). The cost: the button answers later, by the time it takes to fetch the page and the picture. | People press the button twice because nothing seems to happen |
| 2026-12-25 | **Earth has the same sun everywhere**, behind it on the right. In lab 1 it used to come from the front left. | The Earth that leaves the opening page has to be the one on the card, and the card shows the lab. The lights also stand out more on the darker side. | A view in which too much of Earth is in the dark |
| 2026-12-25 | **The browser animates between the two pages.** They stay two separate pages. | No page router and no library, and every page still opens by its own address. | A browser many visitors use can't do it, and they miss it |
| 2026-12-25 | **On small screens the lab's question takes the place of the Nablara name** in the top bar. The name is in the menu. | The question gives the lab its meaning, and there is room for one of them. | People say they don't know whose site they are on, or embeds need the name |
| 2026-12-25 | **The sidebar has no lab numbers.** Folded, it shows only the way home and to all labs. | A number says nothing about a lab, and a strip of them stops working at 50 labs. | People who switch between labs a lot |
| 2026-12-25 | **The praise for the last goal ends with what to do now**, and the closing answer of lab 1 comes when the last light is up. | One place for words, and the learner sees the whole ring before reading why it is there. | Learners leave before the last light, about three and a half seconds after the first (**measured**), or before the closing answer, about five seconds after it |
| 2026-12-25 | **Each part of a lab has its own address**, and the tabs are links. Inside the lab they switch parts without loading a page. | A teacher can share the northern lights directly, and Back works. The words of each part show before any script runs. | More parts per lab, or the two ways of opening a part drift apart |
| 2026-12-25 | **Around Earth the learner changes only the aim.** Speed and strength stay fixed, and the charge is always positive. | Earth's magnet can't be changed, and the aim is what decides between trapped and through. It is also what part 1 teaches. | People ask what a faster particle would do |
| 2026-12-25 | **After the learner's particle lands, 56 more follow from every side**, aimed no wider than the learner's. | One landing is a spot, and the question is about a ring. Every one is computed, so all of them reach the air for the same reason. | Learners think they launched all of them |
| 2026-12-25 | **Around Earth the push arrow grows with the cube root of the push.** Both arrows are left out where one turn takes under 0.15 s to watch, unless it is paused. | The push is over 40 times stronger near the air than at the start (**measured**), and the arrows would flicker there. The lab says both. | A better way to show a large range |
| 2026-12-25 | **The camera keeps its distance on narrow stages** and sees a wider angle instead. | Moving back changed the perspective, so the still picture didn't line up with the live scene. | A phone view that needs its own composition |
| 2026-12-25 | **A lab opens paused for people who turn motion off.** Everyone else sees it running at once. | A lab now starts without a press, so nobody has asked for the movement yet. | People with motion turned off say they expected it to run |
| 2026-12-25 | **A lab's words and a still picture are plain HTML**, laid out exactly like the running lab. React and three.js load behind them and take over. | The question shows at once, even on a slow connection, and nothing jumps when the lab arrives. | The two layouts become hard to keep the same |
| 2026-12-25 | **The opening page uses no React.** | It has one slider and two buttons. That keeps its whole download at 160 KB (**measured**). | It grows controls that change a lot |
| 2026-12-25 | **Flat views are drawn to scale, and the lab opens in 3D.** Lab 1's planned order was the other way round: along the lines first. | The spiral is the thing to see, and along the lines it looks like a circle. Lengths can be trusted in the flat views. | The camera study (S3) |
| 2026-12-25 | **What isn't built yet is shown as text, never as a link.** | People see where Nablara is going and never reach a dead end. | The first public release, if it hurts trust |
| 2026-12-25 | **One saved picture per view for every system**, with words hidden and at most 50 pixels different. | One set of pictures to look after. GitHub's machine and a Windows PC both stay within that. | A scene that the two draw differently |
| 2026-12-25 | **New package versions wait three days** before we accept them. GitHub Actions are pinned to a commit. | Gives a hijacked release time to be caught. | An urgent security fix: allow that one version by name |
| 2026-12-25 | **Every solver lives in `packages/sim`**, not in its lab's folder. | That is the one place where importing three.js or React fails. | Nothing foreseeable |
| 2026-12-25 | **The opening headline is "Science you can steer".** The owner called it fine for now. | It says what is different here in four words. | A better line |
| 2026-12-25 | **The map is turned to fit the magnet**, not the other way round. | The solver's magnet stands straight up. Turning the map by [NOAA's 2025 pole position](https://www.ncei.noaa.gov/products/wandering-geomagnetic-poles) puts the magnet's poles in the right place and leaves the solver alone. The lights still land too far from the poles: 54° magnetic latitude (**measured**), against an edge of about 66° on a calm night (**sourced**, [NOAA](https://www.swpc.noaa.gov/content/tips-viewing-aurora)). The lab says so. | A lab about Earth's spin, or a start point farther out |
| 2026-12-25 | **Aurora light is drawn only where computed particles land.** | A painted ring would break "nothing is played back". | It is too slow on a Chromebook |
| 2026-12-25 | **Repo docs are the working source.** The investigation in Claude Docs is background and is not kept in sync. | One place to edit. Agents working here can't always open the private doc. | Nothing foreseeable |
| 2026-12-25 | **Fields with dielectrics or conductors are solved live on one axisymmetric slice**, in a worker. | Replaces a precomputed field, which the live-only decision rules out. Measured: 43 to 68 ms per change, within 1% of exact at ordinary permittivities. | It is too slow on a Chromebook |
| 2026-12 | **A topic earns full 3D only by the rule in PRODUCT.md.** | Flat slices of 3D fields mislead, but 3D adds nothing to circuits or graphs. | Learners do as well with the 2.5D version |
| 2026-12 | **Lab 1 is a charged particle in a magnetic field.** | Large gain from 3D, an exact answer to test against, and no need for Rapier. | People without a physics background can't reach the core idea |
| 2026-12 | **Code draws any shape a solver parameter changes; Blender authors the rest.** | A baked mesh disagrees with the physics as soon as a slider moves. | Bake-off shows code primitives look as good everywhere |
| 2026-12 | **Headless Blender scripts for production, MCP for exploring only.** | Repeatable, reviewable and runs in CI. The same script gave byte-identical files on one machine. | Nothing foreseeable |
| 2026-12 | **Meshopt compression with pivots protected**; KTX2 only for texture-heavy labs. | Smallest decoder by far (7.7 KB). Default optimiser settings broke part names and moved a hinge by 45 mm. | A lab passes about 400,000 triangles |
| 2026-12 | **Two asset checks:** in Blender before export, and on the final GLB. | The GLB check alone missed a hole and lost bevels. | Nothing foreseeable |
| 2026-12 | **Small custom solvers for the taught law; Rapier only for contact.** | A frictionless pendulum in Rapier lost 47% of its energy in a minute. Rapier is also 1,169 KB gzipped. | A lab needs many coupled joints |
| 2026-12 | **A headless fixed-step runner owns time**, with snapshots and replay. | Same answer at any frame rate, scrubbing, and tests without a GPU. | Nothing foreseeable |
| 2026-12 | **WebGL 2 first**, WebGPU later. | Works on every target today. | WebGPU proves faster on mid-tier devices |
| 2026-12 | **Embeds are single-threaded, need no login, and keep state in the URL.** | Learning platforms sandbox iframes and block third-party cookies. | A platform partner offers cross-origin isolation |
| 2026-12 | **Agent-made meshes continue only if they beat a hand-built kit on human minutes.** | One part passing every gate is not a trend. | The bake-off result |
