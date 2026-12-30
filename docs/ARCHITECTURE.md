# ARCHITECTURE.md

How Nablara's pieces fit together. Built so far: the website in [`apps/web`](../apps/web/) with its opening page and page of
labs, [lab 1](../labs/charged-particle/), [32 more labs](../labs/collection/) and 22 that rest, the packages they use, and the asset tools in
[`reference-kit/`](../reference-kit/). Labs load these models so far: a person, a robot, a
training dummy, a storm cloud, and land with its trees. Loading apparatus with moving parts, embedding and hosting are still designs.

**Where the numbers come from.** Measured values were taken on one fast Windows laptop in December 2026. Every budget is a
**proposed** target until it is tested on a real Chromebook. The full investigation, with sources and test details, is in
[a Claude Doc](https://claude.ai/artifact/S4nJwunY4wsJhmH9MUFyW5) that is private to the owner. These repo docs are the
working source from here on; the investigation is background.

## Overview

```mermaid
flowchart LR
  subgraph build [Build time]
    S[Blender script + manifest] --> G1{Source gate}
    G1 --> O[Optimise GLB]
    O --> G2{Ship gate}
  end
  subgraph run [In the browser]
    C[DOM controls] -->|params| R[Fixed-step runner]
    R -->|step| V[Solver]
    V -->|state| R
    R -->|two states + blend factor| W[three.js view]
    R -->|state| T[Text summary]
    P[Procedural geometry] --> W
  end
  G2 -->|GLB + typed part names| W
```

Three ideas hold it together:

1. **The solver knows nothing about the view.** It can run in plain Node, so physics is tested without a GPU.
2. **The runner owns time.** Frame rate never changes the result.
3. **The manifest is the contract** between Blender, the physics and the view.

## Stack

| Layer | Choice | Status |
| --- | --- | --- |
| Language | TypeScript, strict | From the owner's brief |
| 3D scenes | Plain three.js, `WebGLRenderer` (WebGL 2) | Approved by the owner |
| Controls and page parts that change | React | Approved by the owner |
| Pages | One plain HTML file each, built by Vite. No router | Approved by the owner |
| Rigid-body contact | `rapier3d-deterministic`, loaded only by labs that need it | Working default |
| Taught physics | Small custom integrators ([PHYSICS.md](PHYSICS.md)) | Working default |
| Assets | Headless Blender scripts to Meshopt GLB ([ASSETS.md](ASSETS.md)) | Working default |
| Tools | pnpm, TypeScript 7, Node's test runner, Playwright with axe, Biome, GitHub Actions | Approved by the owner |
| Hosting | Not chosen | Needed for the embed test; see [Hosting](#hosting) |

What each choice adds to a page, **measured** on 2026-12-25 on small test pages that draw two shapes with an orbit camera:

| Rendering option | Gzip | Brotli |
| --- | --- | --- |
| three.js only | 136 KB | 112 KB |
| **three.js + React for the controls** | 204 KB | 170 KB |
| three.js + React + React Three Fiber | 311 KB | 240 KB |

React Three Fiber costs about 70 KB more (Brotli) and both prototypes worked without it, so scenes talk to three.js
directly. `WebGPURenderer` was measured earlier, on a different test page, at 126 KB more than `WebGLRenderer` (gzip).
It is still labelled experimental, and has no `ShaderMaterial` or `onBeforeCompile`.

To keep a later move to WebGPU small:

- Every custom shader lives in one module, [`materials.ts`](../packages/scene/src/materials.ts), with a cap of about seven.
  There are eight on the branch of the open sea, one over the cap, and the owner decides whether the eighth stays: the ribbon that draws a path, the light in the sky from space and from the ground, the thin
  air round Earth, Earth close up under the space station, the bent light round a black hole, paint under a clear coat, which also
  draws clear glass, and the open sea. The one for paint is there for speed: without a graphics chip, the car's paint and glass took about 8 of 36 ms with three.js's own
  material, and take about 3 with ours (**measured** on 2026-12-27).
- `onBeforeCompile` is not used anywhere.
- Solvers stay on the CPU until a lab proves it needs compute.

## Repository layout

Folders marked *planned* don't exist yet. Create each one when its first real file lands, and correct this section if the
layout changes.

```
apps/web              The website and its browser tests: opening page, page of labs, two pages per lab
packages/sim          Solver contract, fixed-step runner, every solver and its tests. No three.js, React or DOM
packages/scene        three.js: the stage, views, paths, arrows and their names, the figures of a person, a robot and a dummy, land. No React
packages/controls     The lab frame, sliders and buttons (React), directions in words, colours and the heading font
packages/lab          What all labs after the first share: their model, their page and the kit that scenes are made with
labs/charged-particle Lab 1, and the opening page's Earth
labs/collection       All other labs, one folder each: words, rules and two scenes. Their solvers live in packages/sim
assets/<part>         Blender script, manifest, source report and GLB of one model: a person, a robot, a dummy, trees, land
tools/                Checks on our own source. Later also the asset optimiser, gate and contact sheets
docs/                 Product and engineering docs
reference-kit/        Asset tools and part loader, outside the workspace. Retire it once they have moved
prototypes/           Throwaway, outside the workspace
```

Dependencies point one way: `labs` may use every package, `scene` and `controls` may use types from `sim`, and `sim`
uses nothing. Three things enforce that last part: pnpm hides packages that `sim` doesn't declare, its TypeScript config has
no DOM types, and Biome rejects the imports and clocks by name. All three were tried with a file that breaks the rules.

## How a lab page starts

1. **The words and a still picture are plain HTML.** The question, the sidebar and the frame of the lab show before any script
   runs. The build writes the sidebar, the page of labs and each lab's words from one list: lab 1 in
   [`labs.ts`](../apps/web/src/labs.ts), and all others from [`catalogue.ts`](../labs/collection/src/catalogue.ts).
   The sidebar's columns are popovers of the browser, so they open without a script. Its search is fetched when someone opens
   Find, with the words of all labs, so it adds nothing to the start of a lab.
2. **The lab's code loads at once and takes over.** The still has the same layout as the running lab, so nothing jumps. A
   browser test compares the two.
3. **If the download fails**, the page says so and offers "Try again".

Each part of a lab is a page of its own, for example `/labs/charged-particle/real-world/`. Both load the same code. Once it
runs, the tabs switch parts without loading a page: the address and the title change, the old scene is disposed and the new
one is made. Back and Forward work the same way.

Inside a lab, a part's rules are a plain object with no DOM and no three.js. Both parts of lab 1 share one base for the rules
([`part-model.ts`](../labs/charged-particle/src/part-model.ts)), one for the scene
([`flight-scene.ts`](../labs/charged-particle/src/flight-scene.ts)) and one page component
([`Part.tsx`](../labs/charged-particle/src/Part.tsx)). What differs is in the folders `idea` and `world`.
The northern lights from the ground, in the folder `ground`, share only the page component. They have no particle. They are fetched
once one has landed in part 2. While they are shown, the scene in space stays as it is, hidden from everyone and not drawn.
React hears from it only when something changes in kind. The scene reads it every frame. The path is recorded at every solver
step, not at every frame, so it is the same curve on a slow device.

**The way down hides the change from one scene to the other.** [`way-down.ts`](../labs/charged-particle/src/way-down.ts) decides when it
begins and what ends it. The scene in space flies its camera (`Viewpoint.fly`), which turns around the middle of Earth while it comes closer, so
it can't fly through it. When the picture is full of light, a green layer of the page lies over both scenes. It clears once the ground has
drawn its first picture. A scene that is scrolled out of view isn't drawn, so a timer ends its flight. Nothing goes into the browser's history before that, so a flight that is called off leaves no trace there.

**The still only lines up because the camera keeps its distance.** On a stage too narrow for a view, the camera sees a wider
angle instead of moving back. So the perspective, and the picture, is the same at every size.

**"From the ground" and "Up close" are two scenes on one canvas.** [`ground/scene.ts`](../labs/charged-particle/src/ground/scene.ts) draws one of
them, and hides the change behind a green layer of its own. Both read the same model. The air up close is a list of electrons with times
([`column.ts`](../labs/charged-particle/src/ground/column.ts)): when each sets off, which atoms it hits, and when each of those shines. The scene looks up
what there is to see at the model's time, so nothing has to be stepped or blended.

**What takes long to paint is painted ahead.** The snow and the clouds are pictures of up to a million dots, and the rock of the mountains has to be worked out. They used to be painted in the moment
that they were needed, and everything stood still meanwhile. Now [`Ahead`](../packages/scene/src/pieces/ahead.ts) paints them in pieces of 6 ms,
from the first landing on. The air up close is made 3 seconds after the learner has come down, and its programs and pictures go to the graphics chip then.
With a processor slowed 4 times, the longest gap between two frames went from 0.55 to 0.33 s on the way to the ground, and from 1.2 to 0.03 s on the way up close
(**measured** 2026-12-27 in Chromium). Whoever stays on the ground now has the pictures of the air in memory too: 31.9 MB in all, the same as the most before. The rest of the way takes as long as the camera's flight does, and a second press skips it. The hills wait until their rock is worked out, so who comes down at once sees them about 0.02 s later than before, not a picture that stands still (**measured** 2026-12-28).

### All labs after the first

They share one frame, [`packages/lab`](../packages/lab/src/). A lab is an object of plain data and small functions
([`define.ts`](../packages/lab/src/define.ts)): its words, its controls, its goals, its solver, and how to load its two scenes.
From that,

- [`pages.ts`](../apps/web/pages.ts) makes two pages for each lab when the site is built. No file has to be written for them.
  For a lab that rests it makes the same two addresses, and there one short page says so. It needs no script.
- [`on-site.ts`](../apps/web/on-site.ts) decides which labs the site shows: all in the catalogue without those in `ARCHIVED`, or
  really all with `NABLARA_ARCHIVED=1`. The cards, the sidebar, the search and the pages read only this list, so nothing of a
  resting lab is in the built site.
- [`LabModel`](../packages/lab/src/model.ts) runs the solver, counts goals, and says what happens. It has no DOM and no
  three.js, so the tests can play a lab like a learner.
- [`Part.tsx`](../packages/lab/src/Part.tsx) draws the page, and [`kit.ts`](../packages/lab/src/kit.ts) gives the scene its
  stage, light, views, arrows and names, and cleans up after it.
- Each scene is a file of its own, so a page loads only the one it shows.

The scene gets states that lie between two steps. A whole number in them, such as a count, has to be rounded before it is
shown.

`#picture` at the end of a lab's address shows one chosen moment, paused. [`stills.ts`](../apps/web/stills.ts) photographs it
for the card, and the first moment for the page.

The icon in the browser's tab is drawn by hand in [`icon.svg`](../apps/web/public/icon.svg). [`icon.ts`](../apps/web/icon.ts)
makes the smaller and larger pictures from it, for browsers without SVG icons and for home screens. A page gets all three
from `<!-- icon -->`.

To add a lab, follow [labs/collection/README.md](../labs/collection/README.md). To add another kind of page, list it in
[`vite.config.ts`](../apps/web/vite.config.ts).

### The opening page

It runs lab 1's Earth physics without React. [`opening.ts`](../labs/charged-particle/src/opening.ts) draws one calculation
twice, as a drawing and as the real place, on either side of a line the visitor can move. Both halves share their
geometry; only materials differ.

- **The particles come from [`swarm.ts`](../labs/charged-particle/src/swarm.ts)**, with a fixed seed. It moves them in fixed
  ticks and each has its own random stream, so the frame rate never changes where they land.
- **It starts 8 seconds in**, so the first picture already has light in the sky. Those seconds are computed on the spot.
- **Without WebGL, without JavaScript or when the graphics memory is taken away**, a still picture stands in and the way in
  still works.

**The way to the page of labs is one movement across two pages** (the steps are in [DESIGN.md](DESIGN.md)):

1. [`leave.ts`](../apps/web/src/leave.ts) runs on the opening page. It first fetches the page of labs and the picture on its card,
   because the movement takes the opening page's words away. If that takes more than a second, the link simply opens.
2. It then moves the line and sets `gathered` on the scene, which takes everything but Earth out of the picture and turns the
   camera to where the card's picture was taken from. The scene is drawn in the same frame as the page around it.
3. The browser opens the page of labs and animates from one page to the other. This is its own feature, a
   cross-document view transition, so there is no page router and no extra library.
4. [`arrive.ts`](../apps/web/src/arrive.ts) runs in the page's head, before anything is drawn. It works out where Earth is
   coming from and where it belongs, and [`arrive.css`](../apps/web/src/arrive.css) does the moving.

- **[`card-picture.ts`](../apps/web/src/card-picture.ts) holds where the card's picture is taken from and where Earth is in
  it.** `stills.ts` takes the picture with those numbers and both halves of the movement use them, so change them only there.
- **Only this trip animates.** Both pages need a rule that allows it. The opening page adds it on the way out, and the page
  of labs drops it once Earth has arrived. If only one of two pages has the rule, the browser reports an error.
- **In a browser that can't animate between pages**, the first half plays and the page of labs then simply opens.
- **The page left behind puts itself back** when the visitor returns to it, because a browser may keep it as it was. It also
  does so after three seconds, in case the visitor stopped the next page. The keyboard is then on the link again.

## The solver contract

Defined in [`packages/sim`](../packages/sim/src/solver.ts), with the runner beside it.

```ts
export interface Solver<P, S> {
  readonly dt: number;                       // fixed step in simulated seconds
  reset(params: P, seed: number): void;
  setParams(params: Partial<P>): void;       // applied between steps only
  step(): void;
  read(out: S): S;                           // copy state into a caller-owned object
  snapshot(): Uint8Array;                    // must include current params: replay depends on it
  restore(snapshot: Uint8Array): void;
  invariants(): Record<string, number>;      // e.g. { energy, charge }, read by the test harness
}
```

`FixedStepRunner` wraps a solver and owns time:

- **Advance:** adds up frame time and takes whole steps. A frame longer than 0.1 s drops time, so slow devices lag
  instead of spiralling.
- **Interpolation:** `advance()` returns a blend factor from 0 to 1. Blend positions linearly and rotations with slerp.
  Skip blending on the frame after a reset, a seek or a teleport.
- **Scrubbing:** it stores a snapshot every 240 steps and re-simulates from the nearest one. After 512 snapshots it drops
  every second one and stores half as often, so a run that never ends doesn't fill the memory. The same happens at 16 MB,
  for solvers with a large state. Parameter changes are logged
  with their tick and replayed. Editing the past discards the old future.

Every other solver than lab 1's extends [`StateSolver`](../packages/sim/src/state.ts). Its state is one object of numbers and lists
of numbers, so copying, blending, saving and restoring are written once.

The runner lives on the main thread. Move it into a worker only when a solver breaks its time budget: a worker keeps
rendering smooth but can add a frame of input delay and makes seeking asynchronous.

`@react-three/rapier` is not used. It ties physics to React's frame loop, can't run field, optics or wave solvers, and
version 2.2 pins an older, non-deterministic Rapier build.

## Taking things by hand

A scene names what can be taken with `kit.handle`: where the thing is, how far around it a press counts, the line, plane or path
that it moves on, and which settings belong to a place. [`handles.ts`](../packages/lab/src/handles.ts) does the rest. The
settings go the same way as those of a slider: they are kept to its steps and its ends
([`settle.ts`](../packages/lab/src/settle.ts)), logged by the runner and replayed. So a drag can't reach anything that the
keyboard can't, and the view still never steps the solver.

**On a path, a thing goes to the place that looks nearest to the finger.** So the finger can leave the path, and pulling past an end leads to that
end, from every side of the scene. The compass above Earth used to follow a ball around Earth instead, and no finger could bring it closer
than 20 degrees to a pole (**measured** 2026-12-27). It also catches at both poles and at the level place between them.

**A thing can also be held down like a pedal**, with `kit.hold`. The scene names the shapes that can be pressed, when they can, the line to pull
them along, and the settings while they are held and after. Only the car in `motor` uses it so far. Six things to know:

- The press is tested against the real shapes, so there is room beside them to turn the view.
- The pull is measured on the screen, along the line as it looks there. Where the line points at the viewer, the pull counts for nothing.
- It is let go when the pointer goes up, and also when the browser takes the pointer away.
- A second finger lets go of it too. Then both fingers go to the camera, so people can still zoom with two fingers.
- In a paused scene, the press starts it.
- Pulling and letting go belong to the press. So the praise for a goal that was reached meanwhile stays, until the next press.

`arrival` in a part's `index.ts` lets its settings run from other ones to the start when the page opens. The runner stands at
its first moment until then, so the arrival is no part of the run.

`moment` in a part's `index.ts` slows time down while something short happens, such as the net giving way after a goal. It changes how fast the
runner takes its steps, never the steps, so the result is the same with it and without. The model says whether it is on, the page shows the
button that skips it, and a scene can bring its camera closer meanwhile with `kit.approach`. It ends at the next start at the latest.

## Loading models

**The figure of a person** is the first kind of model that labs load. [`figure/index.ts`](../packages/scene/src/figure/index.ts)
fetches it once for all scenes, gives every person their own clothes, and turns the joints. A lab asks for it together with its
scene, as `freekick` does for its kicker and `skater` for its skater, in their `index.ts`. `motor` asks for the robot, which has the same joints. If the file doesn't
come, or has lost its clothes, the people are drawn from tubes as before, the car has no driver, and the lab runs on. Every person is one draw call, and one more for their
shadow. The training dummies of `freekick` have no joints and a file of their own ([`dummy.ts`](../packages/scene/src/figure/dummy.ts)).
Without it they are drawn as round boards with a head.

**Land with its trees** is the second. [`land/index.ts`](../packages/scene/src/land/index.ts) fetches a land, the trees and their
places together. `coaster`, `skater`, `motor`, `plane`, `generator` and `freekick` ask for them in their `index.ts`. If one of the three
doesn't come, code draws a simpler place. A land is a disc, a strip that starts again so that a lab can move past it (`pass`), or a
block with edges. A lab keeps trees out of its way with `free`. Things
that stand on the land ask it for its `height`. In a flat view the scene calls `lie`, or the hills would tower over everything.

**The storm cloud** over `plane` is a file of its own, which [`sky/index.ts`](../packages/scene/src/sky/index.ts) fetches. Without it there is
a grey ceiling. It can only be seen from below, so from above it never hides the plane.

**Apparatus with moving parts** is still a design. `mountApparatus` ([reference-kit](../reference-kit/mountApparatus.ts)) loads a GLB and checks it against its manifest
again at runtime, so a stale file fails loudly. Part names are meant to be a union type generated from the manifest, so
renaming a part in Blender breaks the build and not the lab. The generator doesn't exist yet.

```ts
const stand = await mountApparatus<StandPart>(manifest, loader, '/assets/');
stand.drive('clampHeight', 0.25);              // metres along the joint axis, clamped to the manifest's limits
stand.part('anchor_grip').add(springMesh);     // procedural geometry on an authored anchor
stand.dispose();
```

### Disposal

Removing an object from a scene frees nothing on the GPU, so nothing is cleaned up for you.

- Whoever loads an asset calls `dispose()`, including when a lab unmounts during loading.
- Shared resources, such as the material library, are owned by the app shell and left out of that cleanup.
- Rapier worlds live in WASM memory. Call `world.free()` in the same place.

Measured in Chromium: 50 mount and dispose cycles returned to 0 geometries; removing without disposing left 50 after 10
loads.

### Drawing many things

Use one instanced mesh per species for charges, atoms, arrows and dipoles.

The stage draws only when something moves: not while paused, scrolled away or in a hidden tab, so an idle lab doesn't drain a
battery.

## Embedding

Labs may be embedded in other sites and learning platforms, inside iframes we don't control. That forces four rules:

- **No WASM threads.** They need cross-origin isolation on every frame in the chain. Use single-threaded WASM and ordinary
  workers.
- **No cookies or login.** Third-party cookie blocking makes them unreliable. State lives in the URL.
- **No reliance on fullscreen.** Lay out for 640 × 400 and offer "Open in new tab".
- **Click to start.** Show a still image until clicked, so a page with ten labs doesn't open ten WebGL contexts.

```html
<iframe src="https://labs.example.org/embed/lorentz?v=1&B=0.5&view=along-field&lock=charge"
        title="Charged particle in a magnetic field" width="960" height="600" loading="lazy"
        sandbox="allow-scripts allow-same-origin allow-popups" allow="fullscreen"></iframe>
```

The host page can talk to a lab through versioned messages. The lab ignores anything that fails validation.

```ts
type ToLab =
  | { v: 1; type: 'set'; params: Record<string, number | boolean> }
  | { v: 1; type: 'reset' | 'pause' | 'play' }
  | { v: 1; type: 'getState'; requestId: string };
type FromLab =
  | { v: 1; type: 'ready'; lab: string; labVersion: string; params: string[] }
  | { v: 1; type: 'state'; requestId: string; tick: number; params: Record<string, number | boolean>; summary: string }
  | { v: 1; type: 'error'; code: 'webgl-unavailable' | 'context-lost' | 'asset-failed' };
```

Messages carry no personal data, so the host may be any origin. Serve only `/embed/` with a permissive
`frame-ancestors`. Each published lab version stays available, so a teacher's worksheet doesn't change mid-term.

**Not tested:** none of this has been tried in a real learning platform (spike S4).

## Hosting

Not chosen, and nothing needs it before the embed test (spike S4). Whatever we pick must:

- serve plain files, and give a private preview address for testing on real devices;
- set headers per path, because only `/embed/` may be framed by other sites. Check how the host combines rules: on
  Cloudflare, [matching rules add up](https://developers.cloudflare.com/workers/static-assets/headers/), so a strict
  site-wide `frame-ancestors` would also block `/embed/` unless it is removed there.

## Performance budgets

All **proposed**. The low tier is modelled on a Kompanio 520 Chromebook, the mid tier on an Intel N150 or Kompanio 540.

| Budget | Low Chromebook | Mid Chromebook, integrated-GPU laptop | Mid-range phone |
| --- | --- | --- | --- |
| Draw calls | 80 | 200 | 80 |
| Visible triangles | 100,000 | 300,000 | 100,000 |
| Texture memory | 32 MB | 96 MB | 32 MB |
| Device pixel ratio cap | 1.0 | 1.5 | 1.5 |
| Shadows | One blob or baked | One 1024 px map | One blob or baked |
| Solver time per frame | 6 ms | 6 ms | 6 ms |
| Median frame rate | 30 | 60 | 30 |
| 1% low frame rate | 24 | 45 | 24 |
| Download without Rapier (Brotli) | 600 KB | 600 KB | 600 KB |
| Download with Rapier (Brotli) | 1,500 KB | 1,500 KB | 1,500 KB |
| Cold load to first interaction, 10 Mbps | 5 s | 3 s | 5 s |

**Where the pages stand** (**measured** 2026-12-25 on a Windows laptop with integrated
Intel graphics, 1440 × 900 at pixel ratio 1.5):

| | Opening page | Lab 1, The idea | Lab 1, In the real world |
| --- | --- | --- | --- |
| Download, everything (Brotli) | 319 KB | 438 KB | 426 KB |
| Draw calls | 30 | 16 | 15 |
| Triangles | up to about 88,000 | about 7,300 | up to about 32,000 |
| Texture memory | 24 MB | None | 13 MB |
| Our work per frame, median and slowest 1% | 0.3 ms and 0.7 ms | 0.1 ms and 0.3 ms | 0.2 ms and 0.5 ms |
| The same with the processor slowed 6 times | 2.4 ms and 5.1 ms | 1 ms and 2 ms | 1.6 ms and 3.2 ms |
| From opening to running, slowed 6 times, no network delay | 3.3 s | 0.9 s | 1.0 s |

The downloads, the triangles, and the work per frame of the opening page and "In the real world" were measured again on
2026-12-26, with the folded lights and while the other particles come in. How long the graphics chip takes is not in this
table. The downloads and the texture memory were measured again on 2026-12-27, with the pictures of Earth (ASSETS.md). Both parts of a lab load
together, so "The idea" fetches them too. A page waits at most four seconds for them, then draws Earth from its outlines.

**The northern lights from the ground** (**measured** 2026-12-27 on a fast Windows desktop, 1440 × 900 at pixel ratio 1.5) come on top of
that page, once a particle has landed: 179 KB, 18 draw calls, 35,700 triangles and 13 MB of pictures (these four **measured** again 2026-12-28, with the rock that code draws). While the light changes, our work
per frame is 0.4 ms, and 1.1 ms in the slowest 1%. With the processor slowed 6 times it is 2.7 ms and 5.5 ms, and one notch of the slider takes
27 ms. Without a graphics chip a frame takes 50 ms during the flight and 40 ms on the ground, where the view of space takes 29 ms.
With the pictures of Earth, all three views together have 31.9 MB of pictures. "Up close" adds 6 KB and 5 MB of pictures to that (**measured** the same day), and has at most 14 draw calls and 18,000 triangles. Our work per frame is 0.7 ms, and
1.9 ms in the slowest 1%. Slowed 6 times it is 3.3 ms and 6.7 ms. Without a graphics chip a frame takes 17 ms.

**The 54 labs after lab 1, also those that rest since 2026-12-29** (**measured** 2026-12-26 on a fast Windows desktop; both parts of each, 1440 × 900):

| | Most | Middle |
| --- | --- | --- |
| Download, everything (Brotli) | 515 KB | 291 KB |
| Draw calls | 73 | 11 |
| Triangles | about 96,000 | about 6,800 |
| Physics per frame, mean, at the most expensive of six settings | 1.2 ms | under 0.1 ms |

Scenes by day use one shadow map of 1024 px on every device, which is more than the budget allows a low Chromebook. What that
costs there isn't known: it goes on the list for S2. Eight labs are by day. They draw 56,000 to
96,000 triangles, shadows included, in 26 to 73 draw calls. One person costs 9,572 of them with the
shadow, so a scene by day with more than seven people needs a lighter figure or fewer shadows. `freekick` had seven until dummies
replaced six of them. With all seven its work per frame was 0.6 ms, and 1.1 ms in the slowest 1%. With the processor slowed 6 times it was 2.9 ms and 6.3 ms. On integrated Intel graphics,
at 1440 × 900 and pixel ratio 1.5, it kept 60 frames a second (**measured** 2026-12-26).

The most expensive physics was that of `mri`. It took 30 ms before large lists were copied in one go, and since 2026-12-26 each
of its steps costs about 3.5 times less (**measured** in Node). A browser test checks
draw calls and triangles against the budget for a low Chromebook, with the shadows counted in.

The page of labs runs no 3D. All pictures on its cards are 1.7 MB together, and a browser fetches most of them only when they
come near. The opening page fetches lab 1's picture on the way there. That movement takes 1.4 s. In a browser that has been open for a moment, its longest frame took 12 to
18 ms, also at a phone's size. Right after the browser starts, single frames took up to about 160 ms, mostly in the first
tenth of a second on the page of labs (**measured** 2026-12-26, while the laptop was doing other work).

Going from one part of lab 1 to the other needs no download. After 120 switches the page used as much memory as after
20, 6.9 MB, with one graphics context (**measured**).

**On a real iPhone** (**measured** 2026-12-26; screen 428 × 926, iOS 26.6 and Chrome, as its browser reports them). It went
through all 55 labs of that day, both parts, one after the other for 16 minutes. Each scene ran for 2.5 s, and was turned for 2.5 s. Later the
same day it ran the scenes that the first run had missed.

| | Result |
| --- | --- |
| Median frame rate | about 60 in all 110 scenes, and as high at the end as at the start |
| Slowest 1% of the frames | 43.5 frames a second in the middle scene; below our 24 at least once in 18 scenes |
| From opening to running, on Wi-Fi | 0.2 s in the middle scene, 2.6 s at most (`exoplanet`) |
| Errors, lost graphics, pages wider than the screen | none |

- **The six labs with land from Blender** kept about 60. Their slowest 1% stayed above 45, except once in `plane` (17). Later that day
  `plane`, with land on its far side, and `motor`, with its robot, ran there again: about 60, and the slowest 1% above 47.
  The storm cloud from Blender came after that.
- **The slowest 1% is a rough number here:** each spell had about 150 frames, so it is the two slowest of them.
- **Four scenes stuttered in that run:** in `mri` part 2, single frames took 117 ms. In `tsunami` and `wifi`, both part 1, they took
  about 40 ms, and in `motor` part 1 the slowest 1% came at 12 frames a second. The other 14 that fell below 24 once had at most
  10 ms of our own work in those frames.
- **Eight scenes stand still or had ended**, so only turning them was measured: `bluesky` 2, `glasses` 1 and 2, `phases` 1, `rainbow` 1,
  `wifi` 2, `orbit` 1 and `ship` 1.

**Those stutters didn't come back.** We made the four scenes cheaper, and the iPhone then ran the old and the new version in turns.
Both kept about 60, and the old one didn't stutter either. So what made it stutter the first time isn't known, and nobody can say
that the change cured it. Our own work did fall. In the slowest 1% of the frames, in milliseconds (**measured** 2026-12-26):

| Scene | What cost so much | What changed | iPhone | Laptop slowed 6 times |
| --- | --- | --- | --- | --- |
| `mri` 2 | Each new line painted all echoes again, with a slow colour conversion for each point | Only new rows are painted, and colours come from a table with the same bytes | 13 → 7 | 47 → 18 |
| `motor` 1 | While the magnets slide, their field was worked out anew for each frame | A magnet's field is worked out once and moves along with it | 9 → 4 | 38 → 11 |
| `wifi` 1 | Every point of the wave was worked out from nothing in each frame | What stays the same is worked out once | 8 → 9 (middle: 5 → 3) | 24 → 8 |
| `tsunami` 1 | After a delay, up to 24 steps run in one frame to catch up | Each step costs a third, with the same numbers to the last bit | 12 → 4 | 9 → 7 |

A small delay grows when the frame after it has to catch up. So a step that is cheap enough at 60 frames a second can still be too
dear. The time step didn't change.

**What is drawn for the first time can stall the picture.** In `motor`, one frame took 138 ms on the iPhone, two seconds after the car was
first held. That is when the grey discs of the fast wheels appear, and only then did the graphics chip prepare them (seen on a laptop
too). Now the first picture has them already, unseen. The iPhone hasn't run that version. Do the same with whatever a scene shows later.

A good iPhone is not a low Chromebook, and neither is a slowed processor: the graphics chip there is weaker. That test is still to come (S2).

When frames run slow, reduce quality in this order: pixel ratio, shadows, glass, arrow and particle count, field-line
count. **Never change the solver's step.** Nothing does this yet: the pixel ratio is simply capped at 1.5 everywhere.

## Privacy

- Labs collect nothing today. Telemetry stays off by default in embeds.
- If it is ever added: load time, time to first interaction, frame times and error codes only. No identifiers and no free
  text. It needs the legal review listed in [PRODUCT.md](PRODUCT.md#open-questions) first.
