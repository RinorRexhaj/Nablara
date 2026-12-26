import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

const G = 9.81;
/** Air at sea level, kg/m³. */
export const AIR = 1.2;
/** A football: its mass, kg, and its radius, m. */
export const BALL = { mass: 0.43, radius: 0.11 };
export const CROSS = Math.PI * BALL.radius ** 2;
/** How much a fast football is held back. Measured in wind tunnels, for speeds above about 15 m/s. */
const DRAG = 0.25;

export type FlightParams = {
  /** m/s. */
  speed: number;
  /** Turns per second. Positive bends the ball to the kicker's left. */
  spin: number;
  /** Upward and sideways, in radians. Positive is to the right. */
  up: number;
  aside: number;
  /** 1 with air, 0 without. */
  air: number;
};
export type FlightState = {
  /** x is forward, y up and z to the right, from where the ball lies, m. */
  at: number[];
  going: number[];
  /** What the spinning ball gets from the air, sideways, in times its weight. */
  side: number[];
  /** How fast its underside runs over the grass when it rolls, m/s: forward, and to the right. */
  roll: number[];
  /** Turns a second about the upright line. The grass takes some of it. */
  spin: number;
  turned: number;
  /** 0 not decided, 1 it came down before the goal, 2 in the goal, 3 it hit the wall, 4 the keeper has it, 5 missed. */
  end: number;
  /** What it touched first: 0 nothing, 1 the grass, 2 the wall, 3 the keeper, 4 the post or the bar, 5 the net, 6 the boards or the stand. */
  touched: number;
  /** 1 when the ball lies still, or is gone from sight. */
  lies: number;
  /** 1 when nothing moves any more, the keeper included. */
  still: number;
  /** How it got past the wall: 1 beside it, 2 over it. */
  passed: number;
  /** How far it is from the straight line that it was kicked along, m. Positive is to the right. Kept from the first touch on. */
  bent: number;
  /** The keeper: to the right and up, m, for the middle of the body, and how far it leans to the right, radians. */
  keeper: number[];
  /** How fast these three change. */
  dive: number[];
  /** When the keeper first saw the ball, s. 0 before that. */
  seen: number;
  /** How fast the keeper's jump goes to the right, m/s. 0 before it. In the air nobody can turn round. */
  jumped: number;
  /** When the keeper's feet leave the ground, s, and how fast the body then goes up, m/s. */
  leaves: number[];
  /** 1 while the keeper holds the ball. */
  held: number;
  /** 1 once the whole ball was over the line, between the posts. */
  inside: number;
  /** How long the ball has hardly moved, s. */
  quiet: number;
  time: number;
};

export interface Pitch {
  /** How far away the goal is, m. */
  goal: number;
  /** Middles of the players in the wall, and of the keeper: x, z. */
  wall: readonly (readonly [number, number])[];
  keeper: readonly [number, number];
}
/** Inner size of a goal, and how deep its net is, m. The posts are 12 cm thick. */
export const GOAL = { width: 7.32, height: 2.44, depth: 2, post: 0.06 };
/** A player from the front: half as wide as the shoulders, and as tall, m. The wall jumps this high. */
export const PLAYER = { half: 0.27, thick: 0.12, height: 1.8, jump: 0.2 };
/** Behind the goal: the boards with advertising, and the stand, which starts at the boards' top and climbs, m. Its people sit `sits` high. */
export const AROUND = { boards: 7, high: 0.9, stand: 9, climb: 0.5, end: 24, sits: 1.15 };

/**
 * How football grass treats a ball. It gives back this share of the speed that the ball comes down with. Dropped from 2 m, the
 * ball then jumps to 0.72 m, and FIFA calls 0.6 to 1 m excellent.
 */
export const BOUNCE = 0.6;
/** Rolling, it loses this much speed each second, m/s². From a ramp 1 m high it would roll 6 m, and FIFA calls 4 to 10 m excellent. */
export const ROLLING = 1;
/** How hard grass holds a ball that slides over it, in shares of the push on the grass. */
const GRIP = 0.6;
/** People, posts and boards give back less or more. */
const GIVES = { player: 0.35, post: 0.6, boards: 0.45, stand: 0.15 };
/** How fast the net swings back, 1/s. It is held so loosely that it swings only once. */
const NET = 22;

/**
 * The keeper's body, m: the middle of it when standing, and how far hands and feet are from there. The body moves this long after
 * the ball came out from behind the wall, s, pushes off this hard, m/s², and gets this fast, m/s. So it takes about a second from
 * the middle into a corner, as measured for the best keepers.
 */
export const KEEPER = {
  middle: 0.98,
  arms: 1.3,
  legs: 0.93,
  thick: 0.14,
  hands: 0.24,
  waits: 0.2,
  pushes: 5.5,
  fast: 3.2,
  up: 2.6,
};
/** Farther over than this, nobody can lean, radians. */
const LYING = 1.45;

/** How high the players in the wall are above the grass. They jump when the ball comes. */
export function jump(
  time: number,
  { speed, up, aside }: Pick<FlightParams, 'speed' | 'up' | 'aside'>,
  wall: number,
): number {
  const start = Math.sqrt(2 * PLAYER.jump * G);
  const since = time - wall / (speed * Math.cos(up) * Math.cos(aside)) + start / G;
  return Math.max(0, start * since - (G * since * since) / 2);
}

/** How strongly spin bends the flight. It grows with the spin of the ball's skin against its speed, and then less and less. */
export function lift(skin: number, speed: number): number {
  const share = skin / speed;
  return share / (0.4 + 2.32 * share);
}

/**
 * A ball with spin in still air: its weight, the drag of the air, and the push to the side. With a pitch it flies on after that:
 * it bounces, rolls, swings in the net, and comes back from the wall, the posts, the boards and the keeper, who dives for it.
 */
export class BallFlightSolver extends StateSolver<FlightParams, FlightState> {
  readonly dt = 1 / 500;
  private readonly pitch: Pitch | null;
  private readonly drag: number;

  constructor(pitch: Pitch | null = null, drag = DRAG) {
    super();
    this.pitch = pitch;
    this.drag = drag;
  }

  protected begin({ speed, up, aside, spin }: FlightParams): FlightState {
    const level = speed * Math.cos(up);
    return {
      at: [0, BALL.radius, 0],
      going: [level * Math.cos(aside), speed * Math.sin(up), level * Math.sin(aside)],
      side: [0, 0, 0],
      roll: [0, 0],
      spin,
      turned: 0,
      end: 0,
      touched: 0,
      lies: 0,
      still: 0,
      passed: 0,
      bent: 0,
      keeper: [this.pitch?.keeper[1] ?? 0, KEEPER.middle, 0],
      dive: [0, 0, 0],
      seen: 0,
      jumped: 0,
      leaves: [0, 0],
      held: 0,
      inside: 0,
      quiet: 0,
      time: 0,
    };
  }

  step(): void {
    const { s, p, dt, pitch } = this;
    if (s.still) return;
    s.time += dt;
    if (pitch) this.guard(pitch);
    if (s.held || s.lies) {
      this.rest();
      return;
    }
    // The middle of the step, and then the whole step with the push found there.
    const at = s.at as Vec3;
    const going = s.going as Vec3;
    const first = this.push(going);
    const half = going.map((v, i) => v + ((first[i] as number) * dt) / 2) as Vec3;
    const then = this.push(half);
    s.at = at.map((x, i) => x + (half[i] as number) * dt);
    s.going = going.map((v, i) => v + (then[i] as number) * dt);
    s.side = this.sideways(s.going as Vec3).map((a) => a / G);
    s.turned += 2 * Math.PI * s.spin * dt;
    if (!s.touched) s.bent = (s.at[2] as number) * Math.cos(p.aside) - (s.at[0] as number) * Math.sin(p.aside);
    if (pitch) this.meet(at, pitch);
    else if ((s.at[1] as number) < BALL.radius) s.end = s.still = 1;
  }

  /** Acceleration, m/s². */
  private push(going: Vec3): Vec3 {
    const speed = Math.hypot(...going);
    const drag = (this.p.air * 0.5 * AIR * CROSS * this.drag * speed) / BALL.mass;
    const side = this.sideways(going);
    return [side[0] - drag * going[0], -G - drag * going[1], side[2] - drag * going[2]];
  }

  /** The ball turns about an upright axle, so the air pushes it level and across its flight. */
  private sideways([x, , z]: Vec3): Vec3 {
    const { spin } = this.s;
    const speed = Math.hypot(...(this.s.going as Vec3));
    const level = Math.hypot(x, z);
    if (!spin || !this.p.air || !level) return [0, 0, 0];
    const push =
      (0.5 * AIR * CROSS * speed * level * lift(2 * Math.PI * Math.abs(spin) * BALL.radius, speed)) / BALL.mass;
    const way = Math.sign(spin);
    return [(way * push * z) / level, 0, (-way * push * x) / level];
  }

  /** Everything that the ball can run into. */
  private meet(before: Vec3, pitch: Pitch): void {
    const { s } = this;
    const { goal } = pitch;
    this.meetWall(before, pitch);
    this.meetKeeper(goal);

    // The frame of the goal: two posts and the bar.
    const [x = 0, y = 0, z = 0] = s.at;
    const [middle, bar] = [GOAL.width / 2 + GOAL.post, GOAL.height + GOAL.post];
    for (const side of [-middle, middle]) this.strike([goal, Math.min(y, bar), side], GOAL.post, GIVES.post, 4);
    this.strike([goal, bar, clamp(z, -middle, middle)], GOAL.post, GIVES.post, 4);

    // Over the line. In the goal is only where the whole ball is over it.
    const between = Math.abs(z) < GOAL.width / 2 && y < GOAL.height;
    if (!s.inside && between && before[0] < goal + BALL.radius && x >= goal + BALL.radius) {
      s.inside = 1;
      s.end = 2;
    } else if (!between && before[0] < goal && x >= goal && !s.end) s.end = 5;
    this.meetNet(goal);
    this.meetGrass();
    this.meetStand(goal);
    // On the grass, or on top of the net.
    s.quiet = Math.hypot(...s.going) < 0.08 ? s.quiet + this.dt : 0;
    if (s.quiet > 0.3 || x < -14 || Math.abs(z) > 32) s.lies = 1;
    if (s.lies && !s.end) s.end = x < goal ? 1 : 5;
  }

  private meetWall(before: Vec3, { goal, wall }: Pitch): void {
    const { s, p } = this;
    const [x = 0, y = 0, z = 0] = s.at;
    const line = wall[0]?.[0] ?? goal;
    if (!s.passed && before[0] < line && x >= line)
      s.passed = wall.every(([, middle]) => Math.abs(z - middle) > PLAYER.half) ? 1 : 2;
    if (Math.abs(x - line) > 0.5) return;
    const { half, thick, height } = PLAYER;
    const top = height + jump(s.time, p, line) - thick;
    for (const [px, pz] of wall) {
      const near: Vec3 = [px, Math.min(y, top), clamp(z, pz - half + thick, pz + half - thick)];
      if (this.strike(near, thick, GIVES.player, 2) && !s.end) s.end = 3;
    }
  }

  private meetKeeper(goal: number): void {
    const { s } = this;
    const [x = 0, y = 0, z = 0] = s.at;
    const px = this.pitch?.keeper[0] ?? goal;
    if (Math.abs(x - px) > 0.6) return;
    const [kz = 0, ky = 0, lean = 0] = s.keeper;
    const [across, upright] = [Math.sin(lean), Math.cos(lean)];
    // How far along the body, from the middle toward the hands.
    const along = clamp((z - kz) * across + (y - ky) * upright, -KEEPER.legs, KEEPER.arms);
    const near: Vec3 = [px, ky + along * upright, kz + along * across];
    const hands = along > 0.75;
    const apart = Math.hypot(x - near[0], y - near[1], z - near[2]);
    if (apart > (hands ? KEEPER.hands : KEEPER.thick) + BALL.radius) return;
    s.touched ||= 3;
    if (!s.end) s.end = 4;
    // At full stretch the hands can only push it away.
    if (hands && Math.abs(lean) < 0.7) s.held = 1;
    else this.strike(near, hands ? KEEPER.hands : KEEPER.thick, GIVES.player, 3);
  }

  /** Comes back from a round thing with its middle at `near`. */
  private strike(near: Vec3, thick: number, gives: number, what: number): boolean {
    const { s } = this;
    const away = s.at.map((x, i) => x - (near[i] as number));
    const apart = Math.hypot(...away);
    const least = thick + BALL.radius;
    if (apart >= least || !apart) return false;
    const n = away.map((a) => a / apart);
    const into = n.reduce((sum, a, i) => sum + a * (s.going[i] as number), 0);
    s.at = near.map((x, i) => x + (n[i] as number) * least);
    if (into < 0) s.going = s.going.map((v, i) => v - (1 + gives) * into * (n[i] as number));
    s.touched ||= what;
    return true;
  }

  /** The net gives way like a soft spring that swings only once: on each side, on top and behind. */
  private meetNet(goal: number): void {
    const { s } = this;
    const [x = 0, y = 0, z = 0] = s.at;
    const [side, back, r] = [GOAL.width / 2, goal + GOAL.depth, BALL.radius];
    if (s.inside) {
      if (x < goal) return;
      this.swing(0, 1, x + r - back);
      this.swing(1, 1, y + r - GOAL.height);
      this.swing(2, Math.sign(z), Math.abs(z) + r - side);
      return;
    }
    // From outside it meets the nearest of the three.
    if (x < goal + r) return;
    const deep = [back + r - x, GOAL.height + r - y, side + r - Math.abs(z)] as const;
    const least = Math.min(...deep);
    if (least <= 0 || least > 1) return;
    const which = deep.indexOf(least);
    this.swing(which, which === 2 ? -Math.sign(z) : -1, least);
  }
  /** `way` points out of the ball's side of the net, and `deep` says how far the net is pushed that way. */
  private swing(axis: number, way: number, deep: number): void {
    const { s, dt } = this;
    if (deep <= 0) return;
    s.touched ||= 5;
    const out = way * (s.going[axis] as number);
    const back = Math.max(0, NET * NET * deep + 2 * NET * out);
    s.going = s.going.map((v, i) => (i === axis ? v - way * back * dt : v * (1 - 8 * dt)));
  }

  private meetGrass(): void {
    const { s, dt } = this;
    if ((s.at[1] as number) >= BALL.radius) return;
    s.at[1] = BALL.radius;
    s.touched ||= 1;
    const down = -(s.going[1] as number);
    const bounces = down > 0.3;
    s.going[1] = bounces ? BOUNCE * down : 0;
    if (bounces) s.spin *= 0.7;
    else s.spin -= Math.sign(s.spin) * Math.min(Math.abs(s.spin), 5 * dt);
    // The grass drags at the underside until the ball rolls. A hollow ball then has 3/5 of the speed that it slid with.
    const slide = [0, 1].map((i) => (s.going[2 * i] as number) - (s.roll[i] as number)) as [number, number];
    const fast = Math.hypot(...slide);
    const most = GRIP * (bounces ? (1 + BOUNCE) * down : G * dt);
    const slides = fast > 2.5 * most;
    const share = slides ? most / fast : 1 / 2.5;
    for (const i of [0, 1] as const) {
      s.going[2 * i] = (s.going[2 * i] as number) - share * slide[i];
      s.roll[i] = (s.roll[i] as number) + 1.5 * share * slide[i];
    }
    if (bounces || slides) return;
    const speed = Math.hypot(s.going[0] as number, s.going[2] as number);
    const left = Math.max(0, speed - ROLLING * dt) / (speed || 1);
    for (const i of [0, 1] as const) s.roll[i] = s.going[2 * i] = left * (s.going[2 * i] as number);
  }

  /** The boards behind the goal send it back. In the stand somebody catches it. */
  private meetStand(goal: number): void {
    const { s } = this;
    const [x = 0, y = 0] = s.at;
    const [boards, stand] = [goal + AROUND.boards, goal + AROUND.stand];
    const past = x + BALL.radius - boards;
    if (past > 0 && past < 0.5 && y < AROUND.high && (s.going[0] as number) > 0) {
      s.at[0] = boards - BALL.radius;
      s.going[0] = -GIVES.boards * (s.going[0] as number);
      s.touched ||= 6;
    }
    const heads = AROUND.high + (x - stand) * AROUND.climb + AROUND.sits;
    if ((x > stand && x < goal + AROUND.end && y < heads) || x > goal + AROUND.end + 12) {
      s.touched ||= 6;
      s.lies = 1;
    }
  }

  /** The keeper: waits until the ball is in sight, reckons where it will come, and goes there. */
  private guard({ keeper, wall }: Pitch): void {
    const { s, p, dt } = this;
    const [px] = keeper;
    const [x = 0, y = 0, z = 0] = s.at;
    const [vx = 0, vy = 0, vz = 0] = s.going;
    let [kz = 0, ky = 0, lean = 0] = s.keeper;
    let [fast = 0, rise = 0, turn = 0] = s.dive;
    if (!s.seen && this.inSight(wall, px)) s.seen = s.time;

    let goal = 0;
    if (s.seen && s.time > s.seen + KEEPER.waits && !s.jumped && !s.end && vx > 1 && x < px) {
      // Keepers know how a ball slows down and falls. The bend can fool them: they reckon with a straight line.
      const slows = (0.5 * AIR * CROSS * this.drag * p.air) / BALL.mass;
      const left = slows ? Math.expm1(slows * (px - x)) / (slows * vx) : (px - x) / vx;
      const far = z + (vz / vx) * (px - x) - kz;
      const high = clamp(y + (vy / vx) * (px - x) - (G * left * left) / 2, 0.2, GOAL.height);
      goal = clamp(far / Math.max(left, 0.15), -1.5, 1.5);
      // The body tips so that it points at the place where the ball will come. What the arms don't reach, the jump has to add.
      const tips = Math.sign(far) * Math.min(LYING, Math.atan2(Math.abs(far), Math.max(0.1, high - 0.6)));
      const goes = Math.max(0, Math.abs(far) - KEEPER.arms * Math.sin(Math.abs(tips)));
      const comes = Math.abs(kz + far) < GOAL.width / 2 + 0.4;
      if (comes && Math.abs(far) > 0.5 && left < 0.4 + goes / KEEPER.fast) {
        s.jumped = Math.sign(far) * clamp(goes / Math.max(0.1, left - 0.1), 1, KEEPER.fast);
        turn = tips / Math.max(0.3, left);
        // The feet push for as long as they can, so that the body is in the air for half a second at most.
        const flies = Math.min(left, 0.45);
        const leans = lean + turn * (left - flies);
        const needs = high - KEEPER.arms * Math.cos(tips) - standing(leans);
        s.leaves = [s.time + left - flies, clamp(needs / flies + (G * flies) / 2, 0.1, KEEPER.up)];
      }
    }
    const [leaves = 0, up = 0] = s.leaves;
    const flies = s.jumped !== 0 && s.time >= leaves;
    const lies = flies && Math.abs(lean) >= LYING && ky <= standing(lean) + 1e-3;
    const wants = s.jumped || goal;
    if (lies) fast -= Math.sign(fast) * Math.min(Math.abs(fast), 9 * dt);
    else fast += clamp(wants - fast, -KEEPER.pushes * dt, KEEPER.pushes * dt);
    if (s.jumped) lean = clamp(lean + turn * dt, -LYING, LYING);
    if (flies) rise = s.time - dt < leaves ? up : rise - G * dt;
    kz += fast * dt;
    ky += rise * dt;
    if (!flies || ky < standing(lean)) {
      ky = standing(lean);
      rise = 0;
    }
    s.keeper = [kz, ky, lean];
    s.dive = [fast, rise, turn];
  }

  /** Whether the straight line from the keeper's eyes to the ball gets past the wall. */
  private inSight(wall: Pitch['wall'], px: number): boolean {
    const { s, p } = this;
    const [x = 0, y = 0, z = 0] = s.at;
    const line = wall[0]?.[0] ?? 0;
    if (x >= line || !wall.length) return true;
    const share = (line - x) / (px - x);
    const [high, across] = [y + (1.65 - y) * share, z + ((s.keeper[0] ?? 0) - z) * share];
    if (high > PLAYER.height + jump(s.time, p, line)) return true;
    const sides = wall.map(([, pz]) => pz);
    return across < Math.min(...sides) - PLAYER.half || across > Math.max(...sides) + PLAYER.half;
  }

  /** The ball lies somewhere, or in the keeper's hands. The keeper may still be falling. */
  private rest(): void {
    const { s } = this;
    s.going = [0, 0, 0];
    s.side = [0, 0, 0];
    s.spin = 0;
    const [kz = 0, ky = 0, lean = 0] = s.keeper;
    if (s.held) {
      const arms = KEEPER.arms * 0.8;
      const to = [s.at[0] as number, ky + arms * Math.cos(lean), kz + arms * Math.sin(lean)];
      // The hands bring it in, they don't jump to it.
      s.at = s.at.map((x, i) => x + ((to[i] as number) - x) * Math.min(1, 12 * this.dt));
    }
    const [fast = 0, rise = 0] = s.dive;
    if (Math.abs(fast) < 0.02 && !rise && (!s.jumped || Math.abs(lean) >= LYING)) s.still = 1;
  }
}

/** How high the middle of the keeper's body is with the feet on the grass, m. */
const standing = (lean: number): number => KEEPER.thick + (KEEPER.middle - KEEPER.thick) * Math.cos(lean);
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
