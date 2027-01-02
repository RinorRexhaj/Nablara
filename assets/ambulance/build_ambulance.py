"""An ambulance of our own design: a van with a high roof, an orange stripe and blue lamps. No make, no signs, no numbers.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_ambulance.py -- OUT.glb

Made of nothing but this script. Its nose points along x, its right is z, and it stands on y = 0. It is 6.1 m long.

Each corner's texture coordinate says which piece it belongs to (`PIECES`), and how much of the sky it sees.
Everything here is in metres, y up.
"""
import bpy, json, math, os, sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["skin", "stripe", "trim", "dark", "glass", "frosted", "rim", "lamp", "tail", "blue"]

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


# ---------- the body: one skin, cut across every few centimetres
def along(points, x):
    for (a, p), (b, q) in zip(points, points[1:]):
        if x <= b:
            return p + (q - p) * (x - a) / (b - a)
    return points[-1][1]


WHEELS, ARCH, WHEEL = (-1.75, 1.95), 0.44, 0.35
ROOF = [(-3.0, 2.5), (-2.9, 2.58), (0.7, 2.62), (1.0, 2.56), (1.45, 2.16), (2.3, 1.36), (2.8, 1.16), (2.95, 1.0), (3.02, 0.84)]


def under(x):
    """How high the lower edge is: it goes over the wheels."""
    return max([0.3] + [WHEEL + math.sqrt(max(0, ARCH ** 2 - (x - w) ** 2)) for w in WHEELS if abs(x - w) < ARCH])


def half(x, y):
    """Half the width. It leans in toward the roof and the nose."""
    return 1.0 - 0.12 * max(0, (y - 1.05) / 1.55) ** 1.4 - 0.2 * max(0, (x - 2.1) / 0.92) ** 2.2 - 0.03 * max(0, (-2.9 - x) / 0.1)


LEVELS = [0.48, 0.74, 0.94, 1.28, 1.95]
ARC = (30, 60, 90)


def ring(x):
    top, low = along(ROOF, x), under(x)
    r = 0.14 if x < 2.9 else 0.1
    shoulder = top - r
    side = [low] + [min(shoulder, max(low, y)) for y in LEVELS] + [shoulder]
    w = half(x, shoulder)
    edge = [(half(x, y), y) for y in side] + [(w - r * (1 - math.cos(math.radians(a))), shoulder + r * math.sin(math.radians(a))) for a in ARC]
    edge.append(((w - r) * 0.5, top + 0.025))
    return [V(x, y, z) for z, y in edge] + [V(x, top + 0.03, 0)] + [V(x, y, -z) for z, y in reversed(edge)]


CUTS = sorted({-3.0, -2.9, -2.45, -1.2, -0.65, 0.35, 0.7, 0.85, 1.0, 1.45, 1.7, 2.3, 2.55, 2.8, 2.95, 3.02}
              | {round(w + ARCH * math.cos(math.pi * k / 8), 3) for w in WHEELS for k in range(9)})
EDGE = len(LEVELS) + 1 + len(ARC) + 1  # cells from the lower edge to the middle of the roof, less one


def piece(row, corner):
    if corner is None:
        return "skin"
    middle = (CUTS[row] + CUTS[row + 1]) / 2
    cell = corner if corner <= EDGE else 2 * EDGE + 1 - corner
    if cell < 0:
        return "dark"
    if cell == 0:
        return "trim"
    if cell == 2 and middle < 2.8:
        return "stripe"
    if cell == 4:
        if middle > 0.85 and middle < 2.3:
            return "glass"
        if -0.65 < middle < 0.35 or -2.45 < middle < -1.2:
            return "frosted"
    if cell >= EDGE - 1 and 1.45 < middle < 2.3:
        return "glass"
    return "skin"


loft([ring(x) for x in CUTS], piece, 0.75)


def patch(x0, x1, y0, y1, side, name, lift=0.008):
    """A thin sign-free panel, line or lamp that lies on the side of the van."""
    global skins
    face = [V(x, y, side * (half(x, y) + lift)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    skins += 1
    faces.append((face if side > 0 else face[::-1], name, skins, 0.9))


def block(low, high, name, soft=0.0):
    """A box, with its upper and lower edges taken in by `soft`."""
    (a, b, c), (d, e, f) = low, high
    flat = lambda y, s: [V(a + s, y, c + s), V(d - s, y, c + s), V(d - s, y, f - s), V(a + s, y, f - s)]
    loft([flat(b, soft), flat(b + soft, 0), flat(e - soft, 0), flat(e, soft)] if soft else [flat(b, 0), flat(e, 0)], name, 0.9)


for side in (-1, 1):
    # The edges of the cab door and the sliding door, their handles and the rail.
    for x in (0.8, 1.48):
        patch(x - 0.012, x + 0.012, 0.5, 1.26, side, "trim")
    patch(0.788, 0.812, 1.26, 2.1, side, "trim")
    for x in (-0.78, 0.5):
        patch(x - 0.012, x + 0.012, 0.5, 2.15, side, "trim")
    patch(-2.6, -0.78, 1.17, 1.2, side, "trim")
    for x in (0.88, 0.36):
        patch(x, x + 0.16, 1.05, 1.1, side, "trim", 0.02)
    patch(-2.97, -2.9, 1.0, 1.75, side, "tail")
    # A mirror on a short arm.
    loft([oval(V(x, 1.5, side * 1.16), Z * w, Y * h, 10, 3.0) for x, w, h in ((1.62, 0.07, 0.15), (1.66, 0.09, 0.18), (1.74, 0.06, 0.13))], "trim")
    block((1.66, 1.4, min(side * 0.95, side * 1.1)), (1.7, 1.46, max(side * 0.95, side * 1.1)), "trim")
    # A headlight that goes round the corner.
    loft([oval(V(x, 0.92 - 0.25 * (x - 2.8), side * z), Z * w, Y * h, 12, 2.6) for x, z, w, h in
          ((2.66, 0.73, 0.15, 0.06), (2.84, 0.675, 0.185, 0.085), (2.985, 0.62, 0.19, 0.075), (3.03, 0.6, 0.175, 0.055))], "lamp")
    for w in WHEELS:
        rings = [(0.72, 0.28), (0.74, 0.34), (0.93, 0.35), (0.965, 0.32), (0.96, 0.235), (0.93, 0.22), (0.95, 0.07)]
        loft([oval(V(w, WHEEL, side * z), X * r, Y * r, 20) for z, r in rings], lambda row, corner: "dark" if row < 4 else "rim" if row == 5 and corner is not None and corner % 4 < 2 else "trim", 0.6)

# The back: two doors with windows, lamps and a bumper.
def back(z0, z1, y0, y1, name, lift=0.008):
    global skins
    skins += 1
    faces.append(([V(-3.0 - lift, y, z) for y, z in ((y0, z0), (y0, z1), (y1, z1), (y1, z0))], name, skins, 0.9))


back(-0.92, 0.92, 0.74, 0.94, "stripe", 0.005)
back(-0.012, 0.012, 0.5, 2.35, "trim")
for side in (-1, 1):
    a, b = sorted((side * 0.1, side * 0.72))
    back(a, b, 1.32, 1.95, "frosted")
    a, b = sorted((side * 0.8, side * 0.9))
    back(a, b, 1.0, 1.75, "tail")
    a, b = sorted((side * 0.05, side * 0.09))
    back(a, b, 1.02, 1.2, "trim", 0.02)
block((-3.1, 0.34, -0.92), (-2.95, 0.5, 0.92), "trim", 0.03)
# The front: a bumper, and an opening for the air.
block((2.8, 0.3, -0.84), (3.09, 0.56, 0.84), "trim", 0.05)
block((2.95, 0.64, -0.42), (3.035, 0.78, 0.42), "dark", 0.01)
# On the roof: the blue lamps in front and behind, and a cover over the fan.
block((0.62, 2.62, -0.64), (0.9, 2.68, 0.64), "trim", 0.01)
for side in (-1, 1):
    a, b = sorted((side * 0.1, side * 0.62))
    block((0.64, 2.68, a), (0.88, 2.81, b), "blue", 0.03)
    a, b = sorted((side * 0.5, side * 0.75))
    block((-2.82, 2.55, a), (-2.66, 2.72, b), "blue", 0.03)
block((-1.6, 2.58, -0.3), (-1.0, 2.7, 0.3), "skin", 0.04)

# ---------- the file
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
look = bpy.data.materials.new("mat_ambulance")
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
mesh = bpy.data.meshes.new("ambulance")
mesh.from_pydata(points, [], index)
layer = mesh.uv_layers.new(name="piece")
for loop in mesh.loops:
    layer.data[loop.index].uv = uvs[loop.vertex_index]
mesh.shade_smooth()
mesh.normals_split_custom_set_from_vertices(normals)
mesh.materials.append(look)
scene.collection.objects.link(bpy.data.objects.new("ambulance", mesh))
report = {"ambulance": {
    "tris": len(index), "points": len(points),
    "degenerateFaces": sum(area([points[i] for i in t]).length < 1e-7 for t in index),
    "bounds": [[round(f(c[i] for face in faces for c in face[0]), 5) for i in range(3)] for f in (min, max)]}}

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
