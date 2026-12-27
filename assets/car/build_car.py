"""An electric car of our own design, in parts that a page can put together, turn and put away.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_car.py -- OUT.glb

Made of nothing but this script. Most parts are one half of the car, and the page mirrors them. There is one seat, one corner that
holds a wheel, and a fifth of one wheel, and the page places them. So the file stays small.

Each corner's texture coordinate says which piece it belongs to, and how much sky it sees. That is worked out here for the whole car
on the road, so it is darker under the seats, between the battery's modules and in the wheel arches.

Everything here is in metres: x to the front, y up and z to the side, with the middle of the car at 0, 0, as in the GLB.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["seat", "seam", "battery", "module", "frame", "bright", "disc", "dash", "caliper"]

# These numbers are in the page's code as well (car.ts), because things that it draws itself stand there.
AXLE, TRACK, R = 1.35, 0.785, 0.345
RAIL_Y, RAIL_Z = 0.24, 0.4
SPRING_Y, SPRING_Z = 0.8, 0.5
MOTOR_X = -AXLE + 0.27

V = lambda *at: Vector(at)
DOWN = (0, -1, 0)
parts = {}  # name -> [(corners, piece, which skin)]
skins = 0


def add(part, piece, *shapes, limit=-2):
    """
    Each shape is a list of faces, and a face is a list of corners. Faces that meet look round together. With a `limit`, only those
    that lean alike do: 1 is exactly alike, and 0 is a right angle.
    """
    global skins
    for faces in shapes:
        skins += 1
        for corners in faces:
            here = []
            for c in corners:
                if not here or (c - here[-1]).length > 1e-6:
                    here.append(c)
            if (here[0] - here[-1]).length < 1e-6:
                here.pop()
            if len(here) > 2:
                parts.setdefault(part, []).append((here, piece, (skins, limit)))


# ---------- shapes
def moved(faces, x=0, y=0, z=0, turn=0, lean=0):
    """Turned about z, then about x, then moved."""
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(lean, 4, "X") @ Matrix.Rotation(turn, 4, "Z")
    return [[m @ c for c in face] for face in faces]


def block(wide, high, deep, edge=0.003, rounds=1, without=()):
    """A box with its middle at 0, and cut edges that look round. Leaves out the sides `without`, which nobody sees."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((wide, high, deep, 1)))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=edge, segments=rounds, profile=0.5, affect="EDGES")
    hidden = [Vector(way) for way in without]
    faces = [[v.co.copy() for v in f.verts] for f in bm.faces if all(f.normal.dot(way) < 0.5 for way in hidden)]
    bm.free()
    return faces


def loft(loops, ends=True, closed=True):
    """A skin over outlines of the same number of points, one after another."""
    faces = []
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            faces.append([a[i], a[j], b[j], b[i]])
    if ends:
        faces += [list(reversed(loops[0])), list(loops[-1])]
    return outward(faces) if ends else faces


def outward(faces):
    """Turns a closed skin so that it faces out."""
    volume = sum(f[0].dot(f[i].cross(f[i + 1])) for f in faces for i in range(1, len(f) - 1))
    return faces if volume > 0 else [list(reversed(f)) for f in faces]


def ring(middle, u, w, n):
    return [middle + u * math.cos(2 * math.pi * i / n) + w * math.sin(2 * math.pi * i / n) for i in range(n)]


def bar(a, b, r, n=6, step=0.3, ends=False):
    """A round bar. Long ones have cuts in between, or the shade on them could not change on the way."""
    way = b - a
    u = way.orthogonal().normalized() * r
    w = way.normalized().cross(u)
    cuts = max(1, round(way.length / step))
    loops = [ring(a + way * k / cuts, u, w, n) for k in range(cuts + 1)]
    faces = loft(loops, ends=True)
    return faces if ends else faces[:-2]


def bent(points, r, n=6):
    """A bar through several points, bent without a gap."""
    loops = []
    for i, p in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        u = (V(0, 0, 1) - way * way.z).normalized()
        loops.append(ring(p, u * r, way.cross(u) * r, n))
    return loft(loops, ends=True)[:-2]


def lathe(rows, n, at=V(0, 0, 0), ends=False):
    """Rings around the axle: (how far out, where along the axle)."""
    loops = [ring(at + V(0, 0, z), V(r, 0, 0), V(0, r, 0), n) for r, z in rows]
    faces = loft(loops, ends=True)
    return faces if ends else faces[:-2]


# ---------- the floor: the battery, and the frame that holds the springs, the motor and the battery
add("floor", "battery",
    moved(block(2.0, 0.09, 0.65, without=[(0, 0, -1)]), 0.02, 0.225, 0.325),
    # Its rim.
    moved(block(2.04, 0.05, 0.035, 0.006, without=[DOWN]), 0.02, 0.295, 0.642),
    moved(block(0.035, 0.05, 0.64, 0.006, without=[DOWN, (0, 0, -1), (0, 0, 1)]), 1.022, 0.295, 0.32),
    moved(block(0.035, 0.05, 0.64, 0.006, without=[DOWN, (0, 0, -1), (0, 0, 1)]), -0.982, 0.295, 0.32))
for i in range(7):
    add("floor", "module", moved(block(0.245, 0.055, 0.56, 0.01, without=[DOWN]), -0.8 + i * 0.27, 0.302, 0.315))
    for k in (-1, 1):  # two ribs on each
        add("floor", "module", moved(block(0.02, 0.012, 0.5, 0.004, without=[DOWN]), -0.8 + i * 0.27 + 0.06 * k, 0.333, 0.315))
top, back = V(AXLE, SPRING_Y, SPRING_Z), V(-AXLE, SPRING_Y, SPRING_Z)
add("floor", "frame",
    bar(V(0.98, RAIL_Y, RAIL_Z), V(1.98, RAIL_Y, RAIL_Z), 0.024, 8),
    bar(V(-0.94, RAIL_Y, RAIL_Z), V(-1.8, RAIL_Y, RAIL_Z), 0.024, 8),
    # Bows over the wheels. In front of the motor there is none, or it would hide the motor from close by.
    bent([V(1.08, RAIL_Y, RAIL_Z), V(1.12, 0.62, 0.48), V(1.18, 0.7, 0.487), top], 0.018),
    bent([V(1.62, RAIL_Y, RAIL_Z), V(1.57, 0.62, 0.48), V(1.52, 0.7, 0.487), top], 0.018),
    bent([V(-1.72, RAIL_Y, RAIL_Z), V(-1.62, 0.62, 0.48), V(-1.56, 0.7, 0.487), back], 0.018),
    # The steering: half the rack, and a rod to the front wheel.
    bar(V(1.22, 0.36, 0), V(1.22, 0.36, 0.32), 0.022, 8),
    bar(V(1.22, 0.36, 0.3), V(1.27, 0.345, TRACK - 0.145), 0.011),
    bar(V(1.27, 0.345, TRACK - 0.145), V(AXLE, 0.345, TRACK - 0.145), 0.014),
    bar(V(1.22, 0.36, 0.2), V(1.16, RAIL_Y, 0.2), 0.014),
    bar(V(MOTOR_X, RAIL_Y - 0.008, 0), V(MOTOR_X, RAIL_Y - 0.008, RAIL_Z), 0.018),  # the motor lies on it
    *[bar(V(x, RAIL_Y, 0), V(x, RAIL_Y, RAIL_Z), 0.02) for x in (1.16, 1.54, 1.98, -1.55, -1.8)],
    *[bar(V(x, SPRING_Y, 0), V(x, SPRING_Y, SPRING_Z), 0.018) for x in (AXLE, -AXLE)])

# ---------- a front seat, half of it, with the middle of its cushion at 0
def soft(rows, half):
    """Half a cushion over rows: (where it is, which way is out, how thick, how wide, how high its sides rise)."""
    loops = []
    for at, out, thick, wide, side in rows:
        loops.append([at + out * d + V(0, 0, z) for d, z in (
            (thick / 2, 0), (thick / 2, 0.42 * wide), (thick / 2 + 0.35 * side, 0.6 * wide), (thick / 2 + side, 0.8 * wide),
            (thick / 2 + 0.75 * side, 0.95 * wide), (thick / 4, wide), (-thick / 3, 0.96 * wide), (-thick / 2, 0.78 * wide), (-thick / 2, 0))])
    faces = loft(loops, ends=False, closed=False)
    for loop, flip in ((loops[0], True), (loops[-1], False)):
        # Fans to the middle, which is slightly farther out, so that the ends are round too.
        faces += [[loop[i], loop[i + 1], loop[-1 - i - 1], loop[-1 - i]] if not flip else [loop[-1 - i], loop[-1 - i - 1], loop[i + 1], loop[i]]
                  for i in range(len(loop) // 2)]
    middle = sum((sum(l, V(0, 0, 0)) / len(l) for l in loops), V(0, 0, 0)) / len(loops)
    middle.z = 0
    lean = sum((f[1] - f[0]).cross(f[-1] - f[0]).dot(sum(f, V(0, 0, 0)) / len(f) - middle) for f in faces)
    return faces if lean > 0 else [list(reversed(f)) for f in faces]


def slope(x0, y0, turn):
    """Places along a cushion that leans by `turn`, and the way out of it."""
    along, out = V(math.cos(turn), math.sin(turn), 0), V(-math.sin(turn), math.cos(turn), 0)
    return lambda d: V(x0, y0, 0) + along * d, out


for part, x0, y0 in (("seat", 0, 0.46),):
    to, out = slope(x0, y0, 0.14)
    add(part, "seat", soft([(to(-0.27), out, 0.1, 0.2, 0.0), (to(-0.25), out, 0.14, 0.24, 0.015), (to(-0.05), out, 0.15, 0.255, 0.04),
                            (to(0.12), out, 0.15, 0.255, 0.035), (to(0.23), out, 0.14, 0.25, 0.015), (to(0.265), out, 0.09, 0.235, 0.0)], True))
    to, out = slope(-0.33, 0.78, math.pi / 2 + 0.32)
    out = -out
    add(part, "seat", soft([(to(-0.33), out, 0.1, 0.2, 0.0), (to(-0.3), out, 0.13, 0.225, 0.02), (to(-0.12), out, 0.14, 0.245, 0.05),
                            (to(0.08), out, 0.13, 0.245, 0.055), (to(0.2), out, 0.12, 0.225, 0.03), (to(0.29), out, 0.1, 0.17, 0.008),
                            (to(0.325), out, 0.055, 0.13, 0.0)], True))
    to, out = slope(-0.46, 1.18, math.pi / 2 + 0.26)
    out = -out
    add(part, "seat", soft([(to(-0.09), out, 0.05, 0.09, 0), (to(-0.065), out, 0.085, 0.125, 0), (to(0.04), out, 0.09, 0.13, 0),
                            (to(0.075), out, 0.06, 0.1, 0)], True))
    add(part, "bright", bar(V(-0.41, 1.02, 0.07), V(-0.45, 1.16, 0.07), 0.008))
    add(part, "seam", moved(block(0.5, 0.035, 0.03, 0.005), 0, 0.352, 0.17), moved(block(0.05, 0.08, 0.03, without=[DOWN, (0, 1, 0)]), 0.16, 0.39, 0.17),
        moved(block(0.05, 0.08, 0.03, without=[DOWN, (0, 1, 0)]), -0.17, 0.375, 0.17))

# ---------- the bench behind, and the dashboard: half of each
def cushion(at, turn, long, thick, z0, z1, edge):
    return moved(block(long, thick, z1 - z0, edge, 2), at[0], at[1], (z0 + z1) / 2, turn)


for z0, z1 in ((0.0, 0.1), (0.108, 0.6)):
    add("inside", "seat", cushion((-0.86, 0.72), 0.12, 0.48, 0.14 if z0 else 0.125, z0 - (0.05 if not z0 else 0), z1, 0.04),
        cushion((-1.17, 0.94), 0.42 + math.pi / 2, 0.48, 0.13 if z0 else 0.115, z0 - (0.05 if not z0 else 0), z1, 0.04))
add("inside", "seat", cushion((-1.318, 1.25), 0.36 + math.pi / 2, 0.15, 0.08, 0.24, 0.47, 0.03))
add("inside", "bright", *[bar(V(-1.25, 1.1, z), V(-1.31, 1.22, z), 0.008) for z in (0.3, 0.41)])
add("inside", "seam", bar(V(-0.64, 0.3, 0.54), V(-0.64, 0.68, 0.54), 0.018))  # the bench rests on it, and on the electronics
PROFILE = [(0.585, 0.835), (0.6, 0.885), (0.65, 0.915), (0.74, 0.93), (0.9, 0.935), (1.05, 0.925), (1.02, 0.83), (0.8, 0.775), (0.63, 0.79)]
rows = []
for z, back_, down in ((-0.0, 0, 0), (0.2, 0, 0), (0.45, -0.012, -0.004), (0.7, -0.03, -0.02), (0.8, -0.05, -0.05), (0.825, -0.08, -0.08)):
    rows.append([V(x + (0.03 - back_ if x < 0.7 else 0), y + (down if y > 0.85 else -down * 0.4), z) for x, y in PROFILE])
faces = loft(rows)
add("inside", "dash", faces[:-2] + faces[-1:], limit=0.3)
add("inside", "seam", moved(block(0.012, 0.022, 0.62, 0.003), 0.61, 0.862, 0.44, 0.35))  # the slot where the air comes out

# ---------- what holds one wheel, seen from the middle of the wheel: hub, brake, two arms to the rail, and a spring
low, high = RAIL_Y - R, SPRING_Y - R
rail, tower = RAIL_Z - TRACK, SPRING_Z - TRACK
foot, head = V(0, 0.07, -0.145), V(0, high, tower)
on = lambda share: foot + (head - foot) * share
add("corner", "disc", limit=0.7, *[lathe([(0.06, -0.062), (0.165, -0.062), (0.168, -0.0655), (0.168, -0.0735), (0.165, -0.077), (0.06, -0.077)], 24)])
add("corner", "frame", lathe([(0.045, -0.16), (0.05, -0.08), (0.075, -0.06), (0.075, -0.03), (0.03, -0.01)], 12, ends=True), limit=0.5)
add("corner", "frame",
    moved(block(0.06, 0.25, 0.05, 0.012), 0, -0.01, -0.145),
    bar(V(-0.12, 0.03, -0.1), V(0, 0.02, -0.15), 0.018),
    *[bar(V(x, low, rail), V(0, -0.105, -0.145), 0.017) for x in (-0.19, 0.19)],
    bar(foot, on(0.62), 0.026, 8),
    bar(on(0.96), head, 0.055, 10, ends=True))
# The brake grips the disc from both sides.
grip = []
for turn in (-0.5, -0.25, 0, 0.25, 0.5):
    c, s = math.cos(math.pi - 0.15 + turn), math.sin(math.pi - 0.15 + turn)
    grip.append([V(r * c, r * s, z) for r, z in ((0.105, -0.036), (0.18, -0.036), (0.186, -0.045), (0.186, -0.094), (0.18, -0.103), (0.105, -0.103))])
add("corner", "caliper", loft(grip), limit=0.5)
add("corner", "bright", bar(on(0.4), head, 0.013))
coil, n = [], 44
for i in range(n + 1):
    at, turn = on(0.4 + 0.56 * i / n), i / n * 5 * 2 * math.pi
    coil.append(V(0.043 * math.cos(turn), at.y, at.z + 0.043 * math.sin(turn)))
loops = []
for i, p in enumerate(coil):
    way = (coil[min(i + 1, n)] - coil[max(i - 1, 0)]).normalized()
    u = (head - foot).normalized()
    u = (u - way * way.dot(u)).normalized()
    loops.append(ring(p, u * 0.0075, way.cross(u) * 0.0075, 4))
add("corner", "bright", loft(loops)[:-2])

# ---------- how the corners lean, and how much sky each of them sees
MIRRORED = {"floor", "inside", "seat"}
# Where the page puts the parts, for the shade that they throw on each other.
PLACES = {"corner": [V(x, R, TRACK) for x in (AXLE, -AXLE)], "seat": [V(0, 0, 0.37), V(0, 0, -0.37)]}
flip = lambda face: [V(c.x, c.y, -c.z) for c in reversed(face)]
everything = [[V(-9, 0, -9), V(-9, 0, 9), V(9, 0, 9), V(9, 0, -9)]]
for name, faces in parts.items():
    skin = [f for f, _, _ in faces]
    if name in MIRRORED:
        skin = skin + [flip(f) for f in skin]
    for place in PLACES.get(name, [V(0, 0, 0)]):
        put = [[c + place for c in f] for f in skin]
        everything += put + ([flip(f) for f in put] if name == "corner" else [])
corners, polygons = [], []
for face in everything:
    polygons.append(range(len(corners), len(corners) + len(face)))
    corners += face
tree = BVHTree.FromPolygons(corners, [tuple(p) for p in polygons])
golden, RAYS, FAR = math.pi * (3 - math.sqrt(5)), 160, 0.55
ball = []
for i in range(RAYS):
    y = 1 - 2 * (i + 0.5) / RAYS
    ball.append(V(math.sqrt(1 - y * y) * math.cos(golden * i), y, math.sqrt(1 - y * y) * math.sin(golden * i)))
seen = {}


def sky(at, normal):
    key = tuple(round(v, 4) for v in (*at, *normal))
    if key not in seen:
        start, open_, whole = at + normal * 0.004, 0.0, 0.0
        for way in ball:
            weight = way.dot(normal)
            if weight <= 0.02:
                continue
            whole += weight
            far = tree.ray_cast(start, way, FAR)[3]
            open_ += weight * (1 if far is None else far / FAR)
        seen[key] = open_ / whole
    return seen[key]


def area(face):
    total = V(0, 0, 0)
    for i in range(1, len(face) - 1):
        total += (face[i] - face[0]).cross(face[i + 1] - face[0])
    return total / 2


root = bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
look = bpy.data.materials.new("mat_car")
look.use_nodes = True
report = {}
for name, faces in parts.items():
    # Large faces decide how a corner leans, so flat things stay flat and only their edges look round.
    leans, near = [area(f) for f, _, _ in faces], {}
    key = lambda c, skin: (skin, round(c.x, 5), round(c.y, 5), round(c.z, 5))
    for lean, (face, _, skin) in zip(leans, faces):
        for c in face:
            near.setdefault(key(c, skin), []).append(lean)
    place = PLACES.get(name, [V(0, 0, 0)])[0]
    points, index, normals, uvs, known = [], [], [], [], {}
    for lean, (face, piece, skin) in zip(leans, faces):
        own = lean.normalized()
        around = []
        for c in face:
            total = sum((n for n in near[key(c, skin)] if n.length > 1e-12 and n.normalized().dot(own) > skin[1]), V(0, 0, 0))
            if name in MIRRORED and abs(c.z) < 1e-5 and abs(own.z) < 0.7:
                total.z = 0  # both halves lean alike where they meet
            around.append(total.normalized() if total.length > 1e-12 else own)
        ids = []
        for c, n in zip(face, around):
            # Corners that are alike in everything are one point, so the file stays small.
            same = (piece, *(round(v, 4) for v in (*c, *n)))
            if same not in known:
                known[same] = len(points)
                points.append(V(c.x, -c.z, c.y))
                normals.append(V(n.x, -n.z, n.y))
                uvs.append(((PIECES.index(piece) + 0.5) / 16, 0.05 + 0.9 * sky(c + place, n)))
            ids.append(known[same])
        index += [(ids[0], ids[k], ids[k + 1]) for k in range(1, len(ids) - 1) if len({ids[0], ids[k], ids[k + 1]}) == 3]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], index)
    layer = mesh.uv_layers.new(name="piece")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(normals)
    mesh.materials.append(look)
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))
    thin = sum(area([V(*points[i]) for i in t]).length < 1e-9 for t in index)
    report[name] = {"tris": len(index), "points": len(points), "degenerateFaces": thin,
                    "bounds": [[round(f(c[i] for face, _, _ in faces for c in face), 4) for i in range(3)] for f in (min, max)]}

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
