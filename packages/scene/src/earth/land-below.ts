import { CanvasTexture } from 'three';
import { outlines, type Point, place } from './map.ts';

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
