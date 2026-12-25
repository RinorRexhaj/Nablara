# ROADMAP.md

Stages end when their gate passes, not on a date. Check items off as they land.

## Stage 0: Set up

- [x] Architecture investigation and a tested reference kit.
- [x] Private repository and base docs.
- [x] Audience chosen: anyone curious. See [PRODUCT.md](PRODUCT.md#who-it-is-for).
- [x] Look chosen: Drawn and real. See [DESIGN.md](DESIGN.md#the-look-drawn-and-real).
- [ ] Trademark check, then register the domains.
- [ ] Settle the tooling below, then scaffold the workspace with real commands in `CLAUDE.md`.
- [ ] CI that runs the asset gate and the physics tests on every pull request.

Tooling still to choose. The suggestions are conventional picks; the investigation did not compare them.

| Need | Suggestion | Note |
| --- | --- | --- |
| Package manager and workspace | pnpm workspace | Fits the planned `packages/` layout |
| Bundler | Vite | Static output is enough for a catalogue and embeds |
| Unit tests | Vitest | The kit uses Node's own runner today; the tests port easily |
| Browser tests and screenshots | Playwright | Pins a Chromium version, which the screenshot gate needs |
| Formatter and linter | Biome, or Prettier with ESLint | Pick one and enforce it in CI |
| Hosting | Any static host | Must allow a separate `frame-ancestors` header for `/embed/` |
| Are built GLBs committed? | Yes, until builds run in CI | The kit commits its GLB so nobody needs Blender to run it |

## Stage 1: One lab, end to end

**Lab:** a charged particle in a uniform field and in a coil-pair field. Boris solver, procedural field arrows and trail,
one Blender-built coil stand. The real-world part uses Earth's magnetic field and ends in the northern lights.

- [x] Rough [prototype](../prototypes/charged-particle/) to judge the idea. Not tried with anyone yet
- [ ] Solver with its invariant and cyclotron-radius check
- [ ] The idea: arrows, trail, camera presets, coil stand
- [ ] In the real world: Earth's field, trapping and the aurora
- [ ] DOM controls, state summary, keyboard path
- [ ] `/embed/` route with state in the URL
- [ ] Spikes S2, S3 and S4; start S1

**Exit gate:**

- [ ] All merge-blocking checks in [TESTING.md](TESTING.md) run in CI and block merges
- [ ] Simulated orbit radius matches theory within 0.1% across the slider ranges
- [ ] Keyboard-only and screen-reader users can finish the core task
- [ ] A physical low-tier Chromebook meets the 1% low frame rate in
  [ARCHITECTURE.md](ARCHITECTURE.md#performance-budgets)
- [ ] At least 5 of 6 people without a physics background in think-aloud sessions reach the core idea without help with the camera

## Stage 2: Four labs that stress the shared kit

| Lab | Class | What it proves |
| --- | --- | --- |
| Gyroscope and free rotation | 3D | Rotation solver, vector overlays, torque handles |
| Lens and mirror bench | 2.5D | Analytic rays, parametric glass on authored mounts, orthographic measuring |
| Collision track | 2.5D | Rapier adapter, lazy loading, collider contract |
| Electric field and Gaussian surface | 3D | Field sampling in workers, instancing, flux check |

Each lab ships with its real-world part; the examples are in [PRODUCT.md](PRODUCT.md#first-five-labs).

**Exit gate:**

- [ ] At least 70% of non-test code in the last of these labs comes from the shared kit (under 50% means stop and fix the
  kit)
- [ ] All four labs pass every gate
- [ ] The asset bake-off has a result

## Stage 3: Catalogue, embedding and telemetry

- [ ] Static catalogue, versioned embed URLs and the message contract
- [ ] Each published lab version stays available
- [ ] Legal review of student-privacy rules, before any telemetry is switched on

**Exit gate:**

- [ ] Embeds work on the sites and platforms chosen in [PRODUCT.md](PRODUCT.md#open-questions)
- [ ] Crash-free sessions exceed 99.5%
- [ ] A measure that people come back to the labs by choice. The owner sets it before Stage 3 starts

## Spikes

| Spike | Stage | Question | Output |
| --- | --- | --- | --- |
| S1 Asset bake-off | 1–2 | Agent, hand-built kit or code primitives? | Table of minutes, attempts and quality |
| S2 Device lab | 1 | What does a low-tier Chromebook really sustain? | Replaces the proposed budgets |
| S3 Camera study | 1 | Free orbit, presets, or both? | Default camera policy |
| S4 Embed test | 1 | Which learning-platform frames break the lab? | Support matrix |
| S5 WebGPU build | 2 | Is `WebGPURenderer` faster on mid-tier devices? | Migrate or stay |

### The asset bake-off

Make the same six parts three ways: agent-written `bpy`, a hand-modelled kit, and three.js primitives in code. Suggested
parts: retort stand, coil pair, lens holder, dynamics cart, gimbal, rotary dial. Every version must pass the same gates.

Record human minutes to first pass, number of attempts, human minutes for one later change request, and a blind visual
score from three reviewers.

| Trigger | Threshold | What to do |
| --- | --- | --- |
| **Kill** agent modelling | Median human minutes exceed the hand-built kit's, including review time | Hand-build about 25 parts; agents only assemble them by script |
| **Kill** agent modelling | More than a third of parts still fail after five attempts, once the brief and prompts have been tuned | Same |
| **Pivot** to code primitives | Primitives take fewer human minutes, and reviewers score them no worse, in 4 of 6 parts | Drop Blender for those part types |
| **Pivot** the pipeline | Change requests take longer than rebuilding by hand in 3 of 6 parts | Keep agents for first drafts only |
| **Tune once** | Nothing above triggers, but fewer than 50% of parts pass first time | One round of fixes, then repeat. A second miss counts as a kill |
| **Continue** | Nothing above triggers | Expand the agent library |

Product-level stop signs are in [PRODUCT.md](PRODUCT.md#when-to-stop-or-change-course).

## Unknowns

Documentation can't answer these. Each has an experiment and the decision it settles.

| ID | Unknown | Experiment | Decision it settles |
| --- | --- | --- | --- |
| U1 | Does a free camera help or distract learners? | Same lab with presets only, orbit only, and both; 6 learners each, think-aloud | Default camera policy |
| U2 | Sustained frame rate on low-tier Chromebooks | Lab 1 on a physical Kompanio 520 for 10 minutes, logging median, 1% low and throttling | Every performance budget |
| U3 | Are Blender builds identical across OS and version? | Build the asset set on Windows and Linux, and on two LTS releases; compare hashes | Whether hashes can gate, or only geometry within tolerance |
| U4 | Do agent-built meshes save human time? | The six-part bake-off | Kill, pivot or continue |
| U5 | KTX2 quality and load time on Mali and Intel GPUs | One 1024 px atlas as PNG, WebP, ETC1S and UASTC; compare memory, load time and artefacts | The KTX2 threshold |
| U6 | Screenshot noise between identical runs | 50 runs of each lab in the pinned browser | Pixel-diff threshold |
| U7 | Which learning-platform frames break the embed? | Load the embed in Classroom, Canvas, Moodle and Google Sites on a managed Chromebook | Support matrix, sandbox flags |
| U8 | Is `WebGPURenderer` faster in practice? | Lab 1 and the field lab on both renderers, plus the forced WebGL 2 fallback | Migration date |
| U9 | Do solvers agree across browsers? | Final-state comparison in Chrome, Safari and Firefox after 60 s | Bitwise or tolerance replay |
| U10 | WASM and JavaScript start-up on 4 GB devices | Cold load with and without Rapier, throttled to 10 Mbps | The download budgets |
| U11 | How often does a vision model catch real faults in contact sheets? | 30 good and 30 faulty sheets, three runs each | Whether it stays advisory |
