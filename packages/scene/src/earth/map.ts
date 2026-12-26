import { CanvasTexture, Quaternion, Vector3 } from 'three';
import { LAND } from './land.ts';

type Point = [longitude: number, latitude: number];

/**
 * Where the axis of Earth's magnet comes out in the north, in 2025: 80.79° N, 72.76° W.
 * Source: https://www.ncei.noaa.gov/products/wandering-geomagnetic-poles
 */
export const MAGNET_POLE: Point = [-72.76, 80.79];

const UP = new Vector3(0, 1, 0);
const RADIANS = Math.PI / 180;

/** A place on the map, with the map's own north pole up. Seen from above, east runs anticlockwise. */
export function place([longitude, latitude]: Point, radius = 1): Vector3 {
  const east = longitude * RADIANS;
  const north = latitude * RADIANS;
  const out = radius * Math.cos(north);
  return new Vector3(out * Math.cos(east), radius * Math.sin(north), -out * Math.sin(east));
}

/** Turns the map so that the chosen axis stands straight up. The longitude `facing` ends up toward +z. */
export function mapTurn(facing: number, up: 'magnet' | 'pole' = 'magnet'): Quaternion {
  const lean = new Quaternion();
  if (up === 'magnet') lean.setFromUnitVectors(place(MAGNET_POLE), UP);
  const front = place([facing, 0]).applyQuaternion(lean);
  return new Quaternion().setFromAxisAngle(UP, -Math.atan2(front.x, front.z)).multiply(lean);
}

/** The land as closed outlines, in degrees. */
export function outlines(): Point[][] {
  return LAND.map((steps) => {
    const out: Point[] = [];
    let [x, y] = [0, 0];
    for (let i = 0; i < steps.length; i += 2) {
      x += steps[i] ?? 0;
      y += steps[i + 1] ?? 0;
      out.push([x / 10, y / 10]);
    }
    return out;
  });
}

/**
 * A picture of the land around one place, white on black, with north at the top. Each point stands at its true direction and
 * distance from the middle. The picture reaches `reach` radians around Earth to each side.
 */
export function landBelow([longitude, latitude]: Point, reach: number, size = 1024): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  const up = place([longitude, latitude]);
  const east = place([longitude + 90, 0]);
  const north = up.clone().cross(east);
  const onPicture = (point: Point): [number, number] => {
    const there = place(point);
    const [x, y] = [there.dot(east), there.dot(north)];
    const far = (Math.acos(Math.min(1, Math.max(-1, there.dot(up)))) / reach / Math.max(1e-9, Math.hypot(x, y))) * size;
    return [size / 2 + (x * far) / 2, size / 2 - (y * far) / 2];
  };
  if (pen) {
    pen.fillRect(0, 0, size, size);
    pen.fillStyle = '#fff';
    pen.beginPath();
    for (const outline of outlines()) {
      const points = outline.map(onPicture);
      const last = points.at(-1) ?? [0, 0];
      // The outlines are coarse. So close up, soft curves through the middles of their pieces look less like a cut-out.
      const middle = ([ax, ay]: [number, number], [bx, by]: [number, number]) =>
        [(ax + bx) / 2, (ay + by) / 2] as const;
      pen.moveTo(...middle(last, points[0] ?? last));
      for (const [i, point] of points.entries())
        pen.quadraticCurveTo(...point, ...middle(point, points[(i + 1) % points.length] ?? point));
    }
    pen.fill('evenodd');
  }
  return new CanvasTexture(canvas);
}
