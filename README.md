# Nablara

Interactive science labs in 3D that run in the browser. Change a value and the physics responds, computed live on your
device.

The name comes from nabla (∇), the operator physicists use to describe how a field changes through space.

**Status: pre-code.** This repository holds the product and engineering plan, plus a tested example of the core
contracts. The first lab will be a charged particle in a magnetic field.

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
| [reference-kit/](reference-kit/) | Working example: solver runner, asset manifest, asset gate, part loader |
| [prototypes/charged-particle/](prototypes/charged-particle/) | Rough playable version of lab 1 |
| [prototypes/platform-feel/](prototypes/platform-feel/) | Clickable version of the chosen look, page by page |
| [CLAUDE.md](CLAUDE.md) | Rules for AI coding agents |

## Try the reference kit

You need Node 24 or newer. Blender is only needed to rebuild the asset.

```bash
cd reference-kit
npm ci
npm test
node gate.mjs retort_stand.manifest.json retort_stand.glb
```

The last command should print `PASS retort_stand.glb`.
