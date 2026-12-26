"""Land around a lab, worn by rain, with one picture that holds its colours and the shade of its woods.

  blender --background --factory-startup --python-exit-code 1 --python build_land.py -- valley out/raw.glb

Writes the land, a report, and `raw.json`: its lakes, and where its trees stand. The shade in the picture belongs to those
trees. Lengths in here are in units of 9 m, as in the roller coaster's lab. The files are in metres.
"""
import json
import math
import os
import sys
import tempfile

import bpy
import numpy as np

WHICH, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
OUT = os.path.abspath(OUT)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
UNIT = 9.0

# The land is a disc of `radius`. `flat` is the level ground on which the lab stands: x and z, from and to.
LANDS = {
    "valley": {
        "radius": 42.0,
        "floor": -3 / UNIT,
        "flat": (-17.4, 12.6, -8.6, 10.2),
        "lake": (-7.0, -13.2, 8.6, 3.5),  # middle x and z, half its length and width
        "level": [(7.5, -14.0, 2.6)],  # a terrace for the big wheel: x, z, how far around
        # No trees here: x and z from and to. The view from the front goes over the lake.
        "clear": [(-9.5, -2.2, -9.4, -4.0), (5.6, 9.6, -12.4, -9.5)],
        "grove": (-13.0, 8.0, -10.6, -4.7),  # single trees near the ride
    }
}
PLACE = LANDS[WHICH]
RADIUS, FLOOR = PLACE["radius"], PLACE["floor"]
EDGE = RADIUS + 2  # the square that everything is worked out on reaches a little farther
GRID, PICTURE, SHIPPED = 257, 1024, 768
AROUND, RINGS, CLOSER = 88, 46, 2.1


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def scatter(i, salt=0):
    """The same number from 0 to 1 every time, as in packages/scene."""
    return (np.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1


def bumps(x, z, salt):
    i, j = np.floor(x), np.floor(z)
    ease = lambda t: t * t * (3 - 2 * t)
    a, b = ease(x - i), ease(z - j)
    at = lambda p, q: scatter(p * 57 + q * 131, salt)
    near = at(i, j) * (1 - a) + at(i + 1, j) * a
    return near * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b


def waves(x, z, salt, sizes=5):
    """Bumps of several sizes on top of each other, from 0 to 1."""
    total = sum(bumps(x * 2.03**k, z * 2.03**k, salt + k) * 0.5**k for k in range(sizes))
    return total / sum(0.5**k for k in range(sizes))


line = np.linspace(-EDGE, EDGE, GRID)
X, Z = np.meshgrid(line, line)
CELL = 2 * EDGE / (GRID - 1)


def read(field, x, z):
    """A value between the points of the grid."""
    u = np.clip((np.asarray(x) + EDGE) / CELL, 0, GRID - 1.001)
    v = np.clip((np.asarray(z) + EDGE) / CELL, 0, GRID - 1.001)
    i, j = u.astype(int), v.astype(int)
    a, b = u - i, v - j
    near = field[j, i] * (1 - a) + field[j, i + 1] * a
    return near * (1 - b) + (field[j + 1, i] * (1 - a) + field[j + 1, i + 1] * a) * b


def rain(height, where, turns=28):
    """Water runs to the lowest place nearby. Where much of it meets a steep slope, it digs."""
    cells = np.arange(GRID * GRID).reshape(GRID, GRID)
    for _ in range(turns):
        steep, to = np.zeros_like(height), cells.copy()
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            other, index = np.full_like(height, np.inf), np.zeros_like(cells)
            here = lambda d: slice(max(0, -d), GRID + min(0, -d))
            there = lambda d: slice(max(0, d), GRID + min(0, d))
            other[here(dy), here(dx)] = height[there(dy), there(dx)]
            index[here(dy), here(dx)] = cells[there(dy), there(dx)]
            slope = (height - other) / (CELL * math.hypot(dx, dy))
            better = slope > steep
            steep[better], to[better] = slope[better], index[better]
        water, down = [1.0] * (GRID * GRID), to.ravel().tolist()
        for k in np.argsort(-height.ravel(), kind="stable").tolist():
            if down[k] != k:
                water[down[k]] += water[k]
        water = np.array(water).reshape(GRID, GRID) * CELL * CELL
        height = height - np.minimum(0.0275 * water**0.45 * steep, steep * CELL * 0.225) * where
        round_ = np.zeros_like(height)
        round_[1:-1, 1:-1] = (
            height[2:, 1:-1] + height[:-2, 1:-1] + height[1:-1, 2:] + height[1:-1, :-2] - 4 * height[1:-1, 1:-1]
        )
        height = height + 0.06 * round_
    return height, steep, np.log1p(water) / np.log1p(water).max()


# Level in the middle, high hills behind, and open country in front, where the viewer usually stands.
def outside(x, z):
    """How far a place is from the level ground."""
    x0, x1, z0, z1 = PLACE["flat"]
    return np.hypot(np.maximum(0, np.maximum(x0 - x, x - x1)), np.maximum(0, np.maximum(z0 - z, z - z1)))


hills = smooth(outside(X, Z) / 15)
back = smooth((12 - Z) / 20)
crest = 1 - np.abs(2 * waves(X / 13 + 5, Z / 13 + 9, 5) - 1)
raw = hills * (0.8 + (0.12 + 0.88 * back) * 12 * crest**2.2 * waves(X / 21, Z / 21, 15, 3))
land, steep, wet = rain(raw, hills)
for x, z, around in PLACE["level"]:
    share = smooth((around * 1.8 - np.hypot(X - x, Z - z)) / (around * 0.8))
    land = land + (float(read(land, x, z)) - land) * share
mx, mz, long, wide = PLACE["lake"]
lake = np.clip(1.25 - np.hypot((X - mx) / long, (Z - mz) / wide) + 0.35 * (waves(X / 3, Z / 3, 25, 3) - 0.5), 0, 1)
DEEP, WATER = 0.35, 0.12
land = FLOOR + land * (1 - lake) - DEEP * lake

# Woods on the hills and single trees by the ride. x, z and how tall.
trees = []
free = lambda x, z: not any(a <= x <= b and c <= z <= d for a, b, c, d in PLACE["clear"])
x0, x1, z0, z1 = PLACE["grove"]
for i in range(70):
    x, z = x0 + (x1 - x0) * float(scatter(i, 21)), z0 + (z1 - z0) * float(scatter(i, 22))
    if free(x, z) and read(lake, x, z) < 0.02:
        trees.append((x, z, 0.85 + 0.55 * float(scatter(i, 23))))
# Bushes on the meadow, away from the track. What is lower than half a unit is drawn as a bush.
for i in range(170):
    x, z = -17 + 29 * float(scatter(i, 31)), -8.5 + 18 * float(scatter(i, 32))
    near = math.hypot(max(0, abs(x + 2.5) - 13.5), z + 0.4) < 4.1
    if not near and waves(np.array(x / 2.5), np.array(z / 2.5), 61, 2) > 0.58:
        trees.append((x, z, 0.24 + 0.2 * float(scatter(i, 33))))
GROVE = len(trees)
for i in range(6500):
    x, z = (2 * float(scatter(i, 11)) - 1) * 40, (2 * float(scatter(i, 12)) - 1) * 40
    wheel = any(math.hypot(x - a, z - b) < r + 0.3 for a, b, r in PLACE["level"])
    if math.hypot(x, z) > 41 or outside(x, z) < 1 or wheel or not free(x, z):
        continue
    if waves(np.array(x / 6), np.array(z / 6), 35, 3) > 0.57 and read(lake, x, z) < 0.02 and read(steep, x, z) < 1.1:
        trees.append((x, z, 0.7 + 0.55 * float(scatter(i, 13))))


def add(name, points, faces, uvs):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    for face in mesh.polygons:
        face.use_smooth = True
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    return made


def shade():
    """How much sky each place sees, with the woods standing on the land."""
    points = [(float(X[j, i]), float(-Z[j, i]), float(land[j, i])) for j in range(GRID) for i in range(GRID)]
    faces = [
        (j * GRID + i, (j + 1) * GRID + i, (j + 1) * GRID + i + 1, j * GRID + i + 1)
        for j in range(GRID - 1)
        for i in range(GRID - 1)
    ]
    uvs = [(i / (GRID - 1), 1 - j / (GRID - 1)) for j in range(GRID) for i in range(GRID)]
    fine = add("fine", points, faces, uvs)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.4)
    crown = bpy.context.object.data
    for i, (x, z, tall) in enumerate(trees):
        made = bpy.data.objects.new(f"crown_{i}", crown)
        made.location, made.scale = (x, -z, float(read(land, x, z)) + 0.6 * tall), (tall, tall, tall)
        bpy.context.scene.collection.objects.link(made)
    image = bpy.data.images.new("shade", PICTURE, PICTURE, float_buffer=True)
    look = bpy.data.materials.new("shade")
    look.use_nodes = True
    node = look.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    look.node_tree.nodes.active = node
    fine.data.materials.append(look)
    scene = bpy.context.scene
    scene.render.engine, scene.cycles.samples, scene.cycles.seed = "CYCLES", 48, 1
    scene.world = bpy.data.worlds.new("sky")
    scene.world.light_settings.distance = 4
    bpy.ops.object.select_all(action="DESELECT")
    fine.select_set(True)
    bpy.context.view_layer.objects.active = fine
    bpy.ops.object.bake(type="AO", margin=2)
    pixels = np.empty(PICTURE * PICTURE * 4, np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(PICTURE, PICTURE, 4)[::-1, :, 0]


def paint(sky, path):
    """Meadows, dry grass high up, rock where it is steep, lush green where water runs, and sand by the lake."""
    fine = np.linspace(-EDGE, EDGE, PICTURE)
    x, z = np.meshgrid(fine, fine)
    high = read(land, x, z) - FLOOR
    down, right = np.gradient(high, 2 * EDGE / PICTURE)
    slope, wetness, shore = np.hypot(down, right), read(wet, x, z), read(lake, x, z)
    color = lambda code: np.array([int(code[k : k + 2], 16) / 255 for k in (1, 3, 5)])
    mix = lambda a, b, share: a + (b - a) * np.clip(share, 0, 1)[..., None]
    broad, rough, fine_ = waves(x / 5, z / 5, 41), waves(x / 0.8, z / 0.8, 47, 3), waves(x / 0.25, z / 0.25, 53, 2)
    out = mix(color("#7ba04a"), color("#4a7834"), broad * 2.2 - 0.6)
    out = mix(out, color("#a9a75c"), (waves(x / 3.4, z / 3.4, 71, 4) - 0.56) * 5 * (0.5 + 0.5 * rough))
    out = mix(out, color("#a3a05a"), (high / 6 + rough * 0.5 - 0.8) * 1.1)
    out = mix(out, color("#42702f"), (wetness - 0.45) * 1.6)
    out = mix(out, color("#9a917c"), (slope + (rough + fine_) * 0.45 - 1.75) * 4)
    out = mix(out, color("#cdbf95"), np.where(shore > 0, 1.6 - np.abs(high + 0.06 + 0.12 * rough) * 14, 0))
    out = mix(out, color("#5f6d58"), np.where(high < -WATER, 1, 0))
    light = np.clip(1 - (right * 0.22 - down * 0.12), 0.7, 1.25)
    out = out * (0.86 + 0.28 * fine_)[..., None] * (0.42 + 0.58 * np.clip(sky, 0, 1))[..., None] * light[..., None]
    pixels = np.ones((PICTURE, PICTURE, 4), np.float32)
    pixels[..., :3] = np.clip(out, 0, 1)[::-1]
    image = bpy.data.images.new("land", PICTURE, PICTURE)
    image.pixels.foreach_set(pixels.ravel())
    image.scale(SHIPPED, SHIPPED)
    image.filepath_raw, image.file_format = path, "PNG"
    image.save()


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
picture = os.path.join(tempfile.mkdtemp(prefix="land-"), "land.png")
paint(shade(), picture)
for made in list(bpy.context.scene.collection.all_objects):
    bpy.data.objects.remove(made)

# The land as it ships: rings around the middle, close together where people look.
points, faces, uvs = [], [], []
for j in range(RINGS):
    out = RADIUS * (j / (RINGS - 1)) ** CLOSER
    for i in range(AROUND + 1):
        turn = -2 * math.pi * (i % AROUND) / AROUND
        x, z = out * math.cos(turn), out * math.sin(turn)
        points.append((x * UNIT, -z * UNIT, float(read(land, x, z)) * UNIT))
        uvs.append(((x + EDGE) / (2 * EDGE), 1 - (z + EDGE) / (2 * EDGE)))
for j in range(RINGS - 1):
    for i in range(AROUND):
        k = j * (AROUND + 1) + i
        # In the middle a ring is a single point.
        faces.append((k + AROUND + 1, k + AROUND + 2, k + 1) if j == 0 else (k, k + AROUND + 1, k + AROUND + 2, k + 1))
made = add("land", points, faces, uvs)
look = bpy.data.materials.new("land")
look.use_nodes = True
node = look.node_tree.nodes.new("ShaderNodeTexImage")
node.image = bpy.data.images.load(picture)
look.node_tree.links.new(node.outputs["Color"], look.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
made.data.materials.append(look)
report = {
    "land": {
        "tris": sum(len(face.vertices) - 2 for face in made.data.polygons),
        "degenerateFaces": sum(face.area < 1e-6 for face in made.data.polygons),
        "facesDown": sum(face.normal.z <= 0 for face in made.data.polygons),
    }
}
if [x.name for x in bpy.data.objects] != ["land"] or report["land"]["degenerateFaces"] or report["land"]["facesDown"]:
    raise SystemExit(f"The land is not right: {report}")
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_animations=False, export_cameras=False,
    export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True, export_normals=True,
    export_image_format="WEBP", export_image_quality=60)
with open(OUT.replace(".glb", ".source.json"), "w", encoding="utf-8") as file:
    json.dump(report, file, indent=2)
    file.write("\n")
tenths = lambda *values: [round(value * UNIT * 10) for value in values]
notes = {
    "rings": [RINGS, AROUND, CLOSER, RADIUS * UNIT],
    # The picture reaches this far to each side, m.
    "edge": EDGE * UNIT,
    # In tenths of a metre: the middle, the level of the water, and how far it may reach.
    "lakes": [tenths(mx, FLOOR - WATER, mz, long * 1.4, wide * 1.5)],
    # This many of the trees stand near the lab. In tenths of a metre: x, z and how tall, one tree after the other.
    "grove": GROVE,
    "trees": [value for tree in trees for value in tenths(*tree)],
}
with open(OUT.replace(".glb", ".json"), "w", encoding="utf-8") as file:
    json.dump(notes, file)
    file.write("\n")
print("LAND", report, "trees", GROVE, len(trees), "heights", round(float(land.min()) * UNIT, 1), round(float(land.max()) * UNIT, 1))
