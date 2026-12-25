import { between, type Camera, smooth } from './leave.ts';

type Triple = readonly [number, number, number];
/** Where the camera is and what it looks at, in Earth radii with the magnet's axis upright. The start is wherever it was. */
const STOPS: readonly { at: number; from: Triple; look: Triple }[] = [
  { at: 0.5, from: [1.1, 2.0, 3.4], look: [0.1, 0.6, 0] },
  { at: 0.78, from: [0.35, 1.32, 1.3], look: [-0.05, 0.95, -0.4] },
  { at: 1, from: [-0.05, 1.13, 0.2], look: [-0.3, 1.08, -1] },
];

/** Takes over the camera. Call the result with 0 to 1. */
export function flight(camera: Camera): (t: number) => void {
  const turnTo = Object.getPrototypeOf(camera).lookAt as Camera['lookAt'];
  const { offsetX, offsetY } = camera.view;
  const field = camera.fov;
  let progress = 0;
  // The scene puts the camera in its usual place and then calls this, once per frame.
  camera.lookAt = () => {
    const { x, y, z } = camera.position;
    const stops = [{ at: 0, from: [x, y, z] as Triple, look: [0, 0, 0] as Triple }, ...STOPS];
    const t = eased(progress);
    const from = along(stops.map(({ at, from }) => [at, from]), t);
    const look = along(stops.map(({ at, look }) => [at, look]), t);
    const settle = 1 - smooth(Math.min(1, t / 0.6));
    camera.view.offsetX = offsetX * settle;
    camera.view.offsetY = offsetY * settle;
    camera.fov = between(field, 62, smooth(Math.min(1, Math.max(0, (t - 0.25) / 0.6))));
    camera.updateProjectionMatrix();
    camera.position.set(...from);
    turnTo.call(camera, ...look);
  };
  return (t) => {
    progress = t;
  };
}

/** Starts gently, and keeps a little speed at the end so that it flies out of the picture. */
const eased = (t: number) => between(t * t * (3 - 2 * t), t, 0.25);

/** A smooth curve through the stops (Hermite, with the slope at each stop taken from its neighbours). */
function along(stops: readonly (readonly [number, Triple])[], t: number): Triple {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1]![0]) i++;
  const [a, from] = stops[i]!;
  const [b, to] = stops[i + 1]!;
  const slope = (k: number, axis: 0 | 1 | 2) => {
    const before = stops[Math.max(0, k - 1)]!;
    const after = stops[Math.min(stops.length - 1, k + 1)]!;
    return k === 0 ? 0 : (after[1][axis] - before[1][axis]) / (after[0] - before[0]);
  };
  const s = (t - a) / (b - a);
  const axis = (k: 0 | 1 | 2) =>
    (2 * s ** 3 - 3 * s ** 2 + 1) * from[k] +
    (s ** 3 - 2 * s ** 2 + s) * (b - a) * slope(i, k) +
    (3 * s ** 2 - 2 * s ** 3) * to[k] +
    (s ** 3 - s ** 2) * (b - a) * slope(i + 1, k);
  return [axis(0), axis(1), axis(2)];
}
