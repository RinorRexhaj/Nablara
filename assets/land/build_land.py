"""Land around a lab, worn by rain, with one picture that holds its colours and the shade of its woods.

  blender --background --factory-startup --python-exit-code 1 --python build_land.py -- valley out/raw.glb

Writes the land, a report, and `raw.json`: its lakes, and where its trees stand. The shade in the picture belongs to those
trees. Lengths in here are in units of `unit` metres, so that every land is some 100 units wide. The files are in metres.
"""
import json
import math
import os
import sys
import tempfile

import bpy
import numpy as np

WHICH, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
OUT = os.path.abspath(OUT)
os.makedirs(os.path.dirname(OUT), exist_ok=True)

# The land is a disc of `radius`, a strip that starts again after `round`, so that a lab can move it past forever, or a
# square that reaches into the mist, with its points and its picture finest around its `middle`.
LANDS = {
    # The roller coaster's park. `flat` is the level ground on which it stands: x and z, from and to.
    "valley": {
        "unit": 9.0,
        "radius": 42.0,
        "margin": 2.0,
        "rings": (88, 46, 2.1, 0.0),  # points around, rings, how much closer they are in the middle, and the first ring's radius
        "floor": -3 / 9.0,
        "flat": (-17.4, 12.6, -8.6, 10.2),
        "lake": (-7.0, -13.2, 8.6, 3.5),  # middle x and z, half its length and width
        "deep": 0.35,
        "water": 0.12,  # how far under the floor the water stands
        "level": [(7.5, -14.0, 2.6)],  # a terrace for the big wheel: x, z, how far around
        # No trees here: x and z from and to. The view from the front goes over the lake.
        "clear": [(-9.5, -2.2, -9.4, -4.0), (5.6, 9.6, -12.4, -9.5)],
        "grove": (-13.0, 8.0, -10.6, -4.7),  # single trees near the ride
        "sky": 4,  # how far away something can be and still throw shade
    },
    # The skater's frozen lake between snowy mountains. The ice lies at 0.
    "alps": {
        "unit": 1.0,
        "radius": 62.0,
        "margin": 2.0,
        "rings": (112, 42, 1.25, 11.0),
        "floor": 0.0,
        "lake": (1.5, 1.0, 15.5, 13.0),
        "deep": 2.6,
        "water": 0.0,
        "level": [],
        "ice": True,  # the lab draws it
        "quality": 60,
        "sky": 5,
    },
    # What the electric car drives past: fields, a lake, woods and hills. Its lab draws the first 15 units itself.
    "country": {
        "unit": 6.0,
        "round": 120.0,
        "from": -15.0,
        "to": -65.0,
        "strip": (100, 26, 1.25),  # points along it, rows, and how much closer the rows are in front
        "floor": 0.0,
        "lake": (14.0, -35.5, 16.0, 7.0),
        "deep": 0.5,
        "water": -0.75,
        "level": [],
        "sky": 4,
    },
    # What the plane flies past under the storm: fields, two lakes and high hills. Its lab draws the fields under the plane.
    "highland": {
        "unit": 60.0,
        "round": 130.0,
        "from": -33.0,
        "to": -150.0,
        "strip": (96, 34, 1.15),
        "picture": (1024, 896),
        "quality": 58,
        "wild": 0.9,  # how far the shores and the borders of the fields stray from a plain shape
        "floor": 0.0,
        "lake": (-22.0, -62.0, 17.0, 7.0),
        "more_lakes": [(35.0, -84.0, 13.0, 8.0)],
        "deep": 0.5,
        "water": -0.8,
        "level": [],
        "sky": 5,
    },
    # The country round the wind turbine, which stands at 0, 0. Its lab draws the water and the houses.
    "farmland": {
        "unit": 2.4,
        "reach": 1100 / 2.4,  # to each side, farther than anyone can see through the mist
        # Around this middle, points and picture are even and fine for `even` to each side. From there on they get coarser.
        "middle": (-20 / 2.4, -20 / 2.4),
        "even": 126 / 2.4,
        "cells": (96, 30),  # to each side together, and how many of them are even
        "grid": 1280,
        "picture": (1408, 1408),
        # How many dots of the picture the cells outside the even part get, from the inside out. All others share the rest. So a dot is
        # 0.4 m wide by the turbine and about 1 m at 250 m, where fields still show, and little is spent on land in the mist.
        "dots": (8, 9, 11, 13, 15, 18, 21, 24, 27, 30, 32, 34, 34, 30, 22, 16, 10, 6),
        "quality": 40,
        "floor": 0.0,
        # In metres: x, z and half its width. It comes out of the mist between the hills, widens into a small lake, and runs off into the mist.
        "river": [
            (-300, -1120, 9), (-215, -960, 8), (-265, -800, 7), (-170, -660, 6.5), (-205, -530, 6), (-120, -430, 5.8), (-130, -340, 5.6),
            (-82, -270, 5.4), (-92, -210, 5.2), (-58, -160, 5), (-44, -126, 4.8), (-18, -106, 4.8), (4, -88, 4.8), (20, -72, 9), (36, -60, 14), (52, -50, 9), (68, -42, 4.6), (92, -30, 4.6), (116, -6, 4.8),
            (126, 28, 5), (142, 64, 5.4), (184, 92, 5.6), (240, 104, 6), (310, 138, 6), (390, 200, 7), (500, 270, 8),
            (650, 330, 9), (830, 430, 10), (1010, 520, 12), (1120, 560, 12),
        ],
        "track": [
            (-1110, -80), (-700, -30), (-420, -50), (-250, -16), (-150, -2), (-108, 0), (-84, -4), (-60, 5), (-30, 11), (-4, 5),
        ],
        "village": (-98, -10, 50, 32),  # middle x and z, half its length and width, all in metres
        "deep": 0.0,
        "water": 0.0,
        "level": [],
        "sky": 4,
    },
}
# The same mountains by day. Their picture has only snow, because the page draws the rock.
LANDS["peaks"] = {**LANDS["alps"], "bare": False}
PLACE = LANDS[WHICH]
UNIT, FLOOR, ROUND = PLACE["unit"], PLACE["floor"], PLACE.get("round")
REACH = PLACE.get("reach")
WIDE = ROUND or (2 * REACH if REACH else None)
if WIDE:
    # Everything on a strip is worked out for one round. The column after the last one is the first one again.
    FRONT, BACK = (REACH, -REACH) if REACH else (PLACE["from"], PLACE["to"])
    COLUMNS, PICTURE = PLACE.get("grid", 384), PLACE.get("picture", (1024, 512))
    CELL = WIDE / (COLUMNS if ROUND else COLUMNS - 1)
    LINES = round((FRONT - BACK) / CELL) + 1
    LINE = (FRONT - BACK) / (LINES - 1)  # how far apart the lines are, which is nearly a cell
    LEFT, TOP = -WIDE / 2, BACK
else:
    RADIUS = PLACE["radius"]
    EDGE = RADIUS + PLACE["margin"]  # the square that everything is worked out on reaches a little farther
    GRID, PICTURE, SHIPPED = 257, (1024, 1024), 768
    CELL, COLUMNS, LINES, LEFT, TOP = 2 * EDGE / (GRID - 1), GRID, GRID, -EDGE, -EDGE
    LINE = CELL
    AROUND, RINGS, CLOSER, INNER = PLACE["rings"]


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def scatter(i, salt=0):
    """The same number from 0 to 1 every time, as in packages/scene."""
    return (np.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1


def bumps(x, z, salt):
    i, j = np.floor(x), np.floor(z)
    ease = lambda t: t * t * (3 - 2 * t)
    a, b = ease(x - i), ease(z - j)
    at = lambda p, q: scatter(p * 57 + q * 131, salt)
    near = at(i, j) * (1 - a) + at(i + 1, j) * a
    return near * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b


def waves(x, z, salt, sizes=5):
    """Bumps of several sizes on top of each other, from 0 to 1."""
    total = sum(bumps(x * 2.03**k, z * 2.03**k, salt + k) * 0.5**k for k in range(sizes))
    return total / sum(0.5**k for k in range(sizes))


def noise(x, z, size, salt, sizes=5):
    """Waves whose largest bumps are `size` wide. On a strip they start again after each round."""
    if not ROUND:
        return waves(x / size, z / size, salt, sizes)
    first, total = max(1, round(ROUND / size)), 0
    for k in range(sizes):
        many = first * 2**k
        u, v = np.asarray(x) / ROUND * many, np.asarray(z) / ROUND * many
        i, j = np.floor(u), np.floor(v)
        a, b = smooth(u - i), smooth(v - j)
        at = lambda p, q: scatter((p % many) * 57 + q * 131, salt + k)
        near = at(i, j) * (1 - a) + at(i + 1, j) * a
        total = total + (near * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b) * 0.5**k
    return total / sum(0.5**k for k in range(sizes))


if WIDE:
    X, Z = np.meshgrid(LEFT + CELL * np.arange(COLUMNS), np.linspace(BACK, FRONT, LINES))
else:
    X, Z = np.meshgrid(np.linspace(-EDGE, EDGE, GRID), np.linspace(-EDGE, EDGE, GRID))


def read(field, x, z):
    """A value between the points of the grid."""
    u, v = (np.asarray(x) - LEFT) / CELL, np.clip((np.asarray(z) - TOP) / LINE, 0, LINES - 1.001)
    u = u % COLUMNS if ROUND else np.clip(u, 0, COLUMNS - 1.001)
    i, j = u.astype(int) % COLUMNS, v.astype(int)
    a, b, next_ = u - np.floor(u), v - j, (i + 1) % COLUMNS
    near = field[j, i] * (1 - a) + field[j, next_] * a
    return near * (1 - b) + (field[j + 1, i] * (1 - a) + field[j + 1, next_] * a) * b


def beside(field, dy, dx, beyond):
    """For each place the value of its neighbour, and `beyond` where the land ends."""
    moved = np.roll(field, (-dy, -dx), (0, 1))
    if dy:
        moved[-1 if dy > 0 else 0] = beyond
    if dx and not ROUND:
        moved[:, -1 if dx > 0 else 0] = beyond
    return moved


def rain(height, where, turns=28):
    """Water runs to the lowest place nearby. Where much of it meets a steep slope, it digs."""
    cells = np.arange(LINES * COLUMNS).reshape(LINES, COLUMNS)
    for _ in range(turns):
        steep, to = np.zeros_like(height), cells.copy()
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            index = beside(cells, dy, dx, 0)
            slope = (height - beside(height, dy, dx, np.inf)) / (CELL * math.hypot(dx, dy))
            better = slope > steep
            steep[better], to[better] = slope[better], index[better]
        water, down = [1.0] * cells.size, to.ravel().tolist()
        for k in np.argsort(-height.ravel(), kind="stable").tolist():
            if down[k] != k:
                water[down[k]] += water[k]
        water = np.array(water).reshape(cells.shape) * CELL * CELL
        height = height - np.minimum(0.0275 * water**0.45 * steep, steep * CELL * 0.225) * where
        sides = [beside(height, dy, dx, 0) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        calmer = sides[0] + sides[1] + sides[2] + sides[3] - 4 * height
        calmer[[0, -1]] = 0
        if not ROUND:
            calmer[:, [0, -1]] = 0
        height = height + 0.06 * calmer
    return height, steep, np.log1p(water) / np.log1p(water).max()


def axis(middle):
    """Where the lines of a square are: evenly near the middle, and each a little farther than the last from there on."""
    many, even = PLACE["cells"]
    step, sides = PLACE["even"] / even, []
    for far in (REACH + middle, REACH - middle):
        low, high = 1.0, 2.0
        for _ in range(60):
            grow = (low + high) / 2
            low, high = (low, grow) if PLACE["even"] + step * sum(grow**k for k in range(1, many // 2 - even + 1)) > far else (grow, high)
        steps = [step] * even + [step * grow**k for k in range(1, many // 2 - even + 1)]
        sides.append(np.cumsum(steps))
    return np.concatenate((middle - sides[0][::-1], [middle], middle + sides[1]))


if REACH:
    # Rounded like the notes, so that the page finds every point where it is.
    ACROSS, DOWN = (np.round(axis(middle) * UNIT, 1) / UNIT for middle in PLACE["middle"])
    ACROSS[[0, -1]] = DOWN[[0, -1]] = -REACH, REACH


def places(line, many, middle=False):
    """`many` places along one side of the picture of a square, or the middles of as many dots."""
    share = (np.arange(many) + 0.5) / many if middle else np.arange(many) / (many - 1)
    return np.interp(share, spread(line), line)


def spread(line):
    """Where each line of points lies in the picture, from 0 to 1."""
    outer = np.array(PLACE["dots"], float)
    even = len(line) - 1 - 2 * len(outer)
    cells = np.concatenate((outer[::-1], np.full(even, (PICTURE[0] - 2 * outer.sum()) / even), outer))
    return np.concatenate(([0], np.cumsum(cells))) / PICTURE[0]


LAKES = [*([PLACE["lake"]] if "lake" in PLACE else []), *PLACE.get("more_lakes", [])]
mx, mz, long, wide = LAKES[0] if LAKES else (0, 0, 1, 1)
DEEP, WATER = PLACE["deep"], PLACE["water"]
SAND = WATER - 0.1 if ROUND else 0.06  # how far under the floor the beach is


def off_lake(x, z):
    """0 in the middle of the lake. Its shore is near 1."""
    far = np.inf
    for a, b, half_long, half_wide in LAKES:
        along = x - a
        if ROUND:
            along = (along + ROUND / 2) % ROUND - ROUND / 2
        far = np.minimum(far, np.hypot(along / half_long, (z - b) / half_wide))
    return far


def outside(x, z):
    """How far a place is from the level ground."""
    x0, x1, z0, z1 = PLACE["flat"]
    return np.hypot(np.maximum(0, np.maximum(x0 - x, x - x1)), np.maximum(0, np.maximum(z0 - z, z - z1)))


def raise_valley():
    """Level in the middle, high hills behind, and open country in front, where the viewer usually stands."""
    hills = smooth(outside(X, Z) / 15)
    back = smooth((12 - Z) / 20)
    crest = 1 - np.abs(2 * waves(X / 13 + 5, Z / 13 + 9, 5) - 1)
    raw = hills * (0.8 + (0.12 + 0.88 * back) * 12 * crest**2.2 * waves(X / 21, Z / 21, 15, 3))
    return rain(raw, hills)


# The skater's mountains: x and z of a peak, how high, and how far around it reaches. The first view looks at the first two.
PEAKS = [(-25, -46, 9.5, 14), (13, -50, 8, 14), (44, -22, 9, 15), (-46, 8, 9, 15), (28, 44, 8, 16), (-18, 48, 9, 15)]


def raise_alps():
    """A low shore, foothills, and peaks with sharp crests."""
    away = np.maximum(0, off_lake(X, Z) - 1.12) * 14
    crest = 1 - np.abs(2 * waves(X / 17 + 3, Z / 17 + 7, 85) - 1)
    small = 1 - np.abs(2 * waves(X / 6 + 1, Z / 6 + 4, 95, 4) - 1)
    raw = 0.35 * smooth(away / 1.2) + 2.2 * smooth(away / 14) * waves(X / 9, Z / 9, 75, 4)
    raw += smooth((away - 6) / 26) * (5.5 * crest**2 + 2.2 * small**2)
    for x, z, high, around in PEAKS:
        raw += high * np.clip(1 - np.hypot(X - x, Z - z) / around, 0, 1) ** 1.35 * (0.62 + 0.38 * small)
    # They fall away again at the back, so that nobody sees where the land ends.
    raw *= smooth((63.5 - np.hypot(X, Z)) / 7)
    return rain(raw, smooth(away / 10), 18)


def raise_country():
    """Fields that begin level by the road, and hills behind them that get higher with the distance."""
    away = FRONT - Z
    crest = 1 - np.abs(2 * noise(X, Z, 30, 205, 4) - 1)
    raw = 0.3 + 2.6 * smooth(away / 16) * noise(X, Z, 17, 215, 3)
    raw += smooth((away - 9) / 32) * (1.5 + 11 * crest**1.8 * noise(X, Z, 40, 225, 3))
    # They fall away again at the back, so that nobody sees where the land ends.
    raw *= smooth((FRONT - BACK - away) / 7)
    # The land in front of the lake is low, or nobody on the road would see the water.
    raw = 0.85 + (raw - 0.85) * smooth((off_lake(X, Z) - 1.1) / 1.9) if WATER else raw
    return rain(raw, smooth((away - 6) / 14), 22)


def raise_highland():
    """Under the fields of the lab at first, then rolling land, and hills with long backs."""
    away = FRONT - Z
    crest = 1 - np.abs(2 * noise(X, Z, 32, 235) - 1)
    raw = -0.4 + 0.9 * smooth(away / 9) + 1.8 * smooth((away - 6) / 20) * noise(X, Z, 18, 245, 3)
    raw += smooth((away - 14) / 45) * (1 + 13 * crest**2 * noise(X, Z, 43, 255, 3))
    raw = 0.95 + (raw - 0.95) * smooth((off_lake(X, Z) - 1.1) / 1.2)
    return rain(raw, smooth((away - 9) / 14), 20)


def along(points, many=160):
    """Places on a smooth line through some points, and whatever else the points have."""
    p = np.array([points[0], *points, points[-1]], float)
    t = np.linspace(0, len(points) - 1.0001, many)
    k, u = t.astype(int), (t % 1)[:, None]
    a, b, c, d = p[k], p[k + 1], p[k + 2], p[k + 3]
    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u**2 + (3 * b - a - 3 * c + d) * u**3)


def to_line(x, z, line):
    """How far a place is from a line of points, all in units."""
    far = np.inf
    for a, b in line[:, :2]:
        far = np.minimum(far, np.hypot(x - a, z - b))
    return far


def to_river(x, z):
    """How far a place is from the water, in units, and less than 0 in it."""
    off = np.inf
    for a, _, b, half in river:
        off = np.minimum(off, np.hypot(x - a, z - b) - half)
    return off


def in_village(x, z):
    """0 in the middle of the village, and 1 at its last house."""
    a, b, half_long, half_wide = PLACE["village"]
    return np.hypot((x * UNIT - a) / half_long, (z * UNIT - b) / half_wide)


def rounded(high, wide=9):
    """Hills without points: each place is the mean of those round it, three times over."""
    for _ in range(3):
        for axis in (0, 1):
            edge = [(wide // 2, wide // 2) if k == axis else (0, 0) for k in (0, 1)]
            sums = np.cumsum(np.insert(np.pad(high, edge, "edge"), 0, 0, axis), axis)
            many = high.shape[axis]
            high = (np.take(sums, np.arange(many) + wide, axis) - np.take(sums, np.arange(many), axis)) / wide
    return high


river = []  # x, the level of the water, z, and half its width


def raise_farmland():
    """Level by the turbine and the village, hills behind that a stream has cut, and rolling land all round."""
    x, z = X * UNIT, Z * UNIT
    crest = 1 - np.abs(2 * waves(X / 30 + 3, Z / 30 + 8, 265, 4) - 1)
    back, right = smooth((-z - 34) / 100), smooth((x - 34) / 50) * smooth((-z - 52) / 50)
    calm = smooth((np.hypot(x * 0.8, z) - 16) / 60)
    raw = calm * (5 * waves(X / 15, Z / 15, 275, 3) - 1.6 + 3 * smooth((x - 20) / 60))
    raw += back * (5 + 31 * crest**1.7 * (0.45 + waves(X / 19, Z / 19, 285, 3))) + 9 * right
    raw += 9 * smooth((-x - 118) / 34) * smooth((-z - 20) / 50)
    # No hill far away reaches as high as the lowest place of the camera, which is 78 m up.
    raw += smooth((np.hypot(x, z) - 260) / 420) * 34 * crest**1.4 * waves(X / 60, Z / 60, 291, 3) * (1 - 0.6 * back)
    level = smooth((1.5 - in_village(X, Z)) / 0.6)
    raw = raw + (1.2 - 0.02 * z - raw) * level
    ground, steep, wet = rain(raw / UNIT, calm * (1 - level) * smooth((back * 3 + right) * 2), 24)
    ground = rounded(ground)
    # The water never runs up, and in the lake it stands level.
    line = along(PLACE["river"], 270) / UNIT
    high = read(ground, line[:, 0], line[:, 1])
    high = np.convolve(np.pad(high, 8, "edge"), np.ones(17) / 17, "valid")
    high = np.minimum.accumulate(high) - 0.9 / UNIT
    pool = np.flatnonzero((line[:, 2] * UNIT > 6) & (line[:, 0] * UNIT < 66))
    high[pool[0] : pool[-1] + 1] = high[pool].min()
    # Above the lake it runs down gently, so its valley lies open and one sees the water all the way.
    steps = np.hypot(np.diff(line[:, 0]), np.diff(line[:, 1]))
    for k in range(pool[0] - 1, -1, -1):
        high[k] = np.clip(high[k], high[k + 1], high[k + 1] + 0.022 * steps[k])
    # How far each place is from the edge of the water, and the level of the water there. It has a bed, and banks.
    river.extend(np.column_stack((line[:, 0], high, line[:, 1], line[:, 2])).tolist())
    off, total, level_there = to_river(X, Z), 0, 0
    for a, y, b, half in river:
        near = np.exp((off - np.hypot(X - a, Z - b) + half) / 1.2)
        total, level_there = total + near, level_there + near * y
    level_there, off = level_there / total, off * UNIT
    # The hills open toward it: the farther from the water, the higher they may be.
    room = (off + 14 * np.logaddexp(0, (off - 60) / 14)).clip(0)
    limit = level_there + (1.4 + 0.11 * room + 0.0005 * room**2) / UNIT
    soft = 1.6 / UNIT
    ground = rounded(-soft * np.logaddexp(-ground / soft, -rounded(limit) / soft))
    # Far out the points of the land lie farther apart than the river is wide. There the ground beside it lies a little lower than the
    # water, or it would cut through the water between two points.
    apart = np.maximum(np.interp(X, (ACROSS[1:] + ACROSS[:-1]) / 2, np.diff(ACROSS)), np.interp(Z, (DOWN[1:] + DOWN[:-1]) / 2, np.diff(DOWN))) * UNIT
    beside = 1.5 * (apart - apart.min())
    bank = level_there + np.clip(0.42 * (off - beside), np.where(beside > 1, -0.6, -2.4), 9) / UNIT
    ground = ground + (bank - ground) * smooth((17 + beside - off) / 15)
    return ground, steep, wet


RAISE = {
    "valley": raise_valley,
    "alps": raise_alps,
    "peaks": raise_alps,
    "country": raise_country,
    "highland": raise_highland,
    "farmland": raise_farmland,
}
land, steep, wet = RAISE[WHICH]()
for x, z, around in PLACE["level"]:
    share = smooth((around * 1.8 - np.hypot(X - x, Z - z)) / (around * 0.8))
    land = land + (float(read(land, x, z)) - land) * share
lake = 1.25 - off_lake(X, Z) + 0.35 * (noise(X, Z, 3, 25, 3) - 0.5)
if PLACE.get("wild"):
    lake = lake + PLACE["wild"] * (noise(X, Z, 13, 27, 2) - 0.5)
lake = np.clip(lake, 0, 1)
if PLACE.get("ice"):
    lake = np.clip(lake * 7, 0, 1)  # deep right behind the shore, so that nothing shows through the ice
land = FLOOR + land * (1 - lake) - (WATER + DEEP if ROUND else DEEP) * lake

trees = []  # x, z and how tall


def plant_valley():
    """Single trees by the ride, bushes on the meadow, and woods on the hills."""
    free = lambda x, z: not any(a <= x <= b and c <= z <= d for a, b, c, d in PLACE["clear"])
    x0, x1, z0, z1 = PLACE["grove"]
    for i in range(70):
        x, z = x0 + (x1 - x0) * float(scatter(i, 21)), z0 + (z1 - z0) * float(scatter(i, 22))
        if free(x, z) and read(lake, x, z) < 0.02:
            trees.append((x, z, 0.85 + 0.55 * float(scatter(i, 23))))
    # Bushes stay away from the track. What is lower than half a unit is drawn as a bush.
    for i in range(170):
        x, z = -17 + 29 * float(scatter(i, 31)), -8.5 + 18 * float(scatter(i, 32))
        near = math.hypot(max(0, abs(x + 2.5) - 13.5), z + 0.4) < 4.1
        if not near and waves(np.array(x / 2.5), np.array(z / 2.5), 61, 2) > 0.58:
            trees.append((x, z, 0.24 + 0.2 * float(scatter(i, 33))))
    grove = len(trees)
    for i in range(6500):
        x, z = (2 * float(scatter(i, 11)) - 1) * 40, (2 * float(scatter(i, 12)) - 1) * 40
        wheel = any(math.hypot(x - a, z - b) < r + 0.3 for a, b, r in PLACE["level"])
        if math.hypot(x, z) > 41 or outside(x, z) < 1 or wheel or not free(x, z):
            continue
        if waves(np.array(x / 6), np.array(z / 6), 35, 3) > 0.57 and read(lake, x, z) < 0.02 and read(steep, x, z) < 1.1:
            trees.append((x, z, 0.7 + 0.55 * float(scatter(i, 13))))
    return grove


def plant_alps():
    """Pines on the shore and up to the tree line. They get smaller with the distance, which makes the mountains look big."""

    def wood(count, salt, inner, outer, thick):
        for i in range(count):
            turn, far = 2 * math.pi * float(scatter(i, salt)), inner + (outer - inner) * float(scatter(i, salt + 1))
            x, z = mx + far * long * math.cos(turn), mz + far * wide * math.sin(turn)
            if read(lake, x, z) > 0 or read(land, x, z) > 7.5 or read(steep, x, z) > 1.15 or math.hypot(x, z) > 58:
                continue
            if waves(np.array(x / 7), np.array(z / 7), 135, 3) > thick:
                tall = max(1.0, 3.9 - 0.075 * (math.hypot(x, z) - 14))
                trees.append((x, z, tall * (0.75 + 0.5 * float(scatter(i, salt + 2)))))

    wood(90, 101, 1.3, 1.75, 0.5)
    grove = len(trees)
    wood(2600, 111, 1.6, 4.4, 0.52)
    return grove


def plots(x, z, wide=10.0, deep=6.0):
    """Which field a place is in, as a number from 0 to 1, and how far it is to the next one."""
    u = (np.asarray(x) + 5 * noise(x, z, 15, 301, 2)) / WIDE * round(WIDE / wide) + 0.37 * np.floor(z / deep)
    v = (np.asarray(z) + 3 * noise(x, z, 12, 305, 2) + 14 * PLACE.get("wild", 0) * noise(x, z, 43, 307, 2)) / deep
    i, j = np.floor(u), np.floor(v)
    border = np.minimum(np.minimum(u - i, 1 - u + i) * wide, np.minimum(v - j, 1 - v + j) * deep)
    return scatter((i % round(WIDE / wide)) * 7 + j * 131, 4), border


def plant_country():
    """Hedges between the fields, woods on the hills, and a few trees alone."""
    x = ROUND * (scatter(np.arange(9000), 401) - 0.5)
    z = BACK + (FRONT - 0.6 - BACK) * scatter(np.arange(9000), 402)
    away, wood = FRONT - z, noise(x, z, 11, 411, 3)
    _, border = plots(x, z)
    before = (off_lake(x, z) < 2.4) & (z > mz)  # here they would hide the lake
    free = (read(lake, x, z) < 0.02) & (read(steep, x, z) < 1.2) & (FRONT - BACK - away > 5) & ~before
    woods = free & (away > 9) & (wood > 0.6 - 0.05 * smooth((away - 9) / 30))
    hedges = free & ~woods & (away > 4) & (away < 34) & (border < 0.3) & (scatter(np.arange(9000), 405) > 0.6)
    alone = free & ~woods & ~hedges & (away > 6) & (scatter(np.arange(9000), 404) > 0.99)
    for i in np.flatnonzero(woods | hedges | alone).tolist():
        share = float(scatter(i, 403))
        # Two crowns in one place cost twice and look like one.
        if any(abs(a - x[i]) + abs(b - z[i]) < (1.25 if woods[i] else 0.8) for a, b, _ in trees):
            continue
        trees.append((float(x[i]), float(z[i]), (1.5 + share if woods[i] else 0.5 + 0.7 * share if hedges[i] else 1.7 + share)))
    return 0


def plant_highland():
    """Woods in the valleys and on the slopes, and bushes between the fields. All of it is seen from high above."""
    many = np.arange(16000)
    x, z = ROUND * (scatter(many, 501) - 0.5), BACK + (FRONT - 4 - BACK) * scatter(many, 502)
    away, wood = FRONT - z, noise(x, z, 16, 511, 4)
    _, border = plots(x, z)
    free = (read(lake, x, z) < 0.02) & (read(steep, x, z) < 1) & (FRONT - BACK - away > 6)
    woods = free & (away > 8) & (wood > 0.615)
    hedges = free & ~woods & (away < 60) & (border < 0.35) & (scatter(many, 505) > 0.72)
    for i in np.flatnonzero(woods | hedges).tolist():
        if not any(abs(a - x[i]) + abs(b - z[i]) < (1.35 if woods[i] else 1.1) for a, b, _ in trees):
            share = float(scatter(i, 503))
            trees.append((float(x[i]), float(z[i]), 0.9 + 0.5 * share if woods[i] else 0.5 + 0.4 * share))
    return 0


def tilled(x, z):
    """How much a place belongs to the fields by the turbine, from 0 to 1, and its field and border, as from `plots`."""
    x, z = np.asarray(x), np.asarray(z)
    u, v = (x * 0.94 - z * 0.34) * UNIT, (z * 0.94 + x * 0.34) * UNIT
    # Two groups of them: behind the village, and in front of the lake.
    inside = [
        np.minimum(np.minimum(u - a, b - u), np.minimum(v - c, d - v))
        for a, b, c, d in ((-86, 12, -104, -44), (30, 100, -26, 52))
    ]
    share = np.clip((np.max(inside, axis=0) + 7 * noise(x, z, 9, 321, 2) - 3) / 1.2, 0, 1)
    share = share * np.clip((read(off_river, x, z) - 9) / 1.5, 0, 1) * np.clip((in_village(x, z) - 1.02) * 20, 0, 1)
    # And here and there in all the country around them.
    around = smooth((np.hypot(x, z) * UNIT - 120) / 40) * np.clip((noise(x, z, 60, 331, 2) - 0.44) * 12, 0, 1)
    share = np.maximum(share, around * np.clip((0.3 - read(steep, x, z)) * 8, 0, 1) * np.clip((read(off_river, x, z) - 9) / 1.5, 0, 1))
    share = share * np.clip((np.hypot(x, z) * UNIT - 24) / 2, 0, 1) * np.clip((to_line(x, z, track) * UNIT - 4) / 1.5, 0, 1)
    return share, *plots(u / UNIT, v / UNIT, 7.0, 11.0)


if WHICH == "farmland":
    off_river = to_river(X, Z) * UNIT
    track = along(PLACE["track"], 300) / UNIT


def plant_farmland():
    """Trees with leaves by the water and the houses, bushes between the fields, and woods on the hills."""
    many = np.arange(24000)
    # The first ones stand near the turbine, and the others all over the country.
    near = many < 11000
    size = np.where(near, 290, 1300) / UNIT  # what stands farther away is hidden by the mist
    x, z = (np.where(near, -10 / UNIT, 0) + size * (scatter(many, 601) - 0.5), size * (scatter(many, 602) - 0.5))
    off, share = read(off_river, x, z), scatter(many, 603)
    fields, _, border = tilled(x, z)
    houses, wood = in_village(x, z), np.where(near, noise(x, z, 13, 611, 3), noise(x, z, 34, 621, 4))
    lakeside = (off < 22) & (x * UNIT > 2) & (x * UNIT < 150) & (z * UNIT > -86 + 0.75 * x * UNIT)  # nothing hides the lake, or the river below it
    free = (off > 3.4) & ~lakeside & (np.hypot(x, z) * UNIT > 22) & (to_line(x, z, track) * UNIT > 5) & (houses > 1.2)
    hedges = free & (fields > 0.9) & (border < 0.3)
    free = free & (fields < 0.05)
    river_side = free & near & (off > 5) & (off < 14) & (scatter(many, 604) > 0.9)
    garden = free & near & (houses < 1.6) & (scatter(many, 605) > 0.8)
    woods = free & near & (off > 17) & (z * UNIT < -34) & (wood > 0.47) & (read(steep, x, z) < 1.1)
    far = free & ~near & (np.hypot(x, z) * UNIT > 140) & (off > 24) & (wood > 0.61) & (read(steep, x, z) < 1.1)
    alone = free & near & (scatter(many, 606) > 0.9945)
    grove = 0
    kinds = ((river_side | garden | alone, 9, 8.5, 5), (woods, 6.6, 8, 5.5), (hedges & near, 3.4, 1.8, 1.9), (far, 11, 10, 6))
    for some, apart, low, more in kinds:
        for i in np.flatnonzero(some).tolist():
            if not any(math.hypot(a - x[i], b - z[i]) * UNIT < apart for a, b, _ in trees):
                trees.append((float(x[i]), float(z[i]), (low + more * float(share[i])) / UNIT))
        grove = grove or len(trees)
    return grove


PLANT = {
    "valley": plant_valley,
    "alps": plant_alps,
    "peaks": plant_alps,
    "country": plant_country,
    "highland": plant_highland,
    "farmland": plant_farmland,
}
GROVE = PLANT[WHICH]()


def add(name, points, faces, uvs):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    layer = mesh.uv_layers.new(name="UVMap")
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    for face in mesh.polygons:
        face.use_smooth = True
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    return made


def shade():
    """How much sky each place sees, with the woods standing on the land."""
    # A strip has its first column again at the end, and a copy of itself on each side that throws shade on it.
    many = COLUMNS + 1 if ROUND else COLUMNS
    points = [] if REACH else [
        (float(LEFT + CELL * i if ROUND else X[j, i]), float(-Z[j, i % COLUMNS]), float(land[j, i % COLUMNS]))
        for j in range(LINES)
        for i in range(many)
    ]
    lines = LINES
    if REACH:
        many = lines = PICTURE[0] // 3
        x, z = np.meshgrid(places(ACROSS, many), places(DOWN, lines))
        points = np.column_stack((x.ravel(), -z.ravel(), read(land, x, z).ravel())).tolist()
    faces = [
        (j * many + i, (j + 1) * many + i, (j + 1) * many + i + 1, j * many + i + 1)
        for j in range(lines - 1)
        for i in range(many - 1)
    ]
    uvs = [(i / (many - 1), 1 - j / (lines - 1)) for j in range(lines) for i in range(many)]
    fine = add("fine", points, faces, uvs)
    copies = (0, -ROUND, ROUND) if ROUND else (0,)
    for off in copies[1:]:
        side = bpy.data.objects.new(f"fine_{off}", fine.data)
        side.location.x = off
        bpy.context.scene.collection.objects.link(side)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.4)
    crown = bpy.context.object.data
    for i, (x, z, tall) in enumerate(trees):
        for off in copies:
            if abs(x + off) > ROUND / 2 + 8 if ROUND else False:
                continue
            made = bpy.data.objects.new(f"crown_{i}", crown)
            made.location, made.scale = (x + off, -z, float(read(land, x, z)) + 0.6 * tall), (tall, tall, tall)
            bpy.context.scene.collection.objects.link(made)
    image = bpy.data.images.new("shade", *PICTURE, float_buffer=True)
    look = bpy.data.materials.new("shade")
    look.use_nodes = True
    node = look.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    look.node_tree.nodes.active = node
    fine.data.materials.append(look)
    scene = bpy.context.scene
    scene.render.engine, scene.cycles.samples, scene.cycles.seed = "CYCLES", 96 if WIDE else 48, 1
    scene.world = bpy.data.worlds.new("sky")
    scene.world.light_settings.distance = PLACE["sky"]
    bpy.ops.object.select_all(action="DESELECT")
    fine.select_set(True)
    bpy.context.view_layer.objects.active = fine
    bpy.ops.object.bake(type="AO", margin=2)
    pixels = np.empty(PICTURE[0] * PICTURE[1] * 4, np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(PICTURE[1], PICTURE[0], 4)[::-1, :, 0]


def color(code):
    return np.array([int(code[k : k + 2], 16) / 255 for k in (1, 3, 5)])


def mix(a, b, share):
    return a + (b - a) * np.clip(share, 0, 1)[..., None]


def green(x, z, high, slope, wetness, shore, broad, rough, fine):
    """Meadows, dry grass high up, rock where it is steep, lush green where water runs, and sand by the lake."""
    out = mix(color("#7ba04a"), color("#4a7834"), broad * 2.2 - 0.6)
    out = mix(out, color("#a9a75c"), (noise(x, z, 3.4, 71, 4) - 0.56) * 5 * (0.5 + 0.5 * rough))
    out = mix(out, color("#a3a05a"), (high / 6 + rough * 0.5 - 0.8) * 1.1)
    out = mix(out, color("#42702f"), (wetness - 0.45) * 1.6)
    out = mix(out, color("#9a917c"), (slope + (rough + fine) * 0.55 - 1.85) * 9)
    out = mix(out, color("#cdbf95"), np.where(shore > 0, 1.6 - np.abs(high + SAND + 0.12 * rough) * 14, 0))
    return mix(out, color("#5f6d58"), np.where((high < -WATER) & (shore > 0 if WIDE else True), 1, 0))


def white(x, z, high, slope, wetness, shore, broad, rough, fine):
    """Snow, bluer in the hollows, and bare rock where it is too steep for snow."""
    out = mix(color("#f4f8fb"), color("#d3e1ee"), broad * 1.4 - 0.45)
    if not PLACE.get("bare", True):
        out = mix(color("#f6f9fb"), color("#dbe6f0"), broad * 1.2 - 0.4)
        return mix(out, color("#9fbacb"), np.where(high < -0.05, 1, 0))
    rock = mix(color("#7d8288"), color("#565d66"), rough * 2 - 0.5)
    bare = (slope + (rough - 0.5) * 1.3 + (fine - 0.5) * 0.9 - 1.12) * 5 + np.clip(high / 14, 0, 1) * 1.2
    out = out + (rock - out) * np.clip(np.where(high > 1.2, bare, 0), 0, 1)[..., None]
    return mix(out, color("#9fbacb"), np.where(high < -0.05, 1, 0))


FIELDS = 34 if WHICH == "country" else 75  # how far from the front they reach
CROPS = ["#83a850", "#6f9a44", "#96b05a", "#c9b765", "#7ba04a", "#b5ae5e", "#5f8d3f", "#8f7f58"]


def farmed(x, z, high, slope, wetness, shore, broad, rough, fine):
    """Green country with fields where it isn't too steep, in rows, and a dark line of bushes between them."""
    out = green(x, z, high, slope, wetness, shore, broad, rough, fine)
    crop, border = plots(x, z)
    crops = np.array([color(code) for code in CROPS])[np.minimum((crop * len(CROPS)).astype(int), len(CROPS) - 1)]
    rows = 0.95 + 0.1 * (np.sin(2 * np.pi * np.where(crop * 57 % 1 > 0.5, x + 0.2 * z, z) / 0.6) > 0)
    level = np.clip((0.42 - slope) * 6, 0, 1) * np.clip((FIELDS - (FRONT - z)) / 5, 0, 1) * (shore <= 0)
    out = mix(out, crops * rows[..., None] * (0.92 + 0.16 * rough)[..., None], level)
    return mix(out, color("#46692f"), level * np.clip((0.3 - border) * 8, 0, 1))


def tended(x, z, high, slope, wetness, shore, broad, rough, fine):
    """Meadows and woods, some fields, the banks of a stream, and a track of gravel."""
    off = read(off_river, x, z)
    out = green(x, z, high * 0.35, slope * 0.8, wetness * smooth(off / 20), shore, broad, rough, fine)
    share, crop, border = tilled(x, z)
    crops = np.array([color(code) for code in CROPS])[np.minimum((crop * len(CROPS)).astype(int), len(CROPS) - 1)]
    across = np.where(crop * 57 % 1 > 0.5, 0.94 * x - 0.34 * z, 0.94 * z + 0.34 * x)
    # The furrows end where the picture gets too coarse for them.
    furrows = np.clip((150 - np.hypot(x, z) * UNIT) / 25, 0, 1)
    rows = 1 + 0.12 * furrows * ((np.sin(2 * np.pi * across / (2 / UNIT)) > 0) - 0.5)
    out = mix(out, crops * rows[..., None] * (0.92 + 0.16 * rough)[..., None], share)
    out = mix(out, color("#46692f"), share * np.clip((0.3 - border) * 8, 0, 1))
    out = mix(out, color("#456f30"), np.clip((8 + 5 * rough - off) / 4, 0, 1) * 0.75)
    out = mix(out, color("#c6b88e"), np.clip((1.2 + 2.4 * rough - off) / 0.7, 0, 1))
    out = mix(out, color("#5f7466"), np.clip((-0.2 - off) / 1.5, 0, 1))
    far = np.minimum(to_line(x[::4, ::4], z[::4, ::4], track) * UNIT - 1.5, np.hypot(x, z)[::4, ::4] * UNIT - 7.5)
    far = far.repeat(4, 0).repeat(4, 1) + 1.1 * (rough - 0.5)
    out = mix(out, color("#55752f"), np.clip((1.6 - far) / 0.8, 0, 1) * 0.7)
    return mix(out, color("#c4b894"), np.clip((0.35 - far) / 0.5, 0, 1))


def paint(sky, path):
    if WIDE:
        # Twice as fine as it ships. The middle of each dot is a place, so the last column goes on into the first.
        many, lines = 2 * PICTURE[0], 2 * PICTURE[1]
        across, below = LEFT + (np.arange(many) + 0.5) * WIDE / many, BACK + (np.arange(lines) + 0.5) * (FRONT - BACK) / lines
        if REACH:
            across, below = places(ACROSS, many, True), places(DOWN, lines, True)
        x, z = np.meshgrid(across, below)
        high = read(land, x, z) - FLOOR
        down = np.gradient(high, below if REACH else (FRONT - BACK) / lines, axis=0)
        if ROUND:
            right = (np.roll(high, -1, 1) - np.roll(high, 1, 1)) / (2 * ROUND / many)
        else:
            right = np.gradient(high, across, axis=1)
        sky = sky.repeat(2, 0).repeat(2, 1)
    else:
        fine = np.linspace(-EDGE, EDGE, PICTURE[0])
        x, z = np.meshgrid(fine, fine)
        high = read(land, x, z) - FLOOR
        down, right = np.gradient(high, 2 * EDGE / PICTURE[0])
    slope, wetness, shore = np.hypot(down, right), read(wet, x, z), read(lake, x, z)
    broad, rough, fine_ = noise(x, z, 5, 41), noise(x, z, 0.8, 47, 3), noise(x, z, 0.25, 53, 2)
    if REACH:
        # Where a dot of the picture is wider than the smallest patches, it would only show random dots.
        dot = 2 * np.maximum(np.gradient(x, axis=1), np.gradient(z, axis=0))
        rough, fine_ = (0.5 + (some - 0.5) * np.clip(1.6 - dot / size, 0, 1) for some, size in ((rough, 0.5), (fine_, 0.2)))
    out = {"valley": green, "alps": white, "peaks": white, "country": farmed, "highland": farmed, "farmland": tended}[WHICH](x, z, high, slope, wetness, shore, broad, rough, fine_)
    light = np.clip(1 - (right * 0.22 - down * 0.12), 0.7, 1.25)
    sky = np.clip(sky, 0, 1)[..., None]
    if PLACE.get("ice"):  # snow is smooth, and its shade is blue
        out = out * (0.96 + 0.08 * fine_)[..., None] * (np.array([0.42, 0.54, 0.70]) * (1 - sky) + sky) * light[..., None]
    else:
        out = out * (0.86 + 0.28 * fine_)[..., None] * (0.42 + 0.58 * sky) * light[..., None]
    if WIDE:
        out = (out[::2, ::2] + out[1::2, ::2] + out[::2, 1::2] + out[1::2, 1::2]) / 4
    if ROUND:
        report["seamInPicture"] = seam(out.mean(2))
    pixels = np.ones((PICTURE[1], PICTURE[0], 4), np.float32)
    pixels[..., :3] = np.clip(out, 0, 1)[::-1]
    image = bpy.data.images.new("land", *PICTURE)
    image.pixels.foreach_set(pixels.ravel())
    if not WIDE:
        image.scale(SHIPPED, SHIPPED)
    image.filepath_raw, image.file_format = path, "PNG"
    image.save()


def seam(field):
    """How much more a field changes from its last column to its first than between any other two. 1 is the same."""
    steps = np.abs(np.roll(field, -1, 1) - field).mean(0)
    return round(float(steps[-1] / np.median(steps)), 2)


report = {}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system, bpy.context.scene.unit_settings.scale_length = "METRIC", 1
picture = os.path.join(tempfile.mkdtemp(prefix="land-"), "land.png")
paint(shade(), picture)
for made in list(bpy.context.scene.collection.all_objects):
    bpy.data.objects.remove(made)

# The land as it ships. A disc has rings around the middle, and a strip has rows. They are close together where people look.
points, faces, uvs = [], [], []
if REACH:
    ALONG, ROWS = len(ACROSS) - 1, len(DOWN)
    right, down = spread(ACROSS).tolist(), spread(DOWN).tolist()
    for j, z in enumerate(DOWN.tolist()):
        for i, x in enumerate(ACROSS.tolist()):
            points.append((x * UNIT, -z * UNIT, float(read(land, x, z)) * UNIT))
            uvs.append((right[i], 1 - down[j]))
    for j in range(ROWS - 1):
        for i in range(ALONG):
            k = j * (ALONG + 1) + i
            faces.append((k, k + ALONG + 1, k + ALONG + 2, k + 1))
elif WIDE:
    ALONG, ROWS, CLOSER = PLACE["strip"]
    for j in range(ROWS):
        z = FRONT + (BACK - FRONT) * (j / (ROWS - 1)) ** CLOSER
        for i in range(ALONG + 1):
            x = LEFT + WIDE * i / ALONG
            points.append((x * UNIT, -z * UNIT, float(read(land, x, z)) * UNIT))
            uvs.append((i / ALONG, 1 - (z - BACK) / (FRONT - BACK)))
    for j in range(ROWS - 1):
        for i in range(ALONG):
            k = j * (ALONG + 1) + i
            faces.append((k, k + 1, k + ALONG + 2, k + ALONG + 1))
else:
    for j in range(RINGS):
        if INNER:
            out = 0 if j == 0 else INNER + (RADIUS - INNER) * ((j - 1) / (RINGS - 2)) ** CLOSER
        else:
            out = RADIUS * (j / (RINGS - 1)) ** CLOSER
        for i in range(AROUND + 1):
            turn = -2 * math.pi * (i % AROUND) / AROUND
            x, z = out * math.cos(turn), out * math.sin(turn)
            points.append((x * UNIT, -z * UNIT, float(read(land, x, z)) * UNIT))
            uvs.append(((x + EDGE) / (2 * EDGE), 1 - (z + EDGE) / (2 * EDGE)))
    for j in range(RINGS - 1):
        for i in range(AROUND):
            k = j * (AROUND + 1) + i
            # In the middle a ring is a single point.
            faces.append((k + AROUND + 1, k + AROUND + 2, k + 1) if j == 0 else (k, k + AROUND + 1, k + AROUND + 2, k + 1))
made = add("land", points, faces, uvs)
if WIDE:
    # Light falls on the last column of a strip as on the first, so its corners lean as the whole land does there.
    at = np.array(points) / UNIT
    east, south = (read(land, at[:, 0] + a, -at[:, 1] + b) - read(land, at[:, 0] - a, -at[:, 1] - b) for a, b in ((0.6, 0), (0, 0.6)))
    made.data.normals_split_custom_set_from_vertices([(-e / 1.2, n / 1.2, 1) for e, n in zip(east.tolist(), south.tolist())])
if ROUND:
    report["seamInHeight"] = seam(land)
look = bpy.data.materials.new("land")
look.use_nodes = True
node = look.node_tree.nodes.new("ShaderNodeTexImage")
node.image = bpy.data.images.load(picture)
look.node_tree.links.new(node.outputs["Color"], look.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
made.data.materials.append(look)
report = {"land": {
    **report,
    "tris": sum(len(face.vertices) - 2 for face in made.data.polygons),
    "degenerateFaces": sum(face.area < 1e-6 for face in made.data.polygons),
    "facesDown": sum(face.normal.z <= 0 for face in made.data.polygons),
}}
if max(report["land"].get("seamInPicture", 1), report["land"].get("seamInHeight", 1)) > 2:
    raise SystemExit(f"The strip shows a seam: {report}")
if [x.name for x in bpy.data.objects] != ["land"] or report["land"]["degenerateFaces"] or report["land"]["facesDown"]:
    raise SystemExit(f"The land is not right: {report}")
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_animations=False, export_cameras=False,
    export_lights=False, export_tangents=False, export_materials="EXPORT", export_texcoords=True, export_normals=True,
    export_image_format="WEBP", export_image_quality=PLACE.get("quality", 78))
with open(OUT.replace(".glb", ".source.json"), "w", encoding="utf-8") as file:
    json.dump(report, file, indent=2)
    file.write("\n")
tenths = lambda *values: [round(value * UNIT * 10) for value in values]
if WHICH == "farmland":
    # Where the lines of its points are, in tenths of a metre, and how many of them on each side are close together.
    form = {"across": tenths(*ACROSS), "down": tenths(*DOWN), "even": PLACE["cells"][1]}
elif WIDE:
    form = {"strip": [ROWS, ALONG, CLOSER, ROUND * UNIT, FRONT * UNIT, BACK * UNIT]}
else:
    form = {
        "rings": [RINGS, AROUND, CLOSER, RADIUS * UNIT] + ([INNER * UNIT] if INNER else []),
        # The picture reaches this far to each side, m.
        "edge": EDGE * UNIT,
    }
notes = {
    **form,
    # In tenths of a metre: the middle, the level of the water, and how far it may reach.
    "lakes": [] if PLACE.get("ice") else [tenths(a, FLOOR - WATER, b, c * 1.4, d * 1.5) for a, b, c, d in LAKES],
    # In tenths of a metre: x, the level of the water, z, and half its width, one place after the other.
    **({"river": [value for place in river for value in tenths(*place)]} if river else {}),
    # This many of the trees stand near the lab. In tenths of a metre: x, z and how tall, one tree after the other.
    "grove": GROVE,
    "trees": [value for tree in trees for value in tenths(*tree)],
}
with open(OUT.replace(".glb", ".json"), "w", encoding="utf-8") as file:
    json.dump(notes, file)
    file.write("\n")
print("LAND", report, "trees", GROVE, len(trees), "heights", round(float(land.min()) * UNIT, 1), round(float(land.max()) * UNIT, 1))
