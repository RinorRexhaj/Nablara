# PRODUCT.md

What Nablara is, which topics belong in it, and what is still undecided.

## Pitch

Nablara presents scientific simulations in 3D. Each lab is a small, bounded scene with one idea in it: a proton
spiralling along a magnetic field, a gyroscope that refuses to fall, a surface wrapped around a charge. The learner
changes a value and sees the physics respond, because it is being computed live on their device.

3D is the point, but only where it earns its place. Many ideas in science point out of the page, and a flat drawing hides
exactly the direction the learner has to predict.

## What makes it Nablara

1. **Live, never played back.** Every lab runs its own solver in the browser, so any value the learner can reach gives a
   real answer.
2. **Honest physics.** If a lab teaches that energy is conserved, the simulation conserves it. Every solver is checked
   against an exact answer.
3. **3D where it teaches.** A topic has to pass the rule below.
4. **Bounded, not open-world.** A few good camera views and simple handles, so learners explore the idea and not the
   camera.
5. **Works for everyone.** On modest laptops and phones, from a link, with no login, and from the keyboard.

## Who it is for

**Anyone curious.** The owner chose a general audience on 2026-12-25. Labs are not tied to a course, exam board, age or
school year.

What that means for every lab:

- **Assume no physics background.** Say what is happening in everyday words before naming the concept.
- **Less notation.** No equation is needed to use or understand a lab. Symbols and formulas are optional extra detail.
- **Start from a question or something surprising**, not from a learning objective.
- **Simple, never wrong.** Plain wording doesn't lower the accuracy of the physics.

Teachers are welcome to use and embed labs, but labs are not written for a syllabus. The performance budgets still target
low-end Chromebooks, because a general audience includes people with slow devices.

## The shape of every lab

Every lab has two parts, in this order:

1. **The idea:** the physics on its own, in a clean and simple setting.
2. **In the real world:** one real example of the same physics, which the learner operates too.

Rules:

- **Same physics in both.** The real example runs live on the same solver or law. It is never a video or a fact box.
- **Open with the real-world question** and let the learner answer it themselves in part 2.
- **What you learn in part 1 is what you need in part 2.**
- **Say what is simplified**, in both parts.
- **One example per lab, done well.** If a topic has no real example that can run live on the same physics, leave it out
  of the first catalogue.

Call the parts "The idea" and "In the real world" in the product, never "theoretical simulation".

## Which topics belong

A topic earns full 3D if any one of these holds:

- The governing relation has a cross product, or a direction that leaves the plane.
- The learner has to predict motion out of the plane.
- The concept is a volume or a closed surface: flux, unit cells, symmetry.

Otherwise it is 2.5D (a flat setup shown with real apparatus) or 2D. Leave 2D topics out of the catalogue, or show them
as a flat panel inside a 3D lab.

| Class | Topic | Why it lands here | Default view |
| --- | --- | --- | --- |
| 3D | Charged particle in a magnetic field | Force is perpendicular to both v and B; the path is a helix | Isometric, with flat views from the side and along B |
| 3D | Fields of loops, coils and magnets | Field wraps around and through the conductor | Isometric with a cut plane |
| 3D | Electric field, flux, Gauss's law | Closed surfaces have no honest 2D version | Isometric |
| 3D | Gyroscopes, torque, free rotation | Angular momentum and torque point in different directions | Isometric |
| 3D | Crystal lattices, molecular geometry | Coordination and planes are spatial | Down a crystal axis |
| 3D | Polarisation and EM waves | E, B and k are mutually perpendicular | Isometric |
| 3D | Inclined orbits, seasons, eclipses | The tilt is the concept | Edge-on and pole-on |
| 3D | Slingshot past a planet | The pull can throw the probe out of the planets' plane | Isometric and edge-on |
| 3D | Rainbow | Each ray stays flat in its drop, but the light leaves as a cone and the bow is seen from inside it | Isometric, with a flat side view of one drop |
| 2.5D | Lens and mirror bench | Rays lie in one plane; 3D only shows the apparatus | Side, orthographic |
| 2.5D | Ripple tank, double slit | A height field on a plane; full 3D hides the far fringes | Top, orthographic |
| 2.5D | Capacitors, dielectrics, induction coils | The interior matters, so cut it open | Section cut |
| 2.5D | Carts, pendulums, inclines, buoyancy | Motion is planar; the apparatus gives context | Side, orthographic |
| 2.5D | Two-body coplanar orbits | Planar motion | Top, orthographic |
| 2D | Circuits | Topology matters, not position | None |
| 2D | Graphs, energy bars, 1D kinematics | Perspective distorts lengths the learner compares | None |
| 2D | Projectiles without spin or wind | Motion stays in a vertical plane | None |
| 2D | Gas laws, decay, pH, equation balancing | Counts and ratios, not geometry | None |

The table sorts topics, not labs. A flat topic can still have a question that isn't flat: `gas` shows balls that fly through
a box, and not the graph of a law. Labs whose motion stays in one plane, such as `drone`, `artery` or `boom`, open in 3D like
all others and have a flat view that is drawn to scale.

**Limit set by live computation:** field labs need shapes with an axis of symmetry (spheres, discs, rods). Lopsided 3D
shapes have no live solver yet, so they stay out of the first catalogue. See [PHYSICS.md](PHYSICS.md#field-grids).

## The labs

There are 33 on the site, under seven subjects: electricity and magnetism, motion and forces, flight with wind and water, light,
waves and signals, heat and engines, and space. 22 more rest for now, since 2026-12-29. With them come three more subjects: atoms
and chemistry, Earth and weather, and the body. On 2026-12-26 the owner had asked for 50 more than the five below, mostly physics. How they were chosen is in [LABS.md](LABS.md).

### The first five

The owner chose labs 3 and 4, and the real-world examples for labs 2 and 5. The rest is a working default. Gates are in
[ROADMAP.md](ROADMAP.md). **Labs 3 and 4 rest since 2026-12-29.**

| # | Lab | Class | The idea | In the real world |
| --- | --- | --- | --- | --- |
| 1 | Charged particle in a magnetic field | 3D | Steer it in an even field | The northern lights |
| 2 | Gyroscope and free rotation | 3D | Spin a wheel and push it | Turn the space station without fuel |
| 3 | Rainbow | 3D | Shine light into one drop of water | Stand in front of a rain shower and find the bow |
| 4 | Gravity slingshot | 3D | Throw a ball past a heavy moving one | Fly a probe past Jupiter and over the Sun's poles |
| 5 | Metal in an electric field | 3D | A charged ball next to a hollow one, of metal or plastic | A plane in a thunderstorm |

Lab 2's station tilts wheels that spin at a steady speed, which is what part 1 teaches. In 2007 NASA
[turned it 180 degrees that way](https://ntrs.nasa.gov/citations/20080012664), with no fuel. The lab has to say that the
wheels have a limit, and that the station normally has thrusters to help. A telescope like Hubble
[speeds its wheels up and down](https://science.nasa.gov/mission/hubble/observatory/design/pointing-control/) instead,
which is a different idea.

Lab 5 was planned as "Electric field and Gaussian surface". It shows why metal keeps a field out, because that is what the
plane needs. A lab about flux through a closed surface isn't built.

Its plane is solved in one flat slice through the cloud, the plane and the ground, and the lab says so. The hollow metal
ball in part 1 is a full 3D calculation.

## PhET as the benchmark

PhET is the quality bar for clarity and ease of use, not a source of content. Every Nablara lab is original: its own
model, code, art and text. Where PhET has a simulation on a similar topic, compare the two on:

- Time from opening the link to the first meaningful interaction
- Share of learners who reach the core idea without instructions
- Keyboard and screen-reader coverage
- Whether it runs on the same low-end Chromebook

PhET is a [registered trademark](https://phet.colorado.edu/en/licensing). Don't use the name in branding, page titles or
marketing.

## Not planned

- Copies or ports of existing simulations
- Imported or precomputed simulation data
- Accounts or logins inside a lab
- A free-roaming 3D world

## When to stop or change course

- **3D doesn't teach better.** If the 2.5D version of lab 1 does as well with learners, make 2.5D the default and keep
  full 3D for the topics that need it.
- **Weak laptops can't run it.** If lab 1 misses its frame-rate gate with glass and shadows off, simplify the scenes or
  drop that tier openly. Don't ship a lab that stutters.
- **The shared kit doesn't generalise.** If the lab that closes Stage 2 reuses less than half its code from the kit,
  stop adding labs and fix the kit.

## Open questions

Owner's call:

- [x] **Subjects:** physics first, with some astronomy, chemistry, Earth science and the body (2026-12-26).
- [ ] **Business model:** free, paid, or a mix?
- [ ] **Languages** at launch.
- [ ] **First testers:** where do we find people without a physics background?
- [ ] **Embedding:** which sites or learning platforms should we support first, if any?
- [ ] **Licence** for the code and for the lab content. Until this is chosen, neither is licensed to anyone.

Before the name is used in public:

- [ ] Search the trademark registers for "Nablara" and close spellings, in software and education. Not done yet; a web
  search on 2026-12-25 found no product using it.
- [ ] Register `nablara.com`, then `nablara.org` and `nablara.app`. All three were unregistered on 2026-12-25.
- [ ] Get a legal review of student-privacy rules before collecting any usage data.
