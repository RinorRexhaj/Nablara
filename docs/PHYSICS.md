# PHYSICS.md

How to choose, write and check a solver. The interface is in [ARCHITECTURE.md](ARCHITECTURE.md#the-solver-contract); the
pass/fail thresholds are in [TESTING.md](TESTING.md#physics-gates).

**The rule:** use a rigid-body engine only for contact and stacking. Write a small dedicated integrator for whatever law
the lab teaches.

## Why not use an engine for everything

A 1 m pendulum released at 60°, with all damping set to zero, for 60 simulated seconds (measured):

| Solver | Step rate | Energy error after 60 s |
| --- | --- | --- |
| cannon-es 0.20, point constraint | 60 Hz | −99.9% |
| Rapier 0.21, spherical joint | 60 Hz | −47.0% |
| Rapier, 16 solver iterations | 60 Hz | −18.1% |
| Rapier | 240 Hz | −18.1% |
| Rapier | 960 Hz | −5.2% |
| Leapfrog on the angle | 60 Hz | under 0.07% at any time |

A learner would watch energy conservation fail. This was one scene per engine without expert tuning, so it shows the risk
and not a ranking.

Rapier is also heavy: 1,169 KB gzipped, about seven times three.js with its loaders. No lab pays for it by default.

## Solver by domain

| Domain | Solver | Invariant or check |
| --- | --- | --- |
| Carts, stacks, collisions | Rapier at 120 Hz | Momentum conserved, energy rise bounded, penetration bounded |
| Pendulums, springs, linkages | Reduced coordinates, leapfrog | Energy error bounded |
| Gyroscopes, free rotation | Quaternion with a splitting integrator | Energy and angular momentum |
| Charge in E and B fields | Boris | Speed constant in pure B |
| Orbits | Leapfrog; RK4 only for short arcs | Energy and angular momentum |
| Static fields | Closed forms, else Biot-Savart sums | Gauss flux; divergence of B is zero |
| Lenses, mirrors | Analytic ray-surface intersection | Snell residual; focus matches theory for paraxial rays |
| Waves, interference | 2D finite differences on a grid | Courant limit; energy steady in a closed box |
| Dielectrics and conductors with an axis of symmetry | Live grid solve of one axisymmetric slice, in a worker | Matches a closed form on a sphere |

### What the labs use

Each solver in [`packages/sim/src/solvers`](../packages/sim/src/solvers/) says at the top what it computes and what it leaves
out. The checks are in [`packages/sim/test`](../packages/sim/test/), and each test's name says what is compared. For example:

| Solver | How | Checked against |
| --- | --- | --- |
| `gyro`, `cat`, `spin` | The whole spin is kept by the way the step is written | Exact turning speeds; a straight body can't turn over |
| `ball-flight` | Drag, a push to the side from the spin, and one rule for each thing the ball can touch | The parabola and the exact circle; e² of the height after a bounce; 3/5 of the speed once a sliding ball rolls |
| `magnets` | A needle swings on its pin, and 178 more on the table each do the same. Motor, car and generator turn on the same kind of sum | How often a needle swings; a single compass, bit for bit; the speed at which a motor's own voltage balances the battery |
| `wires` | Closed sums for long wires with a current, and for magnets as the currents round their rim | Ampère's law; the exact field in and around a round magnet |
| `loop` | It slides along a closed track whose height, bends and leaning curves come from the settings. Brakes and a chain take over behind the loop | 2.5 times the radius to get round; the push at the bottom; what the chain puts in is what the brakes take out |
| `lightning`, `skin` | Electrons run until nothing pushes them; a stroke grows on a grid from square to square; the charge on each piece of a plane's skin | The field of a metal ball in an even field: three times as strong at its top, none inside, a dipole outside |
| `aurora` | Electrons lose energy on their way down through the air, and the atoms they leave behind shine unless they are bumped first | The exact depth in air that thins out evenly; published heights; how much light has been measured |
| `gas` | Every molecule flies and collides | The gas law and Maxwell's curve |
| `artery`, `inner-ear` | Rings of liquid that drag on each other, stepped so that any step length is stable | Hagen and Poiseuille; the exact answer for a sudden turn |
| `orbit` | Leapfrog | Kepler, and the ellipse of the exact answer |
| `three-bodies` | Several tries with smaller and smaller steps, and the answer that they head for | The path in the shape of an eight; the exact triangle |
| `slingshot` | Short steps close to the planet | The exact angle and speed of a flyby |
| `galaxies` | Two centres pull 1,600 stars that don't pull each other | The orbit of two points; the measured speed of the Sun; the time of the merger that astronomers found |
| `blackhole` | A table of light rays. The falling star is 2,400 grains, each on Einstein's way by itself | Einstein's formula, and the measured width of the ring. For the star: the time of a fall from rest and of a circle, and each grain's energy |
| `quake` | Rays through an Earth made of shells | Two media with exact paths, and tables of travel times |
| `tsunami` | Shallow water in one line, with a limit on its slopes | √(g·depth), Green's law, a buoy in 2011 |
| `hurricane` | Wind on a turning ground, and energy from the sea | Circles of the exact size; tables of water vapour |
| `mri`, `ct` | Fourier transform, and filtered shadows | The slice itself, given back |
| `atoms`, `slits` | Random events from the exact chances | Mean distances, and the exact stripes |
| `wing` | The exact flow round a circle, bent into a wing by Joukowsky's map | 2π sin(angle), for a flat plate |

Where a number was fitted so that the lab matches a measurement, the solver's own notes say so.

#### The northern lights

`aurora` gives the steady glow for one speed of the electrons. It is worked out anew at every notch of the slider, in about 3 ms
(**measured**). `follow` lets the sky come closer to that glow, at each height as fast as the atoms there allow. While the rain of
electrons stays the same it is exact, so any number of steps gives the same sky. In the lab the rain takes a moment to begin and
to change. So the model takes even steps of 1/30 s, whatever the screen does, and each is 1/3 s in the sky.

`fall` follows one electron of that rain. Its energy, its slant and every atom that it stirs up are random, from the same chances as the
glow, and it makes as many flashes as a real one: about 16 at the speed that the lab starts with, 4 for slow ones and 50 for fast ones (computed, on average).
All energies and slants together give the glow of the sky exactly, and 6,000 random electrons come as close to it as counting allows.

What it gets right and where it is off, all **measured** by its tests or while it was built:

- The brightest height is within 6 km of a published formula, for electrons of 0.5 to 30 keV. It is mostly 2 to 5 km too low, because
  electrons that are knocked aside are left out.
- Green and blue are set to measured light at 1.8 keV. At 3.1 keV there is too much green: 1.78, where 1.23 ± 0.44 was
  measured. Its share next to blue should fall by about 40% from 1 to 4 keV, and here it doesn't.
- Red next to blue is within 35% of the measured ratio from 1 to 4 keV.
- Green has two waits, one after the other, and `follow` counts them as one. Both are over in a second or two.
- **Proposed**, without a source: how fast oxygen puts out green light where the air is warm, and how strongly each colour counts
  in the picture.

## Integrators

| Test | Method | Relative energy error (measured) |
| --- | --- | --- |
| Charge in uniform B, 1,000 turns, 60 steps per turn | Explicit Euler | Diverges |
| | RK4 | −0.11% |
| | Boris | 5 × 10⁻¹⁵ |
| Same, 20 steps per turn | RK4 | −23% |
| | Boris | 2 × 10⁻¹³ |
| Orbit with e = 0.5, 200 steps per orbit | Leapfrog, 10 orbits | 0.27% |
| | Leapfrog, 1,000 orbits | 0.27%, does not grow |
| | RK4, 10 orbits | 0.001% |
| | RK4, 1,000 orbits | 0.093%, keeps growing |

RK4 looks best in a short demo and drifts in a lab left running. Leapfrog and Boris are the defaults because their error
stays bounded.

## Field grids

**Avoid live 3D grids.** A plain JavaScript 3D wave step on 128³ cells took 21 ms and 50 MB; a 2D wave on 512² took
0.6 ms. Solve in 2D or on an axisymmetric slice, and draw the result in 3D.

The slice approach was tested on a dielectric sphere in a uniform field, on a 128 × 256 grid. After a 5% change in
permittivity it re-solved in 43 to 68 ms. The field inside was within 1% of the exact value for relative permittivity up
to 5, and within 3.2% at 80.

A lopsided 3D shape has no axis to slice around, so it has no live solver yet.

**Field lines:** trace with RK4 along the unit field, seeded in proportion to flux. Tracing 200 lines of 300 steps took
16 ms, which is too slow for every frame on a weak laptop but fine in a worker while the learner drags.

## Units and precision

- Solvers work in SI units. Custom solvers use double precision; Rapier and the GPU use 32-bit floats.
- Each lab declares one `metresPerUnit` and one origin. Conversion happens in a single function on the view side:
  `(position − origin) × scale`.
- Atomic and orbital labs integrate in dimensionless units and convert for display only.

| Distance from origin | Smallest step a 32-bit float can hold |
| --- | --- |
| 1 m | 0.0001 mm |
| 10 km | 1 mm |
| 100 km | 8 mm |
| 6,400 km (Earth's radius) | 0.5 m |

## Determinism

The same seed and the same inputs must give the same state, whatever the frame rate.

- No wall clock and no `Math.random` in a solver. Take the seed from `reset()`.
- Parameters change between steps only.
- A snapshot includes the current parameters.
- `Math.sin` and similar functions can differ between platforms. Expect bitwise replay on one pinned build, and agreement
  within a tolerance across browsers. The cross-browser part is untested (U9).
- For Rapier use the `-deterministic` package. The README for version 0.21 says the standard build does not guarantee
  matching results across platforms. It cost no speed on a 120-box stack.

## Collision shapes

Never collide against the visual mesh. Take the first option that is accurate enough:

1. **Primitives** (box, cylinder, capsule, ball), declared as `col_` nodes. This covers almost all lab apparatus.
2. **A compound of primitives** for clamps and trays.
3. **One convex hull** for irregular solids.
4. **Convex decomposition**, computed when the asset is built and stored in it, for concave moving parts. Check the volume
   error against the source.
5. **A triangle mesh** for fixed scenery only. Rapier derives mass by assuming the mesh is closed and consistently wound,
   so a bad mesh gives a silently wrong mass.

When inertia is the topic, set mass properties from the textbook formula, not from the collider.

## Adding a solver

1. Write down the exact answer you will test against: cyclotron radius, Kepler period, lensmaker's equation, two-slit
   fringe spacing. If there isn't one, find a special case that has one.
2. Implement `Solver<P, S>` with no imports from the view.
3. Expose the conserved quantities through `invariants()`.
4. Add the tests in [TESTING.md](TESTING.md#physics-gates), including the corners of every slider range.
5. Measure the time per step and record it with the machine it ran on.
