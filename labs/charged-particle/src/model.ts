import { directionWords, type ViewAxes } from '@nablara/controls/directions';
import { FixedStepRunner } from '@nablara/sim';
import {
  CHARGE_TO_MASS,
  ChargedParticleSolver,
  magneticAcceleration,
  makeParticleState,
  orbitRadius,
  type ParticleParams,
  type ParticleState,
} from '@nablara/sim/charged-particle';

/** The lab runs this many times slower than a real particle. */
export const SLOWDOWN = 30_000;
/** One press of Step. About a twelfth of a turn at the starting settings, because a single solver step is too small to see. */
export const STEP_TICKS = 20;

export const START: ParticleParams = { field: 1e-3, speed: 1e4, aim: 65, sign: 1 };
/** The push at the starting speed and strength, aimed straight across the lines, m/s². Arrow lengths are measured against it. */
const FULL_PUSH = CHARGE_TO_MASS * START.speed * START.field;

export type GoalId = 'straight' | 'circle' | 'tight';
export interface Goal {
  id: GoalId;
  text: string;
  praise: string;
}
export const GOALS: readonly Goal[] = [
  { id: 'straight', text: 'Make it fly dead straight', praise: 'Dead straight. Along the lines there is no push.' },
  { id: 'circle', text: 'Make it circle on the spot', praise: 'Round and round. It never gets anywhere.' },
  { id: 'tight', text: 'Wind it into a very tight spiral', praise: 'Strong magnet, slow particle: a tight spiral.' },
];

/** What the page shows. It changes when something changes in kind, never once per frame. */
export interface Status {
  params: Readonly<ParticleParams>;
  paused: boolean;
  /** The particle has left the box. */
  ended: boolean;
  /** Goes up by one at every launch. */
  launches: number;
  /** Set while the goal just reached is the most useful thing to say. */
  praise: string | null;
  done: ReadonlySet<GoalId>;
}

/** Part 1 of the lab, "The idea", with no DOM and no three.js: one particle in an even field. */
export class IdeaModel {
  readonly runner = new FixedStepRunner(new ChargedParticleSolver('chamber'), { ...START }, 1, makeParticleState);
  private status: Status = {
    params: { ...START },
    paused: false,
    ended: false,
    launches: 1,
    praise: null,
    done: new Set(),
  };
  private readonly listeners = new Set<() => void>();

  /** Start paused for people who turn motion off. */
  constructor({ paused = false } = {}) {
    this.runner.timeScale = 1 / SLOWDOWN;
    this.update({ paused });
  }

  readonly getStatus = (): Status => this.status;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Launches with the current settings, and plays. */
  launch(): void {
    this.restart({ paused: false });
  }

  /** Changing a setting sends the particle back to the start. If the lab is paused, it stays paused. */
  change(params: Partial<ParticleParams>): void {
    this.restart({ params: { ...this.status.params, ...params } });
  }

  playOrPause(): void {
    if (this.status.ended) this.launch();
    else this.update({ paused: !this.status.paused, praise: null });
  }

  /** Pauses, then moves on by a visible amount. */
  stepForward(): void {
    if (this.status.ended) this.restart({ paused: true });
    for (let i = 0; i < STEP_TICKS && this.state.status === 'flying'; i++) this.runner.stepOnce();
    this.update({ paused: true, praise: null });
    this.check();
  }

  /** Moves on by one frame. Returns how far to blend from the runner's `prev` to its `curr`. */
  advance(frameSeconds: number): number {
    const blend = this.runner.advance(frameSeconds);
    this.check();
    return this.status.ended ? 1 : blend;
  }

  get state(): ParticleState {
    return this.runner.curr;
  }

  /** Simulated seconds since launch. */
  get time(): number {
    return this.runner.tick * STEP_SECONDS;
  }

  private restart(change: Partial<Status>): void {
    const params = change.params ?? this.status.params;
    this.runner.reset({ ...params });
    this.update({ ...change, params, ended: false, praise: null, launches: this.status.launches + 1 });
  }

  /** Looks for the end of the flight, and for goals. */
  private check(): void {
    const { params, done, ended } = this.status;
    if (ended) return;
    const reached = GOALS.find(({ id }) => !done.has(id) && REACHED[id](params, this.time));
    if (reached) this.update({ done: new Set([...done, reached.id]), praise: reached.praise });
    if (this.state.status !== 'flying') this.update({ ended: true, praise: null });
  }

  private update(change: Partial<Status>): void {
    this.status = { ...this.status, ...change };
    this.runner.playing = !this.status.paused && !this.status.ended;
    for (const listener of this.listeners) listener();
  }
}

const STEP_SECONDS = new ChargedParticleSolver('chamber').dt;
const turns = ({ field }: ParticleParams, time: number) => (CHARGE_TO_MASS * field * time) / (2 * Math.PI);
/** A goal counts once the learner has had time to see it happen. */
const REACHED: Record<GoalId, (params: ParticleParams, time: number) => boolean> = {
  straight: ({ aim, speed }, time) => aim === 0 && speed * time > 0.5,
  circle: (params, time) => params.aim === 90 && turns(params, time) > 1,
  tight: (params, time) =>
    params.aim >= 30 && params.aim < 90 && orbitRadius(params, params.field) < 0.04 && turns(params, time) > 2,
};

/** How hard the magnet pushes: 1 is the starting speed and strength, aimed straight across the lines. */
export const pushStrength = ({ field, speed, aim }: ParticleParams): number =>
  (CHARGE_TO_MASS * field * speed * Math.sin((aim * Math.PI) / 180)) / FULL_PUSH;

export const pushOn = (params: ParticleParams, { position, velocity }: ParticleState) =>
  magneticAcceleration('chamber', params, position, velocity);

/** What is going on, in everyday words. */
export function describe({ params: { aim }, ended }: Pick<Status, 'params' | 'ended'>): string {
  if (aim === 90)
    return 'It goes round in a circle. The push is always sideways, so it turns the particle but never speeds it up.';
  if (ended)
    return aim === 0
      ? 'It flew straight out of the far end. Nothing ever pushed it sideways.'
      : 'It spiralled along the lines and out of the far end. The magnet turned it all the way.';
  return aim === 0
    ? 'It flies straight. Moving along the lines, it feels no push at all.'
    : 'It spirals. The sideways push turns it in circles while it drifts along the lines.';
}

export const aimWords = (aim: number): string =>
  aim === 0 ? 'along the lines' : aim === 90 ? 'straight across the lines' : `${aim}° off the lines`;

/** Where the two arrows point, for the moment the lab is paused at. Directions are as the viewer sees them. */
export function describeArrows(params: ParticleParams, state: ParticleState, view: ViewAxes): string {
  const going = `It is moving ${directionWords(state.velocity, view)}, ${aimWords(params.aim)}.`;
  return params.aim === 0
    ? `${going} There is no push.`
    : `${going} The push points ${directionWords(pushOn(params, state), view)}.`;
}
