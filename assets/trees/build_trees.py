"""Trees: two for close by, one for farther away, and three pictures of trees for woods on hills.

  blender --background --factory-startup --python-exit-code 1 --python build_trees.py -- trees out/raw.glb

They are broadleaf trees in summer. Every tree is 1 m tall, and the page makes it as tall as it needs. The other scripts here use
its tools. Leaves are cards that show a twig. The script draws the twigs itself, and takes the pictures of whole trees itself.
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

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 2])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
WORK = tempfile.mkdtemp(prefix="trees-")
TWIGS, WHOLE = os.path.join(WORK, "twigs.png"), os.path.join(WORK, "whole.png")

GREENS = [(0.10, 0.20, 0.035), (0.13, 0.25, 0.045), (0.075, 0.16, 0.03), (0.17, 0.28, 0.06)]
BARK = (0.42, 0.32, 0.24)
# name: leaf cards, sides of the trunk, seed, how wide the crown is, how high it begins
NEAR = {"oak": (84, 6, 3, 0.36, 0.30), "ash": (70, 6, 11, 0.28, 0.40), "small": (24, 3, 5, 0.34, 0.32)}
FAR = {"wood_1": (260, 8, 21, 0.37, 0.30), "wood_2": (240, 8, 33, 0.30, 0.38), "wood_3": (260, 8, 45, 0.40, 0.27)}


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


def grow(name, shape, bark, green):
    (points, faces, colors), (at, cards, uvs, light, normals) = tree(*shape)
    return (
        add(f"{name}_stem", points, faces, colors=colors, look=bark),
        add(f"{name}_leaves", at, cards, uvs, light, normals, green),
    )


def photograph_trees():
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
    for i, (name, shape) in enumerate(FAR.items()):
        for part in grow(name, shape, bark, green):
            part.location.x = i - 1
    side = (math.pi / 2, 0, 0)
    photograph(WHOLE, 768, 256, 64, 3, (0, -5, 0.5), side, (3, 0.1, (0.75, -0.5, 0)), ((0.75, 0.88, 1), 0.75))


def main():
    draw_twigs()
    photograph_trees()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
    green, _ = pictured("leaves", TWIGS)
    bark, wood = material("bark"), pictured("wood", WHOLE)[0]
    for name, shape in NEAR.items():
        grow(name, shape, bark, green)
    # A picture of a tree stands on two crossed cards, so it has a width from every side.
    half = 0.5
    for i, name in enumerate(FAR):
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


if __name__ == "__main__":
    main()
