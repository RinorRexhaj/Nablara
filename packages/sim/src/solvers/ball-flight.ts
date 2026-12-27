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
  /** 0 not decided, 1 it came down before the goal, 2 in the goal, 3 it hit the wall, 4 it hit the dummy in the goal, 5 missed. */
  end: number;
  /** What it touched first: 0 nothing, 1 the grass, 2 the wall, 3 the dummy in the goal, 4 the post or the bar, 5 the net, 6 the boards or the stand. */
  touched: number;
  /** 1 when the ball lies still, or is gone from sight. */
  lies: number;
  /** 1 when nothing moves any more, the dummies and the net included. */
  still: number;
  /** How it got past the wall: 1 beside it, 2 over it. */
  passed: number;
  /** How far it is from the straight line that it was kicked along, m. Positive is to the right. Kept from the first touch on. */
  bent: number;
  /** How far each dummy leans back, away from the kicker, radians: those in the wall, and then the one in the goal. */
  lean: number[];
  /** How fast that changes. */
  rocks: number[];
  /** 1 once the whole ball was over the line, between the posts. */
  inside: number;
  /** How long ago that was, s, or −1. */
  since: number;
  /** How long the ball has hardly moved, s. */
  quiet: number;
  /** How long ago it first pushed the net, s, or −1. */
  netted: number;
  /** How long until the foot meets the ball, s. Until then it lies still. */
  wait: number;
  time: number;
};

export interface Pitch {
  /** How far away the goal is, m. */
  goal: number;
  /** Where the dummies in the wall stand, and the one in the goal: x, z. */
  wall: readonly (readonly [number, number])[];
  guard?: readonly [number, number];
  /** How long the kicker runs up before the ball flies, s. */
  runUp?: number;
}
/** Inner size of a goal, and how deep its net is, m. The posts are 12 cm thick. */
export const GOAL = { width: 7.32, height: 2.44, depth: 2, post: 0.06 };
/**
 * A training dummy, as large as a player, m: half as wide as it is and half as thick, its shoulders this high, and above them a
 * round head of this radius. It is light, kg, and stands on a springy foot. Hit, it rocks this often, 1/s, and each swing is
 * weaker than the last. The file in assets/figure has the same size.
 */
export const DUMMY = {
  half: 0.27,
  thick: 0.12,
  shoulders: 1.5,
  head: 0.11,
  height: 1.8,
  mass: 8,
  rocks: 1.6,
  tires: 0.2,
};
/** How hard it is to turn it about its foot, kg m², as for an upright board. */
const HEAVY = (DUMMY.mass * DUMMY.height ** 2) / 3;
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
/** Dummies, posts and boards give back less or more. */
export const GIVES = { dummy: 0.35, post: 0.6, boards: 0.45, stand: 0.15 };
/** How fast the net swings the ball back, 1/s. It is held so loosely that it does so only once. */
export const NET = 9;
/** The net itself swings on for about so long, s. */
const SWINGS = 3;

/** How strongly spin bends the flight. It grows with the spin of the ball's skin against its speed, and then less and less. */
export function lift(skin: number, speed: number): number {
  const share = skin / speed;
  return share / (0.4 + 2.32 * share);
}

/**
 * A ball with spin in still air: its weight, the drag of the air, and the push to the side. With a pitch it flies on after that:
 * it bounces, rolls, swings in the net, and comes back from the wall, the posts, the boards and the dummies, which rock.
 */
export class BallFlightSolver extends StateSolver<FlightParams, FlightState> {
  readonly dt = 1 / 500;
  private readonly pitch: Pitch | null;
  private readonly drag: number;
  /** Those in the wall, and then the one in the goal. */
  private readonly dummies: Pitch['wall'];

  constructor(pitch: Pitch | null = null, drag = DRAG) {
    super();
    this.pitch = pitch;
    this.dummies = pitch ? [...pitch.wall, ...(pitch.guard ? [pitch.guard] : [])] : [];
    this.drag = drag;
  }

  protected begin(params: FlightParams): FlightState {
    const wait = this.pitch?.runUp ?? 0;
    return {
      at: [0, BALL.radius, 0],
      going: wait ? [0, 0, 0] : kicked(params),
      side: [0, 0, 0],
      roll: [0, 0],
      spin: wait ? 0 : params.spin,
      turned: 0,
      end: 0,
      touched: 0,
      lies: 0,
      still: 0,
      passed: 0,
      bent: 0,
      lean: this.dummies.map(() => 0),
      rocks: this.dummies.map(() => 0),
      inside: 0,
      since: -1,
      quiet: 0,
      netted: -1,
      wait,
      time: 0,
    };
  }

  step(): void {
    const { s, p, dt, pitch } = this;
    if (s.still) return;
    s.time += dt;
    if (s.wait) {
      // Counted in whole steps, so the flight after it is the same as without it.
      s.wait = Math.max(0, Math.round(s.wait / dt) - 1) * dt;
      if (!s.wait) [s.going, s.spin] = [kicked(p), p.spin];
      return;
    }
    if (s.netted >= 0) s.netted += dt;
    if (s.since >= 0) s.since += dt;
    this.rock();
    if (s.lies) return;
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
    this.meetDummies(before, pitch);

    // The frame of the goal: two posts and the bar.
    const [x = 0, y = 0, z = 0] = s.at;
    const [middle, bar] = [GOAL.width / 2 + GOAL.post, GOAL.height + GOAL.post];
    for (const side of [-middle, middle]) this.strike([goal, Math.min(y, bar), side], GOAL.post, GIVES.post, 4);
    this.strike([goal, bar, clamp(z, -middle, middle)], GOAL.post, GIVES.post, 4);

    // Over the line. In the goal is only where the whole ball is over it.
    const between = Math.abs(z) < GOAL.width / 2 && y < GOAL.height;
    if (!s.inside && between && before[0] < goal + BALL.radius && x >= goal + BALL.radius) {
      s.inside = 1;
      s.since = 0;
      s.end = 2;
    } else if (!between && before[0] < goal && x >= goal && !s.end) s.end = 5;
    this.meetNet(goal);
    this.meetGrass();
    this.meetStand(goal);
    // On the grass, or on top of the net.
    s.quiet = Math.hypot(...s.going) < 0.08 ? s.quiet + this.dt : 0;
    if (s.quiet > 0.3 || x < -14 || Math.abs(z) > 32) s.lies = 1;
    if (!s.lies) return;
    if (!s.end) s.end = x < goal ? 1 : 5;
    s.going = [0, 0, 0];
    s.side = [0, 0, 0];
    s.spin = 0;
  }

  private meetDummies(before: Vec3, { wall }: Pitch): void {
    const { s } = this;
    const [x = 0, y = 0, z = 0] = s.at;
    const { half, thick, shoulders, head, height } = DUMMY;
    const line = wall[0]?.[0] ?? Number.POSITIVE_INFINITY;
    if (!s.passed && before[0] < line && x >= line) {
      // Beside it is past either end, not between two of them.
      const sides = wall.map(([, middle]) => middle);
      s.passed = z < Math.min(...sides) - half || z > Math.max(...sides) + half ? 1 : 2;
    }
    for (const [i, [px, pz]] of this.dummies.entries()) {
      if (Math.abs(x - px) > 0.5) continue;
      const inWall = i < wall.length;
      const body: Vec3 = [px, Math.min(y, shoulders - thick), clamp(z, pz - half + thick, pz + half - thick)];
      const above: Vec3 = [px, clamp(y, shoulders, height - head), pz];
      const hit =
        this.strike(body, thick, GIVES.dummy, inWall ? 2 : 3, i) ||
        this.strike(above, head, GIVES.dummy, inWall ? 2 : 3, i);
      if (hit && !s.end) s.end = inWall ? 3 : 4;
    }
  }

  /**
   * Comes back from a round thing with its middle at `near`. If that is the `dummy` of this number, the same push starts it
   * rocking, so it gives way a little.
   */
  private strike(near: Vec3, thick: number, gives: number, what: number, dummy = -1): boolean {
    const { s } = this;
    const away = s.at.map((x, i) => x - (near[i] as number));
    const apart = Math.hypot(...away);
    const least = thick + BALL.radius;
    if (apart >= least || !apart) return false;
    const n = away.map((a) => a / apart);
    // It only rocks to and fro. The higher it is hit, the more easily it gives way.
    const arm = dummy < 0 ? 0 : (near[1] as number) * (n[0] as number);
    const into = n.reduce((sum, a, i) => sum + a * (s.going[i] as number), 0) - arm * (s.rocks[dummy] ?? 0);
    s.at = near.map((x, i) => x + (n[i] as number) * least);
    if (into < 0) {
      const push = (-(1 + gives) * into) / (1 / BALL.mass + arm ** 2 / HEAVY);
      s.going = s.going.map((v, i) => v + (push / BALL.mass) * (n[i] as number));
      if (dummy >= 0) s.rocks[dummy] = (s.rocks[dummy] as number) - (push * arm) / HEAVY;
    }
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
    if (s.netted < 0) s.netted = 0;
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

  /** Each dummy swings on its springy foot, less and less. When they stand, the ball lies and the net hangs, nothing moves any more. */
  private rock(): void {
    const { s, dt } = this;
    const often = 2 * Math.PI * DUMMY.rocks;
    let moves = false;
    for (const [i, lean] of s.lean.entries()) {
      const fast = s.rocks[i] as number;
      if (!lean && !fast) continue;
      const next = fast - (often ** 2 * lean + 2 * DUMMY.tires * often * fast) * dt;
      const stands = Math.abs(lean) < 0.002 && Math.abs(next) < 0.02;
      s.rocks[i] = stands ? 0 : next;
      s.lean[i] = stands ? 0 : lean + next * dt;
      moves ||= !stands;
    }
    if (s.lies && !moves && (s.netted < 0 || s.netted > SWINGS)) s.still = 1;
  }
}

/** How the ball leaves the foot, m/s. */
function kicked({ speed, up, aside }: FlightParams): number[] {
  const level = speed * Math.cos(up);
  return [level * Math.cos(aside), speed * Math.sin(up), level * Math.sin(aside)];
}

const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
