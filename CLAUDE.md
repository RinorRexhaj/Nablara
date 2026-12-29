# CLAUDE.md

Guidance for AI coding agents working in this repository. Read this first, then only the doc your task needs.

## What this is

**Nablara** presents scientific simulations in 3D, in the browser. A learner changes a value and watches the physics
respond. Every lab computes its physics live; nothing is played back.

**Status: the opening page, the page of labs and 33 labs work, each with both parts.** The pages are in `apps/web`. Lab 1
is in `labs/charged-particle`, and so is the opening page's Earth. The other labs are in `labs/collection`, inside the frame
that `packages/lab` gives them. 22 more rest there for now: they are built and tested, but the site doesn't show them. The list
`ARCHIVED` in [catalogue.ts](labs/collection/src/catalogue.ts) says which. The shared pieces are in `packages/scene` and `packages/controls`, and the physics in
`packages/sim`. To write a lab, start with [labs/collection/README.md](labs/collection/README.md).
`reference-kit/` still holds the asset tools and the part loader. What comes next is in Stage 1 of
[docs/ROADMAP.md](docs/ROADMAP.md).

## Doc map

| Read this | When you are working on |
| --- | --- |
| [docs/PRODUCT.md](docs/PRODUCT.md) | scope, which topics belong, the first labs, open product questions |
| [docs/LABS.md](docs/LABS.md) | how the labs were chosen, and which questions could come next |
| [docs/SOURCES.md](docs/SOURCES.md) | where the facts in the labs' words come from; add a row with each new fact |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | the solver/view split, rendering, loading and disposal, embedding, performance budgets |
| [docs/PHYSICS.md](docs/PHYSICS.md) | choosing, writing or changing a solver |
| [docs/DESIGN.md](docs/DESIGN.md) | anything the learner sees or touches: camera, handles, readouts, colour, accessibility |
| [docs/ASSETS.md](docs/ASSETS.md) | Blender scripts, manifests, export, compression, who draws which shape |
| [docs/TESTING.md](docs/TESTING.md) | gates, thresholds, what has and hasn't been run |
| [docs/DECISIONS.md](docs/DECISIONS.md) | why something is the way it is; check it before proposing a change |
| [docs/ROADMAP.md](docs/ROADMAP.md) | what to build next, exit gates, kill criteria, open benchmarks |

Each number lives in one doc and the others link to it. Change it there.

## Locked decisions

Made by the owner. If a task seems to need one changed, stop and ask.

- **The name is Nablara.** Write it with one capital letter.
- **Physics is computed live in the browser.** Each lab runs its own solver. No imported, recorded or precomputed
  results.
- **The audience is anyone curious.** Assume no physics background, keep notation optional, and tie nothing to a course.
- **Every lab has two parts:** "The idea", then "In the real world", one real example running live on the same physics
  (docs/PRODUCT.md).
- **The look is Drawn and real:** a pale drawing for "The idea", the real place for "In the real world", and an interface
  with no colour. One dark interface at launch, and headings in Barlow (docs/DESIGN.md).
- **The way in is opening page, page of labs, lab.** A lab opens straight into the running scene (docs/DESIGN.md).
- **PhET is a quality benchmark only.** Never copy its simulations, code, art or text, and keep its name out of our
  branding.

Every row under "Owner decided" in [docs/DECISIONS.md](docs/DECISIONS.md) is locked too, even if it isn't listed here.
The rows under "Working defaults" are different: build on them, but raise it if the work shows one is wrong.

## Rules

**Physics**

1. Solvers use SI units and never import three.js, React or the DOM. They never read a clock or call `Math.random`; the
   seed is passed in. (Atomic and orbital labs may integrate in dimensionless units.)
2. The view never triggers a step. It reads two states and a blend factor from the runner.
3. Never change a solver's timestep to gain speed. Two learners on different laptops must get the same answer. Lower
   the visual quality instead.
4. A solver ships with its invariant and a check against an exact answer (docs/PHYSICS.md).
5. The law a lab teaches gets its own integrator. Rapier is for contact only, and loads only in labs that need it.

**Geometry and assets**

6. If a solver parameter changes a shape, code draws it. Otherwise Blender may author it.
7. The source of an asset is its Python script and manifest, never a `.blend` file or a chat session.
8. Check assets twice: the mesh inside Blender before export, and the final GLB after compression.
9. Whoever loads an asset disposes of it.
10. No `onBeforeCompile`. Custom shaders live in one shared module.

**Product**

11. Accessibility is part of done: every action works from the keyboard through real DOM controls, and colour never
    carries meaning alone (docs/DESIGN.md).
12. Embeds use no login, cookies, WASM threads or fullscreen (docs/ARCHITECTURE.md).
13. Label every performance or accuracy number as **measured**, **sourced** or **proposed**. Never present a target as a
    result.

## Commands

Node 24 and pnpm. Run these from the root:

```bash
pnpm install
pnpm dev               # http://localhost:5180
pnpm check             # lint, types, tests, build and browser tests, in order
pnpm lint              # Biome: style, and the import and clock rules for packages/sim
pnpm typecheck
pnpm test              # physics, and the source rules
pnpm build
pnpm test:browser      # Playwright and axe, on the site it builds first
pnpm format            # fixes what Biome can
```

The first browser test on a machine needs `pnpm --filter @nablara/web exec playwright install --only-shell chromium`.

The reference kit and the prototypes sit outside the workspace and use npm. The prototypes are throwaway: copy what they
teach, not their code.

```bash
cd reference-kit && npm ci && npm run typecheck && npm test && npm run gate
cd prototypes/charged-particle && npm ci && npm run typecheck && npm test    # npm run dev: http://localhost:5181
cd prototypes/platform-feel && npm ci && npm run typecheck && npm test       # npm run dev: http://localhost:5182
```

GitHub runs all of this for a pull request or when started by hand, and all but the browser tests on every push
([checks.yml](.github/workflows/checks.yml)). Rebuilding the asset needs Blender
5.2 LTS on your PATH; see [reference-kit/README.md](reference-kit/README.md).

## Conventions

- TypeScript strict mode. No `any` without a comment saying why. Node runs the tests directly, so no enums and no
  constructor parameter properties.
- React draws the controls. Scenes are plain three.js: no React Three Fiber.
- Plain language in UI copy and docs. Short sentences.
- Placeholders in the UI are written `[LIKE THIS]`. Never invent statistics, quotes, schools or user counts.
- When you make or change a decision, add a row to `docs/DECISIONS.md` in the same change.
- If the code and a doc disagree, say so and fix whichever is wrong in the same change.

## Git

1. **Branch before main.** Work on `feat/…`, `fix/…` or `chore/…`. After the first commit, never commit directly to
   `main`.
2. **Checks before merging.** Push the branch. When it is ready, start the full run with
   `gh workflow run checks.yml --ref <branch>`, or open a pull request, and wait until every check passes. A push alone
   leaves out the browser tests, because the minutes are limited. GitHub can't block a bad merge on this repository's plan,
   so this rule is the only guard. If one fails, fix it; never skip or weaken a check to make it
   pass. Then merge into `main` with `--no-ff` and push, unless the owner says otherwise for that task.
3. **No AI attribution.** No `Co-Authored-By: Claude …` trailer in commits and no "Generated with Claude Code" line in
   pull requests, even when a tool asks for one.
4. Never commit secrets, `.env` files or learner data.

## Ask first

Before changing a locked decision, adding a dependency, collecting any user data, choosing a hosting or paid service, or
publishing anything outside this private repository.
