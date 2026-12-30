"""Paints the sky far outside our own galaxy, for two labs. Blender's own Python runs it, because that one can write WebP:

  python -I paint_sky.py OUTDIR

Nothing is copied from a photo. The script knows shapes (round old galaxies, spirals, thin ones seen from the edge, small shapeless ones),
and throws dice for where they are, how large, how they lean and what colour they have. The dice always fall the same way.

It writes, and lists in deep-sky.manifest.json:
  m87      from the middle of the galaxy M87: other galaxies of the Virgo cluster, and star clusters as soft round spots
  between  from between two galaxies: small faint galaxies of all shapes, some in groups
Both are maps of the whole sky. The middle is toward +x, up is up, and to the right is toward -z, as a ball in three.js has it.
The black hole's shader adds the even light of M87's stars and the smallest clusters, because they need finer steps than a picture has.
Then it reads its own pictures again, and stops if one is too heavy, has a seam where its ends meet, or is brighter than it may be.
"""

import hashlib
import json
import math
import os
import sys

import numpy as np
import OpenImageIO as oiio

WIDE, HIGH = 2048, 1024
HEAVIEST = 60_000  # bytes
QUALITY = {"m87": 62, "between": 70}
BRIGHTEST = {"m87": 235, "between": 200}  # of 255, so that nothing in the sky outshines what the lab is about

OLD = np.array([1.0, 0.80, 0.56])  # the light of old stars
YOUNG = np.array([0.62, 0.78, 1.0])
WHITE = np.array([1.0, 0.95, 0.88])
RED = np.array([1.0, 0.55, 0.36])


class Sky:
    def __init__(self, seed):
        self.light = np.zeros((HIGH, WIDE, 3))
        self.dice = np.random.default_rng(seed)
        east = ((np.arange(WIDE) + 0.5) / WIDE - 0.5) * 2 * math.pi
        north = (0.5 - (np.arange(HIGH) + 0.5) / HIGH) * math.pi
        self.east, self.north = east, north

    def anywhere(self):
        return self.dice.uniform(-math.pi, math.pi), math.asin(self.dice.uniform(-1, 1))

    def near(self, place, degrees):
        """Another place, so many degrees away at most."""
        east, north = place
        off, turn = math.radians(degrees) * math.sqrt(self.dice.random()), self.dice.uniform(0, 2 * math.pi)
        north2 = max(-1.5, min(1.5, north + off * math.sin(turn)))
        return east + off * math.cos(turn) / max(0.1, math.cos(north2)), north2

    def put(self, place, reach, shape, color):
        """Adds light round a place. `shape` gets how far each dot is from it, to the right and up in degrees, on the round sky."""
        east, north = place
        reach_r = math.radians(reach)
        rows = np.nonzero(np.abs(self.north - north) < reach_r + math.pi / HIGH)[0]
        if not len(rows):
            return
        n = self.north[rows][:, None]
        least = max(1e-3, math.cos(min(math.pi / 2, abs(north) + reach_r)))
        half = min(WIDE // 2, int(math.ceil(reach_r / least / (2 * math.pi) * WIDE)) + 1)
        middle = int(math.floor((east / (2 * math.pi) + 0.5) * WIDE))
        columns = np.arange(middle - half, middle + half)[None, :]
        e = ((columns + 0.5) / WIDE - 0.5) * 2 * math.pi - east
        x = np.cos(n) * np.sin(e)
        y = np.sin(n) * math.cos(north) - np.cos(n) * math.sin(north) * np.cos(e)
        front = np.sin(n) * math.sin(north) + np.cos(n) * math.cos(north) * np.cos(e) > 0
        light = shape(np.degrees(x), np.degrees(y))
        light = (light[..., None] * color if light.ndim == 2 else light) * front[..., None]
        np.add.at(self.light, (rows[:, None], columns % WIDE), light)

    # Every shape gets softer than a dot of the picture on purpose, or it would flicker.
    def spot(self, place, size, light, color):
        self.put(place, 4 * size + 0.3, lambda x, y: light * np.exp(-(x * x + y * y) / (2 * size * size)), color)

    def lean(self, flat):
        """Turns a round thing any way round, and presses it flat."""
        turn = self.dice.uniform(0, math.pi)
        c, s = math.cos(turn), math.sin(turn)
        return lambda x, y: (x * c + y * s, (y * c - x * s) / flat)

    def old(self, place, size, light, color=OLD, flat=None):
        """A round or egg-shaped galaxy of old stars: a bright middle, and light that fades out slowly."""
        lean = self.lean(flat or self.dice.uniform(0.6, 1))

        def shape(x, y):
            r = np.hypot(*lean(x, y)) / size
            return light * (1.3 * np.exp(-((r / 0.13) ** 2)) + np.exp(-3.4 * np.sqrt(r + 0.02))) * np.clip(1.6 - r, 0, 1)

        self.put(place, 1.7 * size, shape, color)

    def spiral(self, place, size, light, flat=None):
        flat = flat or self.dice.uniform(0.3, 1)
        lean, start, way = self.lean(flat), self.dice.uniform(0, 6.3), self.dice.choice([-1, 1])
        tight = math.tan(math.radians(self.dice.uniform(13, 22)))
        tint = YOUNG * (1 - 0.25 * self.dice.random()) + OLD * 0.15

        def shape(x, y):
            a, b = lean(x, y)
            r = np.hypot(a, b) / size
            arm = np.cos(2 * (way * np.arctan2(b, a) - np.log(r + 0.06) / tight) + start)
            disc = np.exp(-2.6 * r) * (0.55 + 0.75 * np.clip(arm, -0.6, 1)) * np.clip(1.5 - r, 0, 1) * np.clip(r * 6, 0, 1)
            middle = 1.4 * np.exp(-((r / 0.16) ** 2)) + 0.45 * np.exp(-r * 6)
            return light * (disc[..., None] * tint * 1.3 + middle[..., None] * OLD)

        self.put(place, 1.6 * size, shape, None)

    def edge(self, place, size, light):
        """A spiral seen from its edge: a thin line with a thicker middle and a dark band of dust."""
        lean = self.lean(1)
        tint = YOUNG * 0.6 + OLD * 0.4

        def shape(x, y):
            a, b = lean(x, y)
            a, b = a / size, b / size
            thin = np.maximum(0.075, 0.13 / size)
            disc = np.exp(-2.2 * np.abs(a)) * np.exp(-np.abs(b) / thin) * np.clip(1.5 - np.abs(a), 0, 1)
            middle = np.exp(-np.hypot(a, b * 1.5) / 0.12)
            dust = 1 - 0.55 * np.exp(-(((b - 0.02) / (0.6 * thin)) ** 2)) * np.exp(-np.abs(a))
            return light * (disc[..., None] * tint * 1.1 + middle[..., None] * OLD) * dust[..., None]

        self.put(place, 1.6 * size, shape, None)

    def shapeless(self, place, size, light):
        for _ in range(4):
            self.spot(self.near(place, 0.6 * size), size * self.dice.uniform(0.22, 0.45), 0.4 * light, YOUNG)

    def any(self, place, size, light):
        kind = self.dice.random()
        if kind < 0.36:
            self.old(place, size, light)
        elif kind < 0.72:
            self.spiral(place, size, light)
        elif kind < 0.9:
            self.edge(place, size, light)
        else:
            self.shapeless(place, size, light)


def m87():
    sky = Sky(87)
    dice = sky.dice
    for _ in range(2600):  # clusters far out, soft and faint
        strong = dice.random() ** 5
        color = OLD if dice.random() < 0.7 else WHITE
        sky.spot(sky.anywhere(), 0.13 + 0.10 * strong, 0.035 + 0.16 * strong, color)
    # The large galaxies of the Virgo cluster are a few degrees wide from here.
    for _ in range(9):
        sky.old(sky.anywhere(), dice.uniform(2.2, 4.2), dice.uniform(0.22, 0.4))
    for _ in range(9):
        sky.spiral(sky.anywhere(), dice.uniform(2.2, 4), dice.uniform(0.28, 0.45))
    for _ in range(7):
        sky.edge(sky.anywhere(), dice.uniform(1.8, 3.2), dice.uniform(0.3, 0.5))
    # The lab opens toward 90 degrees east. A few stand there on purpose, so that one sees at once how the hole bends them.
    ahead = lambda east, north: (math.radians(90 + east), math.radians(north))
    sky.spiral(ahead(13, 9), 3.4, 0.55, 0.75)
    sky.old(ahead(-24, 10), 4.2, 0.4)
    sky.edge(ahead(25, -11), 3.0, 0.5)
    sky.spiral(ahead(-14, -13), 2.6, 0.4, 0.5)
    sky.old(ahead(4, -3), 1.6, 0.3)
    for _ in range(90):
        sky.any(sky.anywhere(), dice.uniform(0.4, 1.1), dice.uniform(0.1, 0.3))
    return sky.light


def between():
    sky = Sky(31)
    dice = sky.dice
    for _ in range(3200):  # too far to have a shape
        strong = dice.random() ** 6
        color = [OLD, WHITE, YOUNG, RED][dice.choice(4, p=[0.35, 0.3, 0.23, 0.12])]
        sky.spot(sky.anywhere(), 0.11 + 0.07 * strong, 0.02 + 0.2 * strong, color)
    for _ in range(420):
        sky.any(sky.anywhere(), dice.uniform(0.3, 0.8), dice.uniform(0.07, 0.24))
    for _ in range(46):
        sky.any(sky.anywhere(), dice.uniform(0.9, 1.9), dice.uniform(0.14, 0.28))
    for _ in range(13):  # groups
        middle = sky.anywhere()
        for _ in range(int(dice.integers(5, 12))):
            sky.any(sky.near(middle, dice.uniform(3, 7)), dice.uniform(0.35, 1.2), dice.uniform(0.1, 0.26))
    return sky.light


def write(name, light, quality):
    out = oiio.ImageOutput.create(name)
    spec = oiio.ImageSpec(WIDE, HIGH, 3, "uint8")
    spec.attribute("compression", f"webp:{quality}")
    assert out.open(name, spec), out.geterror()
    # Light adds up as light. A picture holds about its square root.
    root = np.where(light <= 0.0031308, light * 12.92, 1.055 * np.maximum(light, 1e-9) ** (1 / 2.4) - 0.055)
    out.write_image(np.ascontiguousarray(np.clip(np.round(root * 255), 0, 255).astype(np.uint8)))
    out.close()


def main():
    out = sys.argv[1]
    files = {}
    for name, paint in (("m87", m87), ("between", between)):
        path = f"{out}/{name}.webp"
        light = paint()
        top = (BRIGHTEST[name] / 255) ** 2.2
        write(path, top * (1 - np.exp(-light / top)), QUALITY[name])
        seen = np.asarray(oiio.ImageInput.open(path).read_image("uint8")).astype(float)
        size, brightest, mean = os.path.getsize(path), int(seen.max()), float(seen.mean())
        steps = np.abs(np.diff(seen, axis=1)).mean((0, 2))
        seam = float(np.abs(seen[:, 0] - seen[:, -1]).mean())
        print(name, size, "bytes, brightest", brightest, "mean", round(mean, 1), "seam", round(seam, 2), "steps", round(steps.mean(), 2))
        assert size <= HEAVIEST, f"{name} is too heavy"
        assert brightest <= BRIGHTEST[name] + 12, f"{name} is too bright"
        assert seam <= steps.max(), f"{name} has a seam"
        files[name] = {"bytes": size, "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest(), "brightest": brightest}
    manifest = {
        "id": "deep-sky",
        "source": "Our own: painted by the script from shapes and dice. Photos were only looked at.",
        "script": "paint_sky.py",
        "wide": WIDE,
        "high": HIGH,
        "files": files,
    }
    with open(f"{out}/deep-sky.manifest.json", "w", newline="\n") as file:
        file.write(json.dumps(manifest, indent=2) + "\n")


main()
