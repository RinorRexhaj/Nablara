export type Direction = readonly [number, number, number];

/** The viewer's own directions, as unit vectors in the scene. `toward` points from the scene to the viewer. */
export interface ViewAxes {
  right: Direction;
  up: Direction;
  toward: Direction;
}

const dot = (a: Direction, b: Direction) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Below this share of the whole, a second direction isn't worth saying: it is less than 22.5° off the first. */
const WORTH_SAYING = Math.sin(Math.PI / 8);

/** Says where something points as the viewer sees it, for example "up and toward you". Two directions at most. */
export function directionWords(direction: Direction, view: ViewAxes): string {
  const length = Math.hypot(...direction);
  if (length === 0) return 'nowhere';
  return (
    [
      [dot(direction, view.right), 'to the right', 'to the left'],
      [dot(direction, view.up), 'up', 'down'],
      [dot(direction, view.toward), 'toward you', 'away from you'],
    ] as const
  )
    .map(([amount, plus, minus]) => ({ size: Math.abs(amount) / length, words: amount > 0 ? plus : minus }))
    .sort((a, b) => b.size - a.size)
    .filter(({ size }, i) => i === 0 || (i === 1 && size > WORTH_SAYING))
    .map(({ words }) => words)
    .join(' and ');
}
