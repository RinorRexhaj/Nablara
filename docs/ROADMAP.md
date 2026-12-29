# ROADMAP.md

Stages end when their gate passes, not on a date. Check items off as they land.

## Stage 0: Set up

- [x] Architecture investigation and a tested reference kit.
- [x] Private repository and base docs.
- [x] Audience chosen: anyone curious. See [PRODUCT.md](PRODUCT.md#who-it-is-for).
- [x] Look chosen: Drawn and real. See [DESIGN.md](DESIGN.md#the-look-drawn-and-real).
- [ ] Trademark check, then register the domains.
- [x] Tools chosen and the workspace set up. See [ARCHITECTURE.md](ARCHITECTURE.md#stack).
- [x] GitHub runs the asset gate and the physics tests on every push, and the browser tests before a merge.

Still open from this stage: the trademark check. Hosting waits for the embed test; see
[ARCHITECTURE.md](ARCHITECTURE.md#hosting).

## Stage 1: One lab, end to end

**Lab:** a charged particle in a uniform field and in a coil-pair field. Boris solver, procedural field arrows and trail,
one Blender-built coil stand. The real-world part uses Earth's magnetic field and ends in the northern lights.

- [x] Rough [prototype](../prototypes/charged-particle/) to judge the idea. Not tried with anyone yet
- [x] Solver for the even field and for Earth, with its invariant and exact-answer checks, in `packages/sim`
- [x] Lab frame: sidebar, the two tabs, controls, goals
- [x] The idea, in an even field: arrows, trail, three views, controls, text summary, keyboard path
- [x] In the real world: Earth's field, trapping and the aurora, with the aim as its one control, its own summary and
  keyboard path
- [x] Opening page and page of labs, written fresh to match the look-and-feel prototype
- [ ] Coil-pair field
- [ ] Coil stand built in Blender. Code draws plain rings for now
- [ ] `/embed/` route with state in the URL
- [ ] Spikes S2, S3 and S4; start S1

**Exit gate:**

- [ ] All merge-blocking checks in [TESTING.md](TESTING.md) run on GitHub, and nothing merges while one fails
- [x] Simulated orbit radius matches theory within 0.1% across the slider ranges (tested at their ends, and at four aims)
- [ ] Keyboard-only and screen-reader users can finish the core task
- [ ] A physical low-tier Chromebook meets the 1% low frame rate in
  [ARCHITECTURE.md](ARCHITECTURE.md#performance-budgets)
- [ ] At least 5 of 6 people without a physics background in think-aloud sessions reach the core idea without help with the camera

## Stage 2: Four labs that stress the shared kit

**All four are built, and 50 more** ([LABS.md](LABS.md)). 22 of all these rest since 2026-12-29, the rainbow and the slingshot among them. They came before Stage 1 passed its gate, because the owner asked
for them, so no learner and no Chromebook has tried any of them yet.

| Lab | Class | What it proves |
| --- | --- | --- |
| Gyroscope and free rotation | 3D | Rotation solver, vector overlays, torque handles |
| Rainbow | 3D | Analytic rays, one drop and a whole sky from the same calculation, orthographic measuring |
| Gravity slingshot | 3D | Orbit solver, very large distances, a whole path redrawn while the learner drags |
| Metal in an electric field | 3D | Hundreds of electrons that push each other, a field of arrows, lightning on a grid |

Each lab ships with its real-world part; the examples are in [PRODUCT.md](PRODUCT.md#the-first-five).

None of the labs uses Rapier, also none of those that rest. In `billiards` the rubbing on the cloth is the law that is taught, so it has its own solver.
The Rapier adapter, loading it only when needed and the collider contract wait for the first lab that stacks things. All
apparatus is drawn by code so far.

**Exit gate:**

- [ ] At least 70% of non-test code in the last of these labs comes from the shared kit (under 50% means stop and fix the
  kit)
- [ ] All four labs pass every gate. The checks on GitHub cover them; the real Chromebook and the learners are missing
- [ ] The asset bake-off has a result

## Stage 3: Catalogue, embedding and telemetry

- [x] Page of labs by subject, made from one list
- [ ] Versioned embed URLs and the message contract
- [ ] Somebody opens every link in [SOURCES.md](SOURCES.md) and compares it with what the lab says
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
