import { StateSolver } from '../state.ts';

export type SpinParams = {
  /** How far the weights are from the middle, from 0 (closest) to 1 (furthest). They move there at an even speed. */
  reach: number;
  /** Mass of each of the two weights, kg. */
  mass: number;
  /** How fast it turns at the start, radians per second. */
  spin: number;
};
export type SpinState = {
  /** How far the weights are out now, from 0 to 1. */
  reach: number;
  /** How far it has turned, in radians. */
  turned: number;
  spin: number;
  /** The fastest it has turned so far. */
  most: number;
  /** Work that was done to pull the weights in, J. */
  work: number;
};
export interface SpinBody {
  /** How hard the rest is to turn, kg m². */
  core: number;
  /** Each weight is spread evenly from here to here, m, when it is closest and when it is furthest. */
  near: readonly [number, number];
  far: readonly [number, number];
  /** The weights go all the way in this time, s. */
  time: number;
}

const ends = ({ near, far }: SpinBody, reach: number): [number, number] => [
  near[0] + (far[0] - near[0]) * reach,
  near[1] + (far[1] - near[1]) * reach,
];
/** How hard such a body is to turn with two weights of this mass, kg m². */
export function inertia(body: SpinBody, mass: number, reach: number): number {
  const [a, b] = ends(body, reach);
  return body.core + (2 * mass * (a * a + a * b + b * b)) / 3;
}

/** Something that turns freely while two weights on it move in or out. Nothing outside turns it, so its spin is kept. */
export class SpinSolver extends StateSolver<SpinParams, SpinState> {
  readonly dt = 1 / 240;
  private readonly body: SpinBody;

  constructor(body: SpinBody) {
    super();
    this.body = body;
  }

  protected begin({ reach, spin }: SpinParams): SpinState {
    return { reach, turned: 0, spin, most: spin, work: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    const most = dt / this.body.time;
    const move = Math.min(most, Math.max(-most, p.reach - s.reach));
    const before = this.inertia(s.reach);
    // The weights have to be held against flying outward. Moving them in against that takes work.
    s.work -= (this.pull(s.reach, s.spin) * move) / 2;
    s.reach += move;
    const spin = (s.spin * before) / this.inertia(s.reach);
    s.turned += ((s.spin + spin) / 2) * dt;
    s.spin = spin;
    s.work -= (this.pull(s.reach, s.spin) * move) / 2;
    s.most = Math.max(s.most, spin);
  }

  override invariants(): Record<string, number> {
    return { turning: this.inertia(this.s.reach) * this.s.spin };
  }

  /** How hard it is to turn, kg m². */
  inertia(reach: number): number {
    return inertia(this.body, this.p.mass, reach);
  }

  /** The energy that one unit of `reach` costs at this spin, J. */
  private pull(reach: number, spin: number): number {
    const [a, b] = ends(this.body, reach);
    const { near, far } = this.body;
    const [da, db] = [far[0] - near[0], far[1] - near[1]];
    return ((spin ** 2 / 2) * 2 * this.p.mass * (2 * a * da + a * db + b * da + 2 * b * db)) / 3;
  }
}
