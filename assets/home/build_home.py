"""The furniture of a flat, and a kitchen with a fridge that is cut open. All of it is our own design, without makes, words or signs.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_home.py -- flat|kitchen OUT.glb

Made of nothing but this script. Each corner's texture coordinate says which piece it belongs to (`PIECES`), and how much of the room it
sees, so corners and the undersides of things are darker. Everything here is in metres, y up.

`flat` has the furniture of all five rooms where it stands, with its doors open. Everything in it is lower than the router.
`kitchen` has the room with the fridge in it, and apart from that its door with the hinge at the origin, its glass and its pump.
"""
import bpy, json, math, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

WHICH, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
OUT = os.path.abspath(OUT)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["white", "cream", "linen", "sage", "sand", "oak", "walnut", "steel", "dark", "leaf", "moss", "plum", "stone", "glass", "foam", "straw", "milk", "lemon", "soil", "silver"]

V = lambda *at: Vector(at)
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
parts = {}
HERE = {"flat": "flat", "kitchen": "still"}[WHICH]
skins = 0
where = [V(0, 0, 0), 0.0]


def area(face):
    total = V(0, 0, 0)
    for i in range(1, len(face) - 1):
        total += (face[i] - face[0]).cross(face[i + 1] - face[0])
    return total / 2


def at(x, z, turn=0, y=0):
    """What is added from now on stands here, turned by so many degrees."""
    where[0], where[1] = V(x, y, z), math.radians(turn)


def add(part, piece, *shapes, limit=0.6):
    """`shapes` are lists of faces, each a closed skin. Faces that lean less apart than `limit` (a cosine) look round together."""
    global skins
    move, turn = where
    c, s = math.cos(turn), math.sin(turn)
    for shape in shapes:
        skins += 1
        faces = [[V(p.x * c + p.z * s, p.y, p.z * c - p.x * s) + move for p in face] for face in shape]
        volume = sum(f[0].dot(f[i].cross(f[i + 1])) for f in faces for i in range(1, len(f) - 1))
        middle = sum((p for f in faces for p in f), V(0, 0, 0)) / sum(map(len, faces))
        volume -= sum(middle.dot(area(f)) * 2 for f in faces)
        for face in faces:
            face = face if volume > 0 else list(reversed(face))
            corners = [p for k, p in enumerate(face) if (p - face[k - 1]).length > 1e-5]
            if len(corners) > 2 and area(corners).length > 1e-8:
                parts.setdefault(part, []).append((corners, piece, skins, -2 if isinstance(shape, Rounded) else limit))


# ---------- shapes
class Rounded(list):
    """A shape whose corners each lean one way only, so that its faces share them."""


def loft(loops):
    n = len(loops[0])
    return [[a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]] for a, b in zip(loops, loops[1:]) for i in range(n)] + [list(reversed(loops[0])), list(loops[-1])]


def box(w, h, d, x=0, y=0, z=0, r=0.008):
    """A box that stands on y, with edges broken by `r`. 0 leaves them sharp."""
    a, b, c = w / 2, h / 2, d / 2
    r = 0 if r < 0.005 else min(r, a * 0.9, b * 0.9, c * 0.9)
    m = V(x, y + b, z)
    if r <= 0:
        ring = lambda q: [m + V(-a, q, -c), m + V(a, q, -c), m + V(a, q, c), m + V(-a, q, c)]
        return loft([ring(-b), ring(b)])
    def ring(q, inset):
        p, e = a - inset, c - inset
        return [m + V(*t) for t in ((-p + r, q, -e), (p - r, q, -e), (p, q, -e + r), (p, q, e - r), (p - r, q, e), (-p + r, q, e), (-p, q, e - r), (-p, q, -e + r))]
    return Rounded(loft([ring(-b, r), ring(-b + r, 0), ring(b - r, 0), ring(b, r)]))


def soft(w, h, d, x=0, y=0, z=0, e=5.0, puff=2.6, n=16, rows=6):
    """A cushion that stands on y: a box that has been blown up."""
    m, loops = V(x, y + h / 2, z), []
    for j in range(rows + 1):
        t = math.pi * (j / rows - 0.5) * 0.97
        up = math.copysign(abs(math.sin(t)) ** 0.8, t)
        out = (1 - abs(up) ** puff) ** (1 / puff) * 0.35 + 0.65 if abs(up) < 1 else 0.65
        loop = []
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            ca, sa = math.cos(a), math.sin(a)
            k = (abs(ca) ** e + abs(sa) ** e) ** (-1 / e) * out
            loop.append(m + V(ca * k * w / 2, up * h / 2, sa * k * d / 2))
        loops.append(loop)
    return loft(loops)


def turned(profile, x=0, y=0, z=0, n=16, axis=Y, e=2.0, flat=1.0):
    """A round thing: `profile` is a list of (how far along the axis, radius)."""
    u = X if axis is not X else Y
    w = axis.cross(u)
    loops = []
    for along, r in profile:
        loop = []
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            ca, sa = math.cos(a), math.sin(a)
            k = r * (abs(ca) ** e + abs(sa) ** e) ** (-1 / e)
            loop.append(V(x, y, z) + axis * along + u * (ca * k) + w * (sa * k * flat))
        loops.append(loop)
    return loft(loops)


def bar(a, b, r, n=8, r2=None):
    a, b = V(*a), V(*b)
    way = (b - a).normalized()
    u = way.cross(Y if abs(way.y) < 0.9 else X).normalized()
    w = way.cross(u)
    ring = lambda m, q: [m + (u * math.cos(2 * math.pi * i / n) + w * math.sin(2 * math.pi * i / n)) * q for i in range(n)]
    return loft([ring(a, r), ring(b, r if r2 is None else r2)])


def rod(points, r, n=6):
    return [bar(a, b, r, n) for a, b in zip(points, points[1:])]


def leaf(foot, way, long, wide, bend=0.35):
    """One thick leaf that leans over."""
    foot, way = V(*foot), V(*way).normalized()
    side = way.cross(Y).normalized() if abs(way.y) < 0.99 else X
    loops = []
    for t in (0, 0.3, 0.62, 0.9):
        m = foot + way * (long * t) - Y * (bend * long * t * t)
        w = wide * math.sin(math.pi * min(0.97, 0.12 + t * 0.9)) / 2
        loops.append([m - side * w, m - Y * 0.004, m + side * w, m + Y * 0.006])
    return loft(loops)


def plant(part, x, z, tall, pot=0.15, leaves=13):
    """A pot with long leaves."""
    at(x, z)
    add(part, "stone", turned([(0, pot * 0.72), (0.02, pot * 0.76), (pot * 1.5, pot), (pot * 1.56, pot * 0.96), (pot * 1.4, pot * 0.86)], n=14))
    add(part, "soil", turned([(pot * 1.3, pot * 0.87), (pot * 1.4, pot * 0.87)], n=14))
    for k in range(leaves):
        a = k * 2.4
        up = 0.9 + 1.5 * (k % 4) / 3
        add(part, "leaf" if k % 3 else "moss", leaf((0.03 * math.cos(a), pot * 1.35, 0.03 * math.sin(a)), (math.cos(a), up, math.sin(a)), (tall - pot * 1.4) * (0.8 + 0.1 * (k % 4)), 0.1, 0.5 if k % 4 < 2 else 0.3), limit=0.3)


# ---------- furniture. Each stands on y = 0 with its front toward +z.
def knobs(part, points):
    for x, y, z in points:
        add(part, "steel", box(0.12, 0.012, 0.018, x, y, z, 0.004))


def drawers(part, w, h, d, columns, rows, skin="white", top="oak", foot=0.06, handles=True):
    """A low cupboard with doors or drawers."""
    add(part, "dark", box(w - 0.06, foot, d - 0.08, 0, 0, -0.02, 0))
    add(part, skin, box(w, h - foot - 0.03, d - 0.02, 0, foot, -0.01, 0.004))
    add(part, top, box(w + 0.02, 0.03, d + 0.02, 0, h - 0.03, 0, 0.006))
    cw, ch = w / columns, (h - foot - 0.03) / rows
    for i in range(columns):
        for j in range(rows):
            x, y = -w / 2 + cw * (i + 0.5), foot + ch * j
            add(part, skin, box(cw - 0.012, ch - 0.012, 0.02, x, y + 0.006, d / 2 - 0.006, 0.004))
            if handles:
                knobs(part, [(x, y + ch - 0.06, d / 2 + 0.014)])


def books(part, x, y, z, wide, n, high=0.2, deep=0.15):
    """A row of books that don't all reach the same height."""
    colors = ["cream", "sage", "walnut", "linen", "plum", "moss", "sand", "stone"]
    left = x
    for k in range(n):
        w = wide / n * (0.7 + 0.6 * ((k * 7) % 5) / 4)
        h = high * (0.78 + 0.22 * ((k * 5) % 7) / 6)
        add(part, colors[(k * 3 + n) % 8], box(w * 0.94, h, deep * (0.85 + 0.15 * (k % 3) / 2), left + w / 2, y, z, 0.003))
        left += w


def bed():
    add(HERE, "oak", box(1.72, 0.22, 2.04, 0, 0.08, 0, 0.012), box(1.78, 0.68, 0.06, 0, 0.06, -1.04, 0.02))
    for x in (-0.8, 0.8):
        add(HERE, "oak", box(0.07, 0.1, 0.07, x, 0, 0.95, 0), box(0.07, 0.1, 0.07, x, 0, -0.95, 0))
    add(HERE, "white", soft(1.66, 0.2, 1.98, 0, 0.27, 0, 14, 5, 24, 6))
    # A cover that hangs over the sides, folded back below the pillows.
    add(HERE, "sage", soft(1.8, 0.27, 1.42, 0, 0.235, 0.33, 12, 4, 28, 8))
    add(HERE, "linen", soft(1.81, 0.1, 0.34, 0, 0.425, -0.28, 10, 3, 24, 6))
    add(HERE, "plum", soft(1.82, 0.05, 0.5, 0, 0.475, 0.66, 12, 3, 24, 4))
    for x in (-0.42, 0.42):
        add(HERE, "white", soft(0.7, 0.15, 0.44, x, 0.44, -0.7, 4, 2.2, 20, 8))
        add(HERE, "cream", soft(0.44, 0.13, 0.3, x * 0.9, 0.53, -0.52, 4, 2.2, 16, 8))


def sofa(w=2.2, seats=3, skin="linen", throw=True):
    d = 0.9
    add(HERE, "walnut", *[bar((x, 0.0, z), (x * 0.98, 0.12, z * 0.95), 0.018, 8, 0.024) for x in (-w / 2 + 0.1, w / 2 - 0.1) for z in (-d / 2 + 0.1, d / 2 - 0.1)])
    add(HERE, skin, soft(w, 0.2, d, 0, 0.1, 0, 12, 5, 24, 4), soft(w, 0.56, 0.24, 0, 0.18, -d / 2 + 0.12, 10, 3.2, 24, 6))
    for x in (-w / 2 + 0.1, w / 2 - 0.1):
        add(HERE, skin, soft(0.2, 0.42, d - 0.02, x, 0.14, 0.01, 8, 3, 20, 6))
    inner = w - 0.4
    for k in range(seats):
        x = -inner / 2 + inner * (k + 0.5) / seats
        add(HERE, skin, soft(inner / seats - 0.01, 0.17, 0.62, x, 0.27, 0.1, 9, 2.6, 20, 6))
        add(HERE, skin, soft(inner / seats - 0.02, 0.36, 0.18, x, 0.39, -d / 2 + 0.29, 7, 2.4, 20, 6))
    if throw:
        add(HERE, "straw", soft(0.36, 0.34, 0.13, -inner / 2 + 0.2, 0.42, -0.02, 5, 2.1, 16, 6))
        add(HERE, "moss", soft(0.34, 0.32, 0.12, inner / 2 - 0.2, 0.42, -0.02, 5, 2.1, 16, 6))


def table(w, d, h, top="oak", legs="oak", r=0.02):
    add(HERE, top, box(w, 0.035, d, 0, h - 0.035, 0, 0.01))
    add(HERE, legs, box(w - 0.2, 0.06, 0.02, 0, h - 0.095, d / 2 - 0.08, 0), box(w - 0.2, 0.06, 0.02, 0, h - 0.095, -d / 2 + 0.08, 0))
    for x in (-1, 1):
        for z in (-1, 1):
            add(HERE, legs, bar((x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)), (x * (w / 2 - 0.09), h - 0.035, z * (d / 2 - 0.09)), r * 0.7, 8, r))


def chair(seat="sand"):
    add(HERE, "oak", *[bar((x * 0.2, 0, z * 0.2), (x * 0.17, 0.42, z * 0.17), 0.012, 6, 0.017) for x in (-1, 1) for z in (-1, 1)])
    add(HERE, seat, soft(0.44, 0.06, 0.43, 0, 0.41, 0, 5, 3, 16, 4))
    add(HERE, "oak", *[bar((x * 0.18, 0.42, -0.19), (x * 0.18, 0.74, -0.24), 0.012, 6) for x in (-1, 1)])
    add(HERE, "oak", soft(0.43, 0.13, 0.03, 0, 0.64, -0.24, 6, 3, 16, 4))


def door(x, z, turn, long=0.86):
    """An open door, cut off like the walls. It hangs at the origin and reaches toward +x."""
    at(x, z, turn)
    add(HERE, "white", box(long, 0.765, 0.04, long / 2, 0.005, 0, 0.004))
    add(HERE, "cream", box(long - 0.24, 0.52, 0.048, long / 2, 0.13, 0, 0.004))


def bowl(part, x, y, z, r, piece="cream"):
    add(part, piece, turned([(0, r * 0.4), (0.01, r * 0.45), (r * 0.35, r * 0.85), (r * 0.55, r), (r * 0.56, r * 0.95), (r * 0.3, r * 0.7), (r * 0.16, r * 0.2)], x, y, z, 18))


def flat():
    # ---------- bedroom
    at(-4.86, -3.1, 90)
    bed()
    for z in (-4.16, -2.04):
        at(-5.68, z, 90)
        drawers("flat", 0.44, 0.44, 0.38, 1, 2, "oak", "oak")
        add("flat", "stone", turned([(0.44, 0.05), (0.45, 0.06), (0.5, 0.055), (0.54, 0.018), (0.57, 0.014)], n=14))
        add("flat", "milk", turned([(0.56, 0.1), (0.72, 0.07)], n=18))
        add("flat", "plum" if z < -3 else "sage", box(0.13, 0.02, 0.18, 0.12, 0.44, 0.06, 0.003))
    at(-2.95, -4.22)
    drawers("flat", 1.5, 0.7, 0.44, 3, 3, "white", "oak")
    bowl("flat", -0.45, 0.7, 0, 0.1, "stone")
    books("flat", 0.2, 0.7, -0.02, 0.0001, 1, 0.0001)
    # ---------- bathroom
    at(-0.82, -4.08)
    tub = lambda y, k, e=3.6: [V(0.86 * k * math.copysign(abs(math.cos(a)) ** (2 / e), math.cos(a)), y, 0.38 * (1 - (1 - k) * 1.6) * math.copysign(abs(math.sin(a)) ** (2 / e), math.sin(a))) for a in [2 * math.pi * (i + 0.5) / 32 for i in range(32)]]
    add("flat", "white", loft([tub(0, 0.94), tub(0.03, 0.95), tub(0.5, 0.995), tub(0.56, 1.0), tub(0.575, 0.985), tub(0.56, 0.94), tub(0.44, 0.9), tub(0.2, 0.84), tub(0.14, 0.76)]))
    add("flat", "steel", *rod([(0.0, 0.56, -0.36), (0.0, 0.74, -0.36), (0.0, 0.74, -0.2), (0.0, 0.7, -0.19)], 0.014, 8), bar((-0.1, 0.6, -0.36), (0.1, 0.6, -0.36), 0.012))
    add("flat", "sage", soft(0.34, 0.05, 0.5, -0.66, 0.565, 0.16, 8, 3, 16, 4))
    at(0.95, -4.22)
    drawers("flat", 1.1, 0.68, 0.48, 2, 2, "oak", "stone")
    add("flat", "white", turned([(0.68, 0.14), (0.7, 0.17), (0.77, 0.2), (0.775, 0.19), (0.72, 0.15), (0.7, 0.05)], 0, 0, 0.02, 20, Y, 3, 0.8))
    add("flat", "steel", *rod([(0, 0.68, -0.18), (0, 0.79, -0.18), (0, 0.79, -0.06)], 0.012, 8))
    add("flat", "milk", turned([(0.68, 0.03), (0.77, 0.03), (0.78, 0.012)], 0.4, 0, 0.05, 12))
    at(2.14, -4.14)
    add("flat", "white", box(0.6, 0.76, 0.58, 0, 0.01, 0, 0.02))
    add("flat", "steel", turned([(0, 0.2), (0.03, 0.2), (0.035, 0.155)], 0, 0.36, 0.285, 24, Z))
    add("flat", "glass", turned([(0, 0.15), (0.045, 0.13)], 0, 0.36, 0.29, 24, Z))
    add("flat", "cream", box(0.5, 0.07, 0.01, 0, 0.66, 0.29, 0.003))
    add("flat", "dark", turned([(0, 0.022), (0.025, 0.02)], 0.16, 0.695, 0.292, 12, Z))
    # The toilet stands at the left wall.
    at(-1.62, -2.35, 90)
    add("flat", "white", box(0.42, 0.4, 0.16, 0, 0.36, -0.26, 0.025), box(0.44, 0.03, 0.18, 0, 0.755 - 0.03, -0.26, 0.01))
    seat = lambda y, k, back=0.2: [V(0.19 * k * math.cos(a), y, (0.27 if math.sin(a) > 0 else back) * k * math.sin(a) + 0.06) for a in [2 * math.pi * (i + 0.5) / 22 for i in range(22)]]
    add("flat", "white", loft([seat(0, 0.62), seat(0.05, 0.6), seat(0.2, 0.68), seat(0.36, 0.98), seat(0.39, 1.0), seat(0.39, 0.6)]))
    add("flat", "cream", loft([seat(0.392, 1.02), seat(0.405, 1.04), seat(0.42, 1.02), seat(0.428, 0.9)]))
    at(-0.82, -3.2)
    add("flat", "sage", soft(0.95, 0.025, 0.6, 0, 0, 0, 10, 4, 20, 4))
    at(2.2, -3.25)
    add("flat", "straw", turned([(0, 0.17), (0.02, 0.18), (0.44, 0.22), (0.46, 0.21), (0.42, 0.19), (0.36, 0.17)], n=18))
    add("flat", "linen", soft(0.34, 0.16, 0.34, 0, 0.33, 0, 2.4, 2, 14, 6))
    # ---------- study
    at(4.9, -3.98)
    add("flat", "oak", box(1.7, 0.035, 0.76, 0, 0.685, 0, 0.01))
    add("flat", "dark", *[bar((x, 0, z), (x * 0.96, 0.69, z * 0.9), 0.015, 8) for x in (-0.78, 0.78) for z in (-0.32, 0.32)])
    at(5.45, -3.98)
    drawers("flat", 0.42, 0.6, 0.55, 1, 3, "white", "white", 0.03)
    at(4.75, -3.98)
    add("flat", "steel", box(0.34, 0.016, 0.24, 0, 0.72, 0.1, 0.005))
    add("flat", "dark", box(0.3, 0.003, 0.11, 0, 0.736, 0.07, 0))
    screen = [[V(x, 0.735 + h * 0.5, -0.02 - h * 0.84 + t * 1.6) for x, h in ((-0.17, 0), (0.17, 0), (0.17, 0.2), (-0.17, 0.2))] for t in (0, 0.01)]
    add("flat", "steel", loft(screen))
    add("flat", "milk", loft([[p + V(0, 0.012 + k, 0.004) + (V(0.01, 0.01, 0) if i == 0 else V(-0.01, 0.01, 0) if i == 1 else V(-0.01, -0.008, 0) if i == 2 else V(0.01, -0.008, 0)) for i, p in enumerate(screen[0])] for k in (0, 0.001)]))
    add("flat", "cream", box(0.21, 0.004, 0.29, 0.42, 0.72, 0.1, 0), box(0.21, 0.004, 0.29, -0.4, 0.72, 0.12, 0))
    add("flat", "stone", turned([(0.72, 0.035), (0.79, 0.038), (0.79, 0.032), (0.75, 0.03)], 0.28, 0, -0.14, 14))
    # A chair on wheels.
    at(4.75, -3.15, 165)
    add("flat", "dark", *[bar((0, 0.09, 0), (0.28 * math.cos(a), 0.06, 0.28 * math.sin(a)), 0.02, 6, 0.014) for a in [2 * math.pi * k / 5 for k in range(5)]])
    add("flat", "dark", *[turned([(-0.015, 0.028), (0.015, 0.028)], 0.28 * math.cos(a), 0.028, 0.28 * math.sin(a), 10, Z) for a in [2 * math.pi * k / 5 for k in range(5)]])
    add("flat", "steel", bar((0, 0.08, 0), (0, 0.42, 0), 0.025, 10))
    add("flat", "moss", soft(0.48, 0.09, 0.47, 0, 0.41, 0, 5, 2.6, 18, 5), soft(0.44, 0.27, 0.08, 0, 0.5, -0.24, 5, 2.6, 18, 6))
    # Books along the right wall, and an armchair to read in.
    at(5.79, -1.5, -90)
    add("flat", "white", box(1.9, 0.03, 0.3, 0, 0.73, 0, 0.004), box(1.9, 0.03, 0.3, 0, 0.05, 0, 0.004), box(1.86, 0.02, 0.28, 0, 0.39, 0, 0), box(1.9, 0.72, 0.015, 0, 0.03, -0.145, 0))
    add("flat", "white", *[box(0.03, 0.74, 0.3, x, 0, 0, 0.004) for x in (-0.94, -0.31, 0.31, 0.94)])
    for x, n, y in ((-0.91, 9, 0.08), (-0.28, 7, 0.08), (0.34, 11, 0.08), (-0.91, 11, 0.41), (0.34, 8, 0.41)):
        books("flat", x, y, 0.02, 0.5, n, 0.25)
    bowl("flat", 0, 0.41, 0.02, 0.11, "stone")
    at(3.28, -3.6, 40)
    sofa(0.92, 1, "sand", False)
    # ---------- living room
    at(-3.4, 1.42)
    sofa()
    at(-3.4, 2.62)
    table(1.15, 0.6, 0.36, "walnut", "walnut")
    add("flat", "cream", box(0.3, 0.02, 0.22, -0.28, 0.36, 0.02, 0.003), box(0.26, 0.018, 0.2, -0.27, 0.38, 0.03, 0.003))
    bowl("flat", 0.25, 0.36, -0.02, 0.12, "stone")
    at(-5.12, 2.3, 78)
    sofa(0.95, 1, "moss", False)
    at(-3.5, 4.16, 180)
    drawers("flat", 1.9, 0.36, 0.42, 4, 1, "walnut", "walnut", 0.08, False)
    add("flat", "dark", box(0.5, 0.02, 0.2, 0, 0.36, 0, 0.004), box(0.06, 0.06, 0.04, 0, 0.37, -0.02, 0), box(1.0, 0.385, 0.035, 0, 0.4, -0.02, 0.008))
    add("flat", "glass", box(0.97, 0.355, 0.006, 0, 0.415, -0.0005, 0))
    plant("flat", -0.02, 4.1, 0.78, 0.17, 15)
    at(-0.05, 1.05, -90)
    drawers("flat", 0.62, 0.7, 0.34, 1, 3, "walnut", "walnut")
    # ---------- kitchen: a row along the right wall, and a table
    for k, z in enumerate((1.0, 1.6, 2.2, 2.8, 3.4)):
        at(5.66, z, -90)
        if k == 1:
            add("flat", "steel", box(0.59, 0.69, 0.58, 0, 0.03, 0, 0.006))
            add("flat", "glass", box(0.44, 0.34, 0.012, 0, 0.16, 0.29, 0.004))
            add("flat", "steel", bar((-0.22, 0.56, 0.32), (0.22, 0.56, 0.32), 0.01))
            add("flat", "dark", *[turned([(0, 0.016), (0.022, 0.014)], x, 0.65, 0.29, 10, Z) for x in (-0.2, -0.07, 0.07, 0.2)])
        else:
            drawers("flat", 0.6, 0.75, 0.58, 1, 3 if k == 4 else 1, "white", "white")
    at(5.66, 2.2, -90)
    # The worktop, in strips round the sink.
    add("flat", "oak", box(2.05, 0.035, 0.63, 0.575 - 0.06 + 0.22, 0.735, 0.005, 0.006), box(0.68, 0.035, 0.63, -1.18 - 0.02, 0.735, 0.005, 0.006), box(0.57, 0.035, 0.1, -0.575, 0.735, -0.26, 0), box(0.57, 0.035, 0.12, -0.575, 0.735, 0.26, 0))
    add("flat", "steel", box(0.56, 0.02, 0.4, -0.575, 0.6, 0, 0), *[box(0.02, 0.16, 0.42, x, 0.608, 0, 0) for x in (-0.855, -0.295)], *[box(0.56, 0.16, 0.02, -0.575, 0.608, z, 0) for z in (-0.2, 0.2)])
    add("flat", "glass", box(0.56, 0.008, 0.5, 0.6, 0.768, 0, 0.003))
    add("flat", "stone", *[turned([(0.776, 0.08 if k % 2 else 0.1), (0.777, 0.08 if k % 2 else 0.1)], x, 0, z, 20) for k, (x, z) in enumerate(((0.46, -0.12), (0.74, -0.12), (0.46, 0.12), (0.74, 0.12)))])
    at(2.9, 2.85)
    table(1.5, 0.85, 0.7)
    bowl("flat", 0, 0.7, 0, 0.15)
    add("flat", "lemon", *[turned([(0, 0.008), (0.012, 0.022), (0.035, 0.034), (0.058, 0.022), (0.07, 0.008)], x, 0.725, z, 10) for x, z in ((0.03, 0.05), (-0.06, 0.01), (0.03, -0.05))])
    for x, z, turn in ((-0.38, 0.62, 184), (0.4, 0.66, 172), (-0.4, -0.64, -5), (0.38, -0.62, 6)):
        at(2.9 + x, 2.85 + z, turn)
        chair()
    plant("flat", 0.78, 4.12, 0.74)
    # ---------- open doors. The signal goes through the doorways.
    door(-3.4, 0.5, 84)
    door(-2, -0.5, 185)
    door(1.2, 0.5, -96 + 180)
    door(2.5, -1.4, 5)
    door(0.4, 1.4, 4)


# ---------- the kitchen of the fridge lab. The fridge stands in the middle, its front toward +x, its back to a wall. Its near side,
# toward +z, is cut away. Nothing here is red or blue, because these are the pipes, which the page draws.
BACK, FRONT, TOP, LOW, SIDE, THICK = -0.3125, 0.3125, 1.8225, 0.1875, 0.3225, 0.045
WALL, END, RIGHT, NEAR, LEFT = -0.62, -2.9, 4.0, 4.75, -4.0


def wrap(d0, d1, z0, z1, r=0.035):
    """A layer of the shell between two depths: under, behind and over the inside, open at the front."""
    def path(d):
        q, points = max(0.004, r - d), [V(FRONT, LOW + d, 0)]
        for cx, cy, a0 in ((BACK + d + q, LOW + d + q, -90), (BACK + d + q, TOP - d - q, 180)):
            points += [V(cx + q * math.cos(a), cy + q * math.sin(a), 0) for a in [math.radians(a0 - 90 * k / 5) for k in range(6)]]
        return points + [V(FRONT, TOP - d, 0)]
    return loft([[a + Z * z0, a + Z * z1, b + Z * z1, b + Z * z0] for a, b in zip(path(d0), path(d1))])


def slab(d, z0, z1, r=0.035):
    """The far side of the shell."""
    q, loop = max(0.004, r - d), [V(FRONT, LOW + d, 0)]
    for cx, cy, a0 in ((BACK + d + q, LOW + d + q, -90), (BACK + d + q, TOP - d - q, 180)):
        loop += [V(cx + q * math.cos(a), cy + q * math.sin(a), 0) for a in [math.radians(a0 - 90 * k / 5) for k in range(6)]]
    loop.append(V(FRONT, TOP - d, 0))
    return loft([[p + Z * z0 for p in loop], [p + Z * z1 for p in loop]])


def bottle(part, x, y, z, tall, r, piece, cap="cream"):
    add(part, piece, turned([(0, r * 0.9), (0.006, r), (tall * 0.55, r), (tall * 0.68, r * 0.8), (tall * 0.78, r * 0.38), (tall * 0.93, r * 0.36)], x, y, z, 16))
    add(part, cap, turned([(tall * 0.93, r * 0.42), (tall, r * 0.42)], x, y, z, 12))


def egg(part, x, y, z):
    add(part, "cream", turned([(0, 0.006), (0.008, 0.017), (0.024, 0.0225), (0.042, 0.017), (0.054, 0.006)], x, y, z, 10))


def fridge():
    at(0, 0)
    for (d0, d1), piece in zip(((0, 0.004), (0.004, 0.039), (0.039, THICK)), ("silver", "foam", "white")):
        add("still", piece, wrap(d0, d1, -SIDE + d1, 0.3))
        add("still", piece, slab(d0, -SIDE + d0, -SIDE + d1))
    # Below: a plinth with a grille in front, the far side, feet, and a tray for the pump.
    add("still", "dark", box(0.02, 0.14, 0.58, 0.27, 0.035, 0, 0), *[box(0.008, 0.008, 0.5, 0.283, 0.055 + 0.018 * k, 0, 0) for k in range(6)])
    add("still", "silver", box(0.56, 0.165, 0.008, 0, 0.022, -0.315, 0), box(0.6, 0.012, 0.6, 0, 0.026, 0, 0.003))
    add("still", "dark", *[turned([(0, 0.02), (0.012, 0.022), (0.028, 0.014)], x, 0, z, 10) for x in (-0.26, 0.24) for z in (-0.26, 0.26)])
    # The pump: a round pot of steel on rubber feet, with a little box for its wires.
    pot = lambda y, k: [V(-0.19 + 0.105 * k * math.cos(a), y, 0.085 * k * math.sin(a)) for a in [2 * math.pi * (i + 0.5) / 24 for i in range(24)]]
    add("pump", "silver", loft([pot(0.05, 0.75), pot(0.055, 0.9), pot(0.075, 1), pot(0.108, 1)]), loft([pot(0.114, 1), pot(0.135, 0.95), pot(0.152, 0.78), pot(0.163, 0.45), pot(0.166, 0.1)]))
    add("pump", "dark", loft([pot(0.107, 1.05), pot(0.115, 1.05)]))
    add("pump", "dark", *[turned([(0.036, 0.014), (0.056, 0.011)], -0.19 + x, 0, z, 8) for x in (-0.08, 0.08) for z in (-0.06, 0.06)])
    add("pump", "stone", box(0.05, 0.05, 0.05, -0.085, 0.075, 0.03))
    # Ledges for the shelves at the far side, and the lamp's holder at the top.
    for y in (0.75, 1.025, 1.3, 1.55):
        add("still", "white", box(0.34, 0.012, 0.014, 0, y - 0.016, -0.27, 0))
    for y in (0.478, 0.75, 1.025, 1.3, 1.55):
        add("clear", "milk", box(0.37, 0.006, 0.55, -0.01, y, 0.005, 0))
        add("still", "steel", box(0.012, 0.016, 0.555, 0.178, y - 0.005, 0.005, 0), box(0.012, 0.014, 0.555, -0.198, y - 0.004, 0.005, 0))
    # Two drawers for vegetables. One can see into them.
    for z in (-0.135, 0.145):
        add("clear", "milk", box(0.35, 0.005, 0.255, -0.015, 0.25, z, 0), *[box(0.35, 0.17, 0.005, -0.015, 0.25, z + d, 0) for d in (-0.125, 0.125)], box(0.005, 0.17, 0.255, -0.19, 0.25, z, 0))
        add("still", "white", box(0.014, 0.185, 0.26, 0.165, 0.247, z, 0.006), box(0.016, 0.016, 0.14, 0.178, 0.39, z, 0.004))
    # Food, without any brand: a cabbage, courgettes, cheese, a bowl, jam, eggs and milk.
    add("still", "sage", turned([(0, 0.02), (0.012, 0.045), (0.045, 0.072), (0.08, 0.072), (0.115, 0.045), (0.128, 0.012)], 0.02, 0.256, 0.145, 18))
    for k in range(6):  # its outer leaves
        a = 2 * math.pi * k / 6
        add("still", "leaf", leaf((0.02 + 0.05 * math.cos(a), 0.262, 0.145 + 0.05 * math.sin(a)), (0.55 * math.cos(a), 1, 0.55 * math.sin(a)), 0.115, 0.1, -0.1), limit=0.3)
    for z, y in ((-0.2, 0.279), (-0.15, 0.279), (-0.175, 0.32)):
        add("still", "moss", turned([(-0.1, 0.008), (-0.09, 0.021), (0.07, 0.023), (0.095, 0.012), (0.11, 0.008)], -0.02, y, z, 10, X))
    wedge = lambda y: [V(-0.09, y, 0.13), V(0.11, y, 0.05), V(0.11, y, 0.21)]
    add("still", "lemon", loft([wedge(0.757), wedge(0.84)]))
    add("still", "oak", box(0.28, 0.012, 0.24, 0.0, 0.756, 0.12, 0.004))
    at(0, 0)
    bottle("still", 0.1, 0.756, -0.15, 0.24, 0.036, "moss")
    bowl("still", -0.05, 1.031, 0.08, 0.1, "cream")
    add("still", "leaf", *[leaf((-0.05 + 0.03 * math.cos(a), 1.06, 0.08 + 0.03 * math.sin(a)), (math.cos(a), 1.1, math.sin(a)), 0.085, 0.07, 0.6) for a in [0.9 * k for k in range(7)]], limit=0.3)
    add("still", "plum", turned([(0, 0.036), (0.006, 0.039), (0.07, 0.039), (0.082, 0.032)], 0.0, 1.306, 0.13, 16))
    add("still", "straw", turned([(0.082, 0.035), (0.1, 0.035)], 0.0, 1.306, 0.13, 16))
    add("still", "stone", box(0.1, 0.022, 0.25, 0.03, 1.306, -0.1, 0.006))
    for x in (0.005, 0.055):
        for k in range(4):
            egg("still", x, 1.316, -0.19 + 0.058 * k)


def fridge_door():
    """Its hinge is at the origin, and it reaches toward +z. Its outside is toward +x."""
    at(0, 0)
    add("door", "silver", box(0.048, 1.635, 0.6, 0.018, 0.1875, 0.3, 0.014))
    add("door", "white", box(0.016, 1.55, 0.51, -0.014, 0.23, 0.3, 0.006))
    add("door", "stone", *[box(0.014, 1.6, 0.018, -0.011, 0.205, z, 0.005) for z in (0.03, 0.57)], *[box(0.014, 0.018, 0.55, -0.011, y, 0.3, 0.005) for y in (0.205, 1.787)])
    add("door", "dark", box(0.016, 0.42, 0.016, 0.083, 0.98, 0.54, 0.005), *[box(0.045, 0.014, 0.014, 0.06, y, 0.54, 0.003) for y in (1.02, 1.35)])
    for y in (0.27, 0.74, 1.16, 1.5):
        add("door", "white", box(0.085, 0.01, 0.48, -0.06, y, 0.3, 0.004), box(0.008, 0.055, 0.48, -0.1, y, 0.3, 0.003), *[box(0.085, 0.055, 0.008, -0.06, y, z, 0.003) for z in (0.062, 0.538)])
    # A carton of milk, a bottle and two lemons.
    add("door", "milk", box(0.07, 0.19, 0.07, -0.058, 0.28, 0.44, 0.003), loft([[V(-0.058 + a * w, 0.47 + h, 0.44 + b * 0.035) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h, w in ((0, 0.035), (0.04, 0.004), (0.058, 0.004))]))
    add("door", "leaf", box(0.072, 0.05, 0.072, -0.058, 0.33, 0.44, 0))
    bottle("door", -0.058, 0.28, 0.24, 0.3, 0.036, "straw", "dark")
    add("door", "lemon", *[turned([(-0.04, 0.006), (-0.03, 0.018), (0, 0.028), (0.03, 0.018), (0.04, 0.006)], -0.058, 1.2, z, 10, Z) for z in (0.2, 0.29)])


def hanging(w, h, d, doors, skin="sage"):
    """A cupboard on the wall, its foot at y."""
    add("side", skin, box(w, h, d - 0.02, 0, 0, -0.01, 0.004))
    for k in range(doors):
        x = -w / 2 + w / doors * (k + 0.5)
        add("side", skin, box(w / doors - 0.01, h - 0.01, 0.02, x, 0.005, d / 2 - 0.006, 0.004))
        add("side", "steel", box(0.014, 0.11, 0.02, x + (w / doors / 2 - 0.05) * (1 if k % 2 == 0 else -1), 0.05, d / 2 + 0.012, 0.004))


def jar(x, y, z, r, h, piece, lid="oak"):
    add("still", piece, turned([(0, r * 0.92), (0.008, r), (h * 0.9, r), (h * 0.95, r * 0.9)], x, y, z, 16))
    add("still", lid, turned([(h * 0.94, r * 0.97), (h * 1.08, r * 0.97)], x, y, z, 16))


def picture(part, w, h, leaves=5):
    """A picture of a plant in a frame. It hangs on a wall at z = 0, its foot at y = 0."""
    add(part, "oak", *[box(w, 0.03, 0.025, 0, y, 0.013, 0.004) for y in (0, h - 0.03)], *[box(0.03, h, 0.025, x, 0, 0.013, 0.004) for x in (-w / 2 + 0.015, w / 2 - 0.015)])
    add(part, "milk", box(w - 0.04, h - 0.04, 0.01, 0, 0.02, 0.006, 0))
    stem = [(0.02 * math.sin(k), h * (0.16 + 0.14 * k), 0.014) for k in range(6)]
    add(part, "moss", *rod(stem, 0.004, 5))
    for k in range(leaves):
        for d in (-1, 1):
            y = h * (0.22 + 0.125 * k)
            loop = [V(d * b * w * 1.8, y + a * h * 1.4 + 0.05 * b, 0.012) for a, b in ((0, 0), (0.0, 0.07), (0.045, 0.15 - 0.018 * k), (0.07, 0.07))]
            add(part, "leaf" if d > 0 else "moss", loft([loop, [p + Z * 0.004 for p in loop]]))


def living():
    """Beside the kitchen: a corner to sit in, so that no side of the room is empty."""
    at(-2.2, END + 0.52)
    sofa(2.0, 3, "linen")
    at(-2.2, -1.1)
    add("still", "sand", soft(2.5, 0.03, 1.7, 0, 0, 0, 12, 4, 24, 4))
    table(0.95, 0.5, 0.38, "walnut", "walnut")
    add("still", "cream", box(0.26, 0.02, 0.19, -0.2, 0.38, 0.02, 0.003))
    bowl("still", 0.2, 0.38, 0, 0.1, "stone")
    plant("still", -3.5, END + 0.58, 1.25, 0.19, 15)
    at(-1.28, END, 0, 1.25)
    picture("far", 0.5, 0.68)
    at(LEFT + 0.2, -0.6, 90)
    drawers("still", 1.8, 0.62, 0.38, 3, 1, "cream", "oak", 0.08)
    books("still", -0.75, 0.62, 0, 0.5, 8, 0.25, 0.18)
    add("still", "straw", turned([(0.62, 0.06), (0.64, 0.085), (0.78, 0.09), (0.9, 0.045), (0.93, 0.05)], 0.45, 0, 0, 18))
    at(LEFT, 1.9, 90, 1.15)
    picture("still", 0.7, 0.95)
    at(-3.35, 2.2, 125)
    sofa(0.95, 1, "moss", False)
    # A lamp to read by.
    at(-3.5, 3.3)
    add("still", "dark", turned([(0, 0.15), (0.02, 0.14), (0.025, 0.02)], n=20), bar((0, 0.02, 0), (0, 1.45, 0), 0.011))
    add("still", "milk", turned([(1.38, 0.2), (1.66, 0.13)], n=22))
    at(-0.9, NEAR - 0.23, 180)
    drawers("near", 1.5, 0.8, 0.42, 3, 2, "cream", "oak", 0.08)
    bowl("near", 0.3, 0.8, 0, 0.15, "stone")
    at(-0.9, NEAR, 180, 1.2)
    picture("near", 0.62, 0.85)


def kitchen():
    fridge()
    fridge_door()
    high, deep = 0.9, 0.6
    # The row beside the fridge, along the wall behind it, as far as the corner.
    for k in range(4):
        at(WALL + deep / 2, -0.645 - 0.6 * k, 90)
        if k == 1:
            add("still", "steel", box(0.592, 0.83, 0.57, 0, 0.03, 0, 0.006))
            add("still", "glass", box(0.46, 0.38, 0.012, 0, 0.24, 0.287, 0.004))
            add("still", "steel", bar((-0.23, 0.68, 0.325), (0.23, 0.68, 0.325), 0.01))
            add("still", "dark", *[turned([(0, 0.018), (0.025, 0.015)], x, 0.78, 0.285, 12, Z) for x in (-0.2, -0.1, 0.1, 0.2)])
        else:
            drawers("still", 0.6, high - 0.03, deep - 0.03, 1, 3 if k == 0 else 1, "sage", "sage", 0.1)
    at(0, 0)
    add("still", "oak", box(deep + 0.03, 0.04, 2.56, WALL + deep / 2 + 0.015, high - 0.03, (-0.34 + END) / 2, 0.008))
    add("still", "glass", box(0.5, 0.008, 0.56, WALL + 0.31, high + 0.01, -1.245, 0.003))
    add("still", "stone", *[turned([(0.918, r), (0.9195, r)], WALL + x, 0, -1.245 + z, 20) for x, z, r in ((0.2, -0.14, 0.075), (0.42, -0.14, 0.095), (0.2, 0.14, 0.095), (0.42, 0.14, 0.075))])
    # A pot on the hob, a hood over it, cupboards on the wall.
    add("still", "steel", turned([(0.92, 0.09), (0.925, 0.095), (1.03, 0.095), (1.035, 0.1), (1.04, 0.094), (1.06, 0.02)], WALL + 0.2, 0, -1.105, 22), turned([(1.055, 0.012), (1.075, 0.016), (1.085, 0.01)], WALL + 0.2, 0, -1.105, 10))
    add("still", "dark", bar((WALL + 0.29, 1.0, -1.105), (WALL + 0.35, 1.0, -1.105), 0.008))
    add("side", "steel", loft([[V(WALL + x, y, -1.245 + z) for x, z in ((0.0, -w), (d, -w), (d, w), (0.0, w))] for y, w, d in ((1.55, 0.3, 0.48), (1.58, 0.3, 0.48), (1.72, 0.14, 0.26), (2.5, 0.14, 0.26))]))
    for z, w, n in ((-0.645, 0.6, 1), (-1.845, 0.6, 1), (-2.43, 0.57, 1)):
        at(WALL + 0.17, z, 90, 1.5)
        hanging(w, 0.7, 0.34, n)
    # The row under the window.
    for k in range(4):
        at(0.3 + 0.6 * k, END + deep / 2)
        drawers("still", 0.6, high - 0.03, deep - 0.03, 1, 3 if k == 2 else 1, "sage", "sage", 0.1)
    at(0, 0)
    left, right, z = -0.02, 2.44, END + deep / 2 + 0.015
    a, b = 0.95, 1.5  # the sink, from and to
    add("still", "oak", box(a - left, 0.04, deep + 0.03, (left + a) / 2, high - 0.03, z, 0.008), box(right - b, 0.04, deep + 0.03, (right + b) / 2, high - 0.03, z, 0.008),
        box(b - a, 0.04, 0.12, (a + b) / 2, high - 0.03, z + 0.255, 0), box(b - a, 0.04, 0.13, (a + b) / 2, high - 0.03, z - 0.25, 0))
    m = (a + b) / 2
    add("still", "steel", box(b - a, 0.01, 0.4, m, 0.72, z, 0), *[box(0.012, 0.19, 0.4, x, 0.722, z, 0) for x in (a + 0.006, b - 0.006)], *[box(b - a, 0.19, 0.012, m, 0.722, z + d, 0) for d in (-0.19, 0.19)])
    add("still", "steel", *rod([(m, 0.9, z - 0.24), (m, 1.18, z - 0.24), (m, 1.24, z - 0.18), (m, 1.24, z - 0.1), (m, 1.18, z - 0.06)], 0.013, 8), turned([(0.905, 0.026), (0.95, 0.022)], m, 0, z - 0.24, 12), bar((m + 0.02, 0.94, z - 0.24), (m + 0.1, 0.97, z - 0.24), 0.008))
    # What stands about: bread on a board, jars, a kettle, a jug with spoons, plates, a pot with herbs.
    add("still", "walnut", box(0.4, 0.02, 0.26, 2.05, 0.91, z + 0.04, 0.006))
    add("still", "sand", soft(0.27, 0.11, 0.13, 2.02, 0.928, z + 0.04, 2.6, 2.1, 18, 7))
    for x, r_, h, piece in ((0.16, 0.05, 0.19, "cream"), (0.29, 0.045, 0.15, "straw"), (0.4, 0.04, 0.12, "stone")):
        jar(x, 0.91, END + 0.16, r_, h, piece)
    at(WALL + 0.27, -0.62, 20)
    add("still", "steel", turned([(0.91, 0.08), (0.93, 0.085), (1.02, 0.075), (1.07, 0.05), (1.085, 0.015), (1.1, 0.012)], n=20), *rod([(0.05, 1.0, 0), (0.1, 1.05, 0), (0.125, 1.06, 0)], 0.014, 8))
    add("still", "dark", *rod([(-0.06, 1.05, 0), (-0.12, 1.06, 0), (-0.13, 0.98, 0), (-0.08, 0.95, 0)], 0.01, 8))
    at(0.58, END + 0.3)
    add("still", "cream", turned([(0.91, 0.045), (0.92, 0.05), (1.04, 0.052), (1.04, 0.045)], n=16))
    add("still", "oak", *[bar((0, 0.93, 0), (0.06 * math.cos(a), 1.2 + 0.02 * k, 0.06 * math.sin(a)), 0.006, 6, 0.014) for k, a in enumerate((0.3, 1.7, 3.1, 4.6))])
    # Open shelves beside the window, with plates, bowls and cups.
    at(0, 0)
    for y in (1.45, 1.8):
        add("far", "oak", box(0.52, 0.028, 0.22, 2.16, y, END + 0.12, 0.005), box(0.52, 0.028, 0.22, 0.28, y, END + 0.12, 0.005))
    add("far", "white", *[turned([(0.0, 0.05), (0.006, 0.09), (0.014, 0.095)], 2.05, 1.478 + 0.013 * k, END + 0.12, 20) for k in range(6)])
    for x, y, r_, piece in ((2.28, 1.478, 0.07, "cream"), (0.18, 1.478, 0.075, "stone"), (0.36, 1.828, 0.07, "cream"), (2.28, 1.53, 0.07, "cream")):
        bowl("far", x, y, END + 0.12, r_, piece)
    add("far", "sage", *[turned([(0, 0.034), (0.005, 0.037), (0.09, 0.039), (0.09, 0.033)], x, y, END + 0.12, 14) for x, y in ((0.34, 1.478), (0.43, 1.478), (2.0, 1.828), (2.11, 1.828), (2.22, 1.828))])
    for x, zz, y, tall in ((0.16, END + 0.13, 1.828, 0.3), (0.72, END + 0.16, 0.91, 0.36), (1.74, END + 0.15, 0.91, 0.3)):
        where[0], where[1] = V(x, y, zz), 0
        before = where[0]
        pot_ = 0.055
        add("far", "stone", turned([(0, pot_ * 0.75), (0.01, pot_ * 0.8), (pot_ * 1.5, pot_), (pot_ * 1.5, pot_ * 0.85)], n=14))
        add("far", "soil", turned([(pot_ * 1.3, pot_ * 0.86), (pot_ * 1.4, pot_ * 0.86)], n=12))
        for k in range(12):
            a_ = 2.4 * k
            add("far", "leaf" if k % 3 else "moss", leaf((0.02 * math.cos(a_), pot_ * 1.3, 0.02 * math.sin(a_)), (math.cos(a_), 0.8 + 0.5 * (k % 4), math.sin(a_)), (tall - 0.08) * (0.7 + 0.1 * (k % 4)), 0.045, 0.45), limit=0.3)
    # A table for breakfast.
    at(2.12, -1.2)
    table(1.1, 0.75, 0.74)
    bowl("still", 0.1, 0.74, 0.02, 0.14, "cream")
    add("still", "lemon", *[turned([(0, 0.008), (0.012, 0.022), (0.035, 0.034), (0.058, 0.022), (0.07, 0.008)], x, 0.765, zz, 10) for x, zz in ((0.13, 0.06), (0.05, 0.03))])
    add("still", "leaf", turned([(0, 0.01), (0.012, 0.028), (0.04, 0.038), (0.066, 0.026), (0.07, 0.008)], 0.13, 0.768, -0.03, 12))
    for x, zz, turn in ((-0.2, 0.55, 186), (0.3, 0.58, 172), (-0.25, -0.55, -4), (0.28, -0.56, 7)):
        at(2.12 + x, -1.2 + zz, turn)
        chair()
    # The side that one sees from behind the fridge: a low cupboard, a door, a bench and a plant.
    at(RIGHT - 0.22, -0.1, -90)
    drawers("still", 1.3, 0.85, 0.42, 3, 1, "cream", "oak", 0.08)
    books("still", -0.55, 0.85, 0, 0.4, 7, 0.24, 0.18)
    add("still", "stone", turned([(0.85, 0.05), (0.87, 0.07), (0.98, 0.075), (1.08, 0.04), (1.1, 0.045)], 0.35, 0, 0, 18))
    at(RIGHT - 0.02, 1.55, -90)
    add("still", "white", box(0.86, 2.04, 0.045, 0, 0.005, 0, 0.005), *[box(0.1, 2.1, 0.07, x, 0, 0, 0.005) for x in (-0.48, 0.48)], box(1.06, 0.1, 0.07, 0, 2.05, 0, 0.005))
    add("still", "cream", *[box(0.62, h, 0.052, 0, y, 0, 0.006) for y, h in ((0.15, 0.7), (1.0, 0.9))])
    add("still", "steel", box(0.12, 0.014, 0.02, -0.33, 0.98, 0.05, 0.004))
    at(1.7, NEAR - 0.2, 180)
    add("near", "oak", box(1.4, 0.04, 0.34, 0, 0.42, 0, 0.008), *[box(0.05, 0.42, 0.3, x, 0, 0, 0.004) for x in (-0.6, 0.6)])
    add("near", "moss", soft(0.6, 0.07, 0.32, -0.3, 0.455, 0, 8, 3, 18, 4))
    at(RIGHT - 0.25, 0.8)
    add("still", "straw", turned([(0, 0.15), (0.02, 0.165), (0.26, 0.19), (0.28, 0.185), (0.25, 0.17), (0.05, 0.14)], n=20))
    add("still", "linen", soft(0.3, 0.14, 0.3, 0, 0.17, 0, 2.4, 2, 16, 6))
    # Skirting along the walls.
    at(0, 0)
    mid = WALL - 0.12
    add("still", "white", box(RIGHT - LEFT, 0.08, 0.014, 0, 0, NEAR - 0.007, 0), box(mid - LEFT, 0.08, 0.014, (mid + LEFT) / 2, 0, END + 0.007, 0), *[box(0.014, 0.08, NEAR - END, x, 0, (NEAR + END) / 2, 0) for x in (RIGHT - 0.007, LEFT + 0.007)])
    living()
    plant("still", RIGHT - 0.6, NEAR - 0.6, 1.2, 0.17, 15)


{"flat": flat, "kitchen": kitchen}[WHICH]()

# ---------- how much of the room each corner sees
golden, RAYS, FAR = math.pi * (3 - math.sqrt(5)), 96, 0.9
ball = []
for i in range(RAYS):
    up = 1 - 2 * (i + 0.5) / RAYS
    ball.append(V(math.sqrt(1 - up * up) * math.cos(golden * i), up, math.sqrt(1 - up * up) * math.sin(golden * i)))


def tree_of(names, floor):
    corners, polygons = [], []
    for name in names:
        for face, *_ in parts[name]:
            polygons.append(tuple(range(len(corners), len(corners) + len(face))))
            corners += face
    if floor:
        polygons.append(tuple(range(len(corners), len(corners) + 4)))
        corners += [V(-50, 0, -50), V(-50, 0, 50), V(50, 0, 50), V(50, 0, -50)]
    return BVHTree.FromPolygons(corners, polygons)


ALONE = {"door"}  # what moves keeps its own light
whole = tree_of([p for p in parts if p not in ALONE and p != "clear"], True)
seen = {}


def sky(tree, name, spot, normal):
    key = (name, *(round(v, 3) for v in (*spot, *normal)))
    if key not in seen:
        start, free, all_ = spot + normal * 0.004, 0.0, 0.0
        for way in ball:
            weight = way.dot(normal)
            if weight > 0.02:
                all_ += weight
                far = tree.ray_cast(start, way, FAR)[3]
                free += weight * (1 if far is None else (far / FAR) ** 0.7)
        seen[key] = free / all_
    return seen[key]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
look = bpy.data.materials.new("mat_home")
look.use_nodes = True
report = {}
for name, faces in parts.items():
    tree = tree_of([name], False) if name in ALONE else whole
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
            total = sum((n for n in near[spot(c, skin)] if n.length > 1e-10 and n.normalized().dot(own) > limit), V(0, 0, 0))
            n = total.normalized() if total.length > 1e-10 else own
            same = (skin, piece, *(round(v, 3) for v in (*c, *n)))
            if same not in known:
                known[same] = len(points)
                points.append(V(c.x, -c.z, c.y))
                normals.append(V(n.x, -n.z, n.y))
                inward = c + (middle - c) * min(0.2, 0.03 / max(0.001, (middle - c).length))
                uvs.append(((PIECES.index(piece) + 0.5) / 32, 0.95 - 0.9 * sky(tree, name, inward, n)))  # the file counts from the other end
            ids.append(known[same])
        index += [(ids[0], ids[k], ids[k + 1]) for k in range(1, len(ids) - 1) if len({ids[0], ids[k], ids[k + 1]}) == 3]
    index = [t for t in index if area([points[i] for i in t]).length > 1e-8]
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
        "degenerateFaces": sum(area([points[i] for i in t]).length < 1e-9 for t in index),
        "bounds": [[round(f(c[i] for c in map(lambda p: (p.x, p.z, -p.y), points)), 5) for i in range(3)] for f in (min, max)]}
if WHICH == "flat" and report["flat"]["bounds"][1][1] > 0.84:
    raise SystemExit(f"Something stands higher than the router: {report['flat']['bounds']}")

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=False, export_extras=False, export_animations=False,
    export_cameras=False, export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True,
    export_normals=True, export_vertex_color="NONE")
json.dump(report, open(os.path.splitext(OUT)[0] + ".source.json", "w"), indent=1)
print("MADE", json.dumps(report))
