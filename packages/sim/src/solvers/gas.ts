import { StateSolver } from '../state.ts';

/** Boltzmann's constant, J/K. */
export const BOLTZMANN = 1.380649e-23;
/** An average molecule of air: 29 grams for every mole, in kg. */
export const AIR_MOLECULE = 4.81e-26;
/** How far apart the middles of two molecules are when they bounce, m. */
export const MOLECULE_WIDTH = 0.37e-9;
export const ZERO_CELSIUS = 273.15;

export type GasParams = {
  /** Temperature of the walls, K. */
  heat: number;
  /** Temperature of the right wall, K. Then only the left and the right wall have a temperature, and the others are mirrors. 0 when all are alike. */
  right: number;
  /** How much of the box is open, from 0 to 1. The right wall moves there. */
  room: number;
  /** How often a group of molecules was pumped in. */
  pumped: number;
  /** Which share of the molecules is there. */
  share: number;
};
export type GasState = {
  /** x, y, z of each molecule from the middle of the box, m. */
  at: Float64Array;
  going: Float64Array;
  count: number;
  /** Where the moving wall is, as a share of the box. */
  room: number;
  /** The push on the walls, counted hit by hit, Pa. */
  pressure: number;
  /** The energy that crosses from the left wall to the right one, counted too, W/m². */
  flow: number;
  /** The temperature that the molecules' own motion stands for, K. */
  heat: number;
  /** How long the push and the flow have been counted, s. */
  counted: number;
};
export interface GasBox {
  /** x, y and z sides of the box, m. */
  size: readonly [number, number, number];
  count: number;
  /** The most there can be. */
  most: number;
  /** How many come in at one press. */
  group: number;
  /** The push and the flow are averaged over this long, s. */
  memory: number;
}

/** The moving wall takes this long from one end to the other, s. */
const WALL_TIME = 80e-12;

/**
 * Molecules in a box. They fly straight, bounce off each other like billiard balls, and leave each wall with the energy
 * that the wall's temperature gives them. Nothing here knows the gas law: the push on the walls is counted, hit by hit.
 */
export class GasSolver extends StateSolver<GasParams, GasState> {
  readonly dt = 0.05e-12;
  private readonly box: GasBox;

  constructor(box: GasBox) {
    super();
    this.box = box;
  }

  protected begin({ heat, right, room }: GasParams): GasState {
    const { most, size, count } = this.box;
    const [at, going] = [new Float64Array(most * 3), new Float64Array(most * 3)];
    const mean = right ? (heat + right) / 2 : heat;
    const pressure = (count * BOLTZMANN * mean) / (size[0] * size[1] * size[2] * room);
    return { at, going, count: 0, room, pressure, flow: 0, heat: mean, counted: 0 };
  }

  protected override changed(): void {
    const { s, p, box } = this;
    const wanted = Math.min(box.most, Math.round((box.count + p.pumped * box.group) * p.share));
    if (wanted === s.count && !p.right) return;
    const mean = p.right ? (p.heat + p.right) / 2 : p.heat;
    while (s.count < wanted) this.place(s.count++, mean, s.room);
    s.count = wanted;
    s.counted = Math.min(s.counted, box.memory / 4);
  }

  step(): void {
    const { s, p, dt, box } = this;
    const { at, going } = s;
    const [wide, high, deep] = box.size;
    const moved = Math.min(Math.max(p.room - s.room, -dt / WALL_TIME), dt / WALL_TIME);
    s.room += moved;
    const edge = [wide / 2, high / 2, deep / 2] as const;
    const right = -edge[0] + s.room * wide;
    let push = 0;
    let given = 0; // energy that the left wall gave, and that the right wall took
    for (let i = 0; i < s.count * 3; i++) {
      at[i] = (at[i] as number) + (going[i] as number) * dt;
      const axis = (i % 3) as 0 | 1 | 2;
      const here = at[i] as number;
      const [least, most] = [-edge[axis], axis ? edge[axis] : right];
      if (here >= least && here <= most) continue;
      const inward = here < least ? 1 : -1;
      at[i] = here < least ? least : most;
      const before = going[i] as number;
      const first = i - axis;
      if (axis && p.right) going[i] = inward * Math.abs(before);
      else {
        const energy = this.energy(first);
        const heat = axis === 0 && inward < 0 && p.right ? p.right : p.heat;
        this.leaveWall(first, axis, inward, heat);
        if (axis === 0) given += inward * (this.energy(first) - energy);
        if (axis === 0 && inward < 0) going[i] = (going[i] as number) + (moved * wide) / dt;
      }
      push += Math.abs(before - (going[i] as number));
    }
    bounceOff(at, going, s.count, MOLECULE_WIDTH);
    let energy = 0;
    for (let i = 0; i < s.count; i++) energy += this.energy(i * 3);
    if (s.count) s.heat = (2 * energy) / (3 * s.count * BOLTZMANN);
    s.counted += dt;
    const share = dt / Math.min(box.memory, s.counted);
    const area = 2 * (high * deep + s.room * wide * (high + deep));
    s.pressure += ((push * AIR_MOLECULE) / dt / area - s.pressure) * share;
    s.flow += (given / (2 * high * deep * dt) - s.flow) * share;
  }

  private energy(first: number): number {
    const { going } = this.s;
    const [x, y, z] = [going[first] as number, going[first + 1] as number, going[first + 2] as number];
    return (AIR_MOLECULE / 2) * (x * x + y * y + z * z);
  }

  /** Puts a new molecule somewhere in the box, with a random speed that fits the temperature. */
  private place(i: number, heat: number, room: number): void {
    const spread = Math.sqrt((BOLTZMANN * heat) / AIR_MOLECULE);
    for (const [axis, side] of this.box.size.entries()) {
      this.s.at[i * 3 + axis] = -side / 2 + side * (axis ? 1 : room) * this.dice.next();
      this.s.going[i * 3 + axis] = spread * this.dice.normal();
    }
  }

  /** A rough wall catches a molecule for a moment, and sends it off again with the wall's own temperature. */
  private leaveWall(first: number, axis: number, inward: number, heat: number): void {
    const { going } = this.s;
    const spread = Math.sqrt((BOLTZMANN * heat) / AIR_MOLECULE);
    for (let other = 0; other < 3; other++) going[first + other] = spread * this.dice.normal();
    going[first + axis] = inward * spread * Math.sqrt(-2 * Math.log(1 - this.dice.next()));
  }
}

/** Balls of the same mass that touch swap the parts of their speeds along the line between them. */
export function bounceOff(at: Float64Array, going: Float64Array, count: number, width: number): void {
  for (const [i, j] of closePairs(at, count, width)) {
    const [a, b] = [i * 3, j * 3];
    const d = [0, 1, 2].map((k) => (at[a + k] as number) - (at[b + k] as number));
    const distance = Math.hypot(...d) || 1;
    const closing = d.reduce((sum, v, k) => sum + v * ((going[a + k] as number) - (going[b + k] as number)), 0);
    if (closing >= 0) continue;
    for (let k = 0; k < 3; k++) {
      const swap = (closing * (d[k] as number)) / distance ** 2;
      going[a + k] = (going[a + k] as number) - swap;
      going[b + k] = (going[b + k] as number) + swap;
    }
  }
}

/** All pairs closer than `reach`. They are sorted along x first, so only neighbours need to be compared. */
export function closePairs(at: Float64Array, count: number, reach: number): [number, number][] {
  const order = Array.from({ length: count }, (_, i) => i).sort(
    (a, b) => (at[a * 3] as number) - (at[b * 3] as number),
  );
  const pairs: [number, number][] = [];
  for (let n = 0; n < count; n++) {
    const i = (order[n] as number) * 3;
    for (let m = n + 1; m < count; m++) {
      const j = (order[m] as number) * 3;
      const x = (at[j] as number) - (at[i] as number);
      if (x > reach) break;
      const y = (at[j + 1] as number) - (at[i + 1] as number);
      if (Math.abs(y) > reach) continue;
      const z = (at[j + 2] as number) - (at[i + 2] as number);
      if (x * x + y * y + z * z < reach * reach) pairs.push([i / 3, j / 3]);
    }
  }
  return pairs;
}
