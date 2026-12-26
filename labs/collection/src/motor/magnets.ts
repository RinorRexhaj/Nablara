import type { Contours } from '@nablara/scene/pieces';
import { magnetWires, potential } from '@nablara/sim/wires';

/** Extra places at both ends, because the numbers in between are read from four neighbours. */
const SPARE = 2;

/**
 * The potential of two magnets that slide apart, for a field of 1 tesla in the middle when they are together. A magnet's own
 * field moves along with it, so it is worked out once, for one magnet. The other one is its mirror image. So a picture costs
 * a sum of two numbers for each place, and not a hundred logarithms.
 *
 * `right` is the outline of the magnet on the right, against the clock. It has to be as high above y = 0 as below, and the
 * grid as wide to the left as to the right.
 */
export class SlidingMagnets {
  private readonly grid: Contours;
  /** The cell of the grid, and by how many cells the magnets can move at most. */
  private readonly cell: number;
  private readonly room: number;
  /** The potential of the right magnet where it stands at the start, on a grid that reaches further to both sides. */
  private readonly one: Float64Array;
  private readonly wide: number;
  private readonly all: Float64Array;

  constructor(right: readonly (readonly [number, number])[], grid: Contours, farthest: number, soft: number) {
    this.grid = grid;
    this.cell = grid.x(1) - grid.x(0);
    this.room = Math.ceil(farthest / this.cell - 1e-9) + SPARE;
    this.wide = grid.wide + this.room + SPARE;
    this.one = new Float64Array(this.wide * grid.high);
    this.all = new Float64Array(grid.wide * grid.high);
    const wires = magnetWires(right, 1);
    const near = 1e-3;
    const middle = (potential(wires, 0, near, soft) * 2) / near;
    for (let j = 0, at = 0; j < grid.high; j++)
      for (let i = 0; i < this.wide; i++, at++)
        this.one[at] = potential(wires, grid.x(i - this.room), grid.y(j), soft) / middle;
  }

  /** The potential on the grid when each magnet has moved outward by `away`. The list is the same one every time. */
  at(away: number): Float64Array {
    const { grid, one, all } = this;
    const moved = away / this.cell;
    const whole = Math.min(this.room - SPARE, Math.floor(moved));
    const t = moved - whole;
    // The place lies `t` cells to the left of a number we know. This curve goes through that one and three neighbours.
    const beyond = (-t * (1 - t) * (2 - t)) / 6;
    const here = ((1 - t) * (1 + t) * (2 - t)) / 2;
    const next = (t * (1 + t) * (2 - t)) / 2;
    const last = (-t * (1 - t) * (1 + t)) / 6;
    const start = this.room - whole;
    for (let j = 0; j < grid.high; j++) {
      const row = j * this.wide + start;
      const to = j * grid.wide;
      for (let i = 0; i < grid.wide; i++) all[to + i] = 0;
      for (let i = 0; i < grid.wide; i++) {
        const k = row + i;
        const value =
          beyond * (one[k + 1] as number) +
          here * (one[k] as number) +
          next * (one[k - 1] as number) +
          last * (one[k - 2] as number);
        const mirrored = to + grid.wide - 1 - i;
        all[to + i] = (all[to + i] as number) + value;
        all[mirrored] = (all[mirrored] as number) + value;
      }
    }
    return all;
  }
}
