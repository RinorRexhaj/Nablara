"""A camera drone of our own design, and one of its propellers.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_drone.py -- OUT.glb

Made of nothing but this script. It stands on four legs under its motors, looks forward along x, and its right is z. The middle of the file
is the drone's own middle, which the physics uses, and its feet are the lowest points. The page draws the propeller four times, twice in a mirror.

Each corner's texture coordinate says which piece it belongs to, and how much of the light around it sees. So it is darker between things.

Everything here is in centimetres, y up. The file is in metres.
"""
import bpy, json, math, os, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["shell", "belly", "seam", "arm", "motor", "metal", "rubber", "glass", "front", "rear", "blade", "tip"]
# These numbers are in the page's code as well (packages/sim/src/solvers/drone.ts), and a test compares them.
ARM, BLADE, FEET = 14.0, 11.8, 8.5
AXLE = 3.0  # how high the propellers turn

V = lambda *at: Vector(at)
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
parts = {"body": [], "prop": []}  # faces: corners, piece, skin, how alike faces lean that look round together
solids = []


def area(face):
    total = V(0, 0, 0)
    for i in range(1, len(face) - 1):
        total += (face[i] - face[0]).cross(face[i + 1] - face[0])
    return total / 2


def loft(loops, piece, part="body", limit=0.6):
    """A closed skin through loops of points. `piece` is a name, or says it for a place along (row) and round (corner)."""
    n = len(loops[0])
    name = piece if callable(piece) else lambda row, corner: piece
    faces = [([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], name(row, i)) for row, (a, b) in enumerate(zip(loops, loops[1:])) for i in range(n)]
    faces += [(list(reversed(loops[0])), name(0, None)), (list(loops[-1]), name(len(loops) - 2, None))]
    volume = sum(f[0].dot(f[i].cross(f[i + 1])) for f, _ in faces for i in range(1, len(f) - 1))
    skin = len(solids)
    solids.append((part, [f for f, _ in faces]))
    for face, piece_ in faces:
        face = face if volume > 0 else list(reversed(face))
        corners = [c for k, c in enumerate(face) if (c - face[k - 1]).length > 1e-5]
        if len(corners) > 2 and area(corners).length > 1e-7:
            parts[part].append((corners, piece_, skin, limit))


def oval(middle, u, w, n, e=2.0):
    """A loop round `middle`. With a higher `e` it is a rounded box."""
    out = []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        r = (abs(c) ** e + abs(s) ** e) ** (-1 / e)
        out.append(middle + u * (c * r) + w * (s * r))
    return out


def sides(way):
    way = way.normalized()
    u = X if abs(way.y) > 0.99 else way.cross(Y).normalized()
    return u, way.cross(u)


def turned(at, way, rows, n=20, part="body", limit=0.6):
    """A round thing: (how far along, how thick, of which piece from here on)."""
    u, w = sides(way)
    way = way.normalized()
    loft([oval(at + way * a, u * r, w * r, n) for a, r, _ in rows], lambda row, corner: rows[row][2], part, limit)


def pebble(at, size, piece, e=3.2, n=20, ends=(0.0, 0.62, 0.9, 1.0)):
    """A box with round edges and corners, `size` long, high and wide."""
    a, b, c = (v / 2 for v in size)
    rows = [(-1, ends[1]), (-0.93, ends[2]), (-0.78, ends[3]), (0.78, ends[3]), (0.93, ends[2]), (1, ends[1])]
    loft([oval(at + X * (a * x), Y * (b * r), Z * (c * r), n, e) for x, r in rows], piece, limit=0.5)


# ---------- the hull: pale above, dark below, and a seam between them
ROUND = 32
rows = [  # along, half width, top, bottom
    (-10.4, 1.7, 1.5, -0.3), (-10.2, 2.5, 2.0, -0.9), (-9.6, 3.2, 2.45, -1.5), (-8.2, 3.85, 2.95, -2.1), (-6.0, 4.3, 3.3, -2.5), (-3.0, 4.6, 3.5, -2.7),
    (0.0, 4.65, 3.5, -2.7), (3.0, 4.45, 3.3, -2.6), (5.6, 4.05, 2.85, -2.3), (7.6, 3.5, 2.25, -1.8), (9.0, 2.85, 1.65, -1.2), (9.8, 2.2, 1.15, -0.7), (10.1, 1.5, 0.8, -0.3)]
SEAM = 0.35  # how high it runs


def section(x, half, top, low):
    loop = []
    for i in range(ROUND):
        a = 2 * math.pi * (i + 0.5) / ROUND
        c, s = math.cos(a), math.sin(a)
        r = (abs(c) ** 2.5 + abs(s) ** 2.5) ** (-1 / 2.5)
        loop.append(V(x, SEAM + s * r * ((top - SEAM) if s > 0 else (SEAM - low)), c * r * half))
    return loop


def hull(row, corner):
    if corner is None:
        return "belly"
    a = 360 * (corner + 1) / ROUND
    return "shell" if a < 180 else "belly"


loft([section(*row) for row in rows], hull, limit=0.4)
# The seam is a thin dark band that stands out by less than a millimetre, and closes the shell all round.
band = [section(x, half + 0.05, SEAM + 0.16, SEAM - 0.16) for x, half, _, _ in rows]
loft(band, "seam", limit=0.3)
# The battery on its back, with a grip and four small lamps.
loft([oval(V(x, 2.75, 0), Y * h, Z * w, 24, 3.4) for x, h, w in ((-9.3, 0.35, 1.9), (-9.1, 0.65, 2.3), (-8.5, 0.95, 2.55), (-2.4, 1.38, 2.75), (-1.8, 1.2, 2.55), (-1.6, 0.9, 2.2))], "arm", limit=0.5)
for k in range(4):
    turned(V(-4.4 + 0.75 * k, 4.0, 0), Y, [(0, 0.17, "front"), (0.13, 0.17, "front")], 8)
for z in (-1, 1):  # vents beside it
    for k in range(4):
        pebble(V(1.0 + 0.95 * k, 2.86 - 0.06 * k, z * 2.75), (0.42, 0.5, 1.5), "seam", n=8)
# Two eyes in front, with which it sees what is ahead.
for z in (-1.35, 1.35):
    turned(V(9.0, 0.85, z), V(1, 0.12, 0), [(0, 0.62, "seam"), (0.68, 0.62, "seam"), (0.74, 0.5, "glass"), (0.77, 0.3, "glass")], 16)
    turned(V(-9.6, 0.6, z), V(-1, 0.1, 0), [(0, 0.5, "seam"), (0.86, 0.5, "seam"), (0.92, 0.4, "glass")], 12)

# ---------- arms, motors, lamps and legs
for x in (-1, 1):
    for z in (-1, 1):
        root, end = V(x * 4.6, 0.9, z * 2.6), V(x * ARM, 0.75, z * ARM)
        way = (end - root).normalized()
        across = way.cross(Y).normalized()
        loops = []
        for share, wide, high in ((0, 1.75, 1.15), (0.12, 1.5, 1.05), (0.3, 1.15, 0.85), (0.6, 0.95, 0.72), (0.86, 0.95, 0.72), (1.0, 1.1, 0.72)):
            bow = 0.55 * math.sin(math.pi * share)
            loops.append(oval(root.lerp(end, share) + Y * bow, across * wide, Y * high, 14, 2.6))
        loft(loops, lambda row, corner: "arm" if row else "belly", limit=0.5)
        # The motor: a pod with a lamp under it, a bell that turns, and its axle.
        turned(V(x * ARM, -0.55, z * ARM), Y, [(0, 0.9, "front" if x > 0 else "rear"), (0.12, 1.15, "front" if x > 0 else "rear"), (0.42, 1.32, "arm"), (0.6, 1.5, "arm"), (1.75, 1.55, "seam"),
                                             (1.85, 1.38, "metal"), (1.95, 1.48, "motor"), (2.65, 1.48, "motor"), (2.85, 1.2, "motor"), (2.9, 0.4, "metal"), (3.25, 0.4, "metal")], 24, limit=0.7)
        # A leg like a blade, that leans in a little, with a rubber foot.
        top, foot = V(x * (ARM - 1.0), 0.3, z * (ARM - 1.0)), V(x * (ARM - 2.4), -FEET, z * (ARM - 2.4))
        loops = []
        for share, long, thin in ((0, 1.15, 0.5), (0.25, 0.85, 0.36), (0.6, 0.62, 0.3), (0.9, 0.55, 0.3), (0.905, 0.68, 0.42), (0.985, 0.68, 0.42), (1.0, 0.5, 0.28)):
            loops.append(oval(top.lerp(foot, share), way * long, across * thin, 12, 2.4))
        loft(loops, lambda row, corner: "rubber" if row >= 3 else "arm", limit=0.5)

# ---------- the camera, held by a bent arm that keeps it level
hang = V(7.0, 0, 0)
turned(hang + V(0, -1.2, 0), -Y, [(0, 1.5, "seam"), (0.9, 1.5, "motor"), (1.15, 1.3, "motor"), (1.6, 1.15, "motor"), (1.8, 0.8, "motor")], 20)
bend = [hang + V(-0.2, -2.7, 0), hang + V(-0.9, -3.1, -0.9), hang + V(-1.0, -3.7, -1.9), hang + V(-0.6, -4.3, -2.35), hang + V(0.2, -4.5, -2.4)]
loft([oval(p, ((b - a).normalized().cross(Y)).normalized() * 0.42, Y * 0.42, 10, 2.6) for p, a, b in zip(bend, [bend[0]] + bend, bend[1:] + [bend[-1]])], "motor", limit=0.4)
turned(hang + V(0.2, -4.5, -2.75), Z, [(0, 0.75, "motor"), (0.15, 0.95, "motor"), (0.7, 0.95, "motor"), (0.75, 0.7, "metal"), (1.3, 0.7, "metal")], 18)
pebble(hang + V(0.35, -4.45, 0), (3.0, 2.7, 3.3), "shell", n=24)
turned(hang + V(1.6, -4.45, 0.1), X, [(0, 1.12, "motor"), (0.75, 1.12, "metal"), (0.85, 1.05, "motor"), (0.86, 0.85, "glass"), (0.92, 0.55, "glass"), (0.95, 0.2, "glass")], 24)

# ---------- a propeller that goes round with the clock, seen from above. It has two blades, and turns about the middle of its part.
turned(V(0, -0.35, 0), Y, [(0, 0.95, "tip"), (0.55, 0.95, "tip"), (0.75, 0.75, "tip"), (0.95, 0.35, "tip")], 18, "prop")
for side in (1, -1):
    loops = []
    for r, chord, lean, thick in ((0.5, 1.3, 26, 0.3), (1.4, 1.7, 27, 0.26), (2.8, 2.45, 24, 0.22), (4.8, 2.5, 18, 0.17), (7.2, 2.1, 13.5, 0.13), (9.4, 1.65, 10.5, 0.1), (11.0, 1.15, 9, 0.08), (11.6, 0.7, 8.5, 0.06), (BLADE, 0.28, 8.5, 0.04)):
        t = math.radians(lean)
        # The front edge is the higher one, so it pushes the air down. It lies towards z on the blade along x.
        ahead = V(0, math.sin(t), math.cos(t))
        up = V(0, math.cos(t), -math.sin(t))
        middle = V(r, 0.1 + 0.02 * r, -0.12 * chord - 0.004 * r * r)
        loop = []
        for i in range(12):
            a = 2 * math.pi * i / 12
            c, s = math.cos(a), math.sin(a)
            loop.append(middle + ahead * (chord / 2 * c) + up * (thick * s * (0.75 + 0.35 * c) + 0.05 * chord * (1 - c * c)))
        loops.append([V(side * p.x, p.y, side * p.z) for p in loop])
    loft(loops, lambda row, corner: "tip" if row >= 6 else "blade", "prop", 0.35)

# ---------- how much light each corner sees
FAR = 9.0
rnd = random.Random(4)
ball = [V(rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)).normalized() for _ in range(220)]
trees = {}
for part in parts:
    points, index = [], []
    for owner, faces in solids:
        if owner == part:
            for face in faces:
                index.append(tuple(range(len(points), len(points) + len(face))))
                points += face
    trees[part] = BVHTree.FromPolygons(points, index)
seen = {}


def light(part, at, normal):
    key = (part, *(round(v, 2) for v in (*at, *normal)))
    if key not in seen:
        start, open_, whole = at + normal * 0.06, 0.0, 0.0
        for way in ball:
            weight = way.dot(normal)
            if weight > 0.02:
                whole += weight
                far = trees[part].ray_cast(start, way, FAR)[3]
                open_ += weight * (1 if far is None else (far / FAR) ** 0.7)
        seen[key] = open_ / whole
    return seen[key]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
look = bpy.data.materials.new("mat_drone")
look.use_nodes = True
report = {}
for name, faces in parts.items():
    ways, near = [area(f[0]) for f in faces], {}
    spot = lambda c, skin: (skin, round(c.x, 4), round(c.y, 4), round(c.z, 4))
    for way, (face, _, skin, _) in zip(ways, faces):
        for c in face:
            near.setdefault(spot(c, skin), []).append(way)
    points, index, normals, uvs, known = [], [], [], [], {}
    for way, (face, piece, skin, limit) in zip(ways, faces):
        own, ids = way.normalized(), []
        middle = sum(face, V(0, 0, 0)) / len(face)
        for c in face:
            total = sum((n for n in near[spot(c, skin)] if n.length > 1e-9 and n.normalized().dot(own) > limit), V(0, 0, 0))
            n = total.normalized() if total.length > 1e-9 else own
            same = (skin, piece, *(round(v, 3) for v in (*c, *n)))
            if same not in known:
                known[same] = len(points)
                points.append(V(c.x, -c.z, c.y) / 100)
                normals.append(V(n.x, -n.z, n.y))
                uvs.append(((PIECES.index(piece) + 0.5) / 32, 0.95 - 0.9 * light(name, c + (middle - c) * 0.12, n)))  # the file counts from the other end
            ids.append(known[same])
        # A corner that is hidden in another shape stays: all shapes are closed, and there are few faces.
        index += [(ids[0], ids[k], ids[k + 1]) for k in range(1, len(ids) - 1) if len({ids[0], ids[k], ids[k + 1]}) == 3]
    index = [t for t in index if area([V(*points[i]) * 100 for i in t]).length > 1e-6]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], index)
    layer = mesh.uv_layers.new(name="piece")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(normals)
    mesh.materials.append(look)
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))
    thin = sum(area([V(*points[i]) * 100 for i in t]).length < 1e-7 for t in index)
    report[name] = {"tris": len(index), "points": len(points), "degenerateFaces": thin,
                    "bounds": [[round(f(c[i] for f_ in faces for c in f_[0]) / 100, 5) for i in range(3)] for f in (min, max)]}

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
