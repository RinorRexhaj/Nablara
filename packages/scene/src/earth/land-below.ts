import { CanvasTexture, Texture } from 'three';
import { outlines, type Point, place } from './map.ts';
import { earthPicture } from './pictures.ts';

/** What the space station flies over, and how far the picture reaches. build_earth.py has the same numbers. */
export const STATION: { over: Point; height: number } = { over: [17, 34], height: 420 };

/**
 * A grey picture of the land around one place, with north at the top. Each point stands at its true direction and distance from
 * the middle. The picture reaches `reach` radians around Earth to each side. Up to 0.3 it is water, lighter near a coast, and
 * from 0.4 it is land. Under the space station the land comes with its terrain. Anywhere else it is flat, from the outlines.
 */
export function landBelow([longitude, latitude]: Point, reach: number, size = 1024): Texture {
  const real = earthPicture('below');
  if (real && longitude === STATION.over[0] && latitude === STATION.over[1]) {
    const picture = new Texture(real);
    picture.needsUpdate = true;
    return picture;
  }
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
    pen.fillStyle = '#b3b3b3';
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
