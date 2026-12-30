"""Makes the Moon's pictures from two public maps by NASA. Blender's own Python runs it, because that one can read pictures:

  python -I build_moon.py lroc_color_poles_4k.tif ldem_4_uint.tif OUTDIR

Both maps come from NASA's CGI Moon Kit, https://svs.gsfc.nasa.gov/4720, and are free to use if NASA is named. The colours are from the
camera of the Lunar Reconnaissance Orbiter, and the heights from its laser. In both, north is at the top, east is to the right, and the
middle of the side that faces Earth is in the middle of the map.

It writes two pictures as WebP, and moon.manifest.json, which says what is in them:
  moon    the colours of the ground
  relief  how the ground slopes: the upper half toward the east, the lower half toward the north. 128 is level.
Then it reads its own pictures again, and stops if a known sea or crater isn't where it belongs.
"""

import hashlib
import json
import math
import os
import sys

import numpy as np
import OpenImageIO as oiio

RADIUS = 1737.4  # km
WIDE, HIGH = 2048, 1024  # moon
DOTS = 1024  # relief: so many across, and half as many up for each of its halves
STEEPEST = 0.36  # a slope that is as light or dark as the picture gets
QUALITY = {"moon": 40, "relief": 32}
# The far side only shows while someone turns the scene. It is softer, by so many dots, which saves half of the bytes.
FAR = {"moon": 3, "relief": 5}
# Name, longitude east, latitude north, and how light the ground is there: from the maps of NASA, and well known.
PLACES = [
    ("Mare Crisium", 59, 17, "dark"),
    ("Mare Humorum", -39, -24, "dark"),
    ("Mare Tranquillitatis", 31, 8, "dark"),
    ("Mare Imbrium", -16, 33, "dark"),
    ("Oceanus Procellarum", -57, 18, "dark"),
    ("Mare Moscoviense", 148, 27, "dark"),
    ("Tycho", -11.4, -43.3, "light"),
    ("southern highlands", 10, -60, "light"),
    ("northern highlands", 30, 65, "light"),
]


def read(name):
    source = oiio.ImageInput.open(name)
    assert source, f"{name}: {oiio.geterror()}"
    return np.asarray(source.read_image(source.spec().format))


def write(name, picture):
    out = oiio.ImageOutput.create(name)
    spec = oiio.ImageSpec(picture.shape[1], picture.shape[0], 3, "uint8")
    spec.attribute("compression", f"webp:{QUALITY[os.path.basename(name)[:-5]]}")
    assert out.open(name, spec), out.geterror()
    out.write_image(np.ascontiguousarray(np.clip(np.round(picture), 0, 255).astype(np.uint8)))
    out.close()


def smaller(grid, high, wide):
    """The mean of all dots that fall into one."""
    fy, fx = grid.shape[0] // high, grid.shape[1] // wide
    return grid[: high * fy, : wide * fx].reshape(high, fy, wide, fx, -1).mean((1, 3))


def soft(grid, dots):
    """Blurs over so many dots. The map goes round the Moon from right to left, but not from top to bottom."""
    high, wide = grid.shape[:2]
    line = np.fft.rfftfreq(wide)
    out = np.fft.irfft(np.fft.rfft(grid, axis=1) * np.exp(-2 * (math.pi * line * dots) ** 2)[None, :, None], wide, axis=1)
    tall = np.concatenate([out[::-1], out, out[::-1]])
    line = np.fft.rfftfreq(3 * high)
    tall = np.fft.irfft(np.fft.rfft(tall, axis=0) * np.exp(-2 * (math.pi * line * dots) ** 2)[:, None, None], 3 * high, axis=0)
    return tall[high : 2 * high]


def softer(grid, dots):
    """Leaves the side that faces Earth as it is, with the edge that comes into view from time to time, and blurs the other one."""
    wide = grid.shape[1]
    east = (np.arange(wide) + 0.5) / wide * 360 - 180
    share = np.clip((np.abs(east) - 97) / 18, 0, 1)[None, :, None]
    return grid + (soft(grid, dots) - grid) * share


def look(grid, east, north):
    """The value between the four dots around each place."""
    high, wide = grid.shape
    x, y = (east + 180) / 360 * wide - 0.5, np.clip((90 - north) / 180 * high - 0.5, 0, high - 1.001)
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x - i, y - j
    pick = lambda p, q: grid[q, p % wide]
    return (pick(i, j) * (1 - a) + pick(i + 1, j) * a) * (1 - b) + (pick(i, j + 1) * (1 - a) + pick(i + 1, j + 1) * a) * b


def colours(name):
    return softer(smaller(read(name)[..., :3].astype(np.float64), HIGH, WIDE), FAR["moon"])


def slopes(name):
    """Upward to the east and to the north, as metres per metre."""
    # The file counts half metres from 10 km below the mean radius.
    height = read(name).reshape(720, 1440).astype(np.float64) / 2 - 10000
    assert -9200 < height.min() < -8500 and 10000 < height.max() < 11000, "these are not the Moon's heights"
    north = 90 - (np.arange(DOTS // 2) + 0.5) / (DOTS // 2) * 180
    east = (np.arange(DOTS) + 0.5) / DOTS * 360 - 180
    e, n = np.meshgrid(east, north)
    step = 180 / DOTS
    metre = math.radians(2 * step) * RADIUS * 1000
    wide = metre * np.maximum(np.cos(np.radians(n)), 0.05)
    ways = (
        (look(height, e + step, n) - look(height, e - step, n)) / wide,
        (look(height, e, n + step) - look(height, e, n - step)) / metre,
    )
    return [softer(way[..., None], FAR["relief"])[..., 0] for way in ways]


def main():
    color, heights, out = sys.argv[1:4]
    write(f"{out}/moon.webp", colours(color))
    grey = np.concatenate([128 + 127 * np.clip(way / STEEPEST, -1, 1) for way in slopes(heights)])
    write(f"{out}/relief.webp", np.repeat(grey[..., None], 3, axis=2))

    moon = read(f"{out}/moon.webp").astype(float).mean(2)
    relief = read(f"{out}/relief.webp").astype(float)[..., 0]
    assert moon.shape == (HIGH, WIDE) and relief.shape == (DOTS, DOTS)
    middle = float(np.average(moon, axis=1).mean())
    found = []
    for name, east, north, light in PLACES:
        area = [look(moon, np.array(east + a), np.array(north + b)) for a in (-2, 0, 2) for b in (-2, 0, 2)]
        here = float(np.mean(area))
        assert (here < middle - 25) if light == "dark" else (here > middle), f"{name} is wrong: {here:.0f}, mean {middle:.0f}"
        found.append({"name": name, "east": east, "north": north, "ground": light, "light": round(here)})
    # Copernicus is a round hole, 96 km wide, at 20.1° W and 9.6° N. Its western wall leans down to the east, and so on.
    half = DOTS // 2
    wall = lambda a, b, part: float(look(relief[part * half : (part + 1) * half], np.array(-20.1 + a), np.array(9.6 + b)))
    assert wall(-1.1, 0, 0) < 118 and wall(1.1, 0, 0) > 138, "the relief is mirrored"
    assert wall(0, 1.1, 1) > 138 and wall(0, -1.1, 1) < 118, "the relief is upside down"

    files = {
        name: {
            "bytes": os.path.getsize(f"{out}/{name}.webp"),
            "sha256": hashlib.sha256(open(f"{out}/{name}.webp", "rb").read()).hexdigest(),
        }
        for name in QUALITY
    }
    sources = {
        os.path.basename(name): hashlib.sha256(open(name, "rb").read()).hexdigest() for name in (color, heights)
    }
    manifest = {
        "id": "moon",
        "source": {"page": "https://svs.gsfc.nasa.gov/4720", "by": "NASA's Scientific Visualization Studio", "files": sources},
        "script": "build_moon.py",
        "files": files,
        "steepest": STEEPEST,
        "mean": round(middle),
        "places": found,
    }
    with open(f"{out}/moon.manifest.json", "w", newline="\n") as file:
        file.write(json.dumps(manifest, indent=2) + "\n")
    print({name: file["bytes"] for name, file in files.items()}, round(middle), [(p["name"], p["light"]) for p in found])


main()
