"""Trees: two for close by, one for farther away, and three pictures of trees for woods on hills.

  blender --background --factory-startup --python-exit-code 1 --python build_trees.py -- trees out/raw.glb

`trees` are broadleaf trees in summer, and `pines` stand in the snow. Every tree is 1 m tall, and the page makes it as tall as it
needs. Leaves are cards that show a twig. The script draws the twigs itself, and takes the pictures of whole trees itself.
Nothing comes from a photo.
"""
import json
import math
import os
import random
import sys
import tempfile

import bpy
from mathutils import Vector

WHICH, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
OUT = os.path.abspath(OUT)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
WORK = tempfile.mkdtemp(prefix="trees-")
TWIGS, WHOLE = os.path.join(WORK, "twigs.png"), os.path.join(WORK, "whole.png")

GREENS = [(0.10, 0.20, 0.035), (0.13, 0.25, 0.045), (0.075, 0.16, 0.03), (0.17, 0.28, 0.06)]
BARK = (0.42, 0.32, 0.24)
# name: leaf cards, sides of the trunk, seed, how wide the crown is, how high it begins
NEAR = {"oak": (84, 6, 3, 0.36, 0.30), "ash": (70, 6, 11, 0.28, 0.40), "small": (24, 3, 5, 0.34, 0.32)}
FAR = {"wood_1": (260, 8, 21, 0.37, 0.30), "wood_2": (240, 8, 33, 0.30, 0.38), "wood_3": (260, 8, 45, 0.40, 0.27)}
# name: rings of branches, branches in the lowest ring, pieces of each branch, seed, how wide, how high the first ring is
PINES = {"fir": (19, 8, 2, 3, 0.25, 0.09), "spruce": (18, 7, 2, 8, 0.21, 0.13), "sapling": (14, 5, 1, 5, 0.25, 0.09)}
FAR_PINES = {"pine_1": (20, 11, 3, 21, 0.23, 0.08), "pine_2": (19, 10, 3, 34, 0.19, 0.12), "pine_3": (21, 11, 3, 55, 0.24, 0.07)}


def material(name, color=(1, 1, 1)):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    surface = made.node_tree.nodes["Principled BSDF"]
    surface.inputs["Base Color"].default_value = (*color, 1)
    surface.inputs["Roughness"].default_value = 1
    return made


def pictured(name, path):
    """A material that shows a picture, clear where the picture is clear."""
    made = material(name)
    nodes, links = made.node_tree.nodes, made.node_tree.links
    picture = nodes.new("ShaderNodeTexImage")
    picture.image = bpy.data.images.load(path)
    surface = nodes["Principled BSDF"]
    links.new(picture.outputs["Color"], surface.inputs["Base Color"])
    links.new(picture.outputs["Alpha"], surface.inputs["Alpha"])
    return made, picture


def add(name, points, faces, uvs=None, colors=None, normals=None, look=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    if uvs:
        layer = mesh.uv_layers.new(name="UVMap")
        for loop in mesh.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    if colors:
        layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        for i, color in enumerate(colors):
            layer.data[i].color = (*color, 1)
    if look:
        mesh.materials.append(look)
    for face in mesh.polygons:
        face.use_smooth = True
    if normals:
        mesh.normals_split_custom_set_from_vertices(normals)
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    return made


def photograph(path, width, height, samples, lens, at, turned, sun, sky):
    """Takes a picture with a clear background and no perspective."""
    scene = bpy.context.scene
    camera = bpy.data.cameras.new("camera")
    camera.type, camera.ortho_scale = "ORTHO", lens
    eye = bpy.data.objects.new("camera", camera)
    eye.location, eye.rotation_euler = at, turned
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle = sun[0], sun[1]
    light = bpy.data.objects.new("sun", lamp)
    light.rotation_euler = sun[2]
    for made in (eye, light):
        scene.collection.objects.link(made)
    scene.camera = eye
    scene.world = bpy.data.worlds.new("sky")
    scene.world.use_nodes = True
    ground = scene.world.node_tree.nodes["Background"]
    ground.inputs["Color"].default_value, ground.inputs["Strength"].default_value = (*sky[0], 1), sky[1]
    render = scene.render
    render.engine, render.film_transparent = "CYCLES", True
    render.resolution_x, render.resolution_y, render.resolution_percentage = width, height, 100
    scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = samples, 1, False
    scene.cycles.transparent_max_bounces = 32
    scene.view_settings.view_transform = "Standard"
    render.image_settings.file_format, render.image_settings.color_mode = "PNG", "RGBA"
    render.filepath = path
    bpy.ops.render.render(write_still=True)
    for made in (eye, light):
        bpy.data.objects.remove(made)


def leaf(base, along, side, size):
    """One leaf, bent along its middle."""
    up = along.cross(side).normalized()
    at = lambda a, s, u: base + (along * a + side * s + up * u) * size
    points = [at(0, 0, 0), at(0.35, 0.24, 0.05), at(0.35, -0.24, 0.05), at(0.72, 0.2, 0.06), at(0.72, -0.2, 0.06)]
    points += [at(1.05, 0, -0.06), at(0.35, 0, -0.02), at(0.72, 0, -0.02)]
    return points, [(0, 6, 1), (0, 2, 6), (1, 6, 7, 3), (6, 2, 4, 7), (3, 7, 5), (7, 4, 5)]


def draw_twigs():
    """Four twigs from above, one in each quarter of the picture."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)
    greens = [material(f"leaf_{i}", color) for i, color in enumerate(GREENS)]
    for green in greens:
        green.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.55
    bark = material("bark", (0.09, 0.06, 0.035))
    for quarter in range(4):
        middle = Vector((-1 if quarter % 2 == 0 else 1, -1 if quarter < 2 else 1, 0))
        leaves = [([], []) for _ in GREENS]
        for branch in range(12):
            turn, long = branch / 12 * 2 * math.pi + random.uniform(-0.25, 0.25), random.uniform(0.6, 0.92)
            end = middle + Vector((math.cos(turn) * long, math.sin(turn) * long, random.uniform(-0.1, 0.15)))
            across = Vector((-math.sin(turn), math.cos(turn), 0)) * 0.012
            add(f"stick_{quarter}_{branch}", [middle - across, middle + across, end], [(0, 1, 2)], look=bark)
            for n in range(8):
                share = 0.15 + 0.8 * n / 7
                to = turn + (1 if n % 2 else -1) * random.uniform(0.5, 1.1) * (1 - 0.5 * share)
                along = Vector((math.cos(to), math.sin(to), random.uniform(-0.35, 0.3))).normalized()
                side = along.cross(Vector((random.uniform(-0.4, 0.4), random.uniform(-0.4, 0.4), 1))).normalized()
                base = middle.lerp(end, share) + Vector((0, 0, random.uniform(0, 0.12)))
                points, faces = leaf(base, along, side, random.uniform(0.2, 0.32))
                all_points, all_faces = leaves[random.randrange(len(GREENS))]
                # Nothing may reach into the next quarter.
                if any(abs(p.x - middle.x) > 0.97 or abs(p.y - middle.y) > 0.97 for p in points):
                    continue
                first = len(all_points)
                all_points += points
                all_faces += [tuple(first + i for i in face) for face in faces]
        for i, (points, faces) in enumerate(leaves):
            add(f"leaves_{quarter}_{i}", points, faces, look=greens[i])
    photograph(TWIGS, 256, 256, 64, 4, (0, 0, 5), (0, 0, 0), (2.6, 0.5, (0.5, 0.4, 0)), ((0.85, 0.95, 1), 0.9))


def tree(cards, sides, seed, spread, base):
    """The points of a trunk with four branches, and those of the leaves. Inside the crown and low down it is darker."""
    random.seed(seed)
    wood = ([], [], [])
    leaves = ([], [], [], [], [])

    def limb(a, b, start, end, count, shade):
        points, faces, colors = wood
        along = (b - a).normalized()
        side = along.cross(Vector((0, 1, 0)) if abs(along.y) < 0.9 else Vector((1, 0, 0))).normalized()
        other, first = along.cross(side), len(points)
        for middle, radius in ((a, start), (b, end)):
            for i in range(count):
                turn = i / count * 2 * math.pi
                points.append(middle + (side * math.cos(turn) + other * math.sin(turn)) * radius)
                colors.append(tuple(c * shade for c in BARK))
        for i in range(count):
            j = (i + 1) % count
            faces.append((first + i, first + j, first + count + j, first + count + i))

    top = Vector((random.uniform(-0.02, 0.02), random.uniform(-0.02, 0.02), base + 0.18))
    half = Vector((0, 0, base * 0.5))
    limb(Vector((0, 0, -0.02)), half, 0.034, 0.024, sides, 1)
    limb(half, top, 0.024, 0.015, sides, 0.8)
    for i in range(4):
        turn = i / 4 * 2 * math.pi + random.uniform(-0.4, 0.4)
        end = Vector((math.cos(turn) * spread * 0.6, math.sin(turn) * spread * 0.6, base + 0.24 + 0.05 * i))
        limb(Vector((0, 0, base * (0.75 + 0.08 * i))), end, 0.013, 0.005, 3, 0.6)

    # The crown is seven balls of leaves. Every card lies on the outside of its ball and faces out.
    middle = Vector((0, 0, base + 0.3))
    balls = []
    for i in range(5):
        turn, up = random.uniform(0, 0.5) + i * 2 * math.pi / 5, random.uniform(0.12, 0.34)
        balls.append(Vector((math.cos(turn) * spread * 0.52, math.sin(turn) * spread * 0.52, base + up)))
    balls += [Vector((0, 0, base + 0.46)), Vector((0.02, 0, base + 0.28))]
    points, faces, uvs, colors, normals = leaves
    for i in range(cards):
        up = 1 - 2 * ((i // len(balls)) + 0.5) / (cards / len(balls))
        turn, flat = i * 2.39996 + random.uniform(-0.3, 0.3), math.sqrt(max(0, 1 - up * up))
        out = Vector((flat * math.cos(turn), flat * math.sin(turn), up))
        at = balls[i % len(balls)] + out * spread * random.uniform(0.34, 0.46)
        face = Vector((random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), random.uniform(-0.1, 0.6)))
        face = (out + face).normalized()
        side = face.cross(Vector([random.uniform(-1, 1) for _ in range(3)])).normalized()
        other, size = face.cross(side), spread * random.uniform(0.58, 0.76) / 1.35
        depth = min(1, max(0, (at - middle).length / (spread * 0.95)))
        light = (0.5 + 0.5 * depth**1.4) * (0.72 + 0.28 * min(1, max(0, (at.z - base) / 0.5)))
        tint, first, quarter = random.uniform(0.9, 1.1), len(points), i % 4
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            points.append(at + (side * x + other * y) * size)
            uvs.append(((quarter % 2) / 2 + (x + 1) / 4, (quarter // 2) / 2 + (y + 1) / 4))
            colors.append((light * tint, light, light * (2 - tint)))
            # As if the crown were one round thing, so that light falls on it as on a ball.
            normals.append(((points[-1] - middle).normalized() * 0.8 + Vector((0, 0, 0.35))).normalized())
        faces.append((first, first + 1, first + 2, first + 3))
    return wood, leaves


def grow(name, shape, bark, green, grown):
    (points, faces, colors), (at, cards, uvs, light, normals) = grown(*shape)
    return (
        add(f"{name}_stem", points, faces, colors=colors, look=bark),
        add(f"{name}_leaves", at, cards, uvs, light, normals, green),
    )


def draw_branches():
    """Two branches of a pine from above, side by side. Snow lies on them, and the needles look out from under it."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(9)
    greens = [material(f"needles_{i}", color) for i, color in enumerate(((0.045, 0.10, 0.06), (0.06, 0.13, 0.07), (0.035, 0.08, 0.055)))]
    snow, bark = material("snow", (0.86, 0.91, 0.97)), material("bark", (0.10, 0.07, 0.05))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    flake = bpy.context.object.data
    flake.materials.append(snow)
    bpy.data.objects.remove(bpy.context.object)
    for half in range(2):
        middle = -0.5 + half
        needles = [([], []) for _ in greens]

        def twig(a, b, long):
            """Needles on both sides of a line, and snow along it."""
            along = (b - a).normalized()
            side = Vector((-along.y, along.x, 0))
            add(f"twig_{len(bpy.data.objects)}", [a - side * 0.008, a + side * 0.008, b], [(0, 1, 2)], look=bark)
            count = max(5, int((b - a).length * 95))
            for n in range(count):
                at = a.lerp(b, n / count)
                for way in (-1, 1):
                    to = (along * random.uniform(0.5, 1) + side * way).normalized() * long * random.uniform(0.7, 1.15)
                    end = at + to + Vector((0, 0, random.uniform(-0.03, 0.02)))
                    if abs(end.x - middle) > 0.47 or not 0.01 < end.y < 1.98:
                        continue
                    points, faces = needles[random.randrange(len(greens))]
                    first, across = len(points), Vector((-to.y, to.x, 0)).normalized() * 0.011
                    points += [at - across, at + across, end]
                    faces.append((first, first + 1, first + 2))
                if random.random() < 0.2:
                    made = bpy.data.objects.new(f"snow_{len(bpy.data.objects)}", flake)
                    size = random.uniform(0.02, 0.046) * (1.15 - 0.5 * n / count)
                    off = side * random.uniform(-0.03, 0.03)
                    made.location, made.scale = at + off + Vector((0, 0, 0.03)), (size, size * 1.4, size * 0.5)
                    bpy.context.scene.collection.objects.link(made)

        stem = lambda t: Vector((middle + 0.03 * math.sin(5 * t + half), 0.02 + 1.9 * t, 0.02))
        for n in range(8):
            twig(stem(n / 8), stem((n + 1) / 8), 0.15)
        for n in range(17):
            t = 0.05 + 0.9 * n / 17
            wide = 0.40 * (1 - t) ** 0.75 + 0.05
            way = 1 if n % 2 else -1
            start = stem(t)
            twig(start, start + Vector((way * wide, wide * random.uniform(0.75, 1.05), -0.02)), 0.12)
        for i, (points, faces) in enumerate(needles):
            add(f"needles_{half}_{i}", points, faces, look=greens[i])
    photograph(TWIGS, 256, 256, 64, 2, (0, 1, 5), (0, 0, 0), (1.9, 0.4, (0.5, 0.5, 0)), ((0.8, 0.9, 1), 0.7))


def pine(rings, most, pieces, seed, spread, base):
    """A thin trunk, and rings of branches that hang down a little. They are shorter toward the top."""
    random.seed(seed)
    points, faces, colors = [], [], []
    for z, radius in ((-0.03, 0.022), (0.93, 0.002)):
        for i in range(5):
            turn = i / 5 * 2 * math.pi
            points.append(Vector((math.cos(turn) * radius, math.sin(turn) * radius, z)))
            colors.append(tuple(c * 0.7 for c in BARK))
    faces += [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)]
    wood = (points, faces, colors)
    points, faces, uvs, colors, normals = leaves = ([], [], [], [], [])
    for ring in range(rings):
        share = ring / (rings - 1)
        high = base + (0.93 - base) * share**0.92
        count = max(3, round(most * (1 - 0.6 * share)))
        bends = pieces if share < 0.5 else 1
        turned = ring * 1.9 + random.uniform(-0.2, 0.2)
        for i in range(count):
            turn = turned + (i + random.uniform(-0.2, 0.2)) / count * 2 * math.pi
            out = Vector((math.cos(turn), math.sin(turn), 0))
            side = Vector((-out.y, out.x, 0))
            long = (spread * (1 - share) ** 0.8 + 0.05) * random.uniform(0.85, 1.12)
            half = long * 0.5 * random.uniform(0.75, 0.95) + 0.008
            first, which = len(points), random.randrange(2)
            tilt = random.uniform(-0.12, 0.12)
            for k in range(bends + 1):
                t = k / bends
                # It leaves the trunk nearly level, hangs down, and its tip bends up again.
                drop = -long * (0.62 * t - 0.16 * t * t)
                middle = out * long * t + Vector((0, 0, high + drop))
                light = (0.42 + 0.58 * t**0.8) * (0.8 + 0.2 * share)
                for way in (-1, 1):
                    points.append(middle + side * way * half + Vector((0, 0, way * tilt * half - 0.12 * half)))
                    uvs.append((which / 2 + (way + 1) / 4, t))
                    colors.append((light, light, min(1, light * 1.04)))
                    normals.append((out * 0.55 + Vector((0, 0, 0.8)) + side * way * 0.15).normalized())
            for k in range(bends):
                a = first + 2 * k
                faces.append((a + 1, a, a + 2, a + 3))
    # The tip stands up: two cards through each other.
    for out in (Vector((1, 0, 0)), Vector((0, 1, 0))):
        first = len(points)
        for t in (0, 1):
            for way in (-1, 1):
                points.append(out * way * 0.028 + Vector((0, 0, 0.86 + 0.14 * t)))
                uvs.append(((way + 1) / 4, t))
                colors.append((0.95, 0.95, 1))
                normals.append((out * way * 0.5 + Vector((0, 0, 0.8))).normalized())
        faces.append((first, first + 1, first + 3, first + 2))
    return wood, leaves


def photograph_trees(grown, far, width, apart):
    """Three full trees from the side, next to each other, in the light that the pages use by day."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    green, picture = pictured("leaves", TWIGS)
    nodes, links = green.node_tree.nodes, green.node_tree.links
    shade, mix = nodes.new("ShaderNodeVertexColor"), nodes.new("ShaderNodeMix")
    shade.layer_name = "Color"
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs["Factor"].default_value = 1
    links.new(picture.outputs["Color"], mix.inputs[6])
    links.new(shade.outputs["Color"], mix.inputs[7])
    links.new(mix.outputs[2], nodes["Principled BSDF"].inputs["Base Color"])
    bark = material("bark", (0.12, 0.085, 0.055))
    for i, (name, shape) in enumerate(far.items()):
        for part in grow(name, shape, bark, green, grown):
            part.location.x = (i - 1) * apart
    side = (math.pi / 2, 0, 0)
    photograph(WHOLE, width, 256, 64, 3 * apart, (0, -5, 0.5), side, (3, 0.1, (0.75, -0.5, 0)), ((0.75, 0.88, 1), 0.75))


def main():
    grown, near, far, width, apart = {
        "trees": (tree, NEAR, FAR, 768, 1),
        "pines": (pine, PINES, FAR_PINES, 384, 0.5),
    }[WHICH]
    draw_twigs() if WHICH == "trees" else draw_branches()
    photograph_trees(grown, far, width, apart)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
    green, _ = pictured("leaves", TWIGS)
    bark, wood = material("bark"), pictured("wood", WHOLE)[0]
    for name, shape in near.items():
        grow(name, shape, bark, green, grown)
    # A picture of a tree stands on two crossed cards, so it has a width from every side.
    half = apart / 2
    for i, name in enumerate(far):
        points = [(-half, 0, 0), (half, 0, 0), (half, 0, 1), (-half, 0, 1)]
        points += [(0, -half, 0), (0, half, 0), (0, half, 1), (0, -half, 1)]
        uvs = [(i / 3, 0), ((i + 1) / 3, 0), ((i + 1) / 3, 1), (i / 3, 1)] * 2
        add(name, points, [(0, 1, 2, 3), (4, 5, 6, 7)], uvs, look=wood)
    report = {}
    for made in bpy.context.scene.objects:
        mesh = made.data
        if any("." in name for name in (made.name, mesh.name)):
            raise SystemExit(f"{made.name} has a suffix")
        if any(face.area < 1e-9 for face in mesh.polygons):
            raise SystemExit(f"{made.name} has a face without a size")
        report[made.name] = {
            "tris": sum(len(face.vertices) - 2 for face in mesh.polygons),
            "degenerateFaces": sum(face.area < 1e-9 for face in mesh.polygons),
        }
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_animations=False,
        export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT",
        export_texcoords=True, export_normals=True, export_vertex_color="ACTIVE", export_image_format="WEBP",
        export_image_quality=60)
    with open(OUT.replace(".glb", ".source.json"), "w", encoding="utf-8") as file:
        json.dump(report, file, indent=2)
        file.write("\n")
    print("TRIANGLES", {name: part["tris"] for name, part in report.items()})


main()
