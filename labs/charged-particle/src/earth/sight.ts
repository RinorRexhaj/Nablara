import { type Camera, OrthographicCamera, Vector3 } from 'three';

const toward = new Vector3();

/** Whether Earth, one unit in radius, hides a point from the viewer. */
export function behindEarth(point: Vector3, camera: Camera): boolean {
  if (camera instanceof OrthographicCamera) camera.getWorldDirection(toward).negate();
  else toward.copy(camera.position).sub(point).normalize();
  // Along the line from the point to the viewer, this is where it passes closest to the middle of Earth.
  const closest = -point.dot(toward);
  return closest > 0 && point.lengthSq() - closest ** 2 < 1;
}
