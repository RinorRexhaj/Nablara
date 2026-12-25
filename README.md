# Nablara

Interactive science labs in 3D that run in the browser. Change a value and the physics responds, computed live on your
device.

The name comes from nabla (∇), the operator physicists use to describe how a field changes through space.

**Status: the workspace is set up; no lab is built yet.** The first lab will be a charged particle in a magnetic field.
Its physics is written and tested for an even field and for Earth's field.

## Where things are

| Path | What it holds |
| --- | --- |
| [docs/PRODUCT.md](docs/PRODUCT.md) | What we are building, for whom, and which topics belong |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the pieces fit together |
| [docs/PHYSICS.md](docs/PHYSICS.md) | Solvers, units and accuracy |
| [docs/DESIGN.md](docs/DESIGN.md) | Interaction, camera, colour and accessibility |
| [docs/ASSETS.md](docs/ASSETS.md) | The Blender-to-browser pipeline |
| [docs/TESTING.md](docs/TESTING.md) | Checks and thresholds |
| [docs/DECISIONS.md](docs/DECISIONS.md) | What was decided, and why |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Stages, exit gates and open questions |
| [packages/sim/](packages/sim/) | The physics: solver contract, fixed-step runner, solvers |
| [apps/web/](apps/web/) | The website. A placeholder page for now |
| [reference-kit/](reference-kit/) | The asset tools and part loader, with a sample part |
| [prototypes/charged-particle/](prototypes/charged-particle/) | Rough playable version of lab 1 |
| [prototypes/platform-feel/](prototypes/platform-feel/) | Clickable version of the chosen look, page by page |
| [CLAUDE.md](CLAUDE.md) | Rules for AI coding agents |

## Run it

You need Node 24 and pnpm. Blender is only needed to rebuild 3D parts.

```bash
pnpm install
pnpm --filter @nablara/web exec playwright install --only-shell chromium   # once, for the browser tests
pnpm check                                                                 # every check on the app
pnpm dev                                                                   # http://localhost:5180
```

To see something you can play with, run the look-and-feel prototype:

```bash
cd prototypes/platform-feel
npm ci
npm run dev                                                                # http://localhost:5182
```
