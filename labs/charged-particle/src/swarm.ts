import { seeded, type Vec3 } from '@nablara/sim';
import { ChargedParticleSolver, EARTH_RADIUS, makeParticleState } from '@nablara/sim/charged-particle';

/** How fast every particle around Earth flies, m/s. Nearly a fifth of the speed of light, so that the spiral is wide enough to see. */
export const EARTH_SPEED = 5.6e7;
/** Time around Earth runs this many times slower than in nature, unless a swarm has another `rate`. */
export const EARTH_SLOWDOWN = 8;
/** Solver steps from one state of the swarm to the next. */
const STEPS = 60;
/** Seconds of watching from one state to the next, at the usual rate: about one frame. */
export const TICK_SECONDS = STEPS * new ChargedParticleSolver('earth').dt * EARTH_SLOWDOWN;
/** A longer frame drops time, so a slow device lags instead of falling further and further behind. */
const LONGEST_FRAME_SECONDS = 0.1;

export interface Flight {
  /** Launch direction, in degrees away from the magnet's lines. Above 90 it heads south. */
  aim: number;
  /** Where above the equator it starts: an angle around Earth, in radians. */
  turn: number;
  /** Seconds before the launch. Infinity: this flyer never starts again. */
  wait: number;
  /** Seconds after which it is taken away, if it hasn't reached the air. */
  life: number;
}

/** One particle after another. Positions are in Earth radii, with the magnet's north along +y. */
export interface Flyer {
  flying: boolean;
  /** Where it was one state ago, and where it is now. Draw it in between. */
  from: Vec3;
  to: Vec3;
  /** m/s */
  velocity: Vec3;
}

interface Pilot extends Flyer {
  solver: ChargedParticleSolver;
  random: () => number;
  flight: Flight;
  /** States left before the launch, then states left to fly. */
  ticksLeft: number;
}

/**
 * Many protons around Earth, each flown by the lab's own solver. The solver starts every particle at one point above the
 * equator. Its Earth is the same all the way round, so turning a computed path about the axis gives another exact path, and
 * that is how particles arrive from every side.
 *
 * Everything counts states, never frames, and each flyer has random numbers of its own. So the same seed gives the same
 * swarm on any device.
 */
export class Swarm {
  readonly flyers: readonly Flyer[];
  launched = 0;
  landed = 0;
  /** How many times faster than usual to show it. The physics takes the same steps, only more of them in a frame. */
  rate = 1;
  /** A flyer moved, from its `from` to its `to`. */
  onMove: ((flyer: Flyer, index: number) => void) | null = null;
  /** A particle reached the air, here. */
  onLanding: ((at: Vec3) => void) | null = null;

  private readonly pilots: Pilot[];
  private readonly plan: (index: number, random: () => number) => Flight;
  private readonly state = makeParticleState();
  private ticks = 0;
  /** The last state in which a flyer was in the air or waiting for its launch. */
  private busy = 0;
  private accumulated = 0;

  /** `plan` says how each flyer's next particle starts. */
  constructor(count: number, seed: number, plan: (index: number, random: () => number) => Flight) {
    this.plan = plan;
    this.pilots = Array.from({ length: count }, (_, index) => {
      const random = seeded(seed + index);
      const flight = plan(index, random);
      return {
        solver: new ChargedParticleSolver('earth'),
        random,
        flight,
        ticksLeft: inTicks(flight.wait),
        flying: false,
        from: [0, 0, 0],
        to: [0, 0, 0],
        velocity: [0, 0, 0],
      };
    });
    this.flyers = this.pilots;
  }

  /** Seconds of flight, up to the latest state. At the usual rate they are also the seconds watched. */
  get time(): number {
    return this.ticks * TICK_SECONDS;
  }

  /** The same kind of seconds, since the last flyer came down for good. */
  get quietFor(): number {
    return (this.ticks - this.busy) * TICK_SECONDS;
  }

  /** Moves on by one frame. Returns how far to blend from each `from` to its `to`. */
  advance(frameSeconds: number): number {
    this.accumulated += Math.min(frameSeconds, LONGEST_FRAME_SECONDS) * this.rate;
    while (this.accumulated >= TICK_SECONDS) {
      this.step();
      this.accumulated -= TICK_SECONDS;
    }
    return this.accumulated / TICK_SECONDS;
  }

  /** Moves on by one state. */
  step(): void {
    this.ticks++;
    for (const [index, pilot] of this.pilots.entries()) {
      if (pilot.flying) this.fly(pilot, index);
      else if (--pilot.ticksLeft <= 0) this.launch(pilot);
      if (pilot.flying || Number.isFinite(pilot.ticksLeft)) this.busy = this.ticks;
    }
  }

  private launch(pilot: Pilot): void {
    const { aim, life } = pilot.flight;
    pilot.solver.reset({ field: 0, speed: EARTH_SPEED, aim, sign: 1 });
    this.read(pilot);
    pilot.from = pilot.to;
    pilot.flying = true;
    pilot.ticksLeft = inTicks(life);
    this.launched++;
  }

  private fly(pilot: Pilot, index: number): void {
    for (let i = 0; i < STEPS; i++) pilot.solver.step(); // does nothing once the particle is in the air
    pilot.from = pilot.to;
    this.read(pilot);
    this.onMove?.(pilot, index);
    const down = this.state.status === 'air';
    if (down) {
      this.landed++;
      this.onLanding?.(pilot.to);
    }
    if (down || --pilot.ticksLeft <= 0) {
      pilot.flying = false;
      pilot.flight = this.plan(index, pilot.random);
      pilot.ticksLeft = inTicks(pilot.flight.wait);
    }
  }

  /** Reads the solver, and turns what it says about Earth's axis to where this flyer started. */
  private read(pilot: Pilot): void {
    const { position, velocity } = pilot.solver.read(this.state);
    const cos = Math.cos(pilot.flight.turn);
    const sin = Math.sin(pilot.flight.turn);
    const turned = ([x, y, z]: Vec3, unit: number): Vec3 => [
      (x * cos + z * sin) / unit,
      y / unit,
      (z * cos - x * sin) / unit,
    ];
    pilot.to = turned(position, EARTH_RADIUS);
    pilot.velocity = turned(velocity, 1);
  }
}

const inTicks = (seconds: number) => Math.max(1, Math.round(seconds / TICK_SECONDS));
