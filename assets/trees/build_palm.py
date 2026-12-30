"""A coconut palm with nuts, about 5 m tall, for a beach.

  blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_palm.py -- OUT.glb

It is our own design, made of nothing but this script. The trunk rises from the middle of the file and leans toward x. Each corner's texture
coordinate says which piece it belongs to, and how much of the light around it sees, so the page gives each piece its colour. The leaves are
thin and have one side: the page draws both.

Everything here is in metres, z up.
"""
import bpy, json, math, os, random, sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["bark", "ring", "rib", "leaf", "young", "dry", "nut", "ripe", "web"]
V = lambda *at: Vector(at)
UP = V(0, 0, 1)
rnd = random.Random(12)
points, index, uvs = [], [], []


def corner(at, piece, light):
    points.append(at)
    uvs.append(((PIECES.index(piece) + 0.5) / 32, 0.95 - 0.9 * min(1, max(0, light))))  # the file counts from the other end
    return len(points) - 1


def tube(loops, piece, light, closed=True):
    """A skin round loops of points, from the first to the last. `piece` and `light` can say it for each row."""
    n, rows = len(loops[0]), []
    for row, loop in enumerate(loops):
        name = piece(row) if callable(piece) else piece
        rows.append([corner(at, name, light(row, k) if callable(light) else light) for k, at in enumerate(loop)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            index.extend([(a[i], a[j], b[j]), (a[i], b[j], b[i])])
    if closed:
        for row, way in ((rows[0], -1), (rows[-1], 1)):
            index.extend([(row[0], row[k + 1], row[k]) if way < 0 else (row[0], row[k], row[k + 1]) for k in range(1, n - 1)])


def ring(middle, way, r, n, off=0.0):
    way = way.normalized()
    u = way.cross(V(0, 1, 0)).normalized()
    w = way.cross(u)
    return [middle + (u * math.cos(a) + w * math.sin(a)) * r for a in (2 * math.pi * (k + off) / n for k in range(n))]


# ---------- the trunk: it leans out, then rises to the light, with a scar where each old leaf sat
TALL, LEAN = 4.75, 1.15


def trunk(t):
    return V(LEAN * (1 - (1 - t) ** 1.8), 0.1 * math.sin(3 * t), TALL * t - 0.35 * (1 - t))


def heading(t):
    return (trunk(min(1, t + 0.01)) - trunk(max(0, t - 0.01))).normalized()


loops, kinds, STEPS = [], [], 46
for k in range(STEPS):
    for share, out, kind in ((0.0, 1.07, "ring"), (0.3, 1.0, "bark")):
        t = (k + share) / STEPS
        thick = 0.095 + 0.035 * (1 - t) + 0.12 * max(0, 1 - t / 0.13) ** 2
        loops.append(ring(trunk(t), heading(t), thick * out * (1 + 0.02 * math.sin(k * 2.4)), 10))
        kinds.append(kind)
loops.append(ring(trunk(1.0), heading(1.0), 0.1, 10))
kinds.append("web")
tube(loops, lambda row: kinds[row], lambda row, k: 0.92 - 0.4 * max(0, row / len(loops) - 0.86) / 0.14)
CROWN = trunk(1.0)
# Where the leaves come out: the brown web round their feet.
tube([ring(CROWN + UP * h, UP, r, 10) for h, r in ((-0.12, 0.1), (0.0, 0.17), (0.18, 0.15), (0.34, 0.05))], "web", 0.55)


# ---------- the leaves: a rib that bends under its own weight, and narrow blades on both sides of it
def frond(turn, rise, long, sag, kind, blades):
    out = V(math.cos(turn), math.sin(turn), 0)
    side = V(-math.sin(turn), math.cos(turn), 0)
    twist = rnd.uniform(-0.35, 0.35)
    line, STEP = [CROWN + UP * 0.08 + out * 0.08], 14
    for k in range(STEP):
        a = rise - sag * ((k + 0.5) / STEP) ** 1.35
        line.append(line[-1] + (out * math.cos(a) + UP * math.sin(a)) * (long / STEP))

    def along(t):
        x = min(STEP - 1e-6, t * STEP)
        i = int(x)
        return line[i].lerp(line[i + 1], x - i), (line[i + 1] - line[i]).normalized()

    tube([ring(at, (line[min(STEP, k + 1)] - line[max(0, k - 1)]), 0.026 * (1 - 0.86 * k / STEP), 4, 0.5) for k, at in enumerate(line)][::2],
         "dry" if kind == "dry" else "rib", lambda row, k: 0.6 + 0.4 * row / 7)
    for k in range(blades):
        t = 0.13 + 0.87 * (k + 0.5) / blades
        at, way = along(t)
        over = side.cross(way).normalized() * -1
        if over.z < 0 and rise > 0 and abs(way.z) < 0.9:
            over = -over
        for hand in (-1, 1):
            size = 0.72 * math.sin(math.pi * (0.16 + 0.76 * t)) ** 0.8 * rnd.uniform(0.86, 1.08) * long / 3
            ahead = math.radians(38 + 30 * t + rnd.uniform(-6, 6))
            lift = 0.32 * (1 - t) + twist * hand * 0.5 + rnd.uniform(-0.12, 0.12)
            to = (side * hand * math.cos(ahead) + way * math.sin(ahead) + over * lift * math.cos(ahead)).normalized()
            wide = way * (0.021 if kind != "dry" else 0.013)
            # It hangs more toward its tip.
            hang = 0.5 if kind != "dry" else 1.1
            half = at + to * size * 0.5 - UP * hang * size * 0.14
            tip = at + to * size * 0.93 - UP * hang * size * 0.52
            shade = 0.5 + 0.5 * min(1, t * 1.6)
            a, b = corner(at - wide * 0.6, kind, shade * 0.86), corner(at + wide * 0.6, kind, shade * 0.86)
            c, d, e = corner(half - wide, kind, shade), corner(half + wide, kind, shade), corner(tip, kind, shade)
            index.extend([(a, b, d), (a, d, c), (c, d, e)])


GOLD = math.pi * (3 - math.sqrt(5))
COUNT = 19
for k in range(COUNT):
    age = k / (COUNT - 1)  # 0 is the youngest, in the middle
    frond(GOLD * k + rnd.uniform(-0.12, 0.12), math.radians(80 - 92 * age ** 0.85), rnd.uniform(0.92, 1.05) * (1.9 + 0.85 * min(1, age * 2.2)),
          math.radians(48 + 42 * min(1, age * 1.6)), "young" if age < 0.3 else "leaf", 38)
for turn in (0.7, 3.9):  # two old ones hang down
    frond(turn, math.radians(-48), 1.9, math.radians(36), "dry", 26)


# ---------- the nuts: in bunches close under the leaves
def nut(at, size, kind):
    lean = V(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), 1).normalized()
    rows = [(math.cos(a) * -1, math.sin(a)) for a in (math.pi * (j + 0.35) / 7.7 for j in range(8))]
    tube([ring(at + lean * size * 1.22 * h, lean, size * r * (1 + 0.05 * h), 10) for h, r in rows], kind, lambda row, k: 0.55 + 0.35 * row / 7)


for b, turn in enumerate((0.3, 1.75, 3.0, 4.4, 5.5)):
    out = V(math.cos(turn), math.sin(turn), 0)
    foot, end = CROWN + UP * 0.02 + out * 0.1, CROWN + out * 0.3 - UP * 0.22
    tube([ring(foot.lerp(end, s) + UP * 0.08 * math.sin(math.pi * s), end - foot, 0.018, 4) for s in (0, 0.5, 1)], "rib", 0.6)
    for j in range(3 if b % 2 else 2):
        spread = (j - 0.7) * 0.36
        nut(CROWN + V(math.cos(turn + spread), math.sin(turn + spread), 0) * 0.31 - UP * (0.27 + 0.13 * (j % 2) + rnd.uniform(0, 0.04)),
            rnd.uniform(0.098, 0.115), "ripe" if (b + j) % 4 == 1 else "nut")

bpy.ops.wm.read_factory_settings(use_empty=True)
look = bpy.data.materials.new("mat_palm")
look.use_nodes = True
look.use_backface_culling = False
area = lambda t: (points[t[1]] - points[t[0]]).cross(points[t[2]] - points[t[0]]).length / 2
index = [t for t in index if area(t) > 1e-8]
mesh = bpy.data.meshes.new("palm")
mesh.from_pydata(points, [], index)
layer = mesh.uv_layers.new(name="piece")
for loop in mesh.loops:
    layer.data[loop.index].uv = uvs[loop.vertex_index]
mesh.shade_smooth()
mesh.materials.append(look)
bpy.context.scene.collection.objects.link(bpy.data.objects.new("palm", mesh))
bounds = [[round(f(p[i] for p in points), 4) for i in range(3)] for f in (min, max)]
report = {"palm": {"tris": len(index), "points": len(points), "degenerateFaces": sum(area(t) < 1e-9 for t in index), "bounds": bounds}}
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
with open(os.path.splitext(OUT)[0] + ".source.json", "w", encoding="utf-8", newline="\n") as file:
    json.dump(report, file, indent=1)
    file.write("\n")
print("MADE", json.dumps(report))

if os.environ.get("LOOK"):  # a quick picture from two sides, to look at while working on it
    paint = {"bark": (0.36, 0.3, 0.24), "ring": (0.22, 0.18, 0.14), "rib": (0.42, 0.5, 0.16), "leaf": (0.09, 0.2, 0.035), "young": (0.17, 0.33, 0.05),
             "dry": (0.36, 0.25, 0.12), "nut": (0.28, 0.42, 0.06), "ripe": (0.45, 0.28, 0.08), "web": (0.2, 0.13, 0.08)}
    colors = mesh.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    for i, (u, v) in enumerate(uvs):
        light = (0.95 - v) / 0.9
        colors.data[i].color = (*(c * light for c in paint[PIECES[int(u * 32)]]), 1)
    tree = look.node_tree
    node = tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name = "paint"
    tree.links.new(node.outputs["Color"], tree.nodes["Principled BSDF"].inputs["Base Color"])
    scene = bpy.context.scene
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.7, 1, 1)
    scene.world = world
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 4, (0.7, 0.2, 0.6)
    eye = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    for thing in (sun, eye):
        scene.collection.objects.link(thing)
    scene.camera, scene.render.engine = eye, "CYCLES"
    scene.cycles.samples, scene.cycles.device = 24, "CPU"
    scene.render.resolution_x, scene.render.resolution_y = 700, 800
    for n, (at, to) in enumerate(((V(0.6, -9, 2.2), V(0.8, 0, 3.0)), (V(4.5, -3.5, 3.4), V(1.1, 0, 4.5)))):
        eye.location = at
        eye.rotation_euler = (to - at).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.splitext(OUT)[0] + f"-look{n}.png"
        bpy.ops.render.render(write_still=True)
