import { FixedStepRunner, type Vec3 } from '@nablara/sim';
import {
  ChargedParticleSolver,
  magneticAcceleration,
  makeParticleState,
  type ParticleParams,
  type ParticleState,
  type Place,
} from '@nablara/sim/charged-particle';

/** What the page shows. It changes when something changes in kind, never once per frame. */
export interface Status<P = ParticleParams> {
  params: Readonly<P>;
  paused: boolean;
  /** Nothing moves any more, until the next launch. */
  ended: boolean;
  /** Goes up by one at every launch. */
  launches: number;
  /** Set while the goal just reached is the most useful thing to say. */
  praise: string | null;
  done: ReadonlySet<string>;
}

export interface Goal<S> {
  id: string;
  text: string;
  praise: string;
  /** `time` is in simulated seconds since the launch. */
  reached(status: S, time: number): boolean;
}

/** What the page needs from the model of a part, whatever it is about. */
export interface Playable<P, S extends Status<P> = Status<P>> {
  readonly rules: { start: P; goals: readonly Goal<S>[] };
  getStatus(): S;
  subscribe(listener: () => void): () => void;
  /** `sliding`: more values may follow at once. */
  change(params: Partial<P>, sliding?: boolean): void;
  /** The slider was let go. */
  letGo(): void;
  launch(): void;
  playOrPause(): void;
  stepForward(): void;
}

export interface Rules<S extends Status> {
  place: Place;
  start: ParticleParams;
  /** The part runs this many times slower than a real particle. */
  slowdown: number;
  /** Solver steps in one press of Step. A single one is too small to see. */
  stepTicks: number;
  goals: readonly Goal<S>[];
  /** Said after the praise for the last goal: what to do now. */
  whatNow?: string;
}

/** What both parts of the lab do, with no DOM and no three.js: launch one particle, watch it, and look for goals. */
export abstract class PartModel<S extends Status = Status> {
  readonly runner: FixedStepRunner<ParticleParams, ParticleState>;
  readonly rules: Rules<S>;
  protected status: S;
  /** Goals count from the first flight the learner starts, so the one that runs on arrival can't reach one. */
  private steered = false;
  /** Simulated seconds in one solver step. */
  private readonly dt: number;
  private readonly listeners = new Set<() => void>();

  /** `fresh` is the status before anything has happened. Start paused for people who turn motion off. */
  constructor(rules: Rules<S>, fresh: S, paused: boolean) {
    this.rules = rules;
    const solver = new ChargedParticleSolver(rules.place);
    this.dt = solver.dt;
    this.runner = new FixedStepRunner(solver, { ...rules.start }, 1, makeParticleState);
    this.runner.timeScale = 1 / rules.slowdown;
    this.runner.playing = !paused;
    this.status = { ...fresh, paused };
  }

  readonly getStatus = (): S => this.status;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Something is moving, so the picture must keep up. */
  get running(): boolean {
    return !this.status.paused && !this.status.ended;
  }

  /** Every goal of this part has been reached. */
  get finished(): boolean {
    return this.status.done.size === this.rules.goals.length;
  }

  get state(): ParticleState {
    return this.runner.curr;
  }

  /** Simulated seconds since launch. */
  get time(): number {
    return this.runner.tick * this.dt;
  }

  /** How many times slower than in nature things move on the page right now. */
  get slowdown(): number {
    return this.rules.slowdown;
  }

  /** The magnet's push on the particle divided by its mass, m/s². */
  get push(): Vec3 {
    const { position, velocity } = this.state;
    return magneticAcceleration(this.rules.place, this.status.params, position, velocity);
  }

  /** Launches with the current settings, and plays. */
  launch(): void {
    this.steered = true;
    this.restart({ ...this.status, paused: false });
  }

  /**
   * Starts again with a new setting. If the part is paused, it stays paused. While someone is `sliding` through values, the
   * particle waits at its start until they settle on one.
   */
  change(params: Partial<ParticleParams>, sliding = false): void {
    this.steered = true;
    this.startOver(params);
    if (sliding) this.runner.waitUntilSettled();
  }

  /** The slider was let go, so a particle that waits can set off. */
  letGo(): void {
    this.runner.settled();
  }

  /** Sends the particle back to the start without the learner having done anything. */
  startOver(params: Partial<ParticleParams> = {}): void {
    this.restart({ ...this.status, params: { ...this.status.params, ...params } });
  }

  playOrPause(): void {
    this.letGo();
    if (this.status.ended) this.launch();
    else {
      if (this.status.paused) this.startByHand();
      this.update({ ...this.status, paused: !this.status.paused, praise: null });
    }
  }

  /** Pauses, then moves on by a visible amount. */
  stepForward(): void {
    if (this.status.ended) this.restart({ ...this.status, paused: true });
    this.startByHand();
    this.step();
    this.update({ ...this.status, paused: true, praise: null });
    this.check();
  }

  /** A flight that waits at its start, as every first one does for people who turn motion off, is theirs once they start it. */
  private startByHand(): void {
    this.steered ||= this.runner.tick === 0;
  }

  /** Moves on by one frame. Returns how far to blend from the runner's `prev` to its `curr`. */
  advance(frameSeconds: number): number {
    const blend = this.runner.advance(frameSeconds);
    this.check();
    return this.state.status === 'flying' ? blend : 1;
  }

  protected step(): void {
    for (let i = 0; i < this.rules.stepTicks && this.state.status === 'flying'; i++) this.runner.stepOnce();
  }

  /** The status right after a launch. */
  protected fresh(status: S): S {
    return { ...status, ended: false, praise: null, launches: status.launches + 1 };
  }

  /** What has changed in kind since the last look, or null. */
  protected abstract notice(): Partial<S> | null;

  protected check(): void {
    if (this.status.ended) return;
    const change = this.notice();
    const status = { ...this.status, ...change };
    const goal =
      this.steered && this.rules.goals.find(({ id, reached }) => !status.done.has(id) && reached(status, this.time));
    if (goal) {
      const done = new Set([...status.done, goal.id]);
      const { goals, whatNow } = this.rules;
      const praise = whatNow && done.size === goals.length ? `${goal.praise} ${whatNow}` : goal.praise;
      this.update({ ...status, praise, done });
    } else if (change) this.update(status);
  }

  private restart(status: S): void {
    this.runner.reset({ ...status.params });
    this.update(this.fresh(status));
  }

  private update(status: S): void {
    this.status = status;
    this.runner.playing = !status.paused && this.state.status === 'flying';
    for (const listener of this.listeners) listener();
  }
}
