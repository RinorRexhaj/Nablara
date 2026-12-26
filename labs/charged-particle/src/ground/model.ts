import { FLOOR, type Glow, glowAt } from '@nablara/sim/aurora';
import type { Goal, Status } from '../part-model.ts';

export interface GroundParams {
  /** How fast the electrons are on average, m/s. */
  speed: number;
}

/** What stands out in the sky. */
export type Kind = 'red' | 'green' | 'purple';

export interface GroundStatus extends Status<GroundParams> {
  kind: Kind;
}

const LIGHT_SPEED = 299_792_458;
/** One percent of the speed of light, which is what the learner sets. */
export const PERCENT = LIGHT_SPEED / 100;
const START: GroundParams = { speed: 13 * PERCENT };
/** Seconds in one press of Step: long enough to see the folds move. */
const STEP = 3;
/** A longer frame drops time, as in the runner. */
const LONGEST_FRAME = 0.1;
/** Nitrogen shines in many lines, blue and deep red, and the physics gives one of them. This is what all of them count for. */
export const NITROGEN = 1.1;

const GOALS: readonly Goal<GroundStatus>[] = [
  {
    id: 'red',
    text: 'Turn the sky red',
    praise: 'Red. Slow electrons stop high up, where the air is so thin that oxygen has time to shine red.',
    reached: ({ kind }) => kind === 'red',
  },
  {
    id: 'purple',
    text: 'Make the lower edge purple',
    praise:
      'Purple. Down there oxygen is bumped before it can shine, and what is left is the purple of nitrogen, which shines at once.',
    reached: ({ kind }) => kind === 'purple',
  },
];

/** Light in one kilometre that is hardly seen any more, in the units of the physics. Looked up in the picture. */
const FAINT = 3e-4;

/** Where the light is, in km above the ground. */
export interface Heights {
  /** The lowest light one can see. */
  edge: number;
  /** Where each colour is brightest. */
  green: number;
  red: number;
  /** Whether there is enough red to see. Faster electrons leave less and less of it. */
  redShows: boolean;
}

/** Reads from the physics what stands out, and how high it is. */
export function lookAt({ nitrogen, green, red }: Glow): Heights & { kind: Kind } {
  const most = (light: Float64Array) => FLOOR + light.indexOf(Math.max(...light));
  const atOnce = green.map((light, i) => light + NITROGEN * (nitrogen[i] as number));
  const seen = 0.15 * Math.max(...atOnce);
  const low = atOnce.findIndex((light) => light > seen);
  const all = (light: Float64Array) => light.reduce((sum, one) => sum + one, 0);
  const atEdge = (light: Float64Array) => all(light.slice(low, low + 5));
  let kind: Kind = 'green';
  if (all(red) > all(green)) kind = 'red';
  else if (NITROGEN * atEdge(nitrogen) > atEdge(green)) kind = 'purple';
  return { kind, edge: FLOOR + low, green: most(green), red: most(red), redShows: Math.max(...red) > FAINT };
}

/**
 * The lights as seen from the ground, with no DOM and no three.js. The learner chooses how fast the electrons are, and the
 * physics says how the air glows. Time only moves the folds, which are drawn.
 */
export class GroundModel {
  readonly rules = { start: START, goals: GOALS };
  /** Seconds since the start. */
  time = 0;
  glow: Glow;
  heights: Heights;
  private status: GroundStatus;
  private readonly listeners = new Set<() => void>();

  constructor({ paused = false } = {}) {
    this.glow = glowAt(START.speed);
    const { kind, ...heights } = lookAt(this.glow);
    this.heights = heights;
    this.status = { params: START, paused, ended: false, launches: 1, praise: null, done: new Set(), kind };
  }

  readonly getStatus = (): GroundStatus => this.status;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Moves on by one frame. */
  advance(frameSeconds: number): void {
    if (!this.status.paused) this.time += Math.min(frameSeconds, LONGEST_FRAME);
  }

  /** The sky follows the slider at once: it takes a few milliseconds to work out. */
  change(params: Partial<GroundParams>): void {
    this.glow = glowAt({ ...this.status.params, ...params }.speed);
    const { kind, ...heights } = lookAt(this.glow);
    this.heights = heights;
    const status = { ...this.status, params: { ...this.status.params, ...params }, kind };
    const goal = GOALS.find(({ id, reached }) => !status.done.has(id) && reached(status, this.time));
    if (goal) this.update({ ...status, praise: goal.praise, done: new Set([...status.done, goal.id]) });
    else this.update({ ...status, praise: kind === this.status.kind ? status.praise : null });
  }

  /** Nothing waits here. */
  letGo(): void {}

  /** The folds start again from where they were at first. */
  launch(): void {
    this.time = 0;
    this.update({ ...this.status, paused: false, launches: this.status.launches + 1 });
  }

  playOrPause(): void {
    this.update({ ...this.status, paused: !this.status.paused });
  }

  /** Pauses, then moves on by a visible amount. */
  stepForward(): void {
    this.time += STEP;
    this.update({ ...this.status, paused: true });
  }

  private update(status: GroundStatus): void {
    this.status = status;
    for (const listener of this.listeners) listener();
  }
}

/** To the nearest 5 km: nobody could see more, and the words would change at every notch. */
const about = (km: number) => `about ${Math.round(km / 5) * 5} km`;

/** What there is to see, in everyday words. */
export function describe({ heights: { edge, green, red }, getStatus }: GroundModel): string {
  const { kind } = getStatus();
  if (kind === 'red') return `Most of this light is red. It comes from oxygen, ${about(red)} up.`;
  if (kind === 'purple')
    return `Fast electrons get down to ${about(edge)}. The purple edge there is nitrogen, and the green above it is oxygen.`;
  return `Most of this light is green. It comes from oxygen, ${about(green)} up.`;
}
