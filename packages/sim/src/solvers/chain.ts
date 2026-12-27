import { StateSolver } from '../state.ts';

/** The toy: a neutron that hits something splits an atom this often, and then 2 or 3 new ones fly on. */
export const SPLITS = 0.6;
const NEW = 2.5;
export const MOST = 300;
const EACH = 7;
export const FLASHES = 80;

export type ChainParams = {
  /** Radius of the ball, counted in flights: how far a neutron flies on average before it hits something. */
  size: number;
  /** The share of hits where something else catches the neutron. */
  catch: number;
  /** Goes up by one each time that new neutrons are shot in. */
  shoot: number;
};
export type ChainState = {
  time: number;
  /** Neutrons on their way: place, direction, and how far they still fly. */
  neutrons: Float64Array;
  now: number;
  splits: number;
  /** Neutrons that were born and that are gone. */
  born: number;
  gone: number;
  /** 1 once there are too many to follow. */
  away: number;
  shot: number;
  /** Where atoms split last, and when. */
  flash: Float64Array;
};
/** The share of neutrons that leave a ball without hitting anything, when they start anywhere in it. An exact result. */
export function escapes(size: number): number {
  return (3 / (8 * size ** 3)) * (2 * size ** 2 - 1 + (1 + 2 * size) * Math.exp(-2 * size));
}
/** Neutrons in a ball. A toy that only shows how one becomes many: its numbers belong to no real material. */
export class ChainSolver extends StateSolver<ChainParams, ChainState> {
  readonly dt = 1 / 60;
  protected begin(p: ChainParams): ChainState {
    return {
      time: 0,
      neutrons: new Float64Array(MOST * EACH),
      now: 0,
      splits: 0,
      born: 0,
      gone: 0,
      away: 0,
      shot: p.shoot - 1,
      flash: new Float64Array(FLASHES * 4).fill(-9),
    };
  }
  protected override changed(): void {
    const { s, p } = this;
    if (s.shot === p.shoot) return;
    s.shot = p.shoot;
    for (let i = 0; i < 6; i++) this.add(0, 0, 0);
  }
  private add(x: number, y: number, z: number): void {
    const { s, dice } = this;
    if (s.now >= MOST) {
      s.away = 1;
      return;
    }
    s.neutrons.set([x, y, z, ...dice.direction(), -Math.log(1 - dice.next())], s.now * EACH);
    s.now++;
    s.born++;
  }

  step(): void {
    const { s, p, dt, dice } = this;
    s.time += dt;
    const go = 1.6 * dt;
    for (let i = s.now - 1; i >= 0; i--) {
      const at = i * EACH;
      const n = s.neutrons;
      for (let k = 0; k < 3; k++) n[at + k] = (n[at + k] as number) + go * (n[at + 3 + k] as number);
      n[at + 6] = (n[at + 6] as number) - go;
      const [x, y, z] = [n[at] as number, n[at + 1] as number, n[at + 2] as number];
      const outside = Math.hypot(x, y, z) > p.size;
      // Outside the ball nothing is in the way. The picture still shows it for a moment.
      if (outside ? Math.hypot(x, y, z) < p.size + 1.2 : (n[at + 6] as number) > 0) {
        if (outside) n[at + 6] = 1;
        continue;
      }
      const hits = !outside && dice.next() > p.catch && dice.next() < SPLITS;
      n.copyWithin(at, (s.now - 1) * EACH, s.now * EACH);
      s.now--;
      s.gone++;
      if (!hits) continue;
      s.flash.set([x, y, z, s.time], (s.splits % FLASHES) * 4);
      s.splits++;
      const many = dice.next() < NEW - 2 ? 3 : 2;
      for (let k = 0; k < many; k++) this.add(x, y, z);
    }
  }
}

/** Neutrons that come late: six groups for uranium-235, their shares and how fast each group decays, 1/s. */
const LATE = [0.000215, 0.001424, 0.001274, 0.002568, 0.000748, 0.000273] as const;
const FAST = [0.0124, 0.0305, 0.111, 0.301, 1.14, 3.01] as const;
export const SHARE = LATE.reduce((sum, v) => sum + v, 0);
/** Time from one neutron to the next, s. */
export const NEXT = 5e-5;
/** Heat from what is left after atoms have split: shares of the power, and how fast each part fades, 1/s. */
const REST = [0.006, 0.012, 0.015, 0.014, 0.009, 0.007] as const;
const FADES = [1, 0.1, 0.01, 0.001, 1e-4, 1e-5] as const;
export const AFTER = REST.reduce((sum, v) => sum + v, 0);
/** What the rods do: from all in to all out. And what heat does: for each degree. */
const HELD = 0.05;
const PULLED = 0.006;
const HOT = -4e-5;
/** Fuel gets this much hotter than the water for each megawatt, K, and follows after this time, s. */
const WARMS = 5;
const FOLLOWS = 6;
/** Above this power, MW, the rods drop by themselves. */
export const LIMIT = 20;

/** What the rods add to the chain, or take from it. `out` is from 0 to 1. The middle of a rod counts most. */
export const rodsGive = (out: number): number =>
  -HELD + (HELD + PULLED) * (out - Math.sin(2 * Math.PI * out) / (2 * Math.PI));

export type RodParams = {
  /** Where the rods should go: 0 all in, 1 all out. */
  out: number;
};
export type RodState = {
  time: number;
  /** Where the rods are now. */
  out: number;
  /** Power of the chain, and all heat, MW. */
  power: number;
  heat: number;
  late: number[];
  rest: number[];
  /** Fuel above the water, K. */
  fuel: number;
  /** 1 once the rods have dropped by themselves. */
  dropped: number;
  /** The highest power so far, and how long it has been between 9 and 11 MW, s. */
  top: number;
  held: number;
};
/** A small reactor in a pool: the chain of neutrons, the ones that come late, and the heat that slows it down. */
export class RodSolver extends StateSolver<RodParams, RodState> {
  readonly dt = 0.01;
  protected begin(p: RodParams): RodState {
    // It has been running like this for weeks.
    const fuel = Math.max(0, rodsGive(p.out) / -HOT);
    const power = fuel / WARMS;
    return {
      time: 0,
      out: p.out,
      power,
      heat: power,
      late: LATE.map((share, i) => ((share / NEXT) * power) / (FAST[i] as number)),
      rest: REST.map((share) => share * power),
      fuel,
      dropped: 0,
      top: power,
      held: 0,
    };
  }

  step(): void {
    const { s, p, dt } = this;
    s.time += dt;
    // Motors pull the rods slowly. When they are let go, they fall.
    const to = s.dropped ? 0 : p.out;
    const most = (to < s.out ? (s.dropped || to === 0 ? 1.2 : 0.08) : 0.03) * dt;
    s.out += Math.max(-most, Math.min(most, to - s.out));
    const more = rodsGive(s.out) + HOT * s.fuel;
    let [sources, feed] = [0, 0];
    for (let i = 0; i < 6; i++) {
      const [fast, share] = [FAST[i] as number, (LATE[i] as number) / NEXT];
      sources += (fast * (s.late[i] as number)) / (1 + fast * dt);
      feed += (share * fast * dt) / (1 + fast * dt);
    }
    // Step that stays steady even though neutrons follow each other far faster than it.
    s.power = (s.power + dt * sources) / (1 - dt * ((more - SHARE) / NEXT + feed));
    for (let i = 0; i < 6; i++)
      s.late[i] =
        ((s.late[i] as number) + dt * ((LATE[i] as number) / NEXT) * s.power) / (1 + (FAST[i] as number) * dt);
    let after = 0;
    for (let i = 0; i < REST.length; i++) {
      const goal = (REST[i] as number) * s.power;
      s.rest[i] = goal + ((s.rest[i] as number) - goal) * Math.exp(-(FADES[i] as number) * dt);
      after += s.rest[i] as number;
    }
    s.heat = s.power * (1 - AFTER) + after;
    s.fuel += ((WARMS * s.heat - s.fuel) * dt) / FOLLOWS;
    s.top = Math.max(s.top, s.power);
    s.held = Math.abs(s.power - 10) < 1 ? s.held + dt : 0;
    if (s.power > LIMIT) s.dropped = 1;
  }
}
