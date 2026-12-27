"""Spruces in the snow: two for close by, a simpler one, and three pictures of whole trees for woods on hills.

  blender --background --factory-startup --disable-autoexec --python-exit-code 1 "Spruce Cycles.blend" --python build_winter.py -- winter out/raw.glb

The .blend is a free model that isn't in this repository: see "Trees" in docs/ASSETS.md for where it comes from and what its licence
allows. Nothing of its shape gets into the GLB. This script lets snow fall on it, takes pictures of whole trees and of single
boughs, and puts those on cards of its own. Every tree is 1 m tall, and the page makes it as tall as it needs.
"""
import math
import os
import random
import sys

import bpy
import numpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_trees import WORK, add, material, pictured  # noqa: E402
from model import Tree, dots, finish, save, shoot, spread  # noqa: E402

NEAR, WHOLE = os.path.join(WORK, "winter.png"), os.path.join(WORK, "whole.png")
# The picture for close by, in dots: three whole trees side by side, and three boughs in a column beside them.
HIGH, VIEW, BOUGH = 384, 232, (184, 128)
WIDE = 3 * VIEW + BOUGH[0]
# One picture of a whole tree, in dots.
EACH = (120, 200)
# So many pieces high is each picture of a tree close by.
LEVELS = 3
# The models, and how much slimmer each is made.
MODELS = (("Spruce model 1", 1), ("Spruce model 2", 0.86))


def snowfall(tree, look, seed):
    """Snow falls a little aslant from all sides and stays where it first meets a bough. The pads then melt into one cover."""
    random.seed(seed)
    whole = tree.part("whole", numpy.ones(len(tree.starts), dtype=bool))
    ground = BVHTree.FromObject(whole, bpy.context.evaluated_depsgraph_get())
    bpy.data.objects.remove(whole)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    ball = bpy.context.object
    shape = numpy.array([v.co[:] for v in ball.data.vertices], dtype=numpy.float32)
    sides = numpy.array([f.vertices[:] for f in ball.data.polygons], dtype=numpy.int32)
    bpy.data.objects.remove(ball)
    grain = tree.tall / 9.6
    points = []
    for _ in range(26000):
        z, turn = tree.tall * (1 - math.sqrt(random.random())), random.uniform(0, 2 * math.pi)
        far = tree.reach * (1 - z / tree.tall) * math.sqrt(random.random())
        lean, way = random.uniform(0, 0.75), random.uniform(0, 2 * math.pi)
        up = Vector((math.sin(lean) * math.cos(way), math.sin(lean) * math.sin(way), math.cos(lean)))
        hit = ground.ray_cast(Vector((far * math.cos(turn), far * math.sin(turn), z)) + up * 12, -up)[0]
        if hit is None:
            continue
        # Bare places are as wide as a hand or two.
        clump = math.sin(5.1 * hit.x + 2.3 * hit.z) + math.sin(4.3 * hit.y - 3.1 * hit.z + 1)
        if clump < random.uniform(-2.6, -0.2):
            continue
        size = random.uniform(0.03, 0.06) * grain
        flat = Matrix.Diagonal((size * 1.3, size * 1.3, size * 0.62))
        points.append(shape @ numpy.array(flat, dtype=numpy.float32).T + numpy.array(hit[:], dtype=numpy.float32))
    faces = (numpy.arange(len(points))[:, None, None] * len(shape) + sides[None]).reshape(-1, 3)
    made = add("cover", numpy.concatenate(points).tolist(), faces.tolist(), look=look)
    melt = made.modifiers.new("melt", "REMESH")
    melt.mode, melt.voxel_size, melt.use_smooth_shade = "VOXEL", 0.018 * grain, True
    soft = made.modifiers.new("soft", "SMOOTH")
    soft.factor, soft.iterations = 0.5, 6
    done = made.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    places = numpy.array([v.co[:] for v in done.vertices], dtype=numpy.float32)
    corners = numpy.array([f.vertices[:] for f in done.polygons], dtype=numpy.int32)
    bpy.data.objects.remove(made)
    print("PADS", len(points), "FACES", len(corners))
    return places, corners, look


def cover(snow, keep):
    """The snow at some places, as one mesh."""
    places, corners, look = snow
    faces = corners[keep(places[corners[:, 0]])]
    if not len(faces):
        return None
    used, corners = numpy.unique(faces, return_inverse=True)
    made = add("cover", places[used].tolist(), corners.reshape(faces.shape).tolist(), look=look)
    made.data.polygons.foreach_set("use_smooth", numpy.ones(len(faces), dtype=bool))
    return made


def frost(look, white):
    """Needles that lie open to the sky are white too, so that the pads don't lie on bare green."""
    nodes, links = look.node_tree.nodes, look.node_tree.links
    for node in list(nodes):
        if node.type == "OUTPUT_MATERIAL":
            output = node
            break
    before = output.inputs["Surface"].links[0].from_socket
    # Spruces in winter are a darker, colder green than the model, and don't shine.
    for node in [n for n in nodes if n.type == "BSDF_PRINCIPLED"]:
        for name, value in (("Specular IOR Level", 0), ("Roughness", 1)):
            for link in list(node.inputs[name].links):
                links.remove(link)
            node.inputs[name].default_value = value
        color = node.inputs["Base Color"]
        cold = nodes.new("ShaderNodeVectorMath")
        cold.operation, cold.inputs[1].default_value, cold.inputs[2].default_value = "MULTIPLY_ADD", (0.3, 0.48, 0.8), (0, 0.003, 0.012)
        links.new(color.links[0].from_socket, cold.inputs[0])
        links.new(cold.outputs[0], color)
    for link in list(output.inputs["Displacement"].links):
        links.remove(link)
    sky, up = nodes.new("ShaderNodeAmbientOcclusion"), nodes.new("ShaderNodeCombineXYZ")
    sky.inputs["Distance"].default_value, sky.samples, up.inputs["Z"].default_value = 0.7, 8, 1
    links.new(up.outputs[0], sky.inputs["Normal"])
    ramp = nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.62, 0.95
    ramp.inputs["To Max"].default_value = 0.75
    links.new(sky.outputs["AO"], ramp.inputs["Value"])
    snow, mix = nodes.new("ShaderNodeBsdfDiffuse"), nodes.new("ShaderNodeMixShader")
    snow.inputs["Color"].default_value = (*white, 1)
    links.new(ramp.outputs[0], mix.inputs["Fac"])
    links.new(before, mix.inputs[1])
    links.new(snow.outputs[0], mix.inputs[2])
    # Where a needle's picture is clear, it stays clear.
    holes = [n for n in nodes if n.type == "TEX_IMAGE" and "Opasity" in n.image.name_full + n.image.filepath]
    if holes:
        clear, cut = nodes.new("ShaderNodeBsdfTransparent"), nodes.new("ShaderNodeMixShader")
        links.new(holes[0].outputs["Color"], cut.inputs["Fac"])
        links.new(clear.outputs[0], cut.inputs[1])
        links.new(mix.outputs[0], cut.inputs[2])
        links.new(cut.outputs[0], output.inputs["Surface"])
    else:
        links.new(mix.outputs[0], output.inputs["Surface"])


# Which model a picture of a whole tree is of, and from where (degrees). For a bough also its height as a share.
VIEWS = [(0, 20), (0, 200), (1, 100)]
BOUGHS = [(0, 275, 0.36), (0, 160, 0.58), (1, 30, 0.42)]


def above(at):
    """Light from high up behind the viewer, and much from the whole sky, because the page has its own sun."""
    return (1.7, 0.5, (0.55, 0, at + math.pi / 2)), ((0.8, 0.9, 1), 0.95)


# The light of the day for whole trees, which no light of the page reaches.
DAY = ((3.0, 0.1, (0.75, -0.5, 0)), ((0.72, 0.86, 1), 0.8))


def draw():
    """Takes all pictures, for close by and for far away."""
    trees = [Tree(bpy.data.objects[name], slim) for name, slim in MODELS]
    for made in list(bpy.data.objects):
        bpy.data.objects.remove(made)
    white = (0.80, 0.86, 0.94)
    snow_look = material("snow", white)
    for look in trees[0].materials:
        frost(look, white)
    snows = [snowfall(tree, snow_look, 3 + i) for i, tree in enumerate(trees)]
    near = numpy.zeros((HIGH, WIDE, 4), dtype=numpy.float32)
    path = os.path.join(WORK, "one.png")

    def around(places, at):
        """How far places are from a direction, going round, in radians."""
        return numpy.abs((numpy.arctan2(places[:, 1], places[:, 0]) - at + math.pi) % (2 * math.pi) - math.pi)

    def picture(which, keep, size, span, eye, target, light):
        parts = [trees[which].part("part", keep(trees[which].middles)), cover(snows[which], keep)]
        shoot(path, size, span, eye, target, light)
        for part in parts:
            if part:
                bpy.data.objects.remove(part)
        return dots(path)

    everything = lambda p: numpy.ones(len(p), dtype=bool)
    for i, (which, degrees) in enumerate(VIEWS):
        middle, at = Vector((0, 0, trees[which].tall / 2)), math.radians(degrees)
        eye = middle + Vector((math.cos(at), math.sin(at), 0.12)) * 14
        near[:, i * VIEW : (i + 1) * VIEW] = spread(
            picture(which, everything, (VIEW, HIGH), trees[which].tall * VIEW / HIGH, eye, middle, above(at)))
    for i, (which, degrees, share) in enumerate(BOUGHS):
        tree, at = trees[which], math.radians(degrees)
        out = Vector((math.cos(at), math.sin(at), 0))
        high, wide = tree.tall * share, 0.19 * tree.tall
        tall = wide * BOUGH[1] / BOUGH[0]
        edge = tree.reach * (1 - share) * 0.98

        def keep(p, at=at, wide=wide, tall=tall, high=high, edge=edge):
            far = numpy.hypot(p[:, 0], p[:, 1])
            across, up = around(p, at) * far / (wide * 0.47), (p[:, 2] - high) / (tall * 0.4)
            return (across ** 2 + up ** 2 < 1) & (far > edge * 0.3)

        middle = out * edge * 0.8 + Vector((0, 0, high))
        rows = slice(i * BOUGH[1], (i + 1) * BOUGH[1])
        near[rows, 3 * VIEW :] = spread(picture(which, keep, BOUGH, wide, middle + out * 12 + Vector((0, 0, 4)), middle, above(at)))
    save(near, "winter", NEAR)
    whole = numpy.zeros((EACH[1], 3 * EACH[0], 4), dtype=numpy.float32)
    for i, (which, degrees) in enumerate(((0, 0), (1, 60), (0, 140))):
        tree, at = trees[which], math.radians(degrees)
        middle = Vector((0, 0, tree.tall / 2))
        eye = middle + Vector((math.cos(at), math.sin(at), 0.06)) * 14
        sun = ((*DAY[0][:2], (DAY[0][2][0], DAY[0][2][1], at + math.pi / 2)), DAY[1])
        whole[:, i * EACH[0] : (i + 1) * EACH[0]] = spread(picture(which, everything, EACH, tree.tall * EACH[0] / EACH[1], eye, middle, sun))
    save(whole, "whole", WHOLE)


# ---------- the page's own trees

def grow(name, look, seed, sheets, rounds, views):
    """
    Pictures of the whole tree cross each other in the trunk, and boughs stick out in front of them. Each picture has two sides with
    the same light, so none goes dark when one walks round the tree.
    """
    random.seed(seed)
    points, faces, uvs, colors, normals = [], [], [], [], []

    def card(corners, uv, light, normal, both):
        for way in (1, -1) if both else (1,):
            first = len(points)
            for p, t, l in zip(corners, uv, light):
                points.append(p)
                uvs.append(t)
                colors.append((l, l, l))
                normals.append(normal(p))
            quad = (first, first + 1, first + 2, first + 3)
            faces.append(quad if way == 1 else quad[::-1])

    outward = lambda p: (Vector((p.x, p.y, 0)) * 2.0 + Vector((0, 0, 0.75))).normalized()
    half, wide = VIEW / HIGH / 2, VIEW / WIDE / 2
    # The pictures bend on their way out, and turn round the trunk on their way up. Seen from its edge, a flat one would be a straight
    # bright line from top to bottom. All turn the same way, so the tree is as wide from every side.
    bend, twist = (random.choice((-1, 1)) * much for much in (0.55, 0.9))
    for k in range(2 * sheets):
        # Every half of a picture has its own direction, so no two sheets are quite flat.
        turn = (k + random.uniform(-0.2, 0.2)) / sheets * math.pi
        which, right = views[k % sheets], k >= sheets
        size, middle = random.uniform(0.94, 1.04), which * VIEW / WIDE + wide
        way = 1 if right else -1

        def at(j, z):
            along = turn + twist * (z - 0.35)
            inner = Vector((math.cos(along - bend / 2), math.sin(along - bend / 2), 0)) * half * size * 0.42
            outer = inner + Vector((math.cos(along + bend / 2), math.sin(along + bend / 2), 0)) * half * size * 0.62
            return (Vector((0, 0, 0)), inner, outer)[j] + Vector((0, 0, z))

        us = [middle, middle + way * wide * 0.42, middle + way * (wide - 0.006)]
        light = lambda j, z: (0.62, 0.84, 0.94)[j] + (0.1, 0.06, 0.06)[j] * z  # dark near the trunk
        for i in range(LEVELS):
            low, high = i / LEVELS, (i + 1) / LEVELS
            for j in range(2):
                four = ((j, low), (j + 1, low), (j + 1, high), (j, high))
                uv = [(us[n], 0.002 + 0.996 * z) for n, z in four]
                card([at(n, z) for n, z in four], uv, [light(n, z) for n, z in four], outward, True)
    for ring in range(rounds):
        share = 0.07 + 0.64 * ring / max(1, rounds - 1)
        count = max(3, round(6 * (1 - share)))
        for i in range(count):
            turn = ring * 1.7 + (i + random.uniform(-0.25, 0.25)) / count * 2 * math.pi
            out, side = Vector((math.cos(turn), math.sin(turn), 0)), Vector((-math.sin(turn), math.cos(turn), 0))
            size = random.uniform(0.2, 0.27) * (1.05 - 0.75 * share)
            far = 0.27 * (1 - share) ** 0.9 * random.uniform(0.5, 0.78)
            # It leans back, as snow makes a bough hang down in front.
            up = (Vector((0, 0, 1)) - out * 0.75).normalized()
            middle, tall = out * far + Vector((0, 0, share + 0.03)), size * BOUGH[1] / BOUGH[0] / 2
            corners = [middle + side * x * size / 2 + up * y * tall for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            which, left = random.randrange(len(BOUGHS)), 3 * VIEW / WIDE
            low, high = which * BOUGH[1] / HIGH, BOUGH[1] / HIGH
            uv = [(left + 0.003, low + 0.005), (0.997, low + 0.005), (0.997, low + high - 0.005), (left + 0.003, low + high - 0.005)]
            card(corners, uv, (0.88, 0.88, 1.0, 1.0), outward, False)
    return add(name, points, faces, uvs, colors, normals, look)


def main():
    draw()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
    look, wood = pictured("needles", NEAR)[0], pictured("wood", WHOLE)[0]
    grow("tall", look, 4, 3, 6, (0, 1, 0))
    grow("full", look, 9, 3, 6, (2, 1, 2))
    grow("small", look, 6, 2, 3, (0, 2))
    half = EACH[0] / EACH[1] / 2
    for i in range(3):
        points, uvs = [], []
        # Two pictures cross each other, and turn on their way up like those close by.
        for turn in (0, math.pi / 2):
            for low in (0, 0.5):
                for x, z in ((-1, low), (1, low), (1, low + 0.5), (-1, low + 0.5)):
                    along = turn + 0.8 * z
                    points.append((x * half * math.cos(along), x * half * math.sin(along), z))
                    uvs.append(((i + 0.5 + 0.5 * x) / 3, z))
        add(f"wood_{i + 1}", points, [tuple(range(n, n + 4)) for n in range(0, 16, 4)], uvs, look=wood)
    finish(36, NEAR, WHOLE)


main()
