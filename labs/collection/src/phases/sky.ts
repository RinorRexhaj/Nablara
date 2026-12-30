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
