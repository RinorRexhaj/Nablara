# ARCHITECTURE.md

How Nablara's pieces fit together. This is a design: nothing here is built yet except the contracts in
[`reference-kit/`](../reference-kit/).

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
| Rendering | three.js `WebGLRenderer` (WebGL 2) with React Three Fiber | Working default |
| Rigid-body contact | `rapier3d-deterministic`, loaded only by labs that need it | Working default |
| Taught physics | Small custom integrators ([PHYSICS.md](PHYSICS.md)) | Working default |
| Assets | Headless Blender scripts to Meshopt GLB ([ASSETS.md](ASSETS.md)) | Working default |
| Package manager, bundler, test runner, linter, hosting | Not chosen | [ROADMAP Stage 0](ROADMAP.md#stage-0-set-up) |

| Rendering option | Bundle, gzipped (Brotli), measured | For | Against |
| --- | --- | --- | --- |
| three.js, `WebGLRenderer` | 172 KB (142 KB) | Mature, works on every target | Custom GLSL must be ported later |
| three.js, `WebGPURenderer` | 298 KB (240 KB) | Compute, one shader language | Still labelled experimental; no `ShaderMaterial` or `onBeforeCompile` |
| **`WebGLRenderer` + React + R3F** | 348 KB (280 KB) | Shared state with DOM controls, declarative cleanup | 176 KB more than plain three.js |

React is there mainly for the DOM controls that accessibility needs. To keep a later move to WebGPU small:

- Every custom shader lives behind one `fieldMaterials` module, with a cap of about six.
- `onBeforeCompile` is not used anywhere.
- Solvers stay on the CPU until a lab proves it needs compute.

## Planned repository layout

**None of these folders exist yet.** Create each one when its first real file lands, and correct this section if the
layout changes.

```
apps/web              Catalogue, lab pages and the /embed/ route (React)
packages/sim          Solver contract, fixed-step runner, solvers. No three.js, React or DOM
packages/scene        three.js: part loader, procedural geometry, field materials, camera presets. No React
packages/controls     Accessible DOM controls and state summaries (React)
labs/<lab>            One folder per lab: parameters, solver, scene, copy, checks against exact answers
assets/<part>         Blender script and manifest for one piece of apparatus
tools/assets          Optimiser, gate, contact sheets
docs/                 Product and engineering docs
reference-kit/        The tested example. Retire it once its contracts live in packages/
```

Dependencies point one way: `labs` may use every package, `scene` and `controls` may use types from `sim`, and `sim`
uses nothing.

## The solver contract

Defined and tested in [`reference-kit/simulation.ts`](../reference-kit/simulation.ts).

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
- **Scrubbing:** it stores a snapshot every 240 steps and re-simulates from the nearest one. Parameter changes are logged
  with their tick and replayed. Editing the past discards the old future.

The runner lives on the main thread. Move it into a worker only when a solver breaks its time budget: a worker keeps
rendering smooth but can add a frame of input delay and makes seeking asynchronous.

`@react-three/rapier` is not used. It ties physics to React's frame loop, can't run field, optics or wave solvers, and
version 2.2 pins an older, non-deterministic Rapier build.

## Loading apparatus

`mountApparatus` ([reference-kit](../reference-kit/mountApparatus.ts)) loads a GLB and checks it against its manifest
again at runtime, so a stale file fails loudly. Part names are meant to be a union type generated from the manifest, so
renaming a part in Blender breaks the build and not the lab. The generator doesn't exist yet.

```ts
const stand = await mountApparatus<StandPart>(manifest, loader, '/assets/');
stand.drive('clampHeight', 0.25);              // metres along the joint axis, clamped to the manifest's limits
stand.part('anchor_grip').add(springMesh);     // procedural geometry on an authored anchor
stand.dispose();
```

### Disposal

Removing an object from a scene frees nothing on the GPU, and R3F's `<primitive>` doesn't dispose what it holds.

- Whoever loads an asset calls `dispose()`, including when a lab unmounts during loading.
- Shared resources, such as the material library, are owned by the app shell and left out of that cleanup.
- Rapier worlds live in WASM memory. Call `world.free()` in the same place.

Measured in Chromium: 50 mount and dispose cycles returned to 0 geometries; removing without disposing left 50 after 10
loads. The R3F wrapper (`ApparatusView.tsx`) is type-checked but has never been run.

### Drawing many things

Use one instanced mesh per species for charges, atoms, arrows and dipoles. Set the frame loop to `demand` while paused, so
an idle tab doesn't drain a battery.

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

React, R3F and three.js take 280 KB of the download budget, which leaves 320 KB for a lab's code, text and assets.

When frames run slow, reduce quality in this order: pixel ratio, shadows, glass, arrow and particle count, field-line
count. **Never change the solver's step.**

## Privacy

- Labs collect nothing today. Telemetry stays off by default in embeds.
- If it is ever added: load time, time to first interaction, frame times and error codes only. No identifiers and no free
  text. It needs the legal review listed in [PRODUCT.md](PRODUCT.md#open-questions) first.
