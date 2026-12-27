/** How hard everything falls, m/s². */
const G = 9.81;

/** One string between two points, and how long it is when it is pulled straight, m. */
export type Link = readonly [a: number, b: number, long: number];

/**
 * Points with a little weight, joined by strings. A string holds when it is pulled, and hangs loose when it isn't: it never
 * pushes. So a net of them gives way without getting longer, which is what tells string from rubber.
 */
export class Strings {
  /** Where the points are, three numbers each, m. */
  readonly at: Float32Array;
  /** Where they were one step before. That is also how fast they move. */
  readonly was: Float32Array;
  /** Where they hang when nothing moves. */
  readonly rest: Float32Array;
  /** 1 for a point that is tied to the frame. */
  readonly held: Uint8Array;
  private readonly ends: Uint16Array;
  private readonly long: Float32Array;

  constructor(rest: Float32Array, held: Uint8Array, links: readonly Link[]) {
    this.rest = rest;
    this.at = rest.slice();
    this.was = rest.slice();
    this.held = held;
    // Between two points that are both tied, a string changes nothing.
    const some = links.filter(([a, b]) => !held[a] || !held[b]);
    this.ends = new Uint16Array(some.flatMap((link) => link.slice(0, 2)));
    this.long = new Float32Array(some.map(([, , long]) => long));
  }

  calm(): void {
    this.at.set(this.rest);
    this.was.set(this.rest);
  }

  /**
   * Every point flies on and falls. Air takes `tires` of its speed each second, and `more` of it for each m/s. `keeps` draws it back
   * to where it hung, 1/s².
   */
  fall(dt: number, tires: number, more: number, keeps: number): void {
    const { at, was, rest, held } = this;
    const back = keeps * dt * dt;
    for (let i = 0, k = 0; i < held.length; i++, k += 3) {
      if (held[i]) continue;
      const [x, y, z] = [0, 1, 2].map((c) => (at[k + c] as number) - (was[k + c] as number)) as [
        number,
        number,
        number,
      ];
      const stay = 1 / (1 + tires * dt + more * Math.sqrt(x * x + y * y + z * z));
      for (let c = k; c < k + 3; c++) {
        const here = at[c] as number;
        at[c] = here + stay * (here - (was[c] as number)) - back * (here - (rest[c] as number));
        was[c] = here;
      }
      at[k + 1] = (at[k + 1] as number) - G * dt * dt;
    }
  }

  /** Goes through all strings once, forward or backward, and shortens those that are too long. */
  pull(forward: boolean): void {
    const { at, held, ends, long } = this;
    const all = long.length;
    for (let n = 0; n < all; n++) {
      const l = forward ? n : all - 1 - n;
      const [i, j] = [ends[2 * l] as number, ends[2 * l + 1] as number];
      const [a, b] = [3 * i, 3 * j];
      const x = (at[b] as number) - (at[a] as number);
      const y = (at[b + 1] as number) - (at[a + 1] as number);
      const z = (at[b + 2] as number) - (at[a + 2] as number);
      const far = x * x + y * y + z * z;
      const most = long[l] as number;
      if (far <= most * most) continue;
      const share = (1 - most / Math.sqrt(far)) / (held[i] || held[j] ? 1 : 2);
      if (!held[i]) {
        at[a] = (at[a] as number) + share * x;
        at[a + 1] = (at[a + 1] as number) + share * y;
        at[a + 2] = (at[a + 2] as number) + share * z;
      }
      if (!held[j]) {
        at[b] = (at[b] as number) - share * x;
        at[b + 1] = (at[b + 1] as number) - share * y;
        at[b + 2] = (at[b + 2] as number) - share * z;
      }
    }
  }

  /** The most that any string is longer now than it can be, as a share of its length. */
  stretched(): number {
    const { at, ends, long } = this;
    let most = 0;
    for (let l = 0; l < long.length; l++) {
      const [a, b] = [3 * (ends[2 * l] as number), 3 * (ends[2 * l + 1] as number)];
      const far = Math.hypot(...[0, 1, 2].map((c) => (at[b + c] as number) - (at[a + c] as number)));
      most = Math.max(most, far / (long[l] as number) - 1);
    }
    return most;
  }
}
