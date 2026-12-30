import type { View } from '@nablara/scene/viewpoint';
import { ANDROMEDA, NeighboursSolver, OURS, type Pair } from '@nablara/sim/galaxies';
import { Vector3 } from 'three';

type Spot = readonly [number, number, number];

/** The picture in CSS pixels, and how much of it the boxes at the top and the buttons at the bottom cover. */
export interface Room {
  wide: number;
  tall: number;
  top: number;
  bottom: number;
}
/** Something round with a name above it. Lengths are in the solver's units, and the name's in CSS pixels. */
export interface Thing {
  at: Spot;
  radius: number;
  /** Half the width of its name, and how far the name reaches above it. */
  name: number;
  above: number;
}
/** Pixels that stay free at every edge. */
const EDGE = 6;
/** How far a flat view stands away, and half of what the others see from top to bottom, as in viewpoint.ts. */
const [FLAT, HALF] = [10, Math.tan((17 * Math.PI) / 180)];

export interface Eye {
  right: Vector3;
  up: Vector3;
  toward: Vector3;
  /** How far away it stands, and how many pixels a unit of the scene has at the distance one. For a flat view, at every distance. */
  away: number;
  sharp: number;
  flat: boolean;
}
/** The camera of a named view, for a picture of this size. */
export function eyeOf(view: View | undefined, { wide, tall }: Room): Eye {
  const { from, fit, flat = false } = view ?? { from: [0, 1, 1], fit: [1, 1] };
  const toward = new Vector3(...from).normalize();
  const right = new Vector3(0, 1, 0).cross(toward).normalize();
  const half = Math.max(fit[1], (fit[0] * tall) / wide);
  const away = flat ? FLAT : fit[1] / HALF;
  return { right, up: toward.clone().cross(right), toward, away, flat, sharp: ((flat ? 1 : away) * tall) / 2 / half };
}

/** Where the camera can look, across and up, so that everything is in the free part of the picture. The lowest and the highest place. */
function range(things: readonly Thing[], eye: Eye, room: Room, zoom: number, depth: number): [Spot2, Spot2] {
  const low: Spot2 = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const high: Spot2 = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const at = new Vector3();
  for (const { at: place, radius, name, above } of things) {
    at.set(...place).multiplyScalar(zoom);
    const far = eye.flat ? 1 : eye.away + depth - at.dot(eye.toward);
    if (far <= 0.05) return [high, low];
    // So many units of the scene are a pixel there.
    const unit = far / eye.sharp;
    const [x, y, size] = [at.dot(eye.right), at.dot(eye.up), (radius * zoom) / unit];
    const [side, middle] = [Math.max(size, name) + EDGE, room.wide / 2];
    low[0] = Math.max(low[0], x + (side - middle) * unit);
    high[0] = Math.min(high[0], x + (middle - side) * unit);
    low[1] = Math.max(low[1], y + (size + above + EDGE + room.top - room.tall / 2) * unit);
    high[1] = Math.min(high[1], y + (room.tall / 2 - room.bottom - size - EDGE) * unit);
  }
  return [low, high];
}
type Spot2 = [number, number];

/**
 * How large the picture can be drawn, `most` at the largest, and where the camera has to look, so that all things and their names are in the
 * free part of the picture. With `still` at 1, the camera looks at the middle of the scene for as long as it can, and
 * with 0 at the middle between the edges of all things. It only depends on where they are now, so it never jumps, and a step back shows the same.
 */
export function framing(
  things: readonly Thing[],
  eye: Eye,
  room: Room,
  most: number,
  still = 0,
): { zoom: number; look: Spot } {
  const mean = things.reduce((sum, { at }) => sum.add(new Vector3(...at)), new Vector3()).divideScalar(things.length);
  const deep = mean.dot(eye.toward) * (1 - still);
  const fits = (zoom: number) => {
    const [low, high] = range(things, eye, room, zoom, deep * zoom);
    return low[0] <= high[0] && low[1] <= high[1];
  };
  let zoom = most;
  // Before the page has a size, and in a picture with no room at all, nothing can fit.
  if (!fits(most / 100)) return { zoom, look: [0, 0, 0] };
  if (!fits(most)) {
    let [from, to] = [0, most];
    for (let i = 0; i < 30; i++) {
      const middle = (from + to) / 2;
      if (fits(middle)) from = middle;
      else to = middle;
    }
    zoom = from;
  }
  const [low, high] = range(things, eye, room, zoom, deep * zoom);
  const [x, y] = [0, 1].map((k) => {
    const [from, to] = [low[k] ?? 0, high[k] ?? 0];
    const middle = (from + to) / 2;
    return from < to ? middle + (Math.min(to, Math.max(from, 0)) - middle) * still : middle;
  }) as Spot2;
  // Things that move apart in depth are looked at in their middle, so one of them doesn't come much closer than the other.
  const look = eye.toward
    .clone()
    .multiplyScalar(deep * zoom)
    .addScaledVector(eye.right, x)
    .addScaledVector(eye.up, y);
  return { zoom, look: look.toArray() };
}

/* ---------- in the real world: our galaxy and Andromeda */

/** Scene units in a kiloparsec, at the largest, when the two are so far apart. Smaller where the boxes leave less of the picture. */
const zoomAt = (apart: number, { tall, top, bottom }: Room) =>
  (2.25 / (0.5 * apart + 58)) * Math.min(1, Math.max(0.3, (tall - top - bottom) / Math.max(1, 0.84 * tall)));
const smooth = (share: number) => {
  const part = Math.min(1, Math.max(0, share));
  return part * part * (3 - 2 * part);
};
/** Half as wide as their names at least, and how far these reach above a galaxy, in CSS pixels. */
export const NAME = 42;
export const ABOVE = 24;
/** While they swing through each other, they count as this far apart, or as far as they will still swing. So the picture never goes in and out. */
const CLOSE = 75;
export const spanOf = (s: Pick<Pair, 'cores' | 'apart'>) =>
  s.apart > CLOSE ? s.apart : Math.max(s.apart, Math.min(CLOSE, NeighboursSolver.reach(s)));
/** Where both galaxies are, for a camera that has to keep them in the picture. */
export function galaxiesIn(s: Pick<Pair, 'cores' | 'apart'>, name = NAME): Thing[] {
  // What is left when they are one is a cloud without an edge. So only its middle has to be free.
  const one = Math.min(1, Math.max(0, (90 - spanOf(s)) / 80));
  return [OURS, ANDROMEDA].map(({ disc }, n) => ({
    at: [s.cores[6 * n] ?? 0, s.cores[6 * n + 2] ?? 0, -(s.cores[6 * n + 1] ?? 0)],
    radius: disc * (1 - 0.55 * one),
    name,
    above: ABOVE,
  }));
}
/** How large the picture is drawn, and where the camera looks, in this view. `name` is half as wide as the wider name. */
export const pictureOf = (s: Pick<Pair, 'cores' | 'apart'>, view: View | undefined, room: Room, name = NAME) =>
  // Close together, they swing round each other fast. Then the camera looks at the middle of all mass, which stands still.
  framing(galaxiesIn(s, name), eyeOf(view, room), room, zoomAt(spanOf(s), room), smooth((200 - spanOf(s)) / 130));

/* ---------- in "The idea": two that fly past each other, on a floor whose squares have a size */

/** Kiloparsecs in one unit of the scene. */
export const U = 32;
/** Nearly all stars that a galaxy keeps after the pass are this close to its middle, in kiloparsecs. They start within 15. */
const SPREAD = 22;
/** How many times farther away the camera has to stand than at first, and where it looks. */
export function framingOfIdea(s: Pick<Pair, 'cores'>, mass: number, view: View | undefined, room: Room) {
  const things = [SPREAD, SPREAD * Math.sqrt(mass)].map((radius, n) => ({
    at: [s.cores[6 * n] ?? 0, s.cores[6 * n + 2] ?? 0, -(s.cores[6 * n + 1] ?? 0)] as const,
    radius,
    name: 0,
    above: 0,
  }));
  const { zoom, look } = framing(things, eyeOf(view, room), room, 1 / U, 1);
  const back = 1 / (U * zoom);
  return { back, look: look.map((v) => v * back) as [number, number, number] };
}
