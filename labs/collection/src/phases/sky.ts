import { onSky } from '@nablara/sim/moon';
import { type Quaternion, Vector3 } from 'three';

/** Really the Sun and the Moon are half a degree wide. Here they are so many times as large, so that one sees the Moon's face. */
export const LARGER = 12;

/** Which way the picture looks at first: to the south in Europe, to the north in Australia, and to the west in Kenya, where the Moon goes straight
 * over one's head. In radians from the south toward the east. */
export const heading = (place: number): number => (place > 0.1 ? 0 : place < -0.1 ? Math.PI : -Math.PI / 2);

/** From east, up and north, as the solver counts, to the scene. There one looks along −z at first. */
export function toScene(way: readonly number[], place: number, out: Vector3): Vector3 {
  const [e = 0, u = 0, n = 0] = way;
  const turn = heading(place);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return out.set(-e * c - n * s, u, n * c - e * s);
}

/** Toward the pole of the sky, round which all stars turn. It is up for the Moon and for Earth. */
export const pole = (place: number, out: Vector3): Vector3 =>
  toScene([0, Math.sin(place), Math.cos(place)], place, out);

const axis = new Vector3();
/** How far the stars have turned after so many hours. */
export const starsAt = (place: number, time: number, out: Quaternion): Quaternion =>
  out.setFromAxisAngle(pole(place, axis), (-time * 2 * Math.PI) / 24);

/** Points on the way of the Sun and the Moon across the sky, from where they rise to where they set. */
export const wayOver = (place: number, count: number): Vector3[] =>
  Array.from({ length: count }, (_, i) =>
    toScene(onSky(place, -Math.PI / 2 + (Math.PI * i) / (count - 1)), place, new Vector3()),
  );

const DEGREE = Math.PI / 180;
const smooth = (share: number) => share * share * (3 - 2 * share);
/**
 * Which way one looks to keep the Moon in sight: along the horizon, as east and north, and how high, in radians. One turns along with it
 * from where it rises to where it sets. While it is down, one turns on to the east and waits there. With `steps` it goes in steps, for
 * people who don't want things to move.
 */
export function gaze(
  moon: readonly number[],
  place: number,
  steps = false,
): { flat: [e: number, n: number]; high: number } {
  const [e = 0, u = 0, n = 0] = moon;
  // How far the sky has turned since the Moon stood highest: a quarter turn when it sets.
  const turn = Math.atan2(-e, u * Math.cos(place) - n * Math.sin(place));
  // Where it goes right over one's head, nobody could turn round in a moment. There one turns early and slowly.
  const wide = Math.max(0.38, Math.abs(Math.sin(place)));
  let round = Math.atan2(Math.sin(turn), wide * Math.cos(turn));
  if (Math.abs(turn) > Math.PI / 2) {
    const since = ((turn / DEGREE + 360) % 360) - 95;
    round = (90 + 180 * smooth(Math.min(1, Math.max(0, since / 145)))) * DEGREE;
  }
  // Up to 40 degrees it is in the picture while one looks straight ahead, and the horizon too.
  const over = Math.asin(Math.min(1, Math.max(-1, u))) / DEGREE - 40;
  let high = 1.15 * ((over + Math.hypot(over, 8)) / 2) * DEGREE;
  if (steps) {
    round = Math.round(round / (30 * DEGREE)) * 30 * DEGREE;
    high = Math.ceil(high / (10 * DEGREE) - 0.1) * 10 * DEGREE;
  }
  const side = place < 0 ? -1 : 1;
  return { flat: [-Math.sin(round), -side * Math.cos(round)], high };
}
