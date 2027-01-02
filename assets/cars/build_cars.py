"""Two parked cars of our own design, a small one with a hatch and a longer one with a boot. No make, no signs, no numbers.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_cars.py -- OUT.glb

Made of nothing but this script. Their noses point along x, and they stand on y = 0. One sees them only from outside, so the glass is
closed and dark. Both sides of a car are the same, so the file holds the half toward +z and the page mirrors it. What reaches across the
middle is whole.

Each corner's texture coordinate says which piece it belongs to (`PIECES`), and how much of the sky it sees.
Everything here is in metres, y up.
"""
import bpy, json, math, os, sys
from mathutils import Vector

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["skin", "trim", "dark", "glass", "rim", "lamp", "tail"]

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


def along(points, x):
    """A smooth line through points."""
    for k in range(len(points) - 1):
        (a, p), (b, q) = points[k], points[k + 1]
        if x <= b:
            before = points[max(0, k - 1)]
            after = points[min(len(points) - 1, k + 2)]
            t = (x - a) / (b - a)
            m0 = (q - before[1]) / max(1e-6, b - before[0]) * (b - a)
            m1 = (after[1] - p) / max(1e-6, after[0] - a) * (b - a)
            # Never beyond the points themselves.
            lo, hi = min(p, q), max(p, q)
            y = (2 * t**3 - 3 * t * t + 1) * p + (t**3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t**3) * q + (t**3 - t * t) * m1
            return min(hi, max(lo, y))
    return points[-1][1]


ARCH, WHEEL = 0.365, 0.315
ARC = (30, 60, 90)


def car(roof, wheels, belt, screens, sides, doors):
    """`roof` is its outline from the side, `screens` are where the glass in front and behind begins and ends, `sides` the side
    windows, and `doors` the lines between the doors."""
    global skins
    tail, nose = roof[0][0], roof[-1][0]
    levels = [0.36, 0.56, 0.74, belt, 1.33]

    def under(x):
        return max([0.2 + 0.1 * max(0, (abs(x) - 1.7) / 0.5)] + [WHEEL + math.sqrt(max(0, ARCH**2 - (x - w) ** 2)) for w in wheels if abs(x - w) < ARCH])

    def half(x, y):
        """Half the width: widest at the doors, leaning in to the roof, and narrower at both ends."""
        side = 0.875 - 0.07 * max(0, (0.56 - y) / 0.36) ** 2 - 0.018 * max(0, (y - 0.56) / (belt - 0.56))
        side -= 0.25 * max(0, (y - belt) / (1.46 - belt)) ** 1.15
        return side - 0.2 * max(0, (x - nose + 0.75) / 0.75) ** 2.4 - 0.13 * max(0, (tail + 0.6 - x) / 0.6) ** 2.4

    def ring(x):
        top, low = along(roof, x), under(x)
        r = 0.1 if top > belt + 0.2 else 0.055
        shoulder = max(low + 0.02, top - r)
        side = [low] + [min(shoulder, max(low, y)) for y in levels] + [shoulder]
        w = half(x, shoulder)
        edge = [(half(x, y), y) for y in side] + [(w - r * (1 - math.cos(math.radians(a))), shoulder + r * math.sin(math.radians(a))) for a in ARC]
        edge.append(((w - r) * 0.55, top + 0.018))
        return [V(x, y, z) for z, y in edge] + [V(x, top + 0.025, 0)] + [V(x, y, -z) for z, y in reversed(edge)]

    cuts = {x for x, _ in roof} | {x for pair in (*screens, *sides) for x in pair}
    cuts |= {round(w + ARCH * math.cos(math.pi * k / 8), 3) for w in wheels for k in range(9)}
    cuts = sorted(cuts)
    cuts = [x for k, x in enumerate(cuts) if k == 0 or x - cuts[k - 1] > 0.012]
    edge = len(levels) + 1 + len(ARC) + 1

    def piece(row, corner):
        if corner is None:
            return "skin"
        middle = (cuts[row] + cuts[row + 1]) / 2
        cell = corner if corner <= edge else 2 * edge + 1 - corner
        if cell < 0:
            return "dark"
        if cell == 0:
            return "trim"
        if cell in (4, 5) and any(a < middle < b for a, b in sides):
            return "glass" if cell == 4 or along(roof, middle) < 1.4 else "skin"
        if cell >= edge - 1 and any(a < middle < b for a, b in screens):
            return "glass"
        return "skin"

    loft([ring(x) for x in cuts], piece, 0.72)

    def patch(x0, x1, y0, y1, side, name, lift=0.006):
        global skins
        skins += 1
        face = [V(x, y, side * (half(x, y) + lift)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        faces.append((face if side > 0 else face[::-1], name, skins, 0.9))

    for side in (-1, 1):
        for x in doors:
            for y0, y1 in ((0.3, 0.56), (0.56, 0.74), (0.74, belt)):
                patch(x - 0.008, x + 0.008, y0, y1, side, "trim")
        for x in doors[:-1]:
            patch(x + 0.05, x + 0.2, belt - 0.1, belt - 0.065, side, "trim", 0.022)
        patch(wheels[0] + ARCH + 0.05, wheels[1] - ARCH - 0.05, 0.3, 0.36, side, "trim")
        # A mirror on a short arm.
        mx = screens[-1][0] + 0.17
        loft([oval(V(x, belt + 0.09, side * 0.99), Z * w, Y * h, 10, 2.8) for x, w, h in ((mx - 0.03, 0.08, 0.055), (mx + 0.02, 0.1, 0.07), (mx + 0.09, 0.06, 0.045))], "skin")
        # Lamps that go round the corners.
        y = along(roof, nose - 0.16) - 0.125
        loft([oval(V(nose + dx, y - 0.04 * (dx + 0.3), side * z), Z * w, Y * h, 12, 2.4) for dx, z, w, h in
              ((-0.36, 0.74, 0.1, 0.03), (-0.2, 0.665, 0.17, 0.066), (-0.07, 0.565, 0.18, 0.066), (-0.012, 0.54, 0.16, 0.052))], "lamp")
        y = along(roof, tail + 0.1) - 0.17
        loft([oval(V(tail + dx, y, side * z), Z * w, Y * h, 10, 2.8) for dx, z, w, h in
              ((0.26, 0.755, 0.05, 0.05), (0.12, 0.7, 0.115, 0.085), (0.012, 0.64, 0.12, 0.08), (-0.012, 0.63, 0.1, 0.06))], "tail")
        for w in wheels:
            rings = [(0.63, 0.25), (0.65, 0.305), (0.83, 0.315), (0.858, 0.29), (0.852, 0.215), (0.82, 0.2), (0.838, 0.06)]
            loft([oval(V(w, WHEEL, side * z), X * r, Y * r, 20) for z, r in rings],
                 lambda row, corner: "dark" if row < 4 else "rim" if row == 5 and corner is not None and corner % 4 < 2 else "trim", 0.6)
    # Bumpers, and the opening for the air.
    def bar(x, y, h, deep, name, w):
        loft([oval(V(x + dx, y, 0), Z * (w - taken), Y * (h - taken), 16, 5.0) for dx, taken in ((0, 0), (deep * 0.7, 0), (deep, 0.02))], name, 0.8)
    bar(nose - 0.1, 0.34, 0.085, 0.13, "trim", 0.6)
    bar(nose - 0.08, 0.5, 0.045, 0.1, "dark", 0.42)
    bar(tail + 0.1, 0.36, 0.1, -0.13, "trim", 0.64)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
look = bpy.data.materials.new("mat_cars")
look.use_nodes = True
report = {}


def finish(name):
    """Turns what has been drawn so far into one part of the file."""
    global skins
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
    # Here y is across the car, toward -z of the file.
    index = [t for t in index if area([points[i] for i in t]).length > 1e-6 and min(points[i].y for i in t) < -1e-4]
    kept = {old: new for new, old in enumerate(sorted({i for t in index for i in t}))}
    index = [tuple(kept[i] for i in t) for t in index]
    points, normals, uvs = ([of[i] for i in kept] for of in (points, normals, uvs))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], index)
    layer = mesh.uv_layers.new(name="piece")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(normals)
    mesh.materials.append(look)
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))
    report[name] = {
        "tris": len(index), "points": len(points),
        "degenerateFaces": sum(area([points[i] for i in t]).length < 1e-7 for t in index),
        "bounds": [[round(f(c[i] for c in map(lambda p: (p.x, p.z, -p.y), points)), 5) for i in range(3)] for f in (min, max)]}
    faces.clear()


car([(-1.96, 0.5), (-1.93, 0.9), (-1.86, 1.02), (-1.5, 1.38), (-1.0, 1.475), (-0.2, 1.49), (0.3, 1.42), (1.08, 0.99), (1.5, 0.92), (1.82, 0.8), (1.95, 0.66), (1.99, 0.48)],
    (-1.24, 1.27), 0.93, [(-1.8, -1.5), (0.36, 1.06)], [(-1.42, -1.12), (-1.06, -0.3), (-0.22, 0.86)], (-1.0, -0.26, 0.72))
finish("hatch")
car([(-2.24, 0.5), (-2.21, 0.9), (-2.12, 1.0), (-1.62, 1.035), (-0.98, 1.36), (-0.45, 1.455), (0.1, 1.455), (0.5, 1.37), (1.22, 0.98), (1.7, 0.9), (2.08, 0.77), (2.22, 0.63), (2.26, 0.47)],
    (-1.37, 1.42), 0.93, [(-1.58, -1.0), (0.52, 1.2)], [(-1.2, -0.98), (-0.92, -0.16), (-0.08, 1.0)], (-0.94, -0.12, 0.86))
finish("saloon")

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
