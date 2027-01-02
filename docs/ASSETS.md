# ASSETS.md

How apparatus gets from a Blender script to the browser. A working example of every step is in
[`reference-kit/`](../reference-kit/).

## Who draws which shape

**Does a solver parameter change this shape?** If yes, code draws it. If no, Blender may author it.

A lens whose curvature the learner can change must be drawn by code. A baked mesh would disagree with the physics as soon
as the slider moves.

| Object | Owner | Technique | Main failure mode |
| --- | --- | --- | --- |
| Springs, coils, solenoids | Code | Fixed tube topology; length, radius and turns set in the vertex shader | Normals computed for the rest shape look wrong when stretched |
| Field lines | Code | RK4 along the unit field, seeded in proportion to flux | Too slow to rebuild every frame on weak devices |
| Equipotentials | Code | Marching cubes in a worker, coarse while dragging, fine on release | Surfaces pop between resolutions |
| Trajectories | Code | Fixed-capacity ring buffer | A growing buffer reallocates and stutters |
| Waves | Code | Vertex displacement from the solver's grid | Mesh coarser than the grid hides short wavelengths |
| Particles, lattices | Code | One instanced mesh per species | One mesh per atom exhausts draw calls |
| Lens and mirror surfaces | Code | Lathe from radius and thickness | Tracing rays against triangles breaks the focus; use the analytic surface |
| Scale marks, dial ticks, rulers | Code | Drawn from the calibrated range | Baked ticks drift from the real scale |
| Stands, clamps, rails, carts, housings | Blender | Rebuilt from a `bpy` script | Wrong pivots, names or scale |
| Lens holders, coil formers, magnet cradles | Both | Authored shell with named anchors; code fills the anchor | Anchor moves and the insert floats |

## Pipeline

1. Write a one-page part brief: dimensions in metres, moving parts, joint limits, anchors, budget.
2. Write the Blender script and the manifest together.
3. Build headless from an empty scene. Blender writes the GLB and a source report.
4. Optimise the GLB.
5. Run the gate on the **optimised** file, with the source report.
6. Look at the contact sheet: four angles, in lit, normals and wireframe passes.
7. If an agent is building the part and fails five times, a person takes over. Log the count; it feeds the bake-off in
   [ROADMAP.md](ROADMAP.md#the-asset-bake-off).

**Headless scripts ship. Interactive Blender sessions (MCP) are for exploring shapes only.** The committed source is the
script and the manifest. Pin one Blender LTS version (5.2 today) and treat an upgrade as a change that rebuilds and
re-reviews every asset.

## Conventions

| Rule | Contract | Why |
| --- | --- | --- |
| Units | 1 unit = 1 m, scene scale 1.0, all object scales applied | glTF and Rapier both expect metres |
| Axes | Author Z-up in Blender, ship Y-up. Blender (x, y, z) becomes glTF (x, z, −y) | Joint axes in the manifest are always glTF axes |
| Pivot, jointed part | On the joint axis | Rotation in code is then a single quaternion |
| Pivot, free body | At the centre of mass | Matches the solver's body origin |
| Asset origin | Centre of the footprint, resting on y = 0 | Assets snap to a bench without offsets |
| Names | `^[a-z][a-z0-9_]*$` | three.js rewrites spaces, dots, brackets, colons and slashes |
| Prefixes | `anchor_` for attachment points, `col_` for collision shapes | Code can find them without extra metadata |
| Instances | Repeated parts share one mesh datablock | The two clamp jaws ship once and draw twice |

## Manifest

One JSON file per asset. It is the contract between Blender, the physics and the view: units, bounds, budgets, and for each
part its name, role, pivot, joint and collision shape.

- Schema: [`apparatus.schema.json`](../reference-kit/apparatus.schema.json)
- Example: [`retort_stand.manifest.json`](../reference-kit/retort_stand.manifest.json)

## The figure

[`assets/figure`](../assets/figure/) is the first model in a lab: a person in sports clothes, 1.8 m tall, with 21 joints. It is
4,786 triangles in one mesh, and 47.5 KB (**measured**).

- **Where it comes from:** the body is one mesh from Blender's
  [human base meshes](https://www.blender.org/download/demo-files/), version 1.4.1, which are free for any use (CC0). The manifest
  has the address and the checksum of the file. The file itself is not in the repository.
- **What the script does:** it cuts shirt, shorts, socks and hair out of that body, smooths them and moves them outward, makes
  the shoes, takes away the skin underneath, and adds the joints. Nobody is ever shown undressed. Hands, arms
  and knees are pieces of their own, so gloves, long sleeves and long trousers are only a matter of colour.
- **What lies under a hem is tucked in when the file is loaded**, by 9 to 30 mm (`tuck` in
  [`figure/index.ts`](../packages/scene/src/figure/index.ts)). Otherwise knees, arms and shorts come through the cloth when a joint bends far.
  It belongs in the script, and should move there when the figure is next built.
- **How it gets its colours:** each point's texture coordinate says which piece it belongs to and how much sky it sees. The code
  makes a tiny picture of 16 × 8 pixels for each person. So everyone can be dressed differently and still be one draw call.
- **Traps:** optimisers throw away texture coordinates that no material uses, and then everyone is the colour of skin.
  `optimize.mjs` keeps them, the manifest lists them under `attributes`, and the gate and the page both check. A mesh with joints
  ignores its own place in the tree, so the gate follows each point through its joints.
- **Rebuild it** with the command at the top of
  [`build_figure.py`](../assets/figure/build_figure.py), then run `optimize.mjs` and the gate from `reference-kit/`.

## The robot

`robot.glb` in the same folder drives the car in `motor`: pale shells, dark round joints, and a dark pane where a face would be. It is
3,562 triangles in one mesh, and 37 KB (**measured**). The person has 4,786 and 47.5 KB.

- **It is our own design.** [`build_robot.py`](../assets/figure/build_robot.py) makes all of it, from no other file. Rebuild it as you
  would the figure.
- **It has the figure's joints.** The script reads their places from `figure.manifest.json`, so both take the same poses, and
  `loadFigure('robot')` works like `loadFigure()`. Each part moves with a single joint.
- **Its hands hold a rod 32 mm thick** that lies across the palm. The pose in
  [`driver.ts`](../labs/collection/src/motor/driver.ts) puts the rim of the wheel there. Move the wheel, and the arms need new turns.
- **No yellow, orange or blue on it**, although test dummies often have them. In this lab they mean energy, push and field.

## The training dummy

`dummy.glb` in the same folder stands in the wall and the goal of `freekick`: a player in one piece without a face, on a wide foot. It is
1,036 triangles in one mesh, and 9.7 KB (**measured**).

- **It is our own design.** [`build_dummy.py`](../assets/figure/build_dummy.py) makes all of it, from no other file.
- **It is as large as the block that the ball bounces off:** `DUMMY` in
  [`ball-flight.ts`](../packages/sim/src/solvers/ball-flight.ts). Change both, or the ball bounces off nothing.
- **All of them are one draw call,** and one more for their shadow. `loadDummy()` in
  [`dummy.ts`](../packages/scene/src/figure/dummy.ts) fetches the file, and `Dummies` gives each its place, its colour and how far it leans.
- **No yellow, orange or blue on it either.**

## The drone

[`assets/drone`](../assets/drone/) is the drone of `drone`: a body with two arms on each side, a battery, a camera under its nose, four
legs, and one propeller that the page draws four times. It is 6,296 triangles in two meshes, and 48 KB (**measured**).

- **It is our own design,** with no name or sign of a maker. [`build_drone.py`](../assets/drone/build_drone.py) makes all of it, from no other file.
- **It is as large as the physics says:** `DRONE` in [`drone.ts`](../packages/sim/src/solvers/drone.ts) holds the arms, the propellers and the
  feet, and the script has the same numbers. A test compares them.
- **Two of the four propellers are mirrored**, because they go round the other way.
- **Its paint is a number at each corner, not a picture.** The page picks the colours: pale on the bench, white and dark in the real place.
- **No orange, blue or pink on it.** They mean push, wind and path here.
- To rebuild it: `blender --background --factory-startup --python-exit-code 1 --python build_drone.py -- out/raw.glb`, then
  `optimize.mjs` with `small`.

## The car

[`assets/car`](../assets/car/) is the electric car of `motor`, taken apart: the painted skin, the glass and the clear panels, the lines of light, the floor with the battery
and the frame, the bench and the dashboard, a front seat, a fifth of a wheel, what holds one wheel, and a plain block that only throws the shadow. It has 7,241
triangles in 62 KB (**measured**).

- **It is our own design.** [`build_car.py`](../assets/car/build_car.py) makes all of it, from no other file.
- **Most parts are half of the car.** The page mirrors them, places the seat twice and the corner four times, and turns the fifth of a wheel five times
  ([`car.ts`](../labs/collection/src/motor/car.ts)). So the file stays small.
- **The skin is drawn flat first.** The glass, the clear panels, the gaps of the doors and the lamps are outlines on a flat pattern, which the script then lays over the shape of the car. So each
  lies exactly on the skin, and to move one means to change a few numbers. One height for each place makes the top: a hollow in the middle, a crest over the
  wheels on each side, and the dome of glass, whose edge is a drop seen from above.
- **The lamps are part of the skin.** The script presses a channel with rolled edges and round ends into the body, and lets a round bar of light rise in it. Lamps shine by themselves,
  so nothing shades them. The file says how bright each corner is instead: less at the edges of a bar, or it would look flat.
- **It is taller than a sports car**, because a driver of normal size, four seats and the springs have to fit. A test drops a ray on every point inside and
  stops if one sticks out. The driver comes from another file, and has 3.5 cm to spare (**measured**).
- **Its shade is worked out for the whole car,** standing on the road. Each point knows how much sky it sees. So it is dark under the seats and
  between the battery's modules.
- **Rebuild it** with the command at the top of the script, then run `node optimize.mjs … small` and the gate from `reference-kit/`. `small` keeps places
  to a millimetre, which nobody sees on a car, and the file is a fifth smaller.
- **Traps:** Blender stores how a corner leans relative to its faces. So the script joins corners that are alike before it hands them over, or the file
  holds nearly every point twice. And a GLB counts the second texture coordinate from the other end than Blender does. The shade was upside down until a test checked it.
  The block that throws the shadow has to be closed on every side, or the sun shines through it.

## Earth's pictures

[`assets/earth`](../assets/earth/) holds three grey pictures for the real Earth, 190 KB in all (**measured**): `relief` for the land, `lights` for the cities by
night, and `below` for what the space station flies over.

| Source | Licence | Used for |
| --- | --- | --- |
| [ETOPO 2022](https://www.ncei.noaa.gov/products/etopo-global-relief-model) by NOAA, one point every 3 minutes of arc | CC0 | Heights |
| [Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/), July 2004, by NASA Earth Observatory | Free to use, NASA asks to be named | How light the ground is, and the lakes |
| [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps) by NASA Earth Observatory | The same | City lights |

- **Every page with the real Earth names both sources**, under "What's simplified here?". The opening page does it under "What am I looking at?".
- **[`build_earth.py`](../assets/earth/build_earth.py) makes the pictures and [`lakes.ts`](../packages/scene/src/earth/lakes.ts)** in about 12 seconds. The originals
  aren't in the repository. The script says where they come from.
- **In `relief`, the middle grey is plain land.** The page lays the picture over its own grey land, so the colour stays in `tokens.css`.
- **In `below`, up to 0.3 is water and from 0.4 is land.** The sun on its slopes is the one of the lab. A test compares the numbers.
- **If a picture gets lost,** Earth is drawn from its outlines, as before.

## The deep sky

[`assets/deep-sky`](../assets/deep-sky/) holds one sheet of 1024 × 1024, 36 KB (**measured**): `far`, with 64 far galaxies for the space between galaxies.

- **[`paint_sky.py`](../assets/deep-sky/paint_sky.py) paints them from shapes and dice.** Nothing in them comes from a photo, so nobody has to be named. It runs with Blender's own Python: `python -I assets/deep-sky/paint_sky.py assets/deep-sky`.
- **The manifest** says how large the file is, its checksum and how bright its brightest dot is. The script stops if a galaxy is cut off at the edge of its field. The page dims them, so the two galaxies are always brighter.
- **Use it with `withDeepSky`** from `@nablara/scene/deep-sky`, which waits for the picture before the scene starts, and `farGalaxies`, which makes the sky. Without the picture the lab still runs, with plain stars.

## The Moon's pictures

[`assets/moon`](../assets/moon/) holds two pictures for the real Moon, 104 KB in all (**measured**): `moon` for the colours, and `relief` for how steep the ground is, toward the east in its
upper half and toward the north in its lower half.

| Source | Licence | Used for |
| --- | --- | --- |
| [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) by NASA's Scientific Visualization Studio. Colours from the camera of the Lunar Reconnaissance Orbiter (Arizona State University), heights from its laser | Free to use, NASA asks to be named | Colours and heights |

- **Every page with the real Moon names NASA,** under "What's simplified here?" (`MOON_IS` in [`pictures.ts`](../packages/scene/src/moon/pictures.ts)).
- **[`build_moon.py`](../assets/moon/build_moon.py) makes both.** The originals aren't in the repository. The manifest says where they come from, and what their checksums are.
- **The script looks at what it has made:** nine places must be as dark or as bright as they are on the Moon, and a crater must be lit from the right side. So a map that is mirrored or upside down stops it.
- **The far side is blurred.** Nobody on Earth sees it, and that saves bytes.
- **Use it as `Moon`** from `@nablara/scene/moon`: `real`, `sky` for a lit sky, or `drawn` for "The idea". `faceEarth` turns it. It needs no lamp: `shine` tells it where the Sun is.

## The jet

[`assets/jet`](../assets/jet/) is our own slim jet for `boom` part 2: 1,068 triangles and 10 KB (**measured**). No real type and no signs.

- **[`build_jet.py`](../assets/jet/build_jet.py) builds it** in Blender 5.2, and [`jet.manifest.json`](../assets/jet/jet.manifest.json) says what the gate holds it to.
- **It is drawn far too large,** and the page says so.
- **Without the file** the lab draws a simpler jet made by code.

## The ambulance

[`assets/ambulance`](../assets/ambulance/) is our own van for `siren` part 2: 3,097 triangles and 27 KB (**measured**). No make, no signs, no numbers; only an orange stripe and blue lamps.

- **[`build_ambulance.py`](../assets/ambulance/build_ambulance.py) builds it** in Blender 5.2. Rebuild it like the car, with `small`.
- **Its body is one skin,** cut across every few centimetres. Windows and the stripe are cells of that skin, so nothing can gape.
- **The colours are in [`model.ts`](../labs/collection/src/siren/model.ts).** The street of this lab has hardly any triangles left.
- **Without the file** the lab draws a plain one of boxes, made by code.

## The parked cars

[`assets/cars`](../assets/cars/) holds two cars of our own for the street of `siren`, a small one with a hatch and a longer one with a boot: 30 KB (**measured**). No make, no signs, no numbers.

- **[`build_cars.py`](../assets/cars/build_cars.py) builds them** in Blender 5.2. Rebuild them like the car, with `small`.
- **The file holds only the half toward +z,** about 1,740 triangles for each car. [`cars.ts`](../labs/collection/src/siren/cars.ts) adds the mirrored half and the paint, so a car has twice as many on the page.
- **Without the file** the street has no parked cars.

## The home

[`assets/home`](../assets/home/) holds the furniture of two labs, both made by [`build_home.py`](../assets/home/build_home.py) from
nothing else. It is our own design, without makes, words or signs.

| File | What is in it | Triangles | Size |
| --- | --- | --- | --- |
| `flat.glb` | All furniture of the flat in `wifi` where it stands, and its open doors | 21,921 | 152 KB |
| `kitchen.glb` | The room of `fridge`: a kitchen, a corner to sit in, and the fridge cut open. Door, glass, pump and what stands or hangs at three walls are parts of their own | 26,192 | 194 KB |

These numbers are **measured**.

- **Code draws the rest:** floors, walls, windows, the router, the pipes and the town outside. Walls come from the solver's list, so
  the signal and the picture always agree.
- **Nothing in the flat is higher than 84 cm,** where the router stands. The script stops if something is.
- **The place of each corner in the texture** says which piece it belongs to, and how much of the room it sees. The colours are in
  [`home.ts`](../labs/collection/src/shared/home.ts). Neither blue, red nor orange is among them.
- **Rebuild both** with the command at the top of the script, `flat` or `kitchen`. Then run `node optimize.mjs … small` and the gate from
  `reference-kit/`.
- **Without the files both labs still run,** with empty rooms.

## The space station

[`assets/station`](../assets/station/) is the station of `gyroscope`: the middle with its rooms and the open housing, one half of the beam, one solar wing, the frame
that holds a wheel, and a wheel. It has 16,020 triangles in 152 KB (**measured**).

- **It is our own design.** [`build_station.py`](../assets/station/build_station.py) makes all of it, from no other file. It follows the size and the order of
  the real one, and shows no flags or names.
- **It is one piece.** The script checks which shapes cut into each other, and stops if one of them hangs loose. Shapes that only touch count as loose.
- **The file has the beam and the wing once.** The page turns the beam round for its other half, and places the wing eight times
  ([`station.ts`](../labs/collection/src/gyroscope/station.ts)).
- **The housing has the same numbers in the script and in [`wheels.ts`](../labs/collection/src/gyroscope/wheels.ts).** A test compares them.
- **Rebuild it** like the car, with `small`.
- **`light.glb` is the one for `orbit`,** which is seen from further away: 4,306 triangles in 59 KB (**measured**). The same script makes it with `light` as its last
  word: whole, without housing and wheels, with fewer sides and no small parts. Both use [`shared/station.ts`](../labs/collection/src/shared/station.ts). After a change to the script,
  build both, and check that the other one is still the same.
- **Trap:** a corner that lies inside a hinge sees no sky, and made whole plates dark. So each corner looks out from a little nearer to the middle of its face.

## Trees and land

[`assets/trees`](../assets/trees/) and [`assets/land`](../assets/land/) are the places by day: `valley` for the roller coaster and the free
kick, `alps` for the skater and the northern lights, `country` for the electric car, `highland` for the plane and `farmland` for the wind turbine. All numbers are **measured**.

- **Trees:** `trees` are broadleaf trees that our own script draws, for the plane: 500 triangles and 86 KB for all kinds together. `summer` stands by the
  electric car's road, in the valley of the roller coaster and the free kick, round the wind turbine, and in the street of `siren`: 840 triangles and 80 KB. `winter` stands in the snow: 530 triangles and 96 KB. In each file two trees are for close by. A
  smaller one, or a bush, is for the first hills. Three more are only pictures of whole trees, on two crossed cards, for the woods. Every tree
  is 1 m tall, and the page makes it as tall as it needs. Each land names its file. Seen from
  above, upright pictures are only thin stars. So round the turbine, where one often looks down, every tree up to 240 m away also has a picture of its crown that lies flat.
- **`summer` and `winter` come from free models by others**, a
  [honey locust](https://www.cgtrader.com/free-3d-models/plant/other/xfrogplants-honey-locust-gledista-treiacanthos) and a
  [spruce](https://www.cgtrader.com/free-3d-models/plant/other/spruce-plant-trees). Both are under the
  [CGTrader Royalty Free License](https://www.cgtrader.com/pages/terms-and-conditions) in its "no AI" form. It allows pictures of a model and changed
  versions in a product. It forbids passing the model on, and training AI with it. So the scripts take pictures only, the
  originals are not in this repository, and each manifest holds the address and the checksum of its `.blend` file.
- **`palm` is a coconut palm of our own design,** for the beach of `bluesky`: 9,808 triangles in one mesh, and 91 KB. [`build_palm.py`](../assets/trees/build_palm.py) makes all of it, from no other
  file, about 5 m tall to the crown. Each leaflet is real geometry with one side, and the page draws both. Its paint is a number at each corner, like the drone's. With `LOOK=1` the script also takes two pictures to look at.
  Rebuild it like the drone, with `small`.
- **How a free tree gets onto the page:** [`model.py`](../assets/trees/model.py) takes the model apart. For the road,
  [`build_summer.py`](../assets/trees/build_summer.py) finds the 27 or 28 clumps that the leaves form, takes pictures of six of them, and puts them where the
  model has its clumps, round a trunk of our own. For the winter, [`build_winter.py`](../assets/trees/build_winter.py) lets 26,000 bits of snow fall on
  the spruce from all sides and melts them into one cover. Then whole pictures cross each other in the trunk, with boughs in front of them.
  The pictures turn a little on their way up. A flat one, seen from its edge, is a bright line from top to bottom.
- **To rebuild them,** download the model from its address, check the checksum, and give Blender the file, as at the top of each script. Keep
  `--disable-autoexec`, because the file isn't ours.
- **Land:** the valley has 7,832 triangles and 91 KB, the mountains 9,072 and 72 KB, the car's country 5,000 and 86 KB, the plane's
  highland 6,336 and 108 KB, and the turbine's farmland 18,432 and 185 KB. The script raises hills, lets rain wear them down, digs a
  lake, and decides where every tree stands. Then it bakes the shade under those trees into the one picture of the land. So the trees must stand exactly there: their
  places come in a small file beside the land.
- **Water on the land** is made by code, in [`water.ts`](../packages/scene/src/land/water.ts), as [DECISIONS.md](DECISIONS.md) says. The wind turbine's
  river has its own, because it flows.
- **A new land** is one entry in `LANDS` in [`build_land.py`](../assets/land/build_land.py), one in
  [`land/index.ts`](../packages/scene/src/land/index.ts) with its trees and its relief, a manifest, and a line in the `gate` script of
  [`reference-kit/package.json`](../reference-kit/package.json).
- **A strip starts again after a round**, so a car can drive and a plane can fly past it forever. Its noise, rain, shade, picture and the way its corners
  lean all go round, and the script stops if the last column fits the first one worse than any two others. The page draws it three
  times in a row.
- **A square is finest in its middle.** The turbine's land reaches 1.1 km to each side, past the mist. Its points lie 4.2 m apart round the turbine, and farther
  and farther apart outside. The picture is stretched too, but less: 37 cm for each dot by the turbine, about 1 m at 250 m, where one still sees fields, and more in the mist. `dots` in the script says how many each part gets. The notes say where the lines of points are.
  So the page lays the relief out in metres, or it would be drawn out into streaks far away. It draws shadows only near the middle. The script also writes down where the river runs, how wide it is and how high.
  The river comes out of the mist and runs off into it, always at least 8 m wide. The hills open toward it, and no trees stand in front of it at the opening view, or one would see only patches of water.
  Compress this land with `node optimize.mjs … wide`, or its places are rounded to 13 cm.
- **The picture of the mountains holds only snow.** Code draws the rock, in [`rock.ts`](../packages/scene/src/land/rock.ts). One dot of the
  picture is 17 cm wide, and it is laid on from above, so painted rock was a blur that ran down every cliff. Now crags come out of the snow where it is
  steep. They have a rock picture of their own, laid out as seen from the lake, with 3 cm for each dot. It says for each dot how well it keeps snow off, so snow
  lies on the ledges, with a sharp edge. A lab says with `eyes` where its camera can be, and what nobody can see from there is left out.
- **Mountains look big because their trees shrink.** The skater's peaks are 12 to 17 m high and 50 m away. The spruces get smaller with
  the distance, so the eye takes them for far away.
- **Traps:** one dot of a picture of 800 m of land is 1 m wide, so the picture alone is blurred, even far away. A larger picture costs
  a lot and helps little. So code lays a relief of clumps and stones on all of the land, and grass on it close by. Shadows of single leaves cost a lot and
  flicker, so an uneven crown that nobody sees throws the shadow. Without colours on their points the leaves lose their depth, so the
  manifest lists what each part must carry.
- **A storm cloud** is in [`assets/sky`](../assets/sky/): 2,592 triangles and 38 KB. [`build_storm.py`](../assets/sky/build_storm.py) fills a block
  with mist from random waves that start again at every edge. Cycles sends light through it and looks up at it. That takes 80 s on
  the processor. The shape is the height at which the mist gets thick, and only half as uneven, or its folds would look like cloth. The
  noise filter is worse at the edges of a picture, so the script renders a little more and blends the ends. It stops if a seam shows.
- **Rebuild them** with the command at the top of each script, then run `optimize.mjs` and the gate from `reference-kit/`. The same
  script gives the same file, byte for byte. The spruces are an exception: one build in seven gave a slightly different picture, which
  looks the same by eye (**measured** 2026-12-27, cause not found). So build them twice, and keep the file that comes out twice.

## Export checklist

- [ ] Start from `read_factory_settings(use_empty=True)`; never open an existing `.blend`. If a free mesh is the start, take
  only that mesh out of its file, with `--disable-autoexec`, and put its address, checksum and licence in the manifest.
- [ ] Metric units, scale 1.0, every object scale at 1.
- [ ] Every pivot placed on its joint axis or centre of mass, in code.
- [ ] Names match the pattern, with no `.001` suffixes.
- [ ] Only allowlisted shader nodes.
- [ ] Measure the evaluated mesh, with modifiers applied: open edges, flipped winding, zero-area faces, signed volume,
  triangle count. Write it to the source report.
- [ ] Export with explicit options, never defaults:

```python
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True,
    export_apply=True,        # default False: modifiers are lost
    export_extras=True,       # default False: custom properties are lost
    export_animations=False, export_cameras=False, export_lights=False,
    export_tangents=False, export_materials="EXPORT", export_texcoords=False)
```

- [ ] Run it as one command, with the exit-code flag **before** `--python`:

```bash
blender --background --factory-startup --python-exit-code 1 --python build_stand.py -- out/raw.glb
```

## Traps

All of these fail silently.

- **Crashes look like success.** A script that raises an exception still exits 0. `--python-exit-code 1` fixes it, but only
  when placed before `--python`.
- **The exporter ignores modifiers by default.** The test stand lost its bevels and shipped 360 triangles instead of
  2,024.
- **Custom properties are dropped by default.** Keep the contract in the manifest, not in the GLB.
- **Duplicate names get a suffix.** Blender turns a second `jaw_l` into `jaw_l.001`, three.js strips the dot, and the
  lookup misses.
- **Relative render paths go to the drive root.** Blender wrote contact sheets to `C:\out` instead of the project folder.
  Turn every path into an absolute one first.
- **Optimisers merge and move parts.** See the next section.

## Compression

Ship Meshopt. Measured on one retort stand, built small (2,024 triangles) and dense (125,952). Sizes are gzipped; names and
pivots were checked on the small one.

| Method | Small | Dense | Named parts kept | Pivots |
| --- | --- | --- | --- | --- |
| Raw GLB | 15.6 KB | 1,920 KB | 10 of 10 | Correct |
| `gltf-transform optimize`, defaults | 5.7 KB | 69 KB, cut to 25,702 triangles | **2 of 10** | **Moved** |
| `gltf-transform meshopt` | 6.0 KB | 153 KB | 10 of 10 | **Moved up to 300 mm** |
| `gltf-transform draco` | 6.3 KB | 132 KB | 10 of 10 | Correct |
| `gltfpack -cc` | 4.7 KB | 102 KB | **4 of 10** | Correct on survivors |
| **`gltfpack -cc -kn -ke`** | 5.0 KB | 101 KB | 10 of 10 | Correct |
| **Meshopt after isolating pivots** | 6.0 KB | 153 KB | 10 of 10 | Correct |

The two bold rows are safe. Use `gltfpack -cc -kn -ke` when a command line is enough, and
[`optimize.mjs`](../reference-kit/optimize.mjs) when the pipeline needs custom steps.

Plain `gltf-transform meshopt` is the dangerous one: every name survives, so a name check passes, but quantising rewrites
the transform of any leaf node that holds a mesh. `optimize.mjs` avoids it by moving each mesh onto an unnamed child node
first.

| Decoder | Gzipped cost | Decision |
| --- | --- | --- |
| Meshopt | 7.7 KB | Use |
| Draco | 74.8 KB | Skip; it pays back only past roughly 400,000 triangles per lab |
| Basis (KTX2) | 260 KB | Load only for labs with real texture weight |

Stay on `EXT_meshopt_compression`; the newer KHR version was still a release candidate in December 2026.

## Materials and textures

- **Default:** flat material factors, no textures. **Trees and land are the exception**: leaves and ground need a picture. Our own
  scripts render or paint it, also from free models. Never put in a photo as it is.
- **Travels to glTF:** base colour, metallic, roughness, normal, emission and alpha on the Principled BSDF. Clearcoat,
  transmission and sheen travel as extensions.
- **Doesn't travel:** noise, Voronoi, colour ramps, mix-shader trees, geometry-dependent nodes. Bake them or drop them.
- **Bake only:** printed labels, wood grain, and ambient occlusion on housings. One 1024 px atlas per lab. For places by day also
  leaves, whole trees and the ground: 768 px for a land, and for the trees of a place two pictures,
  of which the larger is at most 880 × 384 or 688 × 416 px.
- **Drawn at runtime:** glass, fields, waves, highlights and section-cut caps.
- **KTX2:** turn it on when a lab's decoded textures pass 16 MB (proposed). It is the only option here that cuts GPU
  memory. Not tested yet (U5).

## Delivery

One GLB for each thing that labs share, such as the figure or the trees, and one for what only that lab shows. Add levels of detail only if a lab shows more than 300,000 triangles or zooms across more than a 20× range
(both proposed triggers).
