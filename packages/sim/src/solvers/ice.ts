import { StateSolver } from '../state.ts';

/** Places for molecules: a net of rings of six. Each place has three neighbours. */
const SPAN = 15;
const REACH = 21;
type Site = { x: number; z: number; near: number[] };
function net(): Site[] {
  const at = new Map<string, number>();
  const sites: (Site & { a: number; b: number; second: number })[] = [];
  for (let a = -SPAN * 2; a <= SPAN * 2; a++)
    for (let b = -SPAN * 2; b <= SPAN * 2; b++)
      for (const second of [0, 1]) {
        const x = Math.sqrt(3) * (a + b / 2) - Math.sqrt(3) / 2;
        const z = 1.5 * b + second - 0.5;
        if (Math.hypot(x, z) > REACH) continue;
        at.set(`${a} ${b} ${second}`, sites.length);
        sites.push({ x, z, near: [], a, b, second });
      }
  for (const site of sites) {
    const { a, b, second } = site;
    const others = second
      ? [`${a} ${b} 0`, `${a} ${b + 1} 0`, `${a - 1} ${b + 1} 0`]
      : [`${a} ${b} 1`, `${a} ${b - 1} 1`, `${a + 1} ${b - 1} 1`];
    for (const other of others) {
      const n = at.get(other);
      if (n !== undefined) site.near.push(n);
    }
  }
  return sites.map(({ x, z, near }) => ({ x, z, near }));
}
/** All places, one bond apart from their neighbours, around the middle of a ring. */
export const SITES: readonly Site[] = net();
const SEED = SITES.map((site, i) => ({ i, far: Math.hypot(site.x, site.z) }))
  .filter(({ far }) => far < 1.1)
  .map(({ i }) => i);
/** A molecule shakes against its bonds this often, 1/s, slowed down so that you can watch. */
const SHAKES = 3000;

export type RingParams = {
  /** How warm it is, from 0 to 1, and how many molecules come to each open place in a second. */
  warm: number;
  moist: number;
};
export type RingState = {
  time: number;
  /** 1 where a molecule sits, and when each place changed last, s. */
  ice: Float64Array;
  since: Float64Array;
  now: number;
  most: number;
  came: number;
  left: number;
  /** Molecules at the edge, against the fewest that so many can have: 1 is a perfect hexagon. */
  rough: number;
};
/** How often a molecule with so many bonds shakes loose, 1/s. Each bond more makes it rarer by the same factor. */
export const shakesLoose = (bonds: number, warm: number): number =>
  SHAKES * ((LOOSE[0] * (LOOSE[1] / LOOSE[0]) ** warm) / SHAKES) ** bonds;
/** With a single bond: this often in the greatest cold, and just below melting. */
const LOOSE = [0.2, 40] as const;

/** Water molecules that join a sheet of ice and leave it again. Those with many neighbours stay. */
export class RingSolver extends StateSolver<RingParams, RingState> {
  readonly dt = 1 / 60;
  protected begin(): RingState {
    const ice = new Float64Array(SITES.length);
    for (const i of SEED) ice[i] = 1;
    const since = new Float64Array(SITES.length).fill(-9);
    return { time: 0, ice, since, now: SEED.length, most: SEED.length, came: 0, left: 0, rough: 1 };
  }
  private bonds(i: number): number {
    let sum = 0;
    for (const n of (SITES[i] as Site).near) sum += this.s.ice[n] as number;
    return sum;
  }

  step(): void {
    const { s, p, dt, dice } = this;
    s.time += dt;
    const stay = [0, 1, 2, 3].map((bonds) => Math.exp(-shakesLoose(bonds, p.warm) * dt));
    const come = 1 - Math.exp(-p.moist * dt);
    const change: number[] = [];
    for (let i = 0; i < SITES.length; i++) {
      const bonds = this.bonds(i);
      if (s.ice[i]) {
        // The first ring always stays: a speck of dust holds it.
        if (SEED.includes(i)) continue;
        if (dice.next() > (stay[bonds] as number)) change.push(i);
      } else if (bonds && (SITES[i] as Site).near.length === 3 && dice.next() < come) change.push(i);
    }
    for (const i of change) {
      s.ice[i] = 1 - (s.ice[i] as number);
      s.since[i] = s.time;
      if (s.ice[i]) s.came++;
      else s.left++;
    }
    s.now = 0;
    let rim = 0;
    for (let i = 0; i < SITES.length; i++) {
      if (!s.ice[i]) continue;
      s.now++;
      if (this.bonds(i) < 3) rim++;
    }
    s.rough = rim / Math.sqrt(6 * s.now);
    s.most = Math.max(s.most, s.now);
  }
}

/** The flake: cells from its middle to the edge of the picture, and the size of one, m. */
export const CELLS = 80;
export const CELL = 2.6e-5;
/** Only one twelfth is worked out. The other eleven are the same: turned, or seen in a mirror. */
const START: number[] = [];
{
  let sum = 0;
  for (let a = 0; a <= CELLS; a++) {
    START.push(sum);
    sum += Math.floor(a / 2) + 1;
  }
  START.push(sum);
}
export const PART = START[CELLS + 1] as number;
/** Which cell of the part stands for a cell of the whole flake, given in steps along two of the three axes. */
export function partOf(q: number, r: number): number {
  const [x, y, z] = [Math.abs(q), Math.abs(r), Math.abs(q + r)];
  const a = Math.max(x, y, z);
  return a > CELLS ? -1 : (START[a] as number) + Math.min(x, y, z);
}
type Cell = { a: number; near: number[]; many: number };
const CELLS_OF_PART: Cell[] = [];
for (let a = 0; a <= CELLS; a++)
  for (let c = 0; c <= Math.floor(a / 2); c++) {
    const [q, r] = [a, -c];
    const near = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, -1],
      [-1, 1],
    ].map(([dq = 0, dr = 0]) => partOf(q + dq, r + dr));
    CELLS_OF_PART.push({ a, near, many: a === 0 ? 1 : c === 0 || c * 2 === a ? 6 : 12 });
  }
export type FlakeParams = {
  /** Temperature of the cloud, °C, and how much water is in the air, against what the flake can turn into ice. */
  cold: number;
  moist: number;
};
export type FlakeState = {
  time: number;
  /** Water in the air, water that lies on the edge, and ice (1 where it is), for each cell of the part. */
  air: Float64Array;
  edge: Float64Array;
  ice: Float64Array;
  /** Cells from the middle to the tip, and how much of a full hexagon of this size is ice. */
  tip: number;
  full: number;
  /** All ice, in cells of the whole flake, and water that came in from outside. */
  frozen: number;
  came: number;
};
/** How easily water settles on a straight edge, from 0 to 1. It does so best near −15 °C: there, arms shoot out. */
const easily = (cold: number): number => Math.exp(-(((cold + 15) / 2.8) ** 2));
/** How much water must lie on a straight edge before it freezes, and the share that stays there in each step. */
const needs = (cold: number): number => 1.08 + 1.1 * (1 - easily(cold));
const settles = (cold: number): number => 0.035 + 0.565 * easily(cold);
const INTO = 0.6;

/** A snowflake in a cloud: water drifts through the air to its edge, and freezes there. */
export class FlakeSolver extends StateSolver<FlakeParams, FlakeState> {
  readonly dt = 0.5;
  protected begin(p: FlakeParams): FlakeState {
    const s: FlakeState = {
      time: 0,
      air: new Float64Array(PART).fill(p.moist),
      edge: new Float64Array(PART),
      ice: new Float64Array(PART),
      tip: 2,
      full: 1,
      frozen: 0,
      came: 0,
    };
    for (let k = 0; k < PART; k++)
      if ((CELLS_OF_PART[k] as Cell).a <= 2) {
        s.ice[k] = 1;
        s.air[k] = 0;
        s.frozen += (CELLS_OF_PART[k] as Cell).many;
      }
    return s;
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.tip >= CELLS - 4) return;
    s.time += dt;
    const { air, edge, ice } = s;
    const before = air.slice();
    const [need, settle] = [needs(p.cold), settles(p.cold)];
    const frozen: number[] = [];
    for (let k = 0; k < PART; k++) {
      if (ice[k]) continue;
      const { a, near, many } = CELLS_OF_PART[k] as Cell;
      let [sum, count, sides] = [0, 0, 0];
      for (const n of near) {
        if (n < 0) continue;
        if (ice[n]) sides++;
        else {
          sum += before[n] as number;
          count++;
        }
      }
      // Drifting: what leaves one cell comes into the next, and nothing goes through ice.
      let here = (before[k] as number) + (sum - count * (before[k] as number)) / 7;
      if (a === CELLS) {
        // Far out the cloud always has the same amount of water.
        s.came += (p.moist - here) * many;
        here = p.moist;
      }
      if (sides) {
        // A hollow takes water sooner, and freezes sooner, than a straight edge.
        const lies = here * (sides >= 3 ? INTO : settle);
        here -= lies;
        edge[k] = (edge[k] as number) + lies;
        if ((edge[k] as number) >= (sides >= 3 ? 1 : need)) {
          // Ice holds exactly one cell full of water. The rest goes back.
          here += (edge[k] as number) - 1;
          edge[k] = 0;
          frozen.push(k);
        }
      }
      air[k] = here;
    }
    for (const k of frozen) {
      const { a, many } = CELLS_OF_PART[k] as Cell;
      ice[k] = 1;
      s.frozen += many;
      s.tip = Math.max(s.tip, a);
    }
    for (const k of frozen) {
      // What was left in the air here moves on to its open neighbours.
      const { near, many } = CELLS_OF_PART[k] as Cell;
      const open = near.filter((n) => n >= 0 && !ice[n]);
      for (const n of open)
        air[n] = (air[n] as number) + ((air[k] as number) * many) / open.length / (CELLS_OF_PART[n] as Cell).many;
      if (open.length) air[k] = 0;
    }
    s.full = s.frozen / (3 * s.tip * (s.tip + 1) + 1);
  }

  /** Water at the start and all that came in, minus what is there now. */
  water(): number {
    const { s } = this;
    let sum = 0;
    for (let k = 0; k < PART; k++)
      sum += ((s.air[k] as number) + (s.edge[k] as number) + (s.ice[k] ? 1 : 0)) * (CELLS_OF_PART[k] as Cell).many;
    return sum;
  }
}
