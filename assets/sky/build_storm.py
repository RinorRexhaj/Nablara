"""The underside of a thundercloud, which starts again after 7.8 km along the flight and across it.

  blender --background --factory-startup --python-exit-code 1 --python build_storm.py -- out/raw.glb

The cloud is a block of mist, thick in some places and thin in others. Cycles sends daylight through it and looks up at it from
below: that is the picture. The shape comes from the same mist, so what hangs low in the picture hangs low in the scene. Lengths in
here are in units of 300 m, as in the lab. The file is in metres, and 0 is the level of the cloud in the lab's physics.
"""
import json
import math
import os
import sys
import tempfile

import bpy
import numpy as np
import openvdb

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
UNIT = 300.0
ROUND = 26.0  # the lab's land starts again after the same way
CELL = 0.065  # the mist is worked out in cubes of this size
MANY = round(ROUND / CELL)
TALL = 46
PICTURE, EDGE, QUALITY = 1024, 48, 62
# The shape: points along a round, and rows from the middle to each side. The rows are close together where the plane flies.
ALONG, ROWS, OUTER, CLOSER = 36, 18, 39.0, 1.6
FLAT, ABOVE = 0.5, 0.22  # the share of its height that is kept, and how far its middle is above 0
dice = np.random.default_rng(7)


def rough(shape, near, far, slope, stretch):
    """Random heights that start again at every edge. They are made of waves from `near` to `far` long, and long ones are higher."""
    waves = np.fft.rfftn(dice.standard_normal(shape, dtype=np.float32))
    square = 0
    for axis, many in enumerate(shape):
        turns = np.fft.rfftfreq(many, CELL) if axis == len(shape) - 1 else np.fft.fftfreq(many, CELL)
        square = square + ((turns * stretch[axis]) ** 2).reshape([-1 if a == axis else 1 for a in range(len(shape))])
    size = np.sqrt(square)
    share = np.where((size > 1 / far) & (size < 1 / near), np.maximum(size, 1e-6) ** -slope, 0)
    made = np.fft.irfftn(waves * share, s=shape, axes=range(len(shape))).astype(np.float32)
    return made / made.std()


def mist():
    """How thick the mist is in each cube: along the flight, across it, and up."""
    flat = (MANY, MANY)
    # The wind draws everything out along the flight.
    under = 0.8 + 0.2 * rough(flat, 5, 14, 1.0, (1.7, 1)) - 0.09 * np.abs(rough(flat, 1.6, 6, 1.6, (1.7, 1)))
    torn = rough((*flat, 2 * TALL), 0.13, 3.2, 2.6, (1.3, 1, 1.2))[:, :, :TALL]
    up = (np.arange(TALL) + 0.5) * CELL
    # High up it is thick everywhere, so that no hole lets the sky through.
    share = np.clip((up - under[..., None] + 0.3 * torn + np.maximum(0, up - 1.3)) / 0.4, 0, 1)
    return share * share * (3 - 2 * share) * 6


def look_up(thick, path):
    """The picture: right is along the flight, and up is toward the viewer's side of the lab."""
    more = round(4 / CELL)  # light also comes in from the next round
    grid = openvdb.FloatGrid()
    grid.copyFromArray(np.pad(thick, ((more, more), (more, more), (0, 0)), mode="wrap").astype(np.float32), tolerance=1e-3)
    grid.name, grid.gridClass = "density", openvdb.GridClass.FOG_VOLUME
    grid.transform = openvdb.createLinearTransform(voxelSize=ROUND / MANY)
    file = path.replace(".png", ".vdb")
    openvdb.write(file, grids=[grid])
    scene = bpy.context.scene
    volume = bpy.data.volumes.new("mist")
    volume.filepath = file
    cloud = bpy.data.objects.new("mist", volume)
    cloud.location = [-ROUND / 2 - more * ROUND / MANY] * 2 + [0]
    scene.collection.objects.link(cloud)
    drops = bpy.data.materials.new("mist")
    drops.use_nodes = True
    tree = drops.node_tree
    tree.nodes.clear()
    made = tree.nodes.new("ShaderNodeVolumePrincipled")
    made.inputs["Color"].default_value = (0.98, 0.98, 0.98, 1)
    made.inputs["Density"].default_value, made.inputs["Anisotropy"].default_value = 1, 0.35
    tree.links.new(made.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs["Volume"])
    volume.materials.append(drops)
    # Daylight: bright above the cloud, a clear band around the horizon, and a little from the ground.
    scene.world = bpy.data.worlds.new("day")
    scene.world.use_nodes = True
    tree = scene.world.node_tree
    way, apart = tree.nodes.new("ShaderNodeTexCoord"), tree.nodes.new("ShaderNodeSeparateXYZ")
    share, light = tree.nodes.new("ShaderNodeMapRange"), tree.nodes.new("ShaderNodeValToRGB")
    share.inputs["From Min"].default_value = -1
    tree.links.new(way.outputs["Generated"], apart.inputs[0])
    tree.links.new(apart.outputs["Z"], share.inputs["Value"])
    tree.links.new(share.outputs[0], light.inputs[0])
    tree.links.new(light.outputs[0], tree.nodes["Background"].inputs[0])
    steps = light.color_ramp.elements
    steps[0].color, steps[1].color = (0.16, 0.16, 0.16, 1), (3, 3, 3, 1)
    for at, bright in ((0.42, 0.3), (0.5, 1.5), (0.58, 1.6), (0.7, 2)):
        steps.new(at).color = (bright, bright, bright, 1)
    # The sun stands low at the back on the left, so that one side of what hangs down is brighter.
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 1.2, 0.5, (math.radians(100), 0, math.radians(-60))
    eye = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    # It sees a little of the rounds beside this one too.
    wide = PICTURE + 2 * EDGE
    eye.data.type, eye.data.ortho_scale = "ORTHO", ROUND * wide / PICTURE
    eye.location, eye.rotation_euler = (0, 0, -5), (math.pi, 0, 0)
    for thing in (sun, eye):
        scene.collection.objects.link(thing)
    scene.camera, scene.render.engine = eye, "CYCLES"
    scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = 48, 1, True
    scene.cycles.volume_bounces, scene.cycles.max_bounces = 8, 10
    # In steps of one size it takes a quarter of the time, and mist as soft as this looks the same.
    scene.cycles.volume_biased, scene.cycles.volume_step_rate = True, 2
    scene.render.resolution_x = scene.render.resolution_y = wide
    scene.view_settings.view_transform = "Raw"
    scene.render.image_settings.file_format, scene.render.filepath = "OPEN_EXR", path.replace(".png", ".exr")
    bpy.ops.render.render(write_still=True)
    seen = bpy.data.images.load(scene.render.filepath)
    light = np.empty(wide * wide * 4, np.float32)
    seen.pixels.foreach_get(light)
    light = closed(closed(light.reshape(wide, wide, 4)[..., :3].mean(2)).T).T
    # As bright as eyes see it. Few places are much brighter than the rest, and they must not take all the room up to white.
    tone = np.maximum(light, 0) ** (1 / 2.2)
    low, high = np.percentile(tone, (1, 97))
    tone = (tone - low) / (high - low)
    tone = np.clip(0.34 + 0.42 * np.where(tone < 0.7, tone, 0.7 + 0.5 * np.tanh((tone - 0.7) / 0.5)), 0.2, 1)
    report["seamInPicture"] = max(seam(tone), seam(tone.T))
    pixels = np.ones((PICTURE, PICTURE, 4), np.float32)
    pixels[..., :3] = tone[..., None]
    image = bpy.data.images.new("storm", PICTURE, PICTURE)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw, image.file_format = path, "PNG"
    image.save()


def closed(light):
    """One round. What was seen before its first column fades in over its last ones, so that no seam is left of the noise."""
    share = np.arange(EDGE) / EDGE
    round_ = light[:, EDGE:-EDGE].copy()
    round_[:, -EDGE:] = round_[:, -EDGE:] * (1 - share) + light[:, :EDGE] * share
    return round_


def seam(field):
    """How much more a field changes from its last column to its first than between any other two. 1 is the same."""
    steps = np.abs(np.roll(field, -1, 1) - field).mean(0)
    return round(float(steps[-1] / np.median(steps)), 2)


def underside(thick):
    """How high the cloud begins, seen from below, and that made smooth."""
    seen = np.cumsum(thick, axis=2) * CELL
    height = np.argmax(seen > 0.9, axis=2) * CELL
    if (seen[..., -1] <= 0.9).any():
        raise SystemExit("The cloud has a hole")
    turns = np.fft.fftfreq(MANY, CELL)
    blur = np.exp(-2 * (np.pi * 0.5) ** 2 * (turns[:, None] ** 2 + turns[None] ** 2))
    low = np.fft.ifft2(np.fft.fft2(height) * blur).real
    # Flatter than it is. With all of its height, its folds would hide one another and look like cloth.
    return (low - low.mean()) * FLAT + ABOVE


def read(field, x, z):
    """A field between its points, round after round. The lab's z runs against Blender's second axis."""
    a, b = (x / ROUND + 0.5) * MANY - 0.5, (-z / ROUND + 0.5) * MANY - 0.5
    i, j = math.floor(a), math.floor(b)
    s, t = a - i, b - j
    at = lambda p, q: field[p % MANY, q % MANY]
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t


report = {}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
picture = os.path.join(tempfile.mkdtemp(prefix="storm-"), "storm.png")
thick = mist()
look_up(thick, picture)
for made in list(bpy.context.scene.collection.all_objects):
    bpy.data.objects.remove(made)

low = underside(thick)
rows = [math.copysign(OUTER * (abs(j) / ROWS) ** CLOSER, j) for j in range(-ROWS, ROWS + 1)]
points, places = [], []
for z in rows:
    for i in range(ALONG + 1):
        x = (i / ALONG - 0.5) * ROUND
        points.append((x * UNIT, -z * UNIT, float(read(low, x, z)) * UNIT))
        # A place on a picture has to be from 0 to 1, so here it is stretched over all rows. The page lays it on again and again.
        places.append((i / ALONG, 0.5 - z / (2 * OUTER)))
faces = []
for j in range(len(rows) - 1):
    for i in range(ALONG):
        k = j * (ALONG + 1) + i
        # It is seen from below only.
        faces.append((k, k + 1, k + ALONG + 2, k + ALONG + 1))
mesh = bpy.data.meshes.new("storm")
mesh.from_pydata(points, [], faces)
corners = mesh.uv_layers.new(name="UVMap")
for loop in mesh.loops:
    corners.data[loop.index].uv = places[loop.vertex_index]
made = bpy.data.objects.new("storm", mesh)
bpy.context.scene.collection.objects.link(made)
look = bpy.data.materials.new("storm")
look.use_nodes = True
node = look.node_tree.nodes.new("ShaderNodeTexImage")
node.image = bpy.data.images.load(picture)
look.node_tree.links.new(node.outputs["Color"], look.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
mesh.materials.append(look)
report = {"storm": {
    **report,
    "seamInHeight": max(seam(low), seam(low.T)),
    "tris": sum(len(face.vertices) - 2 for face in mesh.polygons),
    "degenerateFaces": sum(face.area < 1e-6 for face in mesh.polygons),
    "facesUp": sum(face.normal.z >= 0 for face in mesh.polygons),
    # In metres. Near the plane it may hang down to where the arrows end, and lightning has to begin inside it.
    "lowest": round(float(low.min()) * UNIT, 1),
    "highest": round(float(low.max()) * UNIT, 1),
}}
print("STORM", report)
if max(report["storm"]["seamInPicture"], report["storm"]["seamInHeight"]) > 2:
    raise SystemExit("It shows a seam")
if report["storm"]["degenerateFaces"] or report["storm"]["facesUp"]:
    raise SystemExit("The underside is not right")
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_animations=False, export_cameras=False,
    export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True, export_normals=False,
    export_image_format="WEBP", export_image_quality=QUALITY)
with open(OUT.replace(".glb", ".source.json"), "w", encoding="utf-8", newline="\n") as file:
    json.dump(report, file, indent=2)
    file.write("\n")
