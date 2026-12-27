/** A few letters, five squares wide and five high. */
const SHAPES: Record<string, string> = {
  E: '#####|#....|####.|#....|#####',
  F: '#####|#....|####.|#....|#....',
  L: '#....|#....|#....|#....|#####',
  T: '#####|..#..|..#..|..#..|..#..',
  O: '.###.|#...#|#...#|#...#|.###.',
  P: '####.|#...#|####.|#....|#....',
  H: '#...#|#...#|#####|#...#|#...#',
};
export const SIZE = 72;
/** The card shows this much of the view, in radians, from side to side. */
export const ANGLE = 0.056;

/** A card with rows of letters, 1 where it is black. */
export function card(): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  const rows = [
    { text: 'E', square: 5, top: 5 },
    { text: 'FP', square: 3, top: 36 },
    { text: 'TOLH', square: 2, top: 56 },
  ];
  for (const { text, square, top } of rows) {
    const width = text.length * 5 * square + (text.length - 1) * 2 * square;
    [...text].forEach((letter, n) => {
      const left = Math.round((SIZE - width) / 2) + n * 7 * square;
      for (const [row, line] of (SHAPES[letter] ?? '').split('|').entries())
        for (const [column, dot] of [...line].entries())
          if (dot === '#')
            for (let y = 0; y < square; y++)
              for (let x = 0; x < square; x++) out[(top + row * square + y) * SIZE + left + column * square + x] = 1;
    });
  }
  return out;
}

/** What the card looks like when every point of it is spread over a round patch, `blur` radians wide. */
export function blurred(sharp: Float32Array, blur: number): Float32Array {
  const radius = Math.min(16, (blur / ANGLE) * SIZE) / 2;
  if (radius < 0.5) return sharp;
  const patch: [number, number][] = [];
  const reach = Math.ceil(radius);
  for (let y = -reach; y <= reach; y++)
    for (let x = -reach; x <= reach; x++) if (x * x + y * y <= radius * radius) patch.push([x, y]);
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (const [dx, dy] of patch) {
        const [i, j] = [x + dx, y + dy];
        if (i >= 0 && j >= 0 && i < SIZE && j < SIZE) sum += sharp[j * SIZE + i] as number;
      }
      out[y * SIZE + x] = sum / patch.length;
    }
  return out;
}
