import { type Camera, smooth } from './leave.ts';

/** The parts of the opening scene that fly away. Private there: a real version would give them a proper way in. */
export interface Flying {
  camera: Camera;
  drawn: { scene: { children: Part[] } };
  real: { scene: { children: Part[] } };
  dots: Instances;
}
interface Matrix {
  elements: number[];
  clone(): Matrix;
}
interface Part {
  matrix: Matrix;
  matrixAutoUpdate: boolean;
  matrixWorldNeedsUpdate: boolean;
  material: { transparent: boolean; opacity: number; uniforms?: { opacity: { value: number } } };
}
interface Instances extends Part {
  count: number;
  getMatrixAt(index: number, matrix: Matrix): void;
  setMatrixAt(index: number, matrix: Matrix): void;
  instanceMatrix: { needsUpdate: boolean };
}

/** Both scenes hold the same things in the same order: the magnet's lines and their cones, Earth, then what flies. */
const INNER_LINES = 0;
const OUTER_LINES = 1;
const CONES = 2;
const PATHS = 7;
const MARKED_PATH = 8;
/** Everything ends this many times further from the middle of Earth, which is past the edge of every screen. */
const FAR = 8;

/**
 * Sends the magnet's lines and the particles outward until they are off the screen, and leaves Earth. Call the result with
 * 0 to 1. They only move across the picture, never toward the viewer, so that nothing flies into the camera.
 */
export function disperse({ camera, drawn, real, dots }: Flying): (t: number) => void {
  const scenes = [drawn.scene.children, real.scene.children];
  const cones = scenes.map((parts) => {
    const mesh = parts[CONES] as Instances;
    const at = Array.from({ length: mesh.count }, () => mesh.matrix.clone());
    for (const [i, matrix] of at.entries()) mesh.getMatrixAt(i, matrix);
    return { mesh, at };
  });
  const layers = scenes.flatMap((parts) =>
    [
      { index: OUTER_LINES, wait: 0 },
      { index: PATHS, wait: 0.05 },
      { index: MARKED_PATH, wait: 0.05 },
      { index: INNER_LINES, wait: 0.14 },
    ].map(({ index, wait }) => {
      const part = parts[index] as Part;
      part.matrixAutoUpdate = false;
      part.material.transparent = true;
      return { part, wait, strength: part.material.uniforms?.opacity.value ?? part.material.opacity };
    }),
  );
  let share = 0;
  const flight = (wait: number) => {
    const s = Math.min(1, Math.max(0, (share - wait) / (1 - wait)));
    return { reach: 1 + (FAR - 1) * s ** 2.2, left: 1 - smooth(Math.min(1, Math.max(0, (s - 0.55) / 0.42))) };
  };
  /** A cone or a particle keeps its shape. Only its place moves out, and it gets smaller at the end. */
  const moved = (matrix: Matrix, wait: number): Matrix => {
    const { reach, left } = flight(wait);
    const result = matrix.clone();
    const e = result.elements;
    const at = [e[12], e[13], e[14]] as [number, number, number];
    const spread = spreadOut(camera, reach);
    for (let row = 0; row < 3; row++) {
      e[12 + row] = at.reduce((sum, value, column) => sum + (spread[column * 4 + row] as number) * value, 0);
      for (let column = 0; column < 3; column++) (e[column * 4 + row] as number) *= left;
    }
    return result;
  };
  // The scene sets every particle's place once per frame.
  const setDot = dots.setMatrixAt.bind(dots);
  dots.setMatrixAt = (index, matrix) => setDot(index, share > 0 ? moved(matrix, 0.05) : matrix);

  return (t) => {
    share = t;
    for (const { part, wait, strength } of layers) {
      const { reach, left } = flight(wait);
      part.matrix.elements.splice(0, 16, ...spreadOut(camera, reach));
      part.matrixWorldNeedsUpdate = true;
      if (part.material.uniforms) part.material.uniforms.opacity.value = strength * left;
      else part.material.opacity = strength * left;
    }
    for (const { mesh, at } of cones) {
      for (const [i, matrix] of at.entries()) mesh.setMatrixAt(i, moved(matrix, 0));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

/** Stretches everything across the picture, away from the middle of Earth. The depth stays the same. */
function spreadOut(camera: Camera, reach: number): number[] {
  const e = camera.matrixWorld.elements;
  const across = [e[0], e[1], e[2]] as number[];
  const up = [e[4], e[5], e[6]] as number[];
  const matrix = new Array<number>(16).fill(0);
  for (let column = 0; column < 3; column++)
    for (let row = 0; row < 3; row++)
      matrix[column * 4 + row] =
        (row === column ? 1 : 0) +
        (reach - 1) * ((across[row] as number) * (across[column] as number) + (up[row] as number) * (up[column] as number));
  matrix[15] = 1;
  return matrix;
}
