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
PIECES = ["seat", "seam", "battery", "module", "frame", "bright", "disc", "dash", "caliper", "paint", "trim", "gloss", "gap", "window", "clear",
          "white", "lens", "red", "tyre", "rimdark", "edge"]

# These numbers are in the page's code as well (car.ts), because things that it draws itself stand there.
AXLE, TRACK, R = 1.35, 0.785, 0.34
RAIL_Y, RAIL_Z = 0.24, 0.4
SPRING_Y, SPRING_Z = 0.8, 0.5
MOTOR_X = -AXLE + 0.27

V = lambda *at: Vector(at)
DOWN = (0, -1, 0)
parts = {}  # name -> [(corners, piece, which skin, how its corners lean if that is known)]
skins = 0


def add(part, piece, *shapes, limit=-2, leans=None):
    """
    Each shape is a list of faces, and a face is a list of corners. Faces that meet look round together. With a `limit`, only those
    that lean alike do: 1 is exactly alike, and 0 is a right angle.
    """
    global skins
    for faces in shapes:
        skins += 1
        for n, corners in enumerate(faces):
            if leans:
                parts.setdefault(part, []).append((corners, piece, (skins, limit), leans[n]))
                continue
            here = []
            for c in corners:
                if not here or (c - here[-1]).length > 1e-6:
                    here.append(c)
            if (here[0] - here[-1]).length < 1e-6:
                here.pop()
            if len(here) > 2:
                parts.setdefault(part, []).append((here, piece, (skins, limit), None))


# ---------- shapes
def area(face):
    """The way out of a face, as long as the face is large."""
    total = V(0, 0, 0)
    for i in range(1, len(face) - 1):
        total += (face[i] - face[0]).cross(face[i + 1] - face[0])
    return total / 2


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


for z0, z1 in ((0.0, 0.1), (0.108, 0.54)):
    add("inside", "seat", cushion((-0.86, 0.72), 0.12, 0.48, 0.14 if z0 else 0.125, z0 - (0.05 if not z0 else 0), z1, 0.04),
        cushion((-1.145, 0.875), 0.42 + math.pi / 2, 0.36, 0.13 if z0 else 0.115, z0 - (0.05 if not z0 else 0), z1, 0.04))
add("inside", "seam", bar(V(-0.64, 0.3, 0.54), V(-0.64, 0.68, 0.54), 0.018))  # the bench rests on it, and on the electronics
PROFILE = [(0.585, 0.835), (0.6, 0.885), (0.65, 0.915), (0.74, 0.93), (0.9, 0.935), (1.05, 0.925), (1.02, 0.83), (0.8, 0.775), (0.63, 0.79)]
rows = []
for z, back_, down in ((-0.0, 0, 0), (0.2, 0, 0), (0.42, -0.012, -0.012), (0.6, -0.03, -0.04), (0.7, -0.05, -0.07), (0.725, -0.08, -0.09)):
    rows.append([V(x + (0.03 - back_ if x < 0.7 else 0), y + (down if y > 0.85 else -down * 0.4), z) for x, y in PROFILE])
faces = loft(rows)
add("inside", "dash", faces[:-2] + faces[-1:], limit=0.3)
add("inside", "seam", moved(block(0.012, 0.022, 0.5, 0.003), 0.61, 0.855, 0.36, 0.35))  # the slot where the air comes out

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

# ---------- the body: one side of its skin, drawn flat and then laid on the shape of the car
def line(*points):
    """A smooth line through points whose first number rises."""
    def value(x):
        i = 0
        while i < len(points) - 2 and x > points[i + 1][0]:
            i += 1
        at = lambda k: points[min(len(points) - 1, max(0, k))]
        (x0, y0), (x1, y1) = at(i), at(i + 1)
        def way(k):
            (xa, ya), (xb, yb) = at(k - 1), at(k + 1)
            return (yb - ya) / ((xb - xa) or 1) * (x1 - x0)
        t = min(1, max(0, (x - x0) / (x1 - x0)))
        a, b = t * t * (3 - 2 * t), t * (1 - t)
        return y0 + (y1 - y0) * a + b * ((1 - t) * way(i) - t * way(i + 1))
    return value


TAIL, NOSE = -2.26, 2.28
# Along the car: the middle of the roof and the glass, the middle of the hood and the lid behind, the crests over the wheels, and the lower edge.
top = line((-2.0, 0.985), (-1.7, 1.1), (-1.3, 1.295), (-0.8, 1.46), (-0.2, 1.53), (0.3, 1.46), (0.8, 1.235), (1.15, 1.03), (1.42, 0.895))
mid = line((TAIL, 0.915), (-2.1, 0.96), (-1.7, 0.97), (0, 0.92), (1.42, 0.895), (1.7, 0.83), (1.95, 0.75), (2.12, 0.67), (2.22, 0.6), (NOSE, 0.54))
crest = line((TAIL, 0.9), (-2.05, 0.985), (-1.4, 1.025), (-0.7, 0.955), (0, 0.925), (0.7, 0.93), (1.3, 0.96), (1.65, 0.915), (1.95, 0.79), (2.12, 0.69), (2.22, 0.61), (NOSE, 0.545))
sill = line((TAIL, 0.36), (-2.05, 0.26), (-1.8, 0.2), (0, 0.19), (1.85, 0.19), (2.12, 0.2), (NOSE, 0.25))
# Half the width. It is widest over the wheels. Seen from above, the front is round.
ROUND = (1.65, 1.8, 1.92, 2.0, 2.07, 2.13, 2.18, 2.22, 2.25, NOSE)
wide = line((TAIL, 0.6), (-2.245, 0.675), (-2.21, 0.75), (-2.13, 0.82), (-1.95, 0.89), (-1.4, 0.94), (-0.7, 0.895), (0, 0.88), (0.7, 0.895), (1.35, 0.93),
            *((x, 0.9 * (1 - max(0, (x - 1.6) / 0.708) ** 3) ** 0.42) for x in ROUND))
FRONT, BACK, GLASS = 1.42, -2.0, 0.8  # how far the glass reaches along the car, and to each side


def base(x, less=0.0):
    """Seen from above, the glass is a drop: this is half its width."""
    far = x / ((FRONT if x > 0 else -BACK) - 1.4 * less) * (1 if x > 0 else -1)
    return (GLASS - less) * max(0, 1 - far ** 2.4) ** 0.5


ARCH = R + 0.05
MIDDLE, ROOF = 0.5, 1.15  # places on the flat drawing: about halfway from the side to the middle of the car, and the middle
near_wheel = lambda x: min(abs(x - AXLE), abs(x + AXLE))
high_ = lambda x: crest(x) - 0.065  # where the side ends and the top begins


def low_(x):
    off = near_wheel(x)
    return max(sill(x), R + math.sqrt(ARCH ** 2 - off ** 2) if off < ARCH else 0)


def side_at(q):
    """How far out a place of the drawing is, as a share of the width there."""
    return 1 - 0.9 * q if q <= MIDDLE else 0.55 * (ROOF - q) / (ROOF - MIDDLE)


def on(x, z):
    """The place on the drawing that lies this far from the middle."""
    share = z / wide(x)
    return (x, (1 - share) / 0.9 if share > 0.55 else ROOF - share / 0.55 * (ROOF - MIDDLE))


def deck(x, share):
    """The body without its glass: a hollow in the middle, and a crest on each side that rolls over into the side."""
    m, c = mid(x), crest(x)
    if share < 0.78:
        t = share / 0.78
        return m + (c - m) * t * t * (3 - 2 * t)
    return c - 0.065 * (1 - math.sqrt(max(0, 1 - ((share - 0.78) / 0.22) ** 2)))


def skin(x, q):
    """Where a point of the flat drawing is. Below 0 it is on the side, and from there it goes over the top to the middle."""
    w, high = wide(x), high_(x)
    swell = lambda v, middle, half: math.exp(-(((v - middle) / half) ** 2))
    if q <= 0:
        y = high + q
        up = min(1, max(0, (y - 0.2) / (high - 0.2)))
        z = w * (1 - 0.075 * (1 - up) ** 2)
        ends = min(1, max(0, (1.15 - abs(x)) / 0.5))  # between the wheels the side is hollow
        z -= 0.05 * ends * ends * (3 - 2 * ends) * swell(up, 0.42, 0.25)
        for middle in (AXLE, -AXLE):  # the skin swells a little around each wheel
            z += 0.018 * swell(max(0, math.hypot(x - middle, y - R) - ARCH), 0, 0.08)
        # Under the lines of light the skin goes in, so that they lie on an edge.
        far = min(1, max(0, (abs(x) - 1.7) / 0.5))
        hollow = far * far * (3 - 2 * far) * swell(y, 0.345 if x > 0 else 0.62, 0.075 if x > 0 else 0.1)
        return V(x - math.copysign(0.045 if x > 0 else 0.03, x) * hollow, y, z - (0.03 if x > 0 else 0.015) * hollow)
    share = min(1, max(0, side_at(q)))
    z, y, half = w * share, deck(x, share), base(x)
    if z < half:
        foot_ = deck(x, half / w)
        y = max(y, foot_ + (top(x) - foot_) * (1 - (z / half) ** 3.2))
    return V(x, y, z)


def lean(x, q):
    """Which way the skin faces there."""
    h = 0.012
    along = skin(min(NOSE, x + h), q) - skin(max(TAIL, x - h), q)
    if q <= 0:  # along the car at the same height, or an arch would bend it
        y = high_(x) + q
        a, b = min(NOSE, x + h), max(TAIL, x - h)
        along = skin(a, min(0, y - high_(a))) - skin(b, min(0, y - high_(b)))
    n = along.cross(skin(x, min(ROOF, q + h)) - skin(x, q - h))
    if q > ROOF - 1e-6:
        n.z = 0
    n = (n if n.dot(V(0, 0.3, 1)) > 0 or n.y > 0 else -n).normalized()
    # Where the skin meets the flat end behind, it leans half its way. So no edge shows there. In front it is round.
    return (n - V(1 if x < TAIL + 1e-4 else 0, 0, 0)).normalized()


def smooth(points, corner, closed=True):
    """The same outline with round corners."""
    out, n = [], len(points)
    for i, p in enumerate(points):
        p, a, b = Vector(p), Vector(points[i - 1]), Vector(points[(i + 1) % n])
        if not closed and i in (0, n - 1):
            out.append(tuple(p))
            continue
        r = min(corner, (a - p).length * 0.45, (b - p).length * 0.45)
        a, b = p + (a - p).normalized() * r, p + (b - p).normalized() * r
        for t in (0, 0.33, 0.67, 1):
            out.append(tuple(a * (1 - t) ** 2 + p * 2 * t * (1 - t) * 0.92 + p * 2 * t * (1 - t) * 0.08 + b * t * t))
    return out


def strip(points, half):
    """A thin line as an outline."""
    left, right = [], []
    for i, p in enumerate(points):
        a, b = Vector(points[max(0, i - 1)]), Vector(points[min(len(points) - 1, i + 1)])
        way = (b - a).normalized()
        side = Vector((-way.y, way.x)) * half
        left.append(tuple(Vector(p) + side))
        right.append(tuple(Vector(p) - side))
    return left + right[::-1]


def along(x0, x1, q, n):
    return [(x0 + (x1 - x0) * i / n, q(x0 + (x1 - x0) * i / n) if callable(q) else q) for i in range(n + 1)]


bottom = lambda x, more=0.0: low_(x) - high_(x) + more
at = lambda x, y: (x, y - high_(x))  # a place on the side at a height above the road


def clear(outline):
    """A clear panel with a bright cut edge, 9 mm wide, so that one sees that it is there."""
    draw("panes", "edge", outline)
    n, turn = len(outline), 0
    for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1]):
        turn += x0 * y1 - x1 * y0
    inner = []
    for i, p in enumerate(outline):
        way = Vector(outline[(i + 1) % n]) - Vector(outline[i - 1])
        inner.append(tuple(Vector(p) + Vector((-way.y, way.x)).normalized() * (0.009 if turn > 0 else -0.009)))
    draw("panes", "clear", inner)


box = lambda x0, x1, q0, q1: [(x0, q0), (x1, q0), (x1, q1), (x0, q1)]
# Later ones lie on top of earlier ones: (part, piece, outline).
REGIONS = []
draw = lambda part, piece, outline: REGIONS.append((part, piece, outline))
draw("paint", "paint", box(TAIL, NOSE, -1, ROOF))
# One dome of dark glass, in a slim dark frame. Two thin bars run from the hood over the side windows to the lid behind.


def drop(less):
    """The outline of the glass, or `less` metres inside of it."""
    ends = [(BACK + 1.4 * less) * math.sin(math.pi / 2 * i / 18) for i in range(18, 0, -1)] + [(FRONT - 1.4 * less) * math.sin(math.pi / 2 * i / 16) for i in range(17)]
    return [(ends[0], ROOF + 0.02)] + [on(x, base(x, less)) for x in ends] + [(ends[-1], ROOF + 0.02)]


draw("paint", "paint", drop(-0.02))  # an even row of corners round the frame, or its shade on the paint would have teeth
draw("paint", "trim", drop(0))
draw("panes", "window", drop(0.032))
bar_ = [(1.05, base(1.05) - 0.02), (0.86, 0.6), (0.6, 0.53), (0.3, 0.49), (-0.1, 0.475), (-0.5, 0.47), (-0.9, 0.46), (-1.25, 0.45), (-1.5, base(-1.5) - 0.02)]
draw("paint", "trim", strip([on(x, z) for x, z in bar_], 0.021))
# One long panel between the wheels is clear, so that one sees the battery, the cables and the motor.
around = lambda middle, more, a, b, n: [at(middle + (ARCH + more) * math.cos(t), R + (ARCH + more) * math.sin(t)) for t in [math.radians(a + (b - a) * i / n) for i in range(n + 1)]]
clear(smooth([at(0.6, 0.285), (0.84, -0.33), (0.8, -0.1), (0.4, -0.085), (-0.3, -0.085), (-0.98, -0.1), *around(-AXLE, 0.07, 52, 12, 4)[1:-1], at(-0.86, 0.285)], 0.06))
# So are the panels over the wheels, up to the lid behind and the hood in front. There one sees what holds the wheels.
clear(smooth([(-1.87, -0.09), (-1.79, 0.08), (-1.6, 0.125), (-1.2, 0.125), (-1.02, 0.05), (-0.99, -0.12)], 0.09, False) + around(-AXLE, 0.05, 32, 140, 9))
clear(smooth([(0.93, -0.36), (0.93, -0.05), (1.02, 0.14), (1.25, 0.23), (1.52, 0.22), (1.72, 0.1), (1.76, -0.06)], 0.09, False) + around(AXLE, 0.05, 40, 155, 9))
# Few gaps: only the door.
for points in ([(0.885, -0.75), (0.885, -0.3), (0.87, -0.05), on(0.85, base(0.85))], [at(-0.93, 0.6), (-0.95, -0.12), (-0.86, 0.02), on(-0.78, base(-0.78))]):
    draw("paint", "gap", strip(points, 0.003))
def band(places, height, half):
    """A band along the side at a height, on past the end of the car."""
    return [at(x, height(x) - half) for x in places] + [at(x, height(x) + half) for x in reversed(places)]


# Two bars of light: a white one round the whole front, and a red one from side to side behind. Each lies in a channel that is pressed
# into the body. Its edges are rolled, its ends are round, and it is widest at the corners of the car.
FRONT_LIGHT, TAIL_LIGHT = 0.44, 0.775
bow = line((1.66, 0.62), (1.9, 0.55), (2.1, 0.475), (2.2, 0.445), (NOSE, FRONT_LIGHT), (NOSE + 0.02, FRONT_LIGHT))
wing = line((TAIL, TAIL_LIGHT), (-2.15, 0.782), (-1.95, 0.82), (-1.85, 0.85))
# The height of its middle, half its width, where its round end has its middle, how deep it is, and its places along the car.
BARS = {
    1: (bow, line((1.8, 0.036), (1.98, 0.046), (2.12, 0.042), (NOSE, 0.031), (NOSE + 0.02, 0.031)), 1.87, 0.02, [1.94, 2.0, 2.06, 2.11, 2.155, 2.19, 2.218, 2.24, 2.256, 2.267, NOSE]),
    -1: (wing, line((TAIL, 0.031), (-2.18, 0.04), (-2.08, 0.043), (-1.9, 0.036)), -2.0, 0.018, [-2.05, -2.1, -2.14, -2.175, -2.2, -2.22, -2.236, -2.249, TAIL]),
}
ROLL, RIM, BED, BAR = 1.25, 0.94, 0.74, 0.52  # shares of half its width: where the edge starts to roll in, where it gets dark, the bed, and the bar of light


def in_channel(x, y):
    """How far a place is from the middle of the channel, as a share of half its width, and how deep the channel is."""
    middle, wide, end_, deep, _ = BARS[1 if x > 0 else -1]
    past = max(0, abs(end_) - abs(x))
    here = end_ if past else x
    return math.hypot(past, y - middle(here)) / wide(here), deep


def depth(x, y, bar_too=True):
    share, deep = in_channel(x, y)
    if share < BAR and bar_too:
        return deep * (1 - 1.05 * math.sqrt(1 - (share / BAR) ** 2))
    t = min(1, max(0, (ROLL - share) / (ROLL - BED)))
    return deep * t * t * (3 - 2 * t)


def pressed(c, n, x, y):
    """The place `c` on the smooth skin that faces `n`, and how it faces, once the channel is pressed in."""
    h = 0.001
    if in_channel(x, y)[0] > ROLL + 0.1:
        return c, n
    slope = V((depth(x + h, y, False) - depth(x - h, y, False)) / (2 * h), (depth(x, y + h, False) - depth(x, y - h, False)) / (2 * h), 0)
    return c - n * depth(x, y), (n + slope - n * slope.dot(n)).normalized()


ROWS = []
GLOW = {}  # how bright the light is at a corner: less at the edges of a bar, so that it looks round


def glows(c, x, y):
    GLOW[tuple(round(v, 4) for v in c)] = 0.14 + 0.86 * max(0, 1 - (in_channel(x, y)[0] / BAR) ** 2) ** 0.8


def around_bar(way, share):
    """The line round the channel at a share of half its width."""
    middle, wide, end_, _, places = BARS[way]
    r, past = share * wide(end_), (NOSE + 0.02) if way > 0 else (TAIL - 0.02)
    edge_ = lambda side: [at(x, middle(x) + side * share * wide(x)) for x in places]
    last = [(past, edge_(side)[-1][1]) for side in (-1, 1)]
    turn = [at(end_ - way * r * math.cos(t), middle(end_) + r * math.sin(t)) for t in [math.pi / 2 - math.pi * i / 6 for i in range(7)]]
    return turn + edge_(-1) + last + edge_(1)[::-1]


for way, part, piece in ((1, "lamps", "white"), (-1, "tail", "red")):
    for share in (ROLL, 1.08):
        draw("paint", "paint", around_bar(way, share))
    draw("paint", "gloss", around_bar(way, RIM))
    for share in (BAR, 0.43, 0.28, 0.07):
        draw(part, piece, around_bar(way, share))
    # Even rows of corners above and below, or the shade on the paint there would have teeth.
    middle, places = BARS[way][0], BARS[way][4]
    for off in (0.085, -0.085):
        ROWS.append(band(places, lambda x: middle(x) + off, 0.013))
ROWS.append(band(BARS[1][4][1:7], lambda x: 0.325, 0.012))
draw("lamps", "white", band([-0.88 + 0.16 * i for i in range(12)], lambda x: 0.235, 0.004))
# The dark lower edges.
lip = BARS[1][4][2:]
draw("paint", "trim", [at(1.9, 0.1), at(1.9, 0.235), at(1.94, 0.248), at(2.0, 0.268), *[at(x, 0.285) for x in lip], (NOSE + 0.02, at(NOSE, 0.285)[1]), (NOSE + 0.02, -1)])
draw("paint", "trim", [(x, bottom(x, 0.026)) for x, _ in along(-0.93, 0.93, 0, 14)] + box(-0.93, 0.93, -1, -1)[1::-1])
draw("paint", "trim", [(TAIL - 0.02, at(TAIL, 0.52)[1]), at(TAIL, 0.52), at(-2.19, 0.5), at(-2.05, 0.36), at(-1.93, 0.27), (-1.93, -1), (TAIL - 0.02, -1)])
# The outer edge of the drawing, with a corner wherever an arch begins.
E = 1e-4
xs = sorted({*(round(TAIL + (NOSE - TAIL) * i / 34, 5) for i in range(35)), -2.24, -2.2})
xs = [x for x in xs if near_wheel(x) > ARCH + 0.02]
for m in (AXLE, -AXLE):
    xs += [m - ARCH - E, m + ARCH + E] + [m - (ARCH - E) * math.cos(math.pi * i / 16) for i in range(17)]
xs = [x for x in sorted(xs) if TAIL <= x <= NOSE]
rim = [(x, bottom(x)) for x in xs]
sides = [-0.12, 0.0, 0.03, 0.07, 0.12, 0.18, 0.25, 0.33, 0.41, MIDDLE, 0.61, 0.73, 0.86]  # like the rows inside
edge = rim + [(NOSE, q) for q in sides if q > bottom(NOSE)] + [(x, ROOF) for x in sorted({*(TAIL + (NOSE - TAIL) * i / 24 for i in range(24)), NOSE, 2.05, 2.11, 2.16, 2.2, 2.235, 2.262, -2.16, -2.21, -2.24}, reverse=True)] \
    + [(TAIL, q) for q in reversed(sides) if q > bottom(TAIL)]


def inside(p, outline):
    x, y, hit = p[0], p[1], False
    for (x0, y0), (x1, y1) in zip(outline, outline[1:] + outline[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def cut(outline, step):
    """The same outline with more points on its long sides, so that it can follow the shape of the car."""
    out = []
    for a, b in zip(outline, outline[1:] + outline[:1]):
        n = max(1, math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        out += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return out


from mathutils.geometry import delaunay_2d_cdt
flat, lines = [], []


def outline_in(points):
    first = len(flat)
    flat.extend(Vector(p) for p in points)
    lines.extend((first + i, first + (i + 1) % len(points)) for i in range(len(points)))


outline_in(edge)
for _, _, outline in REGIONS[1:]:
    outline_in(cut([(min(NOSE + 0.02, max(TAIL - 0.02, x)), min(ROOF + 0.02, q)) for x, q in outline], 0.16))
for row in ROWS:
    outline_in(row)
segments = [(flat[a], flat[b]) for a, b in lines]


def clear_of(p, room):
    for a, b in segments:
        way = b - a
        t = 0 if way.length < 1e-9 else min(1, max(0, (p - a).dot(way) / way.length_squared))
        if (a + way * t - p).length < room:
            return False
    return True


inner = []
stations = [-2.247, -2.225, -2.19, -2.13, -2.05, *[-1.95 + 0.135 * i for i in range(29)], 1.92, 1.99, 2.05, 2.11, 2.16, 2.2, 2.235, 2.262]
for x in stations:
    for q in (-0.62, -0.5, -0.4, -0.3, -0.21, -0.14, -0.07, 0.0, 0.03, 0.07, 0.12, 0.18, 0.25, 0.33, 0.41, MIDDLE, 0.61, 0.73, 0.86, 1.0):
        if q > bottom(x) + 0.02:
            inner.append(Vector((x, q)))
flat += [p for p in inner if clear_of(p, 0.032)]
points, _, triangles, *_ = delaunay_2d_cdt(flat, lines, [], 0, 1e-5)
edge_ = [tuple(p) for p in edge]
leans = {}
for tri in triangles:
    middle = sum((points[i] for i in tri), Vector((0, 0))) / 3
    if not inside(middle, edge_):
        continue
    part, piece, _ = next(r for r in reversed(REGIONS) if inside(middle, r[2]))
    face = []
    for i in tri:
        x, q = points[i]
        x, q = min(NOSE, max(TAIL, x)), min(ROOF, q)
        c, n = pressed(skin(x, q), lean(x, q), x, high_(x) + q)
        leans[tuple(round(v, 5) for v in c)] = n
        if part in ("lamps", "tail") and high_(x) + q > 0.4:
            glows(c, x, high_(x) + q)
        face.append(c)
    if (face[1] - face[0]).cross(face[2] - face[0]).dot(leans[tuple(round(v, 5) for v in face[0])]) < 0:
        face.reverse()
    if (face[1] - face[0]).cross(face[2] - face[0]).length > 1e-10:
        add(part, piece, [face], leans=[[leans[tuple(round(v, 5) for v in c)] for c in face]])

# The two ends, and the inner edge of the skin.
def end(x, way, pieces):
    """The flat end of the car, a little round toward the middle."""
    column = sorted({(round(p[1], 5)) for t in triangles for p in (points[i] for i in t) if abs(p[0] - x) < 1e-4 and bottom(x) - 1e-4 <= p[1] <= ROOF + 1e-4})
    for a, b in zip(column, column[1:]):
        rows_ = [(skin(x, q), lean(x, q), high_(x) + q) for q in (a, b)]
        for f, g in ((1, 0.62), (0.62, 0.3), (0.3, 0)):
            face, turns, piece = [], [], pieces((rows_[0][2] + rows_[1][2]) / 2)
            for i, k in ((0, f), (0, g), (1, g), (1, f)):
                c, n, y = rows_[i]
                # Toward the middle it faces ahead more, and up as much as at its sides.
                c, n = pressed(V(c.x + 0.03 * way * (1 - k * k), c.y, c.z * k), V(n.x + way * (1 - k) * abs(n.z), n.y, n.z * k).normalized(), x, y)
                if piece[0] != "paint":
                    glows(c, x, y)
                face.append(c)
                turns.append(n)
            if way < 0:
                face, turns = face[::-1], turns[::-1]
            add(*piece, [face], leans=[turns])




def kinds(x, part, piece, dark):
    """What lies at which height on a flat end: a bar of light in its dark bed, and a dark lower edge."""
    share = lambda y: in_channel(x, y)[0]
    return lambda y: (part, piece) if share(y) < BAR else ("paint", "gloss" if share(y) < RIM else "trim" if y < dark else "paint")


end(NOSE, 1, kinds(NOSE, "lamps", "white", 0.285))
end(TAIL, -1, kinds(TAIL, "tail", "red", 0.52))
rows = [skin(x, bottom(x)) for x in xs]
# In an arch the edge goes in by 5 cm. Elsewhere it goes farther in, under the car.
inner_ = [p - V(0, 0, 0.05 if near_wheel(p.x) < ARCH + 0.001 else min(0.1, p.z)) for p in rows]
add("paint", "trim", [[a, b, d, c] for a, b, c, d in zip(rows, rows[1:], inner_, inner_[1:])], limit=0.5)
# ---------- a fifth of one wheel, seen from its middle, with the outside at z > 0
TYRE = [(0.232, 0.088, "tyre"), (0.246, 0.104, "tyre"), (0.272, 0.114, "tyre"), (0.302, 0.112, "tyre"), (0.322, 0.1, "tyre"), (0.335, 0.08, "tyre"),
        (R, 0.055, "gap"), (R, 0.045, "tyre"), (R, 0.006, "gap"), (R, -0.006, "tyre"), (R, -0.045, "gap"), (R, -0.055, "tyre"),
        (0.335, -0.08, "tyre"), (0.302, -0.112, "tyre"), (0.262, -0.112, "tyre"), (0.232, -0.088, "tyre")]
# A closed disc, hollow like a dish, with a round hub. So the air slips past.
DISH = [(0.036, 0.081, "paint"), (0.05, 0.077, "paint"), (0.056, 0.066, "paint"), (0.06, 0.05, "gap"), (0.068, 0.0485, "paint"), (0.1, 0.0515, "paint"), (0.15, 0.067, "paint"),
        (0.19, 0.0865, "paint"), (0.212, 0.0965, "paint"), (0.223, 0.0965, "gap"), (0.228, 0.09, "gap"), (0.234, 0.09, "gap")]
RIM = [(0.234, -0.09, "bright"), (0.222, -0.088, "bright"), (0.205, -0.08, "rimdark"), (0.205, 0.03, "rimdark"), (0.045, 0.03, "rimdark")]
FIFTH, STEPS = 2 * math.pi / 5, 8


def turned(rows, part):
    for (r0, z0, piece), (r1, z1, _) in zip(rows, rows[1:]):
        for k in range(STEPS):
            a, b = FIFTH * k / STEPS, FIFTH * (k + 1) / STEPS
            face = [V(r * math.cos(t), r * math.sin(t), z) for r, z, t in ((r0, z0, a), (r1, z1, a), (r1, z1, b), (r0, z0, b))]
            normal = V((z0 - z1) * math.cos((a + b) / 2), (z0 - z1) * math.sin((a + b) / 2), r1 - r0)
            yield part, piece, face, normal


def lathed(rows, flip_=False):
    """Turned about the axle. Its corners lean as those of the whole ring do, also where a fifth ends."""
    slopes = []
    for (r0, z0, _), (r1, z1, _) in zip(rows, rows[1:]):
        slopes.append(Vector((z0 - z1, r1 - r0)).normalized() * (-1 if flip_ else 1))
    at_ = lambda i: (slopes[max(0, i - 1)] + slopes[min(len(slopes) - 1, i)])
    for i, ((r0, z0, piece), (r1, z1, _)) in enumerate(zip(rows, rows[1:])):
        for k in range(STEPS):
            a, b = FIFTH * k / STEPS, FIFTH * (k + 1) / STEPS
            corners_ = [(r0, z0, a, i), (r1, z1, a, i + 1), (r1, z1, b, i + 1), (r0, z0, b, i)]
            face = [V(r * math.cos(t), r * math.sin(t), z) for r, z, t, _ in corners_]
            turns = []
            for _, _, t, j in corners_:
                s = at_(j).normalized()
                if s.dot(slopes[i]) < 0.6:
                    s = slopes[i]
                turns.append(V(s.x * math.cos(t), s.x * math.sin(t), s.y).normalized())
            if (face[1] - face[0]).cross(face[2] - face[0]).dot(turns[0]) < 0:
                face, turns = face[::-1], turns[::-1]
            add("tyre", piece, [face], leans=[turns])


lathed(TYRE)
lathed(RIM)
lathed(DISH)
add("tyre", "paint", [[V(0, 0, 0.082), *[V(0.036 * math.cos(FIFTH * k / 4), 0.036 * math.sin(FIFTH * k / 4), 0.081) for k in range(5)]]], leans=[[V(0, 0, 1)] * 6])
# A dark slot in each fifth, or nobody would see the wheel turn.
dish = line(*((r, z) for r, z, _ in DISH[4:9]))
slot = []
for i in range(7):
    r, wide_ = 0.105 + 0.1 * i / 6, 0.0085 * math.sin(math.pi * (i + 0.35) / 6.7) ** 0.6
    turn = 0.2 + 0.75 * (i / 6) ** 1.3
    slot.append([V(r * math.cos(turn) - k * wide_ * math.sin(turn), r * math.sin(turn) + k * wide_ * math.cos(turn), dish(r) + 0.002) for k in (-1, 1)])
add("spokes", "gap", [[a[0], b[0], b[1], a[1]] for a, b in zip(slot, slot[1:])])

# ---------- a plain block of the car's outline, which only throws the shadow
# It is closed below, in front and behind, or the sun would shine through it.
places = [TAIL, -2.0, -1.5, -0.9, -0.2, 0.4, 0.85, 1.2, 1.5, 1.9, 2.15, NOSE]
rows_ = [[V(x, sill(x), 0), skin(x, sill(x) - high_(x)), *[skin(x, q) for q in (0, 0.12, 0.3, MIDDLE, 0.8, ROOF)]] for x in places]
add("hull", "gap", [[a[i], b[i], b[i + 1], a[i + 1]] for a, b in zip(rows_, rows_[1:]) for i in range(len(a) - 1)] + [rows_[0], rows_[-1][::-1]])

# ---------- how the corners lean, and how much sky each of them sees
MIRRORED = {"floor", "inside", "seat", "paint", "panes", "lamps", "tail", "hull"}
WHEEL = {"tyre", "spokes"}
CLEAR = {"panes", "lamps", "tail", "hull"}  # they keep no light away
# Where the page puts the parts, for the shade that they throw on each other.
PLACES = {"corner": [V(x, R, TRACK) for x in (AXLE, -AXLE)], "seat": [V(0, 0, 0.37), V(0, 0, -0.37)]}
flip = lambda face: [V(c.x, c.y, -c.z) for c in reversed(face)]
everything, wheel = [[V(-9, 0, -9), V(-9, 0, 9), V(9, 0, 9), V(9, 0, -9)]], []
for name, faces in parts.items():
    if name in CLEAR:
        continue
    some = [f[0] for f in faces]
    if name in WHEEL:
        some = [[Matrix.Rotation(FIFTH * k, 3, "Z") @ c for c in f] for f in some for k in range(5)]
        wheel += some
    if name in MIRRORED:
        some = some + [flip(f) for f in some]
    for place in PLACES["corner"] if name in WHEEL else PLACES.get(name, [V(0, 0, 0)]):
        put = [[c + place for c in f] for f in some]
        everything += put + ([flip(f) for f in put] if name == "corner" or name in WHEEL else [])


def tree_of(faces):
    corners, polygons = [], []
    for face in faces:
        polygons.append(tuple(range(len(corners), len(corners) + len(face))))
        corners += face
    return BVHTree.FromPolygons(corners, polygons)


# A wheel turns, so only its own parts may darken it.
trees = {False: tree_of(everything), True: tree_of(wheel)}
golden, RAYS, FAR = math.pi * (3 - math.sqrt(5)), int(os.environ.get("RAYS", 160)), 0.55
ball = []
for i in range(RAYS):
    y = 1 - 2 * (i + 0.5) / RAYS
    ball.append(V(math.sqrt(1 - y * y) * math.cos(golden * i), y, math.sqrt(1 - y * y) * math.sin(golden * i)))
seen = {}


def sky(at, normal, alone):
    key = (alone, *(round(v, 4) for v in (*at, *normal)))
    if key not in seen:
        start, open_, whole = at + normal * 0.004, 0.0, 0.0
        for way in ball:
            weight = way.dot(normal)
            if weight <= 0.02:
                continue
            whole += weight
            far = trees[alone].ray_cast(start, way, FAR)[3]
            open_ += weight * (1 if far is None else far / FAR)
        seen[key] = open_ / whole
    return seen[key]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system, scene.unit_settings.scale_length = "METRIC", 1.0
look = bpy.data.materials.new("mat_car")
look.use_nodes = True
report = {}
for name, faces in parts.items():
    # Large faces decide how a corner leans, so flat things stay flat and only their edges look round.
    ways, near = [area(f[0]) for f in faces], {}
    key = lambda c, own_skin: (own_skin, round(c.x, 5), round(c.y, 5), round(c.z, 5))
    for way, (face, _, own_skin, known_) in zip(ways, faces):
        for c in face if known_ is None else []:
            near.setdefault(key(c, own_skin), []).append(way)
    place = PLACES.get(name, [V(0, 0, 0)])[0]
    points, index, normals, uvs, known = [], [], [], [], {}
    for way, (face, piece, own_skin, known_) in zip(ways, faces):
        own = way.normalized()
        around = []
        for c in face if known_ is None else []:
            total = sum((n for n in near[key(c, own_skin)] if n.length > 1e-12 and n.normalized().dot(own) > own_skin[1]), V(0, 0, 0))
            if name in MIRRORED and abs(c.z) < 1e-5 and abs(own.z) < 0.7:
                total.z = 0  # both halves lean alike where they meet
            around.append(total.normalized() if total.length > 1e-12 else own)
        around = around if known_ is None else known_
        ids = []
        for c, n in zip(face, around):
            # Corners that are alike in everything are one point, so the file stays small.
            same = (piece, *(round(v, 4) for v in (*c, *n)))
            if same not in known:
                known[same] = len(points)
                points.append(V(c.x, -c.z, c.y))
                normals.append(V(n.x, -n.z, n.y))
                uvs.append(((PIECES.index(piece) + 0.5) / 32, 0.95 - 0.9 * (GLOW.get(tuple(round(v, 4) for v in c), 1) if name in ("lamps", "tail") else sky(c + place, n, name in WHEEL))))  # the file counts from the other end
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
print("MADE", json.dumps(report))
