"""Trees for beside a road, in full summer: two for close by, a bush, and three pictures of whole trees for woods on hills.

  blender --background --factory-startup --disable-autoexec --python-exit-code 1 Gledista_Triacanthos.blend --python build_summer.py -- summer out/raw.glb

The .blend is a free model that isn't in this repository: see "Trees" in docs/ASSETS.md for where it comes from and what its licence
allows. Nothing of its shape gets into the GLB. The script finds the clumps that the leaves of a model form, takes pictures of six of
them and of whole trees, and puts those on cards of its own, round a trunk of its own. Every tree is 1 m tall, and the page makes it
as tall as it needs.
"""
import math
import os
import random
import sys

import bpy
import numpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_trees import WORK, add, pictured  # noqa: E402
from model import Tree, dots, finish, save, shoot, spread  # noqa: E402

NEAR, WHOLE = os.path.join(WORK, "summer.png"), os.path.join(WORK, "whole.png")
# The picture for close by, in dots: six clumps of leaves in two rows, and a strip of bark beside them.
CLUMP, ACROSS, STRIP = 208, 3, 64
WIDE, HIGH = ACROSS * CLUMP + STRIP, 2 * CLUMP
# One picture of a whole tree, in dots.
EACH = 176
# All models are made this tall first, m.
TALL = 10.0
MODELS = ("Gleditsia_triacanthos_v02_m01", "Gleditsia_triacanthos_v03_m01", "Gleditsia_triacanthos_v01_m01")
# What the faces of the models are, by the picture that they use.
LEAVES, BARK, OTHER = ("leaf color",), ("bark reflect",), ("flowers", "beans")


# Which part of each picture of a clump has leaves: left, right, bottom and top, as shares.
LEAFY = []


def uses(look, names):
    return any(n.type == "TEX_IMAGE" and any(name in n.image.name + n.image.filepath for name in names) for n in look.node_tree.nodes)


def groups(points, count, seed):
    """Where the leaves are thickest: the middles of `count` clumps, and to which one each leaf belongs."""
    rng = numpy.random.default_rng(seed)
    some = points[rng.choice(len(points), 9000, replace=False)]
    middles = [some[0]]
    for _ in range(count - 1):
        away = numpy.min([((some - m) ** 2).sum(axis=1) for m in middles], axis=0)
        middles.append(some[rng.choice(len(some), p=away / away.sum())])
    middles = numpy.array(middles)
    for _ in range(25):
        own = nearest(some, middles)
        middles = numpy.array([some[own == k].mean(axis=0) if (own == k).any() else middles[k] for k in range(count)])
    return middles


def nearest(points, middles):
    out = numpy.empty(len(points), dtype=numpy.int32)
    for i in range(0, len(points), 100000):
        out[i : i + 100000] = ((points[i : i + 100000, None] - middles[None]) ** 2).sum(axis=2).argmin(axis=1)
    return out


class Model(Tree):
    """A tree without its blossoms and pods, and the clumps of its leaves."""

    def __init__(self, name, clumps, seed):
        super().__init__(bpy.data.objects[name], tall=TALL)
        kinds = numpy.array([0 if uses(m, LEAVES) else 1 if uses(m, BARK) else 3 if uses(m, OTHER) else 2 for m in self.materials])
        self.kinds = kinds[self.looks]
        leaves = self.middles[self.kinds == 0]
        self.clumps = groups(leaves, clumps, seed)
        self.own = nearest(self.middles, self.clumps)
        # How far most leaves of a clump are from its middle, to the side and up.
        sizes = []
        for k in range(clumps):
            off = numpy.abs(self.middles[(self.kinds == 0) & (self.own == k)] - self.clumps[k])
            sizes.append(numpy.quantile(off, 0.93, axis=0))
        self.sizes = numpy.array(sizes)
        print("CLUMPS", name, clumps, "sizes", numpy.round(numpy.median(self.sizes, axis=0), 2), "leaves", len(leaves))

    def trunk(self, count=6, top=0.62):
        """Places along the middle of the trunk, and how thick it is there."""
        bark = self.middles[self.kinds == 1]
        at, thick, places = numpy.zeros(2), 0.35, []
        for z in numpy.linspace(0, top * TALL, 40):
            ring = bark[(numpy.abs(bark[:, 2] - z) < 0.16) & (numpy.hypot(*(bark[:, :2] - at).T) < thick * 1.7)]
            if len(ring) >= 6:
                at = (ring[:, :2].min(axis=0) + ring[:, :2].max(axis=0)) / 2
                thick = min(thick, float(numpy.median(numpy.hypot(*(ring[:, :2] - at).T))))
            places.append((*at, z, thick))
        return numpy.array(places)[numpy.linspace(0, 39, count).astype(int)]


def above(at):
    """Light from high up behind the viewer, and much from the whole sky, because the page has its own sun."""
    return (2.0, 0.4, (0.6, 0.25, at + math.pi / 2)), ((0.84, 0.94, 1), 0.95)


def day(at):
    """The light of the day for whole trees, which no light of the page reaches."""
    return (3.6, 0.1, (0.75, -0.5, at + math.pi / 2)), ((0.75, 0.88, 1), 0.85)


def draw():
    trees = [Model(MODELS[0], 27, 4), Model(MODELS[1], 28, 2), Model(MODELS[2], 14, 6)]
    for made in list(bpy.data.objects):
        bpy.data.objects.remove(made)
    for look in bpy.data.materials:
        for node in look.node_tree.nodes if look.node_tree else []:
            if node.type == "BSDF_PRINCIPLED":
                node.inputs["Specular IOR Level"].default_value = 0.1
                node.inputs["Transmission Weight"].default_value = 0
    path = os.path.join(WORK, "one.png")

    def picture(tree, keep, size, span, eye, target, light):
        part = tree.part("part", keep)
        shoot(path, size, span, eye, target, light)
        bpy.data.objects.remove(part)
        return dots(path)

    near = numpy.ones((HIGH, WIDE, 4), dtype=numpy.float32)
    spans = []
    # Six clumps of a middling size, seen from outside.
    for i, (which, rank) in enumerate(((0, 0.35), (0, 0.55), (1, 0.4), (1, 0.65), (0, 0.8), (1, 0.9))):
        tree = trees[which]
        wide = tree.sizes.max(axis=1)
        k = int(numpy.argsort(wide)[int(rank * (len(wide) - 1))])
        middle = Vector(tree.clumps[k].tolist())
        at = math.atan2(middle.y, middle.x)
        span = 2.3 * float(wide[k])
        spans.append(span)
        off = tree.middles - tree.clumps[k]
        keep = (tree.own == k) & ((tree.kinds == 0) | (tree.kinds == 2)) & (numpy.sqrt((off ** 2).sum(axis=1)) < span * 0.52)
        eye = middle + Vector((math.cos(at), math.sin(at), 0.25)) * 12
        rows, columns = i // ACROSS, i % ACROSS
        near[rows * CLUMP : (rows + 1) * CLUMP, columns * CLUMP : (columns + 1) * CLUMP] = spread(
            picture(tree, keep, (CLUMP, CLUMP), span, eye, middle, above(at)))
    # Where the leaves are in each picture. A card leaves out the clear edge, which would only cost time.
    for i in range(6):
        rows, columns = i // ACROSS, i % ACROSS
        there = near[rows * CLUMP : (rows + 1) * CLUMP, columns * CLUMP : (columns + 1) * CLUMP, 3] > 0.4
        up, side = there.sum(axis=1) > 3, there.sum(axis=0) > 3
        LEAFY.append([float(v) / CLUMP for v in (side.argmax(), CLUMP - side[::-1].argmax(), up.argmax(), CLUMP - up[::-1].argmax())])
    print("SPANS", [round(s, 2) for s in spans], "LEAFY", [[round(v, 2) for v in one] for one in LEAFY])
    # The bark is the middle of the trunk, seen flat on. One side fades into the other, so that it goes on round a trunk.
    tree = trees[0]
    foot = tree.trunk()
    tall = 0.24 * TALL
    middle = Vector((float(foot[0][0]), float(foot[0][1]), tall * 0.52))
    bark = picture(tree, tree.kinds == 1, (STRIP + 16, HIGH), tall * (STRIP + 16) / HIGH, middle + Vector((0, -8, 0)), middle, ((1.2, 1, (0.9, 0, 0)), ((1, 1, 1), 1)))
    bark[..., 3] = 1
    bark[..., :3] = numpy.clip(bark[..., :3] * 1.45 * numpy.array([1.04, 1, 0.92]), 0, 1)
    fade = numpy.linspace(0, 1, 16)[None, :, None]
    bark[:, :16] = bark[:, STRIP:] * (1 - fade) + bark[:, :16] * fade
    near[:, ACROSS * CLUMP :] = bark[:, :STRIP]
    save(near, "summer", NEAR)
    whole = numpy.zeros((EACH, 3 * EACH, 4), dtype=numpy.float32)
    for i, tree in enumerate(trees):
        at = (0.3, 2.2, 4.0)[i]
        middle = Vector((0, 0, TALL / 2))
        whole[:, i * EACH : (i + 1) * EACH] = spread(
            picture(tree, tree.kinds != 3, (EACH, EACH), TALL, middle + Vector((math.cos(at), math.sin(at), 0.06)) * 20, middle, day(at)), 10)
    save(whole, "whole", WHOLE)
    return trees


# ---------- the page's own trees

class Growth:
    """The points of one tree."""

    def __init__(self):
        self.points, self.faces, self.uvs, self.colors, self.normals = [], [], [], [], []

    def limb(self, way, radii, sides, shade=1.0, flare=0.0):
        """A round branch through some places. `flare` spreads its foot into roots."""
        first, rows, low = len(self.points), len(way), ACROSS * CLUMP / WIDE
        side = Vector((1, 0, 0))
        for k, (at, radius) in enumerate(zip(way, radii)):
            along = (way[min(rows - 1, k + 1)] - way[max(0, k - 1)]).normalized()
            side = (side - along * side.dot(along)).normalized()
            other = along.cross(side)
            for i in range(sides + 1):
                turn = i / sides * 2 * math.pi
                out = side * math.cos(turn) + other * math.sin(turn)
                root = 1 + (flare * (0.5 + 0.5 * math.cos(3 * turn + 1)) if k == 0 else 0)
                self.points.append(at + out * radius * root)
                self.normals.append(out)
                self.uvs.append((low + (1 - low) * (0.04 + 0.92 * i / sides), 0.02 + 0.96 * min(1, max(0, at.z / 5))))
                light = shade * (0.72 if k == 0 and flare else 1)
                self.colors.append((light, light, light))
        for k in range(rows - 1):
            for i in range(sides):
                a = first + k * (sides + 1) + i
                b = a + sides + 1
                self.faces.append((a, a + 1, b + 1, b))

    def card(self, at, side, up, size, which, light, middle, lobe, tint):
        """A picture of a clump with two sides. Light falls on both as on the round crown they belong to."""
        flip = random.choice((-1, 1))
        left, right, low, high = LEAFY[which]
        corners = [(2 * s - 1, 2 * t - 1) for s, t in ((left, low), (right, low), (right, high), (left, high))]
        for way in (1, -1):
            first = len(self.points)
            for x, y in corners:
                point = at + (side * x * flip + up * y) * size / 2
                self.points.append(point)
                u, v = which % ACROSS + (x + 1) / 2, which // ACROSS + (y + 1) / 2
                self.uvs.append((u * CLUMP / WIDE, v / 2))
                clump, crown = (point - lobe) / size, (point - middle) / (0.35 * TALL)
                self.normals.append((clump * 0.22 + crown * 0.55 + Vector((0, 0, 0.95))).normalized())
                deep = light * (0.93 + 0.07 * y)
                self.colors.append(tuple(deep * t for t in tint))
            quad = (first, first + 1, first + 2, first + 3)
            self.faces.append(quad if way == flip else quad[::-1])

    def mesh(self, name, look):
        return add(name, [p / TALL for p in self.points], self.faces, self.uvs, self.colors, self.normals, look)


def grow(model, seed, sheets, limbs):
    """A trunk and branches of our own, and pictures of clumps where the model has its clumps."""
    random.seed(seed)
    tree = Growth()
    trunk = [(Vector(p[:3].tolist()), float(p[3])) for p in model.trunk()]
    trunk[0] = (trunk[0][0] - Vector((0, 0, 0.12)), trunk[0][1])
    tree.limb([p for p, _ in trunk], [r * (1 - 0.1 * k) for k, (_, r) in enumerate(trunk)], 7, flare=0.5)
    middle = Vector(model.clumps.mean(axis=0).tolist())
    order = sorted(range(len(model.clumps)), key=lambda k: -model.sizes[k].max())
    reach = max((Vector(c.tolist()) - middle).length for c in model.clumps)
    for n, k in enumerate(order):
        lobe = Vector(model.clumps[k].tolist())
        size = 2.6 * float(model.sizes[k].max())
        away = math.hypot(lobe.x, lobe.y)
        if n < limbs:
            start = min((p for p, _ in trunk[2:]), key=lambda p: abs(p.z - max(trunk[2][0].z, lobe.z - 0.8 * away - 0.4)))
            knee = start.lerp(lobe, 0.5) + Vector((0, 0, 0.12 * away))
            tree.limb([start, knee, lobe], [0.11, 0.065, 0.015], 4, shade=0.95)
        light = 0.72 + 0.28 * min(1, (lobe - middle).length / reach) + 0.10 * (lobe.z - middle.z) / 3
        first = random.uniform(0, math.pi)
        many = sheets if n < len(order) // 4 else sheets - 1
        for i in range(many):
            turn = first + (i + random.uniform(-0.15, 0.15)) * math.pi / many
            side = Vector((math.cos(turn), math.sin(turn), random.uniform(-0.12, 0.12))).normalized()
            up = (Vector((0, 0, 1)) + side.cross(Vector((0, 0, 1))) * random.uniform(-0.35, 0.35)).normalized()
            up = (up - side * up.dot(side)).normalized()
            warm = random.uniform(-1, 1)
            off = Vector([random.uniform(-0.08, 0.08) * size for _ in range(3)])
            tree.card(lobe + off, side, up, size * random.uniform(0.94, 1.1), random.randrange(6), light, middle, lobe,
                      (1 + 0.07 * warm, 1 + 0.02 * warm, 1 - 0.07 * warm))
    return tree


def bush(seed, cards):
    """A bush like half a ball. It is as large as the trees here, and the page makes it small."""
    random.seed(seed)
    tree, middle = Growth(), Vector((0, 0, 1.6))
    for i in range(cards):
        turn, low = i * 2.39996, (i + 0.5) / cards
        lobe = Vector((math.cos(turn) * 3.2 * low ** 0.5, math.sin(turn) * 3.2 * low ** 0.5, 2.3 + 4.2 * (1 - low)))
        side = Vector((-math.sin(turn + random.uniform(-0.5, 0.5)), math.cos(turn), 0)).normalized()
        warm = random.uniform(-1, 1)
        tree.card(lobe, side, Vector((0, 0, 1)), random.uniform(5.2, 6.4), i % 6, 0.70 + 0.3 * (1 - low), middle, lobe, (0.92 + 0.05 * warm, 0.95, 0.9))
    return tree


def main():
    trees = draw()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
    look, wood = pictured("leaves", NEAR)[0], pictured("wood", WHOLE)[0]
    grow(trees[0], 3, 3, 5).mesh("wide", look)
    grow(trees[1], 8, 3, 5).mesh("high", look)
    bush(5, 9).mesh("bush", look)
    # A picture of a tree stands on two crossed cards, so it has a width from every side.
    for i in range(3):
        points = [(-0.5, 0, 0), (0.5, 0, 0), (0.5, 0, 1), (-0.5, 0, 1), (0, -0.5, 0), (0, 0.5, 0), (0, 0.5, 1), (0, -0.5, 1)]
        uvs = [(i / 3, 0), ((i + 1) / 3, 0), ((i + 1) / 3, 1), (i / 3, 1)] * 2
        add(f"wood_{i + 1}", points, [(0, 1, 2, 3), (4, 5, 6, 7)], uvs, look=wood)
    finish(48, NEAR, WHOLE)


main()
