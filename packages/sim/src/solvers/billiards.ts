import { StateSolver } from '../state.ts';

const G = 9.81;
/** Radius of a pool ball, m. */
export const POOL_BALL = 0.028575;
const R = POOL_BALL;
/** A sliding ball is slowed much more than a rolling one. Usual values for pool cloth. */
const SLIDE = 0.2;
const ROLL = 0.01;
/** Of the speed straight at a cushion or another ball, this much comes back. */
const CUSHION = 0.8;
const CLICK = 0.96;

export type BilliardParams = {
  /** Speed that the cue gives the white ball, m/s. */
  speed: number;
  /** Where the cue meets the ball: above (+) or below (−) its middle, as a share of its radius. */
  tip: number;
  /** Direction of the shot, in radians. 0 is along +x, positive toward +z. */
  aim: number;
};
export type BilliardState = {
  /** x and z of each ball on the cloth, m. The white one is first. */
  at: number[];
  going: number[];
  /** How fast each ball turns: about the x, y and z axes, radians per second. */
  spin: number[];
  /** How far each ball has turned, as a quaternion, for drawing. */
  turned: number[];
  /** 1 for a ball that is in a pocket. */
  gone: number[];
  /** Where the white ball first hit another one: x, z, and 1 once that has happened. */
  hit: number[];
  /** 1 while anything moves. */
  moving: number;
};
export interface Table {
  /** Half the length and width of the cloth, m. Without cushions the balls just roll on. */
  half: readonly [number, number] | null;
  /** Middles of the pockets, and how close a ball has to come to fall in, m. */
  pockets: readonly (readonly [number, number])[];
  pocket: number;
  /** Where the balls lie at the start. */
  balls: readonly (readonly [number, number])[];
}

/** Balls on cloth. Each one slides until it rolls, and the cloth turns spin into speed and speed into spin. */
export class BilliardSolver extends StateSolver<BilliardParams, BilliardState> {
  readonly dt = 1 / 1000;
  private readonly table: Table;

  constructor(table: Table) {
    super();
    this.table = table;
  }

  protected begin({ speed, tip, aim }: BilliardParams): BilliardState {
    const { balls } = this.table;
    const n = balls.length;
    const none = (size: number) => Array.from({ length: n * size }, () => 0);
    const [going, spin] = [none(2), none(3)];
    const [cos, sin] = [Math.cos(aim), Math.sin(aim)];
    going[0] = speed * cos;
    going[1] = speed * sin;
    // A ball that is hit `tip` above its middle turns 5/2 × tip times as fast as one that rolls.
    const turn = (2.5 * tip * speed) / R;
    spin[0] = turn * sin;
    spin[2] = -turn * cos;
    const turned = balls.flatMap(() => [0, 0, 0, 1]);
    return { at: balls.flat(), going, spin, turned, gone: none(1), hit: [0, 0, 0], moving: 1 };
  }

  step(): void {
    const { s, dt } = this;
    if (!s.moving) return;
    s.moving = 0;
    const n = s.gone.length;
    for (let i = 0; i < n; i++) {
      if (s.gone[i]) continue;
      this.rub(i);
      for (const k of [0, 1]) s.at[i * 2 + k] = this.get(s.at, i * 2 + k) + this.get(s.going, i * 2 + k) * dt;
      this.turn(i);
      if (Math.hypot(this.get(s.going, i * 2), this.get(s.going, i * 2 + 1)) > 1e-4) s.moving = 1;
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) this.click(i, j);
    for (let i = 0; i < n; i++) this.edge(i);
  }

  override invariants(): Record<string, number> {
    const { going, spin } = this.s;
    const sum = (list: number[]) => list.reduce((total, v) => total + v * v, 0);
    return { energy: sum(going) / 2 + (0.4 * R * R * sum(spin)) / 2 };
  }

  private get(list: number[], i: number): number {
    return list[i] as number;
  }

  /** The cloth. Where the ball touches it, the ball's skin may slide: that is its speed plus what its spin adds. */
  private rub(i: number): void {
    const { going, spin } = this.s;
    const { dt } = this;
    const [x, z] = [this.get(going, i * 2), this.get(going, i * 2 + 1)];
    const [wx, wy, wz] = [this.get(spin, i * 3), this.get(spin, i * 3 + 1), this.get(spin, i * 3 + 2)];
    const slip = [x + R * wz, z - R * wx] as const;
    const slipping = Math.hypot(...slip);
    const most = SLIDE * G * dt;
    // Sliding stops exactly when speed and spin fit together. One step takes 7/2 as much from the slip as from the speed.
    if (slipping > 3.5 * most) {
      const [ax, az] = [(-slip[0] / slipping) * most, (-slip[1] / slipping) * most];
      going[i * 2] = x + ax;
      going[i * 2 + 1] = z + az;
      spin[i * 3] = wx - (2.5 * az) / R;
      spin[i * 3 + 2] = wz + (2.5 * ax) / R;
    } else {
      const [vx, vz] = [x - slip[0] / 3.5, z - slip[1] / 3.5];
      const speed = Math.hypot(vx, vz);
      const left = speed > 0 ? Math.max(0, 1 - (ROLL * G * dt) / speed) : 0;
      going[i * 2] = vx * left;
      going[i * 2 + 1] = vz * left;
      spin[i * 3] = (vz * left) / R;
      spin[i * 3 + 2] = (-vx * left) / R;
    }
    spin[i * 3 + 1] = wy * (1 - 0.5 * dt);
  }

  private turn(i: number): void {
    const { spin, turned } = this.s;
    const w = [0, 1, 2].map((k) => this.get(spin, i * 3 + k));
    const speed = Math.hypot(...w);
    if (speed < 1e-9) return;
    const half = (speed * this.dt) / 2;
    const [a = 0, b = 0, c = 0] = w.map((v) => (v / speed) * Math.sin(half));
    const d = Math.cos(half);
    const [x = 0, y = 0, z = 0, r = 1] = turned.slice(i * 4, i * 4 + 4);
    const next = [
      d * x + a * r + b * z - c * y,
      d * y + b * r + c * x - a * z,
      d * z + c * r + a * y - b * x,
      d * r - a * x - b * y - c * z,
    ];
    const size = Math.hypot(...next);
    for (const [k, v] of next.entries()) turned[i * 4 + k] = v / size;
  }

  /** Two balls swap the part of their speeds along the line between them. Their spins stay, because they hardly rub. */
  private click(i: number, j: number): void {
    const { at, going, gone, hit } = this.s;
    if (gone[i] || gone[j]) return;
    const dx = this.get(at, j * 2) - this.get(at, i * 2);
    const dz = this.get(at, j * 2 + 1) - this.get(at, i * 2 + 1);
    const far = Math.hypot(dx, dz);
    if (far >= 2 * R || !far) return;
    const [nx, nz] = [dx / far, dz / far];
    const closing =
      (this.get(going, i * 2) - this.get(going, j * 2)) * nx +
      (this.get(going, i * 2 + 1) - this.get(going, j * 2 + 1)) * nz;
    if (closing <= 0) return;
    const swap = (closing * (1 + CLICK)) / 2;
    for (const [ball, way] of [
      [i, -1],
      [j, 1],
    ] as const) {
      going[ball * 2] = this.get(going, ball * 2) + way * swap * nx;
      going[ball * 2 + 1] = this.get(going, ball * 2 + 1) + way * swap * nz;
    }
    if (i === 0 && !hit[2]) this.s.hit = [this.get(at, 0), this.get(at, 1), 1];
  }

  private edge(i: number): void {
    const { s, table } = this;
    if (!table.half || s.gone[i]) return;
    for (const [x, z] of table.pockets)
      if (Math.hypot(this.get(s.at, i * 2) - x, this.get(s.at, i * 2 + 1) - z) < table.pocket) {
        s.gone[i] = 1;
        for (const k of [0, 1]) s.going[i * 2 + k] = 0;
        return;
      }
    for (const k of [0, 1] as const) {
      const place = this.get(s.at, i * 2 + k);
      const speed = this.get(s.going, i * 2 + k);
      const side = Math.sign(place);
      if (Math.abs(place) <= table.half[k] - R || speed * side <= 0) continue;
      s.at[i * 2 + k] = side * (table.half[k] - R);
      s.going[i * 2 + k] = -speed * CUSHION;
      // The cushion also stops most of the roll toward it.
      const roll = i * 3 + (k === 0 ? 2 : 0);
      s.spin[roll] = this.get(s.spin, roll) * 0.3;
    }
  }
}
