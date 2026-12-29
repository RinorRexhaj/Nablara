"""A space station of our own design: one piece that holds together, a frame that tips over, and the wheel that spins in it.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_station.py -- OUT.glb [light]

Made of nothing but this script. Its size and the order of its parts are those of the real one: a beam with solar wings along x, and
rooms along z. The four wheels stand in the middle of the beam, in a housing that is cut open, and both are drawn far too large.

With `light` it makes the station for `orbit`, which is seen from further away: whole, without the housing and its wheels, with a plain
beam in the middle, rounder things made of fewer sides, and no small parts.

Each corner's texture coordinate says which piece it belongs to, and how much of space it sees. So it is darker between things.

Everything here is in metres: x along the beam, y away from Earth and z to the front, as in the GLB.
"""
import bpy, json, math, os, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT, *kind = sys.argv[sys.argv.index("--") + 1:]
OUT, LIGHT = os.path.abspath(OUT), kind == ["light"]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["shell", "cloth", "seam", "metal", "dark", "window", "cell", "cell2", "strip", "cooler", "floor", "cut", "frame", "rim", "spoke", "back", "wall"]

# These numbers are in the page's code as well (wheels.ts), because it draws the wheels there.
HIGH, APART, WHEEL, RING, FLOOR, DEEP = 5.0, 12.4, 3.8, 4.4, -2.8, 6.0
HALF = 2 * APART + 2
PLACES = [k * APART for k in (-1.5, -0.5, 0.5, 1.5)]
END = 55.0  # the beam
ROOMS = -6.6  # how high the rooms lie
if LIGHT:  # there is no housing between the rooms and the beam
    FLOOR, DEEP, ROOMS = -1.0, 1.5, -4.6

V = lambda *at: Vector(at)
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
parts = {name: [] for name in ("body", "cells", "beam", "wing", "wingcells", "ring", "wheel")}  # faces: corners, piece, skin, how alike faces lean that look round together
# The page turns the half of the beam round for the other half, and places the wing eight times. So the file has each only once.
WING = V(34.4, 0, 0)
MOVED = {"wing": WING, "wingcells": WING}
into = "body"  # the part that belongs to the station, or None for a copy
solids = []  # every closed shape of the station that stands still, to check that they hold together


def add(part, piece, *shapes, limit=0.6, ends=True):
    """Leaves out the two `ends` of a bar when they are hidden in what it joins."""
    limit = 0.4 if LIGHT and limit < 0.9 else limit  # with fewer sides, faces that look round lean further
    for shape in shapes:
        skin = len(solids)
        solids.append((part, shape))
        if part == "body" and not into:
            continue
        for face in shape if ends else shape[:-2]:
            corners = [c for k, c in enumerate(face) if (c - face[k - 1]).length > 1e-6]
            if len(corners) > 2:
                parts[into if part == "body" else part].append((corners, piece, skin, limit))


def area(face):
    total = V(0, 0, 0)
    for i in range(1, len(face) - 1):
        total += (face[i] - face[0]).cross(face[i + 1] - face[0])
    return total / 2


# ---------- shapes
def outward(faces):
    volume = sum(f[0].dot(f[i].cross(f[i + 1])) for f in faces for i in range(1, len(f) - 1))
    return faces if volume > 0 else [list(reversed(f)) for f in faces]


def loft(loops, ends=True):
    n = len(loops[0])
    faces = [[a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]] for a, b in zip(loops, loops[1:]) for i in range(n)]
    return outward(faces + ([list(reversed(loops[0])), list(loops[-1])] if ends else []))


def ring(middle, u, w, n):
    return [middle + u * math.cos(2 * math.pi * (i + 0.5) / n) + w * math.sin(2 * math.pi * (i + 0.5) / n) for i in range(n)]


def sides(way):
    way = way.normalized()
    u = way.orthogonal().normalized() if abs(way.y) > 0.99 else way.cross(Y).normalized()
    return u, way.cross(u)


def bar(a, b, r, n=6):
    n = min(n, 3 if r < 0.2 else 6) if LIGHT else n
    u, w = sides(b - a)
    return loft([ring(a, u * r, w * r, n), ring(b, u * r, w * r, n)])


def box(wide, high, deep, x, y, z):
    corner = lambda i, j, k: V(x + i * wide / 2, y + j * high / 2, z + k * deep / 2)
    return loft([[corner(i, j, -1), corner(i, j2, -1), corner(i, j2, 1), corner(i, j, 1)] for i, j, j2 in ((-1, -1, 1), (1, -1, 1))])


def hoop(r, thick, n, round_=8, wide=None, axis=X, at=V(0, 0, 0)):
    """A closed ring round an axis."""
    u, w = sides(axis)
    wide = wide or thick
    faces = []
    for i in range(n):
        loops = []
        for k in (i, i + 1):
            out = u * math.cos(2 * math.pi * k / n) + w * math.sin(2 * math.pi * k / n)
            loops.append([at + out * (r + thick * math.cos(2 * math.pi * (m + 0.5) / round_)) + axis * wide * math.sin(2 * math.pi * (m + 0.5) / round_)
                          for m in range(round_)])
        faces += [[loops[0][m], loops[0][(m + 1) % round_], loops[1][(m + 1) % round_], loops[1][m]] for m in range(round_)]
    return outward(faces)


def tube(start, way, rows, n=20):
    """A room: (how far along, how thick, of which piece from here on). It is one closed shape, and may have several colours."""
    n = min(n, 8) if LIGHT else n
    u, w = sides(way)
    way = way.normalized()
    loops = [ring(start + way * at, u * r, w * r, n) for at, r, _ in rows]
    shape = loft(loops)
    skin = len(solids)
    solids.append(("body", shape))
    for i, face in enumerate(shape if into else []):
        piece = rows[i // n][2] if i < n * (len(rows) - 1) else rows[0][2] if i == n * (len(rows) - 1) else rows[-2][2]
        parts[into].append((face, piece, skin, 0.6 if LIGHT else 0.75))


def room(start, way, length, r=2.2, n=20, neck=1.25):
    """Cones at its ends, rings where it is docked, and seams between the plates of its shield."""
    c = 0.75
    rows = [(0, neck, "metal"), (0.35, neck, "seam"), (0.4, neck * 0.96, "cloth"), (0.4 + c, r, "shell")]
    many = max(1, round((length - 2 * c - 0.8) / 2.6))
    each = (length - 2 * c - 0.8) / many
    for k in range(1, 1 if LIGHT else many):
        at = 0.4 + c + k * each
        rows += [(at - 0.11, r, "seam"), (at - 0.09, r - 0.09, "seam"), (at + 0.09, r - 0.09, "seam"), (at + 0.11, r, "shell")]
    rows += [(length - 0.4 - c, r, "cloth"), (length - 0.4, neck * 0.96, "seam"), (length - 0.35, neck, "metal"), (length, neck, "metal")]
    tube(start, way, rows, n)


def porthole(at, way, r=0.42):
    if LIGHT:
        return
    way = way.normalized()
    add("body", "metal", bar(at - way * 0.3, at + way * 0.1, r * 1.35, 10))
    add("body", "window", bar(at - way * 0.3, at + way * 0.14, r, 10))


def rail(a, b, up, r=0.05):
    """A handrail along a room."""
    if LIGHT:
        return
    way = (b - a).normalized()
    add("body", "metal", bar(a + up * 0.28, b + up * 0.28, r, 3))
    for at in (a + way * 0.1, (a + b) / 2, b - way * 0.1):
        add("body", "metal", bar(at - up * 0.2, at + up * 0.3, r, 3), ends=False)


def dish(at, way, r):
    way = way.normalized()
    u, w = sides(way)
    rows = [(0, 0.12), (0.05, 0.4 * r), (0.2 * r, 0.75 * r), (0.42 * r, r), (0.37 * r, r * 0.97), (0.16 * r, 0.7 * r), (0.09, 0.1)]
    add("body", "shell", loft([ring(at + way * a, u * b, w * b, 7 if LIGHT else 18) for a, b in rows]))
    add("body", "metal", bar(at, at + way * 0.75 * r, 0.06, 4), box(0.3, 0.3, 0.3, *(at + way * 0.75 * r)))


# ---------- the beam: a core with boxes on it, in a cage of bars
def beam(side):
    inside, outside = HALF - 0.1, END
    s = lambda x: V(side * x, 0, 0)
    add("body", "cloth", box(outside - inside, 2.1, 2.1, side * (inside + outside) / 2, 0, 0))
    r = 1.95
    for y in (-r, r):
        for z in (-r, r):
            add("body", "metal", bar(s(inside) + V(0, y, z), s(outside) + V(0, y, z), 0.17, 6), ends=False)
    many = 4 if LIGHT else 8
    each = (outside - inside - 0.3) / many
    for k in range(many + 1):
        x = inside + 0.15 + k * each
        for a, b in (((-r, -r), (-r, r)), ((-r, r), (r, r)), ((r, r), (r, -r)), ((r, -r), (-r, -r))):
            add("body", "metal", bar(s(x) + V(0, *a), s(x) + V(0, *b), 0.17, 4), ends=False)
        for a, b in ((-r, -r), (r, r)) if k % 2 else ((-r, r), (r, -r)):  # from the core to the cage
            if LIGHT and k % 4:
                continue
            add("body", "metal", bar(s(x), s(x) + V(0, a, b), 0.13, 3), ends=False)
        if k < many:
            turn = 1 if k % 2 else -1
            for flat in (-r, r):
                add("body", "metal",
                    bar(s(x) + V(0, flat, -r * turn), s(x + each) + V(0, flat, r * turn), 0.12, 4),
                    bar(s(x) + V(0, -r * turn, flat), s(x + each) + V(0, r * turn, flat), 0.12, 4), ends=False)
            # What it carries: batteries, pumps and boxes of electronics.
            sizes = ((1.7, 0.7, 1.5), (1.3, 0.9, 1.2), (2.1, 0.5, 1.6))[k % 3]
            add("body", ("shell", "cloth", "dark")[k % 3], box(sizes[0], sizes[1], sizes[2], side * (x + each * 0.5), 1.0 + sizes[1] / 2, 0))
            add("body", ("dark", "shell", "cloth")[k % 3], box(1.4, 1.3, 0.6, side * (x + each * 0.45), 0, 1.3))
            add("body", ("cloth", "dark", "shell")[k % 3], box(1.6, 1.1, 0.6, side * (x + each * 0.55), 0, -1.3))
    # The joint on which the wings follow the Sun: two wide wheels.
    tube(s(inside + 1.8), s(1), [(0, 1.2, "metal"), (0.1, 2.75, "metal"), (0.5, 2.75, "dark"), (0.55, 2.5, "dark"), (0.95, 2.5, "metal"),
                                 (1.0, 2.75, "metal"), (1.4, 2.75, "metal"), (1.5, 1.2, "metal")], 32)
    # A plate at its end, with a lamp.
    add("body", "metal", box(0.25, 4.1, 4.1, side * outside, 0, 0))
    add("body", "shell", box(0.7, 0.7, 0.7, side * (outside + 0.3), 0, 0))


# ---------- a solar wing: a mast that holds two folded blankets of cells
def wing(x, side):
    root, tip = 1.0, 37.6
    at = lambda dx, dy, z: V(x + dx, dy, side * z)
    add("body", "metal", bar(at(0, 0, root), at(0, 0, 4.4), 0.62, 14))
    add("body", "dark", bar(at(0, 0, 2.6), at(0, 0, 3.2), 0.95, 16))
    add("body", "shell", bar(at(0, 0, 4.2), at(0, 0, 6.2), 0.5, 12))
    # The mast has three edges, and steps.
    for k in range(3):
        a = 2 * math.pi * k / 3 + math.pi / 2
        add("body", "metal", bar(at(0.3 * math.cos(a), 0.3 * math.sin(a), 5.8), at(0.3 * math.cos(a), 0.3 * math.sin(a), tip), 0.08, 4), ends=False)
    steps = 2 if LIGHT else 9
    for k in range(steps + 1):
        z = 6.1 + (tip - 6.2) * k / steps
        ends = [at(0.3 * math.cos(2 * math.pi * m / 3 + math.pi / 2), 0.3 * math.sin(2 * math.pi * m / 3 + math.pi / 2), z) for m in range(3)]
        add("body", "metal", *[bar(ends[m], ends[(m + 1) % 3], 0.07, 3) for m in range(3)], ends=False)
    # The boxes that the blankets came out of, and the bar at the far end.
    add("body", "shell", box(11.6, 0.5, 0.7, x, 0, side * 4.6))
    add("body", "metal", box(11.6, 0.34, 0.45, x, 0, side * tip))
    folds = 6 if LIGHT else 14
    for k in range(folds + 1):  # a hinge along every fold, which holds the blankets to the mast
        z = 4.8 + (tip - 5.0) * k / folds
        add("body", "metal", bar(at(-5.75, 0.1 * (-1) ** k, z), at(5.75, 0.1 * (-1) ** k, z), 0.08, 4), ends=False)
        if not LIGHT:
            add("body", "metal", box(0.7, 0.9, 0.12, x, 0, side * z))
    for half in (-1, 1):
        low, high = 0.75, 5.7
        for k in range(folds):
            z0, z1 = 4.8 + (tip - 5.0) * k / folds, 4.8 + (tip - 5.0) * (k + 1) / folds
            dip = 0.1 * (-1) ** k  # a blanket that was folded is never quite flat
            y0, y1 = dip, -dip
            for c in range(2):
                a, b = low + (high - low) * c / 2, low + (high - low) * (c + 1) / 2
                gap, seam = 0.07, 0.09
                corner = lambda dx, z, y: V(x + half * dx, y, side * z)
                mid = lambda z: y0 + (y1 - y0) * (z - z0) / (z1 - z0)
                q = [corner(p, z, mid(z) + 0.05) for p, z in ((a + gap, z0 + seam), (b - gap, z0 + seam), (b - gap, z1 - seam), (a + gap, z1 - seam))]
                q = q if area(q).y > 0 else list(reversed(q))
                if into:
                    parts["wingcells"].append((q, "cell2" if (k + c) % 2 else "cell", -1 - len(parts["wingcells"]), 2))
            slab = [[V(x + half * low, y0 + d, side * z0), V(x + half * high, y0 + d, side * z0), V(x + half * high, y1 + d, side * z1), V(x + half * low, y1 + d, side * z1)] for d in (-0.03, 0.03)]
            faces = loft(slab)
            skin = len(solids)
            solids.append(("body", faces))
            for face in faces if into else []:
                parts[into].append((face, "back" if area(face).normalized().y < -0.5 else "strip", skin, 0.9))


for side in (1, -1):
    into = "beam" if side == 1 else None
    beam(side)
    for x in (34.4, 48.6):
        for z in (1, -1):
            into = "wing" if (side, x, z) == (1, 34.4, 1) else None
            wing(side * x, z)
into = "body"

# ---------- the middle of the beam, when there is no housing
if LIGHT:
    add("body", "cloth", box(2 * HALF + 1, 2.1, 2.1, 0, 0, 0))
    for y in (-1.95, 1.95):
        for z in (-1.95, 1.95):
            add("body", "metal", bar(V(-HALF - 0.5, y, z), V(HALF + 0.5, y, z), 0.21))
    for k in range(7):
        x, turn = (k - 3) * 8.8, 1 if k % 2 else -1
        for a in (-1.95, 1.95):  # across the cage, and along each of its sides
            add("body", "metal", bar(V(x, a, -1.95), V(x, a, 1.95), 0.17), bar(V(x, -1.95, a), V(x, 1.95, a), 0.17), ends=False)
            if k < 6:
                add("body", "metal", bar(V(x, a, -1.95 * turn), V(x + 8.8, a, 1.95 * turn), 0.13), bar(V(x, -1.95 * turn, a), V(x + 8.8, 1.95 * turn, a), 0.13), ends=False)
        if k < 6:
            add("body", ("shell", "dark", "cloth")[k % 3], box(2.6, 0.8, 1.7, x + 4.4, 1.3, 0))
            add("body", ("dark", "cloth", "shell")[k % 3], box(2.2, 1.4, 0.7, x + 4.4, 0, 1.3), box(2.2, 1.4, 0.7, x + 4.4, 0, -1.3))

# ---------- the housing, cut open: a floor, two ends, a low rim at the sides, and posts that carry the wheels
if not LIGHT:
    add("body", "floor", box(2 * HALF, 0.5, 2 * DEEP, 0, FLOOR - 0.25, 0))
    add("body", "cloth", box(2 * HALF - 0.4, 0.3, 2 * DEEP - 0.4, 0, FLOOR - 0.6, 0))
    for side in (-1, 1):
        # The end walls are as low as the sides, so that the wheels can be seen from every side. Their cut edge is bright.
        outline = [(-DEEP, FLOOR - 0.5), (DEEP, FLOOR - 0.5), (DEEP, FLOOR + 1.75), (-DEEP, FLOOR + 1.75)]
        add("body", "wall", loft([[V(side * (HALF + d), y, z) for z, y in outline] for d in (-0.35, 0.35)]))
        for (z0, y0), (z1, y1) in zip(outline, outline[1:] + outline[:1]):
            add("body", "cut", bar(V(side * HALF, y0, z0), V(side * HALF, y1, z1), 0.45, 6))
        add("body", "wall", box(2 * HALF, 2.2, 0.45, 0, FLOOR + 0.6, side * DEEP))
        add("body", "cut", bar(V(-HALF, FLOOR + 1.75, side * DEEP), V(HALF, FLOOR + 1.75, side * DEEP), 0.34, 6))
        for k in range(17):  # ribs
            add("body", "cloth", box(0.3, 1.9, 0.2, -HALF + 1.4 + k * (2 * HALF - 2.8) / 16, FLOOR + 0.55, side * (DEEP + 0.26)))
        for x in PLACES:
            z = side * (DEEP - 0.75)
            for dx in (-1.9, 1.9):
                add("body", "metal", bar(V(x + dx, FLOOR - 0.1, z), V(x, HIGH, z), 0.24, 8))
            add("body", "metal", bar(V(x - 1.15, FLOOR + 3.0, z), V(x + 1.15, FLOOR + 3.0, z), 0.16, 6))
            add("body", "dark", bar(V(x, HIGH, z - side * 0.45), V(x, HIGH, z + side * 0.5), 0.72, 16))
            add("body", "metal", bar(V(x, HIGH, z), V(x, HIGH, z + side * 0.62), 0.42, 12))
            add("body", "metal", *[box(1.0, 0.3, 1.0, x + dx, FLOOR + 0.1, z) for dx in (-1.9, 1.9)])
    for x in PLACES:  # the electronics of each wheel, on the floor below it
        add("body", "metal", box(2.6, 0.2, 2.6, x, FLOOR, 0))
    for x in (-APART, 0, APART):
        add("body", "cloth", box(1.5, 0.9, 5.4, x, FLOOR + 0.35, 0))
        add("body", "dark", *[box(0.9, 0.3, 1.1, x, FLOOR + 0.9, z) for z in (-1.7, 0, 1.7)])

# ---------- the rooms. The first one hangs under the housing.
r = 2.2
y = ROOMS
room(V(0, y, -4.2), Z, 8.4)
for x in (-3.6, 3.6):
    for z in (-2.6, 2.6):
        add("body", "metal", bar(V(x, FLOOR - 0.5, z), V(math.copysign(1.3, x), y + 1.2, z), 0.24, 8))
add("body", "metal", box(2.4, 2.4, 3.4, 0, y + r + 0.6, 0))
room(V(0, y, 4.1), Z, 10.4)
room(V(0, y, 14.4), Z, 7.0)
room(V(-2.0, y, 17.9), -X, 7.4)
room(V(2.0, y, 17.9), X, 11.6)
# A platform for experiments at the end of the long room, and its little store on top.
add("body", "metal", bar(V(13.4, y, 17.9), V(14.4, y, 17.9), 0.9, 12))
add("body", "cloth", box(5.0, 1.2, 4.6, 16.6, y - 0.4, 17.9))
add("body", "shell", box(1.2, 1.4, 1.2, 15.4, y + 0.8, 19), box(1.4, 1.0, 1.4, 17.8, y + 0.6, 16.6))
add("body", "dark", box(1.0, 1.2, 1.0, 17.8, y + 0.7, 19.2), box(1.1, 0.9, 1.1, 15.4, y + 0.6, 16.6))
tube(V(9.4, y + 1.6, 17.9), Y, [(0, 1.2, "metal"), (0.7, 1.2, "cloth"), (1.0, 1.9, "shell"), (3.3, 1.9, "cloth"), (3.8, 1.2, "cloth"), (3.9, 1.0, "cloth")], 20)
# An airlock on one side of the first room, and a room for baggage on the other.
tube(V(-1.8, y, 0), -X, [(0, 1.2, "metal"), (0.7, 1.2, "cloth"), (1.2, 2.0, "shell"), (3.4, 2.0, "cloth"), (3.9, 1.2, "shell"), (6.2, 1.2, "metal"), (6.4, 0.95, "dark"), (6.5, 0.9, "dark")], 20)
tube(V(1.8, y, 0), X, [(0, 1.2, "metal"), (0.7, 1.2, "cloth"), (1.2, 2.1, "shell"), (4.6, 2.1, "cloth"), (5.2, 1.3, "metal"), (5.4, 1.2, "metal")], 20)
# The windows that look down: a dome with a pane on each side.
tube(V(0, y - 1.7, 0.4), -Y, [(0, 1.5, "metal"), (0.8, 1.5, "metal"), (1.0, 1.65, "metal"), (1.05, 1.6, "window"), (1.8, 1.0, "metal"), (1.9, 0.95, "window"), (1.95, 0.9, "window")], 6)
# Behind: a passage, a store, and the oldest part, which gets thicker in steps and has its own wings and engines.
tube(V(0, y, -3.9), -Z, [(0, 1.15, "metal"), (0.5, 1.15, "dark"), (0.6, 1.0, "dark"), (2.0, 1.0, "metal"), (2.1, 1.3, "cloth"), (2.7, 2.05, "shell"), (6.4, 2.05, "seam"),
                       (6.5, 1.95, "seam"), (6.7, 1.95, "seam"), (6.8, 2.05, "cloth"), (12.2, 2.05, "cloth"), (12.9, 1.3, "metal"), (13.3, 1.3, "metal")])
tube(V(0, y, -17.0), -Z, [(0, 1.3, "metal"), (0.3, 1.3, "shell"), (0.9, 1.5, "shell"), (4.2, 1.5, "cloth"), (4.8, 2.1, "shell"), (9.4, 2.1, "seam"), (9.6, 2.0, "seam"), (9.8, 2.1, "shell"),
                        (12.0, 2.1, "dark"), (12.2, 1.3, "metal"), (12.9, 1.2, "metal")])
for x in (-1, 1):
    add("body", "dark", loft([ring(V(x * 1.55, y - 0.9, -28.9), X * a, Y * a, 6 if LIGHT else 12) for a in (0.2,)] + [ring(V(x * 1.55, y - 0.9, -29.7), X * 0.5, Y * 0.5, 6 if LIGHT else 12)]))
    # Its own wings.
    add("body", "metal", bar(V(x * 1.6, y, -23.6), V(x * 11.6, y, -23.6), 0.16, 6))
    for k in range(4):
        a, b = 2.9 + k * 2.2, 2.9 + k * 2.2 + 2.1
        add("body", "strip", box(2.14, 0.1, 3.6, x * (a + b) / 2, y, -23.6))
        q = [V(x * p, y + 0.09, z) for p, z in ((a + 0.1, -25.3), (b - 0.1, -25.3), (b - 0.1, -21.9), (a + 0.1, -21.9))]
        parts["cells"].append((q if area(q).y > 0 else list(reversed(q)), "cell2" if k % 2 else "cell", -1 - len(parts["cells"]), 2))
# Two craft that brought people and baggage. They are docked at the front and at the back.
tube(V(0, y, 21.3), Z, [(0, 1.2, "metal"), (0.5, 1.2, "metal"), (0.6, 0.9, "dark"), (0.9, 0.9, "shell"), (1.3, 1.2, "shell"), (4.2, 2.0, "dark"), (4.35, 2.05, "dark"), (4.6, 1.95, "cloth"),
                       (7.6, 1.95, "metal"), (7.8, 1.6, "metal"), (7.9, 0.8, "dark"), (8.6, 1.05, "dark"), (8.65, 0.9, "dark")])
tube(V(0, y, -29.8), -Z, [(0, 0.8, "metal"), (0.4, 0.8, "shell"), (0.9, 1.15, "shell"), (2.3, 1.15, "cloth"), (2.7, 0.95, "cloth"), (4.6, 1.3, "metal"), (6.4, 1.35, "metal"), (6.6, 0.5, "dark"), (7.2, 0.7, "dark")], 18)
for z, reach, wide in ((26.8, 5.4, 1.9), (-35.0, 4.6, 1.4)):
    for x in (-1, 1):
        a, b = 1.0, 1.7 + reach
        add("body", "strip", box(reach, 0.09, wide, x * (1.7 + reach / 2), y, z))
        add("body", "metal", bar(V(x * a, y, z), V(x * (b - 0.2), y, z), 0.12, 6))
        for k in range(3):
            c = 1.8 + reach * k / 3
            q = [V(x * p, y + 0.135, z + d * wide / 2) for p, d in ((c, -0.92), (c + reach / 3 - 0.14, -0.92), (c + reach / 3 - 0.14, 0.92), (c, 0.92))]
            parts["cells"].append((q if area(q).y > 0 else list(reversed(q)), "cell2" if k % 2 else "cell", -1 - len(parts["cells"]), 2))

for z in (8.0, 10.6):
    for a in (-0.5, 0.9):
        porthole(V(r * math.cos(a), y + r * math.sin(a), z), V(math.cos(a), math.sin(a), 0))
        porthole(V(-r * math.cos(a), y + r * math.sin(a), z), V(-math.cos(a), math.sin(a), 0))
for x in (-6.4, 6.6, 8.8):
    porthole(V(x, y + r * 0.4, 17.9 + r * 0.917), V(0, 0.4, 0.917))
for z in (-9, -12.5, -20):
    for x in (-1, 1):
        size = 2.05 if z > -17 else 1.5
        porthole(V(x * size * 0.94, y + size * 0.34, z), V(x * 0.94, 0.34, 0), 0.34)
for a in (0.35, 2.79):
    way = V(math.cos(a), math.sin(a), 0)
    rail(V(0, y, 5.9) + way * r, V(0, y, 12.7) + way * r, way)
    rail(V(0, y, -6.9) + way * 2.05, V(0, y, -9.9) + way * 2.05, way)

# ---------- the coolers: folded white plates, on arms at the back of the housing
for x in (-19.2, 19.2):
    add("body", "metal", bar(V(x, FLOOR - 0.2, -DEEP + 1), V(x, FLOOR - 0.2, -DEEP - 2.4), 0.5, 10))
    add("body", "dark", box(5.6, 0.7, 0.8, x, FLOOR - 0.2, -DEEP - 2.4))
    for dx in (-1, 1):
        add("body", "metal", bar(V(x + dx * 2.9, FLOOR - 0.2, -DEEP - 2.4), V(x + dx * 2.9, FLOOR - 0.2, -DEEP - 21.2), 0.12, 6))
    many = 4 if LIGHT else 8
    for k in range(many):
        z0, z1 = -DEEP - 2.6 - k * 18.56 / many, -DEEP - 2.6 - (k + 1) * 18.56 / many
        y0, y1 = FLOOR - 0.2 + 0.22 * (-1) ** k, FLOOR - 0.2 - 0.22 * (-1) ** k
        lay = lambda d: [V(x - 2.85, y0 + d, z0), V(x + 2.85, y0 + d, z0), V(x + 2.85, y1 + d, z1), V(x - 2.85, y1 + d, z1)]
        add("body", "cooler", loft([lay(-0.07), lay(0.07)]), limit=0.99)
        add("body", "metal", bar(V(x - 2.95, y1, z1), V(x + 2.95, y1, z1), 0.13, 6))

# ---------- aerials, and an arm that can carry things
# They stand on the beam, outside the housing.
for x, tall, size in ((-HALF - 1.4, 5.6, 2.1), (HALF + 1.4, 4.4, 1.6)):
    foot = V(x, 0.6, 0)
    add("body", "metal", bar(foot, foot + Y * tall, 0.2, 8), bar(foot + V(0, 0, 1.2), foot + Y * tall * 0.6, 0.1, 6), bar(foot + V(0, 0, -1.2), foot + Y * tall * 0.6, 0.1, 6))
    dish(foot + Y * (tall - 0.1), V(-0.2 * x / HALF, 1, 0.35), size)
points = [] if LIGHT else [V(7.5, FLOOR + 1.4, DEEP), V(7.5, FLOOR + 1.4, DEEP + 1.6), V(12.5, FLOOR + 5.6, DEEP + 8.2), V(17.2, FLOOR + 1.0, DEEP + 14.6), V(16.6, FLOOR - 1.2, DEEP + 14.0)]
for a, b in zip(points, points[1:]):
    add("body", "shell", bar(a, b, 0.32, 10))
for p in points[1:4]:
    add("body", "dark", bar(p - X * 0.62, p + X * 0.62, 0.55, 12))
if points:
    add("body", "metal", bar(points[4] + V(0, 0.3, 0), points[4] - V(0, 0.7, 0), 0.42, 10))

# ---------- the frame that tips over on two pins, and the wheel
if LIGHT:
    del parts["ring"], parts["wheel"]
else:
    add("ring", "frame", hoop(RING, 0.3, 32, 6, 0.38, Y))
    for side in (-1, 1):
        add("ring", "frame", bar(V(0, 0, side * (RING - 0.1)), V(0, 0, side * (DEEP - 0.8)), 0.34, 10))
        add("ring", "frame", bar(V(side * (RING - 0.1), 0, 0), V(side * 0.75, 0, 0), 0.24, 10))
        add("ring", "dark", bar(V(side * (RING - 0.55), 0, 0), V(side * (RING + 0.38), 0, 0), 0.6, 12))
    add("wheel", "rim", hoop(WHEEL - 0.55, 0.55, 40, 8, 0.75, X))
    add("wheel", "spoke", hoop(WHEEL - 0.55, 0.4, 40, 4, 0.98, X))
    add("wheel", "spoke", bar(V(-0.95, 0, 0), V(0.95, 0, 0), 0.75, 16))
    for k in range(6):
        a = 2 * math.pi * k / 6
        way = V(0, math.cos(a), math.sin(a))
        add("wheel", "spoke", loft([[way * d + way.cross(X) * w * i + X * 0.32 * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for d, w in ((0.5, 0.5), (WHEEL - 0.8, 0.28))]))

# ---------- is the station one piece?
def tree_of(faces):
    corners, polygons = [], []
    for face in faces:
        polygons.append(tuple(range(len(corners), len(corners) + len(face))))
        corners += face
    return BVHTree.FromPolygons(corners, polygons)


still = [tree_of(shape) for part, shape in solids if part == "body"]
spans = [[f(c[i] for face in shape for c in face) for f in (min, max) for i in range(3)] for part, shape in solids if part == "body"]
group = list(range(len(still)))


def root(i):
    while group[i] != i:
        group[i] = i = group[group[i]]
    return i


for i in range(len(still)):
    for j in range(i):
        if root(i) != root(j) and all(spans[i][k] <= spans[j][k + 3] and spans[j][k] <= spans[i][k + 3] for k in range(3)) and still[i].overlap(still[j]):
            group[root(i)] = root(j)
loose = {}
for i in range(len(still)):
    loose.setdefault(root(i), []).append(i)
if len(loose) > 1:
    for some in sorted(loose.values(), key=len)[:-1]:
        print("LOOSE", len(some), [round(v, 1) for v in spans[some[0]]])
    raise SystemExit("The station falls apart")

# ---------- how much of space each corner sees
golden, RAYS, FAR = math.pi * (3 - math.sqrt(5)), 128, 9.0
ball = []
for i in range(RAYS):
    up = 1 - 2 * (i + 0.5) / RAYS
    ball.append(V(math.sqrt(1 - up * up) * math.cos(golden * i), up, math.sqrt(1 - up * up) * math.sin(golden * i)))
trees = dict.fromkeys(("body", "cells", "beam", "wing", "wingcells"), tree_of([face for part, shape in solids if part == "body" for face in shape]))
if not LIGHT:
    trees["ring"] = trees["wheel"] = tree_of([f[0] for name in ("ring", "wheel") for f in parts[name]])
seen = {}


def sky(part, at, normal):
    key = (part, *(round(v, 3) for v in (*at, *normal)))
    if key not in seen:
        start, open_, whole = at + normal * 0.02, 0.0, 0.0
        for way in ball:
            weight = way.dot(normal)
            if weight > 0.02:
                whole += weight
                far = trees[part].ray_cast(start, way, FAR)[3]
                open_ += weight * (1 if far is None else far / FAR)
        seen[key] = open_ / whole
    return seen[key]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
look = bpy.data.materials.new("mat_station")
look.use_nodes = True
report = {}
for name, faces in parts.items():
    ways, near = [area(f[0]) for f in faces], {}
    spot = lambda c, skin: (skin, round(c.x, 4), round(c.y, 4), round(c.z, 4))
    for way, (face, _, skin, _) in zip(ways, faces):
        for c in face:
            near.setdefault(spot(c, skin), []).append(way)
    points, index, normals, uvs, known = [], [], [], [], {}
    off = MOVED.get(name, V(0, 0, 0))
    for way, (face, piece, skin, limit) in zip(ways, faces):
        own, ids = way.normalized(), []
        middle = sum(face, V(0, 0, 0)) / len(face)
        for c in face:
            total = sum((n for n in near[spot(c, skin)] if n.length > 1e-9 and n.normalized().dot(own) > limit), V(0, 0, 0))
            n = total.normalized() if total.length > 1e-9 else own
            # Corners that are alike in everything are one point, so the file stays small.
            same = (piece, *(round(v, 3) for v in (*c, *n)))
            if same not in known:
                known[same] = len(points)
                points.append(V(c.x - off.x, -c.z, c.y))
                normals.append(V(n.x, -n.z, n.y))
                # A corner may lie inside a hinge or a joint. So it is seen from a little nearer to the middle of its face.
                uvs.append(((PIECES.index(piece) + 0.5) / 32, 0.95 - 0.9 * sky(name, c + (middle - c) * min(0.25, 0.5 / max(0.01, (middle - c).length)), n)))  # the file counts from the other end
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
                    "bounds": [[round(f(c[i] for f_ in faces for c in f_[0]), 4) for i in range(3)] for f in (min, max)]}

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report), "in one piece of", len(still), "shapes")
