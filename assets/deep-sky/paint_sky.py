"""Paints far galaxies, for the sky between two galaxies. Blender's own Python runs it, because that one can write WebP:

  python -I paint_sky.py OUTDIR

Nothing is copied from a photo. The script knows shapes (round old galaxies, spirals, thin ones seen from the edge, small shapeless ones),
and throws dice for how they lean, how their arms wind and what colour they have. The dice always fall the same way.

It writes far.webp, a sheet of 8 x 8 galaxies on black, and lists it in deep-sky.manifest.json. The page sets each one into the sky many
times, turned and as small as it likes. So they are sharp on every screen, which one map of the whole sky can't be.
  rows 1 and 2: old, round ones    rows 3 to 6: spirals    row 7: seen from the edge    row 8: shapeless
Then it reads its own picture again, and stops if it is too heavy, too bright, or if light reaches the edge of a field.
"""

import hashlib
import json
import math
import os
import sys

import numpy as np
import OpenImageIO as oiio

FIELDS, FIELD, FINER = 8, 128, 3  # galaxies in a row, dots in one, and how much finer it is painted
HEAVIEST = 130_000  # bytes
QUALITY = 84
BRIGHTEST = 235  # of 255

OLD = np.array([1.0, 0.80, 0.56])  # the light of old stars
YOUNG = np.array([0.60, 0.77, 1.0])
BORN = np.array([1.0, 0.50, 0.62])  # gas that glows where stars are born
dice = np.random.default_rng(31)

line = ((np.arange(FIELD * FINER) + 0.5) / (FIELD * FINER) - 0.5) * 2
X, Y = np.meshgrid(line, -line)


def grain(size, strength):
    """Uneven light: soft bumps of this size, in shares of the field."""
    count = max(2, int(2 / size))
    raw = dice.normal(size=(count + 3, count + 3))
    at = (np.arange(FIELD * FINER) / (FIELD * FINER)) * count
    low = at.astype(int)
    f = at - low
    f = f * f * (3 - 2 * f)
    rows = raw[low] * (1 - f)[:, None] + raw[low + 1] * f[:, None]
    both = rows[:, low] * (1 - f)[None, :] + rows[:, low + 1] * f[None, :]
    return np.exp(strength * both)


def fade(r):
    """Nothing is left at the edge of the field."""
    return np.clip((0.88 - r) / 0.35, 0, 1) ** 2


def old():
    flat = dice.uniform(0.55, 1)
    r = np.hypot(X, Y / flat)
    # De Vaucouleurs' law for old galaxies: a sharp middle, and light that fades slowly.
    light = 0.034 * np.exp(-7.67 * ((r / 0.32 + 0.0008) ** 0.25 - 1))
    tint = OLD * np.array([1, dice.uniform(0.92, 1.06), dice.uniform(0.85, 1.2)])
    return (np.minimum(light, 3) * fade(np.hypot(X, Y)))[..., None] * tint


def spiral():
    flat = dice.uniform(0.28, 1)
    r, turn = np.hypot(X, Y / flat), np.arctan2(Y / flat, X)
    way, start = dice.choice([-1, 1]), dice.uniform(0, 6.3)
    arms = int(dice.choice([2, 2, 2, 3, 4]))
    tight = math.tan(math.radians(dice.uniform(12, 24)))
    wind = way * turn - np.log(r + 0.03) / tight + 0.5 * np.log(grain(0.35, 0.9))
    wave = 0.5 + 0.5 * np.cos(arms * wind + start)
    dust = 0.5 + 0.5 * np.cos(arms * wind + start + 0.95)
    ragged = grain(0.045, 0.55) * grain(0.13, 0.35)
    disc = np.exp(-4.2 * r)
    ends = fade(np.hypot(X, Y)) * np.clip(r * 7, 0, 1)
    young = disc * (0.10 + 1.7 * wave**3) * ragged * ends * dice.uniform(0.7, 1.15)
    smooth = 0.36 * disc * ends
    knots = np.clip(grain(0.03, 1.0) - 3.2, 0, 3) * wave**4 * disc * ends * 0.5
    bar = np.exp(-np.hypot(X / dice.uniform(0.10, 0.2), Y / flat / 0.05) ** 1.3) * 0.5
    middle = 1.6 * np.exp(-((np.hypot(X, Y / max(flat, 0.6)) / 0.045) ** 1.1)) + 0.5 * np.exp(-r / 0.09) + bar
    dark = 1 - 0.6 * dust**5 * np.clip(r * 6, 0, 1)
    light = young[..., None] * YOUNG + smooth[..., None] * OLD + knots[..., None] * BORN
    return light * dark[..., None] * 1.25 + (middle * fade(np.hypot(X, Y)))[..., None] * OLD


def edge():
    thin = dice.uniform(0.022, 0.045)
    bend = 0.02 * np.sin(X * dice.uniform(2, 4))
    y = Y - bend
    disc = np.exp(-3.4 * np.abs(X)) * np.exp(-np.abs(y) / thin) * grain(0.05, 0.4)
    round_ = 1.1 * np.exp(-np.hypot(X, y * 1.6) / dice.uniform(0.05, 0.1))
    dust = 1 - 0.8 * np.exp(-(((y + 0.3 * thin) / (0.45 * thin)) ** 2)) * np.exp(-1.5 * np.abs(X)) * np.clip(grain(0.06, 0.3), 0, 1.2) / 1.2
    light = 1.2 * disc[..., None] * (0.55 * YOUNG + 0.45 * OLD) + round_[..., None] * OLD
    return light * (dust * fade(np.hypot(X, Y)))[..., None]


def shapeless():
    light = np.zeros_like(X)
    for _ in range(9):
        x, y, size = dice.normal(0, 0.2), dice.normal(0, 0.09), dice.uniform(0.025, 0.09)
        light += dice.uniform(0.15, 0.6) * np.exp(-((np.hypot(X - x, (Y - y) * dice.uniform(0.9, 1.8)) / size) ** 1.2))
    knots = np.clip(grain(0.06, 1.0) - 3, 0, 3) * light
    return (light * grain(0.11, 0.6) * fade(np.hypot(X, Y)))[..., None] * YOUNG + (0.4 * knots * fade(np.hypot(X, Y)))[..., None] * BORN


def main():
    out = sys.argv[1]
    sheet = np.zeros((FIELDS * FIELD, FIELDS * FIELD, 3))
    for row, paint in enumerate([old, old, spiral, spiral, spiral, spiral, edge, shapeless]):
        for column in range(FIELDS):
            fine = paint().reshape(FIELD, FINER, FIELD, FINER, 3).mean((1, 3))
            sheet[row * FIELD : (row + 1) * FIELD, column * FIELD : (column + 1) * FIELD] = fine
    top = (BRIGHTEST / 255) ** 2.2
    light = top * (1 - np.exp(-1.3 * sheet / top))
    # Light adds up as light. A picture holds about its square root.
    root = np.where(light <= 0.0031308, light * 12.92, 1.055 * np.maximum(light, 1e-9) ** (1 / 2.4) - 0.055)
    path = f"{out}/far.webp"
    file = oiio.ImageOutput.create(path)
    spec = oiio.ImageSpec(FIELDS * FIELD, FIELDS * FIELD, 3, "uint8")
    spec.attribute("compression", f"webp:{QUALITY}")
    assert file.open(path, spec), file.geterror()
    file.write_image(np.ascontiguousarray(np.clip(np.round(root * 255), 0, 255).astype(np.uint8)))
    file.close()

    seen = np.asarray(oiio.ImageInput.open(path).read_image("uint8")).astype(int)
    size, brightest = os.path.getsize(path), int(seen.max())
    last = np.arange(FIELDS * FIELD) % FIELD
    rim = int(max(seen[(last == 0) | (last == FIELD - 1)].max(), seen[:, (last == 0) | (last == FIELD - 1)].max()))
    print("far", size, "bytes, brightest", brightest, "at the rims", rim)
    assert size <= HEAVIEST, "too heavy"
    assert brightest <= BRIGHTEST + 12, "too bright"
    assert rim <= 2, "a galaxy is cut off"
    manifest = {
        "id": "deep-sky",
        "source": "Our own: painted by the script from shapes and dice. Photos were only looked at.",
        "script": "paint_sky.py",
        "wide": FIELDS * FIELD,
        "high": FIELDS * FIELD,
        "files": {"far": {"bytes": size, "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest(), "brightest": brightest}},
    }
    with open(f"{out}/deep-sky.manifest.json", "w", newline="\n") as file:
        file.write(json.dumps(manifest, indent=2) + "\n")


main()
