"""Makes Earth's pictures from three public maps. Blender's own Python runs it, because that one can read pictures:

  python -I build_earth.py heights.nc land.jpg lights.jpg OUTDIR lakes.ts

heights.nc  ETOPO 2022, thinned to 3 minutes of arc, from NOAA (CC0):
            https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.nc?z[(-89.99):3:(89.99)][(0.0084):3:(359.99)]
land.jpg    Blue Marble Next Generation, July 2004, from NASA Earth Observatory:
            https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/july/world.200407.3x5400x2700.jpg
lights.jpg  Black Marble 2016, grey, from NASA Earth Observatory:
            https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg

It writes three grey pictures as WebP:
  relief  the land: 128 is plain land, lighter is desert, ice and ridges, darker is forest and valleys. No light from one side,
          because the sun stands somewhere else in every lab.
  lights  the lights of cities
  lakes   outlines of the large lakes, which the outlines of the land don't have (packages/scene/src/earth/lakes.ts)
  below   what the space station flies over, seen from above, with the sun of its lab
"""

import math
import sys

import numpy as np
import OpenImageIO as oiio

EARTH = 6371.0  # km
WIDE, HIGH = 2048, 1024
# The same numbers as in packages/scene/src/earth/land-below.ts and labs/collection/src/gyroscope/world.ts. A test compares them.
STATION, OVER, SUN = 420.0, (17.0, 34.0), (-3.0, 5.0, 4.0)
SIZE = 1024
QUALITY = {"relief": 78, "lights": 60, "below": 72}
LAKE = 7000  # km2: the smallest lake that is drawn
SEA, DRY = 0.3, 0.4  # in `below`: up to SEA it is water, lighter near the coast, and from DRY on it is land


def read(name):
    return np.asarray(oiio.ImageInput.open(name).read_image("float"), dtype=np.float32)


def write(name, grey):
    grey = np.clip(grey, 0, 1)
    out = oiio.ImageOutput.create(name)
    spec = oiio.ImageSpec(grey.shape[1], grey.shape[0], 3, "uint8")
    spec.attribute("compression", f"webp:{QUALITY[name.split('/')[-1][:-5]]}")
    assert out.open(name, spec), out.geterror()
    out.write_image(np.repeat(np.round(grey * 255).astype(np.uint8)[..., None], 3, axis=2))
    out.close()


def heights(name):
    """Metres, north at the top, from 180 degrees west. In this old format the last thing in the file is the grid itself."""
    rows, columns = 3600, 7200
    with open(name, "rb") as file:
        assert file.read(3) == b"CDF", "not a classic netCDF file"
        file.seek(-4 * rows * columns, 2)
        grid = np.frombuffer(file.read(), ">f4").astype(np.float32).reshape(rows, columns)
    grid = np.roll(grid[::-1], columns // 2, axis=1)
    assert -12000 < np.nanmin(grid) and 6000 < np.nanmax(grid) < 9000, "these are not Earth's heights"
    return np.nan_to_num(grid)


def shrink(grey, high, wide):
    """The mean of all points that fall into one dot."""
    y = np.arange(grey.shape[0]) * high // grey.shape[0]
    x = np.arange(grey.shape[1]) * wide // grey.shape[1]
    rows = np.zeros((high, grey.shape[1]))
    np.add.at(rows, y, grey)
    out = np.zeros((wide, high))
    np.add.at(out, x, rows.T)
    return (out.T / np.bincount(y, minlength=high)[:, None] / np.bincount(x, minlength=wide)).astype(np.float32)


def soft(grey, km, dot):
    """Blurs over so many kilometres. A flat map is stretched near the poles, so there it blurs over more dots. The map goes
    round Earth from right to left, but not from top to bottom."""
    high, wide = grey.shape
    turn = np.fft.rfftfreq(wide)
    level = (0.5 - (np.arange(high) + 0.5) / high) * math.pi
    across = np.minimum(km / dot / np.maximum(np.cos(level), 0.02), wide / 6)
    out = np.fft.irfft(np.fft.rfft(grey, axis=1) * np.exp(-2 * (math.pi * turn * across[:, None]) ** 2), wide, axis=1)
    tall = np.concatenate([out[::-1], out, out[::-1]])
    down = np.fft.rfftfreq(3 * high)[:, None]
    tall = np.fft.irfft(np.fft.rfft(tall, axis=0) * np.exp(-2 * (math.pi * down * km / dot) ** 2), 3 * high, axis=0)
    return tall[high : 2 * high].astype(np.float32)


def filled(grey, there, dot, reach=60):
    """Carries what is known over places where nothing is, so that the coast has no dark edge."""
    near = soft(there.astype(np.float32), reach, dot)
    return np.where(there, grey, soft(np.where(there, grey, 0), reach, dot) / np.maximum(near, 1e-3))


def cover(name, high, wide, dry, dot):
    """How light the ground is, from forest (0) over desert (0.6) to ice (1)."""
    red, green, blue = np.moveaxis(read(name)[..., :3], -1, 0)
    light = shrink(0.35 * red + 0.45 * green + 0.2 * blue, high, wide)
    return np.clip(filled(light, dry, dot), 0, 1)


def relief(height, dot):
    """Ridges above 0, valleys below, about from -1 to 1. Both small and large shapes count."""
    out = 0
    for km, metres, share in ((45, 420, 0.5), (160, 900, 0.5)):
        out = out + share * np.tanh((soft(height, dot / 2, dot) - soft(height, km, dot)) / metres)
    return out


def world(ground, land, lights, out):
    dot = 2 * math.pi * EARTH / WIDE
    height = shrink(np.maximum(ground, 0), HIGH, WIDE)
    dry = shrink((ground > 0).astype(np.float32), HIGH, WIDE) > 0.6
    light = cover(land, HIGH, WIDE, dry, dot)
    write(f"{out}/relief.webp", 0.5 + 0.62 * (light - 0.3) + 0.24 * relief(height, dot))
    night = read(lights)
    night = shrink(night[..., 0] if night.ndim == 3 else night, HIGH, WIDE)
    write(f"{out}/lights.webp", np.clip((night - 0.035) / 0.45, 0, 1) ** 0.7)


def look(grey, east, north):
    """The value at these places, between the four dots around each."""
    high, wide = grey.shape
    x = (east + 180) / 360 * wide - 0.5
    y = np.clip((90 - north) / 180 * high - 0.5, 0, high - 1.001)
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x - i, y - j
    pick = lambda p, q: grey[q, p % wide]
    return (pick(i, j) * (1 - a) + pick(i + 1, j) * a) * (1 - b) + (pick(i, j + 1) * (1 - a) + pick(i + 1, j + 1) * a) * b


def below(ground, land, out):
    """The same way of flattening as `landBelow`: each point stands at its true direction and distance from the middle."""
    reach = math.acos(EARTH / (EARTH + STATION)) * 1.12
    line = ((np.arange(SIZE) + 0.5) / SIZE * 2 - 1) * reach
    x, y = np.meshgrid(line, -line)  # to the east and to the north
    far = np.maximum(np.hypot(x, y), 1e-9)
    lat = math.radians(OVER[1])
    north = np.degrees(np.arcsin(np.cos(far) * math.sin(lat) + y / far * np.sin(far) * math.cos(lat)))
    east = OVER[0] + np.degrees(
        np.arctan2(x * np.sin(far), far * math.cos(lat) * np.cos(far) - y * math.sin(lat) * np.sin(far))
    )
    height = look(ground, east, north)
    dot = 2 * reach * EARTH / SIZE
    red, green, blue = np.moveaxis(read(land)[..., :3], -1, 0)
    light = look(0.35 * red + 0.45 * green + 0.2 * blue, east, north)
    # Some land lies lower than the sea. From space it is still light, and water is dark.
    dry = np.maximum(look((ground > 0).astype(np.float32), east, north), np.clip((light - 0.16) / 0.06, 0, 1))
    light = filled(light, dry > 0.6, dot, 30)
    # Slopes toward the sun are lighter. They are drawn 14 times too steep.
    hill = np.maximum(height, 0)
    down, right = np.gradient(hill, dot * 1000)
    toward = math.hypot(SUN[0], SUN[2]) or 1
    lit = -(right * SUN[0] + down * SUN[2]) / toward
    ground_light = 0.32 + 0.95 * (light - 0.3) + 0.3 * np.tanh(14 * lit) + 0.14 * relief(hill, dot)
    shallow = np.exp(np.minimum(height, 0) / 160)
    wet = SEA * 0.9 * shallow * (1 - dry)
    edge = np.clip((dry - 0.35) / 0.3, 0, 1)
    write(f"{out}/below.webp", wet * (1 - edge) + edge * (DRY + (1 - DRY) * np.clip(ground_light, 0.02, 1)))


def lakes(land, out):
    """The large lakes, as steps in tenths of a degree, like the outlines of the land. In NASA's picture water is dark blue."""
    red, green, blue = np.moveaxis(read(land)[..., :3], -1, 0)
    high, wide = 1800, 3600
    water = shrink(((green < 0.085) & (red < 0.06)).astype(np.float32), high, wide) > 0.5
    area = (2 * math.pi * EARTH / wide) ** 2 * np.cos((0.5 - (np.arange(high) + 0.5) / high) * math.pi)
    seen = ~water
    rows = []
    for start in zip(*np.nonzero(water)):
        if seen[start]:
            continue
        seen[start] = True
        spots, i = [start], 0
        while i < len(spots):
            y, x = spots[i]
            i += 1
            for q, p in ((y - 1, x), (y + 1, x), (y, (x - 1) % wide), (y, (x + 1) % wide)):
                if 0 <= q < high and not seen[q, p]:
                    seen[q, p] = True
                    spots.append((q, p))
        size = sum(area[y] for y, _ in spots)
        if LAKE < size < 200_000:  # larger ones are seas, and the outlines of the land have those
            rows.append(steps(around(set(spots)), size))
    with open(out, "w", encoding="utf8", newline="\n") as file:
        file.write(
            "/**\n * The large lakes, traced from NASA's Blue Marble. Each outline is a row of steps, east then north, in tenths of a\n"
            " * degree. Made by assets/earth/build_earth.py: don't edit it by hand.\n */\n"
            "export const LAKES: readonly (readonly number[])[] = [\n" + "".join(f"  {row},\n" for row in rows) + "];\n"
        )
    print(len(rows), "lakes")


def around(spots):
    """The outer edge of these dots, as corners one after the other. The lake lies on the left of the way round it."""
    go = {}
    for y, x in spots:
        for beside, a, b in (
            ((y + 1, x), (x, y + 1), (x + 1, y + 1)),
            ((y, x + 1), (x + 1, y + 1), (x + 1, y)),
            ((y - 1, x), (x + 1, y), (x, y)),
            ((y, x - 1), (x, y), (x, y + 1)),
        ):
            if beside not in spots:
                go.setdefault(a, []).append(b)
    best = []
    while go:
        first = next(iter(go))
        way, at = [first], first
        while True:
            after = go[at].pop()
            if not go[at]:
                del go[at]
            if after == first:
                break
            way.append(after)
            at = after
        best = max(best, way, key=len)
    return best  # islands are left out


def steps(way, size):
    """Soft corners, then only the points that matter."""
    line = np.array(way, float)
    for _ in range(2):
        line = (np.roll(line, 1, 0) + 2 * line + np.roll(line, -1, 0)) / 4

    def thin(a, b):
        if b - a < 2:
            return []
        along = line[b % len(line)] - line[a]
        off = line[a + 1 : b] - line[a]
        length = math.hypot(*along)
        away = np.abs(off[:, 0] * along[1] - off[:, 1] * along[0]) / length if length else np.hypot(*off.T)
        k = int(np.argmax(away))
        return thin(a, a + 1 + k) + [a + 1 + k] + thin(a + 1 + k, b) if away[k] > 0.8 else []

    half = int(np.argmax(np.hypot(*(line - line[0]).T)))
    keep = [0, *thin(0, half), half, *thin(half, len(line))]
    points = [(round(float(line[i][0]) - 1800), round(900 - float(line[i][1]))) for i in keep]
    out, last = [], (0, 0)
    for x, y in points:
        out += [x - last[0], y - last[1]]
        last = (x, y)
    return out


heights_, land_, lights_, out_, lakes_ = sys.argv[1:]
grid_ = heights(heights_)
world(grid_, land_, lights_, out_)
below(grid_, land_, out_)
lakes(land_, lakes_)
print("made relief, lights and below")
