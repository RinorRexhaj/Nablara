"""A fast jet of our own design: slim, with pointed wings, and no signs.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_jet.py -- OUT.glb

Made of nothing but this script. It is no real type. It flies along x with its nose first, its right is z, and the middle of the file is
about where its wings are. It is 17 m long. The page draws it far larger than the village needs, and says so.

Each corner's texture coordinate says which piece it belongs to (`PIECES`), and how much of the sky it sees.
Everything here is in metres, y up.
"""
import bpy, json, math, os, sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["skin", "belly", "panel", "dark", "glass"]

V = lambda *at: Vector(at)
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
faces = []  # corners, piece, skin, how alike faces lean that look round together
skins = 0


def area(face):
    total = V(0, 0, 0)
    for i in range(1, len(face) - 1):
        total += (face[i] - face[0]).cross(face[i + 1] - face[0])
    return total / 2


def loft(loops, piece, limit=0.6):
    """A closed skin through loops of points. `piece` is a name, or says it for a place along (row) and round (corner)."""
    global skins
    n = len(loops[0])
    name = piece if callable(piece) else lambda row, corner: piece
    own = [([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], name(row, i)) for row, (a, b) in enumerate(zip(loops, loops[1:])) for i in range(n)]
    own += [(list(reversed(loops[0])), name(0, None)), (list(loops[-1]), name(len(loops) - 2, None))]
    volume = sum(f[0].dot(f[i].cross(f[i + 1])) for f, _ in own for i in range(1, len(f) - 1))
    skins += 1
    for face, piece_ in own:
        face = face if volume > 0 else list(reversed(face))
        corners = [c for k, c in enumerate(face) if (c - face[k - 1]).length > 1e-5]
        if len(corners) > 2 and area(corners).length > 1e-6:
            faces.append((corners, piece_, skins, limit))


def oval(middle, u, w, n, e=2.0):
    """A loop round `middle`. With a higher `e` it is a rounded box."""
    out = []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        r = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
        out.append(middle + u * (c * r) + w * (s * r))
    return out


# ---------- the body: a long pointed nose, widest where the air goes in, and a round end
ROUND = 20
BODY = [  # along, half width, half height, how high its middle is
    (9.0, 0.02, 0.02, 0.0), (7.9, 0.2, 0.19, 0.0), (6.4, 0.45, 0.42, 0.03), (4.6, 0.68, 0.62, 0.08), (2.8, 0.82, 0.72, 0.08), (1.6, 1.12, 0.74, 0.02),
    (-0.6, 1.2, 0.74, 0.0), (-3.2, 1.08, 0.66, 0.02), (-5.6, 0.86, 0.6, 0.05), (-7.2, 0.66, 0.56, 0.05)]
loft([oval(V(x, y, 0), Z * w, Y * h, ROUND, 2.3) for x, w, h, y in BODY], lambda row, corner: "belly" if corner is not None and corner >= ROUND // 2 else "skin")
# The nozzle, dark inside.
loft([oval(V(x, 0.05, 0), Z * r, Y * r, 16) for x, r in ((-7.15, 0.56), (-8.0, 0.46), (-7.96, 0.36), (-7.4, 0.3))], lambda row, corner: "panel" if row == 0 else "dark", 0.4)
# Two openings for the air, at the sides.
for side in (-1, 1):
    mouth = [(2.7, 0.2, 0.34), (2.66, 0.3, 0.44), (1.4, 0.36, 0.48), (-0.4, 0.3, 0.4), (-2.0, 0.05, 0.1)]
    loft([oval(V(x, -0.12, side * (0.95 + 0.0 * w)), Z * w, Y * h, 10, 3.0) for x, w, h in mouth], lambda row, corner: "dark" if row == 0 else "skin", 0.4)
    loft([oval(V(x, -0.12, side * 0.95), Z * w, Y * h, 10, 3.0) for x, w, h in ((2.72, 0.14, 0.26), (2.69, 0.02, 0.03))], "dark")
# The canopy.
CANOPY = [(5.3, 0.05, 0.02), (4.8, 0.32, 0.28), (4.0, 0.45, 0.46), (3.0, 0.45, 0.46), (2.0, 0.34, 0.3), (0.9, 0.05, 0.04)]
loft([oval(V(x, 0.6 + 0.08 * (x < 4), 0), Z * w, Y * h, 12) for x, w, h in CANOPY], lambda row, corner: "glass" if row < 4 else "skin", 0.5)


# ---------- wings and tails: thin, with a sharp edge in front and behind
def blade(sections, piece, limit=0.35):
    """`sections`: the front point, the length, how thick, and which way is across the thickness."""
    loops = []
    for front, chord, thick, up in sections:
        back = V(-chord, 0, 0)
        loops.append([front, front + back * 0.22 + up * thick, front + back * 0.62 + up * (thick * 0.7), front + back,
                      front + back * 0.62 - up * (thick * 0.7), front + back * 0.22 - up * thick])
    loft(loops, piece, limit)


for side in (-1, 1):
    across = V(0, 1, 0)
    blade([(V(2.3, -0.02, side * 0.9), 6.6, 0.16, across), (V(0.0, -0.02, side * 2.2), 4.5, 0.12, across), (V(-4.0, -0.04, side * 5.6), 1.0, 0.03, across)], "skin")
    blade([(V(-4.9, 0.05, side * 0.7), 2.5, 0.09, across), (V(-7.3, 0.05, side * 3.3), 0.8, 0.02, across)], "panel")
    lean = V(0, math.cos(math.radians(24)), side * math.sin(math.radians(24)))
    out = V(0, -math.sin(math.radians(24)) * side, math.cos(math.radians(24)))
    foot = V(-3.7, 0.45, side * 0.75)
    blade([(foot, 2.9, 0.09, out), (foot + lean * 2.6 + V(-2.3, 0, 0), 0.9, 0.02, out)], "panel")

# ---------- the file
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
look = bpy.data.materials.new("mat_jet")
look.use_nodes = True
near = {}
spot = lambda c, skin: (skin, round(c.x, 4), round(c.y, 4), round(c.z, 4))
ways = [area(f[0]) for f in faces]
for way, (face, _, skin, _) in zip(ways, faces):
    for c in face:
        near.setdefault(spot(c, skin), []).append(way)
points, index, normals, uvs, known = [], [], [], [], {}
for way, (face, piece, skin, limit) in zip(ways, faces):
    own, ids = way.normalized(), []
    for c in face:
        total = sum((n for n in near[spot(c, skin)] if n.length > 1e-9 and n.normalized().dot(own) > limit), V(0, 0, 0))
        n = total.normalized() if total.length > 1e-9 else own
        same = (skin, piece, *(round(v, 3) for v in (*c, *n)))
        if same not in known:
            known[same] = len(points)
            points.append(V(c.x, -c.z, c.y))
            normals.append(V(n.x, -n.z, n.y))
            # What looks down sees less of the sky.
            uvs.append(((PIECES.index(piece) + 0.5) / 32, 0.95 - 0.9 * (0.82 + 0.18 * n.y)))  # the file counts from the other end
        ids.append(known[same])
    index += [(ids[0], ids[k], ids[k + 1]) for k in range(1, len(ids) - 1) if len({ids[0], ids[k], ids[k + 1]}) == 3]
index = [t for t in index if area([points[i] for i in t]).length > 1e-6]
mesh = bpy.data.meshes.new("jet")
mesh.from_pydata(points, [], index)
layer = mesh.uv_layers.new(name="piece")
for loop in mesh.loops:
    layer.data[loop.index].uv = uvs[loop.vertex_index]
mesh.shade_smooth()
mesh.normals_split_custom_set_from_vertices(normals)
mesh.materials.append(look)
scene.collection.objects.link(bpy.data.objects.new("jet", mesh))
report = {"jet": {
    "tris": len(index), "points": len(points),
    "degenerateFaces": sum(area([points[i] for i in t]).length < 1e-7 for t in index),
    "bounds": [[round(f(c[i] for face in faces for c in face[0]), 5) for i in range(3)] for f in (min, max)]}}

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
