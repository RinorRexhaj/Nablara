# Reference kit

A small working example of Nablara's core contracts, built around one piece of lab apparatus: a retort stand with a
sliding clamp. It is an example to copy from, not app code. Retire it once these contracts live in `packages/`.

| File | What it shows |
| --- | --- |
| `simulation.ts` | The `Solver` interface and `FixedStepRunner`: fixed steps, interpolation, snapshots, scrubbing |
| `simulation.test.ts` | Runner tests, using a Boris solver for a charged particle |
| `apparatus.schema.json` | The asset manifest format |
| `retort_stand.manifest.json` | A manifest that passes it |
| `build_stand.py` | Headless Blender build. Writes the GLB and a source report; can also build broken variants on purpose |
| `optimize.mjs` | Meshopt compression that keeps part names and pivots |
| `gate.mjs` | The asset gate. Exit code 0 is a pass |
| `retort_stand.glb` | The optimised asset |
| `mountApparatus.ts` | Loads an asset, checks it against its manifest, drives joints, cleans up |
| `ApparatusView.tsx` | React Three Fiber wrapper. Type-checked only; it has never been run |
| `contact_sheet.py` | Renders four angles in three passes, on the CPU |
| `contact_sheet_example.png` | An example with the base deliberately inside-out, shown in red |

## Run it

Node 24 or newer:

```bash
npm ci
npm run typecheck
npm test
node gate.mjs retort_stand.manifest.json retort_stand.glb
```

## Rebuild the asset

Needs Blender 5.2 LTS with `blender` on your PATH. On Windows it is usually in
`C:\Program Files\Blender Foundation\Blender 5.2`.

```bash
npm run build       # writes out/raw.glb and out/raw.source.json
npm run optimize    # writes retort_stand.glb
npm run gate        # checks it, including the source report
```

`npm run gate` needs the source report from `npm run build`, so it fails in a fresh clone. Use the `node gate.mjs …`
command above if you don't have Blender. That version can't see holes in a mesh or modifiers lost at export.

To see the gate fail, build a broken variant and check it against the manifest:

```bash
blender --background --factory-startup --python-exit-code 1 --python build_stand.py -- out/hole.glb hole
node gate.mjs retort_stand.manifest.json out/hole.glb out/hole.source.json
```

Variants: `scale100`, `renamed`, `flipped`, `hole`, `pivot`, `dense`, `defaults`, `draco`.

To render a contact sheet (12 images, no GPU needed):

```bash
blender --background --factory-startup --python-exit-code 1 --python contact_sheet.py -- retort_stand.glb out/sheet
```
