"""The furniture of a flat, and a kitchen with a fridge that is cut open. All of it is our own design, without makes, words or signs.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python build_home.py -- flat|kitchen OUT.glb

Made of nothing but this script. Each corner's texture coordinate says which piece it belongs to (`PIECES`), and how much of the room it
sees, so corners and the undersides of things are darker. Everything here is in metres, y up.

`flat` has the furniture of all five rooms where it stands, with its doors open. Everything in it is lower than the router.
`kitchen` has the row of cupboards, and the fridge in parts: its body, its door with the hinge at the origin, its glass, and the food.
"""
import bpy, json, math, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree

WHICH, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
OUT = os.path.abspath(OUT)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# The page gives each piece its colour, in this order.
PIECES = ["white", "cream", "linen", "sage", "sand", "oak", "walnut", "steel", "dark", "leaf", "moss", "plum", "stone", "glass", "foam", "straw", "milk", "lemon", "soil"]

V = lambda *at: Vector(at)
X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
parts = {}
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
    add("flat", "oak", box(1.72, 0.22, 2.04, 0, 0.08, 0, 0.012), box(1.78, 0.68, 0.06, 0, 0.06, -1.04, 0.02))
    for x in (-0.8, 0.8):
        add("flat", "oak", box(0.07, 0.1, 0.07, x, 0, 0.95, 0), box(0.07, 0.1, 0.07, x, 0, -0.95, 0))
    add("flat", "white", soft(1.66, 0.2, 1.98, 0, 0.27, 0, 14, 5, 24, 6))
    # A cover that hangs over the sides, folded back below the pillows.
    add("flat", "sage", soft(1.8, 0.27, 1.42, 0, 0.235, 0.33, 12, 4, 28, 8))
    add("flat", "linen", soft(1.81, 0.1, 0.34, 0, 0.425, -0.28, 10, 3, 24, 6))
    add("flat", "plum", soft(1.82, 0.05, 0.5, 0, 0.475, 0.66, 12, 3, 24, 4))
    for x in (-0.42, 0.42):
        add("flat", "white", soft(0.7, 0.15, 0.44, x, 0.44, -0.7, 4, 2.2, 20, 8))
        add("flat", "cream", soft(0.44, 0.13, 0.3, x * 0.9, 0.53, -0.52, 4, 2.2, 16, 8))


def sofa(w=2.2, seats=3, skin="linen", throw=True):
    d = 0.9
    add("flat", "walnut", *[bar((x, 0.0, z), (x * 0.98, 0.12, z * 0.95), 0.018, 8, 0.024) for x in (-w / 2 + 0.1, w / 2 - 0.1) for z in (-d / 2 + 0.1, d / 2 - 0.1)])
    add("flat", skin, soft(w, 0.2, d, 0, 0.1, 0, 12, 5, 24, 4), soft(w, 0.56, 0.24, 0, 0.18, -d / 2 + 0.12, 10, 3.2, 24, 6))
    for x in (-w / 2 + 0.1, w / 2 - 0.1):
        add("flat", skin, soft(0.2, 0.42, d - 0.02, x, 0.14, 0.01, 8, 3, 20, 6))
    inner = w - 0.4
    for k in range(seats):
        x = -inner / 2 + inner * (k + 0.5) / seats
        add("flat", skin, soft(inner / seats - 0.01, 0.17, 0.62, x, 0.27, 0.1, 9, 2.6, 20, 6))
        add("flat", skin, soft(inner / seats - 0.02, 0.36, 0.18, x, 0.39, -d / 2 + 0.29, 7, 2.4, 20, 6))
    if throw:
        add("flat", "straw", soft(0.36, 0.34, 0.13, -inner / 2 + 0.2, 0.42, -0.02, 5, 2.1, 16, 6))
        add("flat", "moss", soft(0.34, 0.32, 0.12, inner / 2 - 0.2, 0.42, -0.02, 5, 2.1, 16, 6))


def table(w, d, h, top="oak", legs="oak", r=0.02):
    add("flat", top, box(w, 0.035, d, 0, h - 0.035, 0, 0.01))
    add("flat", legs, box(w - 0.2, 0.06, 0.02, 0, h - 0.095, d / 2 - 0.08, 0), box(w - 0.2, 0.06, 0.02, 0, h - 0.095, -d / 2 + 0.08, 0))
    for x in (-1, 1):
        for z in (-1, 1):
            add("flat", legs, bar((x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)), (x * (w / 2 - 0.09), h - 0.035, z * (d / 2 - 0.09)), r * 0.7, 8, r))


def chair(seat="sand"):
    add("flat", "oak", *[bar((x * 0.2, 0, z * 0.2), (x * 0.17, 0.42, z * 0.17), 0.012, 6, 0.017) for x in (-1, 1) for z in (-1, 1)])
    add("flat", seat, soft(0.44, 0.06, 0.43, 0, 0.41, 0, 5, 3, 16, 4))
    add("flat", "oak", *[bar((x * 0.18, 0.42, -0.19), (x * 0.18, 0.74, -0.24), 0.012, 6) for x in (-1, 1)])
    add("flat", "oak", soft(0.43, 0.13, 0.03, 0, 0.64, -0.24, 6, 3, 16, 4))


def door(x, z, turn, long=0.86):
    """An open door, cut off like the walls. It hangs at the origin and reaches toward +x."""
    at(x, z, turn)
    add("flat", "white", box(long, 0.765, 0.04, long / 2, 0.005, 0, 0.004))
    add("flat", "cream", box(long - 0.24, 0.52, 0.048, long / 2, 0.13, 0, 0.004))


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
    plant("flat", -2.42, 0.1 - 0.02, 0.75)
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
    plant("flat", -1.68, 0.1, 0.72)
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
    plant("flat", 3.0, 0.05, 0.76)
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
    door(-2.5, 0.5, 97)
    door(-2, -0.5, 185)
    door(1.2, 0.5, -96 + 180)
    door(2.5, -1.4, 5)
    door(0.4, 1.4, 4)


# ---------- the kitchen of the fridge lab. The fridge stands in the middle with its front toward +x. Its near side, toward +z, is cut away.
def kitchen():
    import importlib  # noqa: the kitchen is in its own file, so that each stays readable
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    importlib.import_module("kitchen").build(globals())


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
