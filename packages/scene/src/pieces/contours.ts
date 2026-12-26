type Piece = (ax: number, ay: number, bx: number, by: number, line: number) => void;

/**
 * The lines on which a value stays the same, over a flat grid of numbers: lines of equal height on a map, or the lines of a
 * field. Where they lie close together, the value changes fast.
 */
export class Contours {
  /** The values, row by row from the lowest y. */
  readonly values: Float64Array;
  readonly wide: number;
  readonly high: number;
  private readonly left: number;
  private readonly low: number;
  private readonly cell: number;

  constructor(left: number, right: number, low: number, top: number, cell: number) {
    this.wide = Math.round((right - left) / cell) + 1;
    this.high = Math.round((top - low) / cell) + 1;
    this.values = new Float64Array(this.wide * this.high);
    [this.left, this.low, this.cell] = [left, low, cell];
  }

  /** Where the number at `i, j` belongs. */
  x(i: number): number {
    return this.left + i * this.cell;
  }
  y(j: number): number {
    return this.low + j * this.cell;
  }

  /** Works out every value anew. */
  fill(value: (x: number, y: number, at: number) => number): void {
    for (let j = 0, at = 0; j < this.high; j++)
      for (let i = 0; i < this.wide; i++, at++) this.values[at] = value(this.x(i), this.y(j), at);
  }

  /**
   * Gives the lines in short pieces, for every value that lies `step` from the next. The higher side is always on the left.
   * `line` counts the lines.
   */
  trace(step: number, piece: Piece): void {
    const { values, wide, high } = this;
    // Each cell is two triangles, because a line can cross a triangle in one way only.
    for (let j = 0; j + 1 < high; j++)
      for (let i = 0; i + 1 < wide; i++) {
        const at = j * wide + i;
        const [a, b, c, d] = [values[at], values[at + 1], values[at + wide + 1], values[at + wide]] as number[] as [
          number,
          number,
          number,
          number,
        ];
        const [x, y, u, v] = [this.x(i), this.y(j), this.x(i + 1), this.y(j + 1)];
        corner(step, piece, x, y, a, u, y, b, u, v, c);
        corner(step, piece, x, y, a, u, v, c, x, v, d);
      }
  }
}

/** The lines in one triangle, whose corners go against the clock. */
function corner(
  step: number,
  piece: Piece,
  ax: number,
  ay: number,
  a: number,
  bx: number,
  by: number,
  b: number,
  cx: number,
  cy: number,
  c: number,
): void {
  // Half a step off, so that no line lies exactly where the value is 0.
  const first = Math.ceil(Math.min(a, b, c) / step - 0.5);
  const last = Math.floor(Math.max(a, b, c) / step - 0.5);
  for (let k = first; k <= last; k++) {
    const level = (k + 0.5) * step;
    const [overA, overB, overC] = [a > level, b > level, c > level];
    if (overA === overB && overB === overC) continue;
    // One corner lies alone on its side of the line, so the line crosses the two sides that meet there.
    let [x, y, value, over] = [cx, cy, c, overC];
    let [nextX, nextY, next, afterX, afterY, after] = [ax, ay, a, bx, by, b];
    if (overB === overC) {
      [x, y, value, over] = [ax, ay, a, overA];
      [nextX, nextY, next, afterX, afterY, after] = [bx, by, b, cx, cy, c];
    } else if (overA === overC) {
      [x, y, value, over] = [bx, by, b, overB];
      [nextX, nextY, next, afterX, afterY, after] = [cx, cy, c, ax, ay, a];
    }
    const [one, two] = [(level - value) / (next - value), (level - value) / (after - value)];
    const [oneX, oneY] = [x + (nextX - x) * one, y + (nextY - y) * one];
    const [twoX, twoY] = [x + (afterX - x) * two, y + (afterY - y) * two];
    // The higher side has to be on the left.
    if (over) piece(oneX, oneY, twoX, twoY, k);
    else piece(twoX, twoY, oneX, oneY, k);
  }
}
