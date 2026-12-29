import type { View } from '@nablara/scene/viewpoint';
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';

/** The camera of a named view, as in viewpoint.ts. */
export function camera({ from, fit, at, aside = 0, flat }: View, middle: readonly number[], aspect: number) {
  const half = Math.max(fit[1], fit[0] / aspect);
  const far = flat ? 10 : fit[1] / Math.tan((17 * Math.PI) / 180);
  const eye = flat
    ? new OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.05, 100)
    : new PerspectiveCamera((2 * Math.atan(half / far) * 180) / Math.PI, aspect, 0.05, 100);
  eye.setViewOffset(aspect, 1, aside / (2 * half), 0, aspect, 1);
  const target = new Vector3(...(at ?? middle));
  eye.position.copy(target).addScaledVector(new Vector3(...from).normalize(), far);
  eye.lookAt(target);
  eye.updateMatrixWorld();
  return eye;
}
