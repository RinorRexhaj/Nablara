import { between, FLOOR, follow, type Glow, glowAt, noGlow } from '@nablara/sim/aurora';
import type { Goal, Status } from '../part-model.ts';
import { Column } from './column.ts';

export interface GroundParams {
  /** How fast the electrons are on average, m/s. */
  speed: number;
}

/** What stands out in the sky. */
export type Kind = 'red' | 'green' | 'purple';

export interface GroundStatus extends Status<GroundParams> {
  /** What the sky comes to with these electrons. */
  kind: Kind;
  /** Whether it has come to that yet. */
  there: boolean;
  /** Red from slower electrons still outshines the rest, although no more of it is made. */
  afterglow: boolean;
  /** The colours that are bright enough to have a name in the picture. */
  named: readonly Kind[];
  /** The learner looks at the air inside the lights, and not at the sky from the ground. */
  close: boolean;
}

const LIGHT_SPEED = 299_792_458;
/** One percent of the speed of light, which is what the learner sets. */
export const PERCENT = LIGHT_SPEED / 100;
const START: GroundParams = { speed: 13 * PERCENT };
/** The sky runs this many times faster than a real one, which moves so slowly that it looks still. The page says so. */
export const FASTER = 10;
/** Seconds of watching in one press of Step: long enough to see the folds move, and up close an electron. */
const STEP = { far: 3, close: 0.2 };
/** A longer frame drops time, as in the runner. */
const LONGEST_FRAME = 0.1;
/** The light is worked out this often, in seconds of watching, so that it builds up in the same way on every computer. */
const TICK = 1 / 30;
/** Seconds of watching until the rain of electrons is at its full strength at first, and until it has changed its speed. */
const [BEGINS, CHANGES] = [4, 1.2];
/** With this share of its light, a colour can be told and has a name. */
const [TOLD, NAMED] = [0.5, 0.3];
/** And its brightest place is no farther than this from where the name stands, km. Red is spread over far more of the sky. */
const NEAR = { red: 60, green: 15, edge: 15 };
/** Once it is as close as this to what it comes to, nobody can see a difference any more. */
const CLOSE = 0.02;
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

const most = (light: Float64Array): number => light.reduce((top, one) => Math.max(top, one), 0);

/** Reads from the physics what stands out, and how high it is. */
function lookAt({ nitrogen, green, red }: Glow): Heights & { mostlyRed: boolean; purpleEdge: boolean } {
  const top = (light: Float64Array) => FLOOR + light.indexOf(most(light));
  const atOnce = green.map((light, i) => light + NITROGEN * (nitrogen[i] as number));
  const seen = 0.15 * most(atOnce);
  const low = atOnce.findIndex((light) => light > seen);
  const all = (light: Float64Array) => light.reduce((sum, one) => sum + one, 0);
  const atEdge = (light: Float64Array) => all(light.slice(low, low + 5));
  return {
    edge: FLOOR + low,
    green: top(green),
    red: top(red),
    redShows: most(red) > FAINT,
    mostlyRed: all(red) > all(green),
    purpleEdge: NITROGEN * atEdge(nitrogen) > atEdge(green),
  };
}
const kindOf = ({ mostlyRed, purpleEdge }: ReturnType<typeof lookAt>): Kind => {
  if (mostlyRed) return 'red';
  return purpleEdge ? 'purple' : 'green';
};

/**
 * The lights as seen from the ground, with no DOM and no three.js. The learner chooses how fast the electrons are, and the
 * physics says how the air glows and how soon. The folds are drawn, and time moves them.
 */
export class GroundModel {
  readonly rules = { start: START, goals: GOALS };
  /** Seconds watched since the start. */
  time = 0;
  /** The light of the sky now, and a number that goes up whenever it changes. */
  readonly sky = noGlow();
  changes = 0;
  /** The air inside the lights. It goes on while nobody looks, so it is never empty when someone comes. */
  readonly column = new Column(2026, FASTER);
  /** Of the light that the sky comes to. */
  heights: Heights;
  /** What the sky comes to if the electrons stay as they are. */
  private steady: Glow;
  /** What it would come to with the electrons that rain down now, and with those before the learner's last change. */
  private readonly rain = noGlow();
  private readonly before = noGlow();
  /** Seconds since the rain began to change, and how long it takes. */
  private since = 0;
  private takes = BEGINS;
  private settled = false;
  /** How often the light has been worked out since the start. */
  private ticks = 0;
  private status: GroundStatus;
  private readonly listeners = new Set<() => void>();

  /** It begins with a dark sky. For people who turn motion off it is as bright as it gets, because they start paused. */
  constructor({ paused = false } = {}) {
    this.steady = glowAt(START.speed);
    const looks = lookAt(this.steady);
    this.heights = looks;
    if (paused) this.settle();
    const sky = { kind: kindOf(looks), ...this.seen(kindOf(looks)) };
    this.status = {
      params: START,
      paused,
      ended: false,
      launches: 1,
      praise: null,
      done: new Set(),
      close: false,
      ...sky,
    };
    if (paused) this.column.fill(0, START.speed);
  }

  readonly getStatus = (): GroundStatus => this.status;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Moves on by one frame. */
  advance(frameSeconds: number): void {
    if (!this.status.paused) this.run(Math.min(frameSeconds, LONGEST_FRAME));
  }

  /** The rain changes over to the new electrons, and the light follows it. While paused, it is there at once. */
  change(params: Partial<GroundParams>): void {
    const all = { ...this.status.params, ...params };
    this.steady = glowAt(all.speed);
    const looks = lookAt(this.steady);
    const kind = kindOf(looks);
    this.heights = looks;
    if (this.status.paused) {
      this.settle();
      this.column.fill(this.time, all.speed);
    } else {
      between(this.rain, this.rain, 0, this.before);
      Object.assign(this, { since: 0, takes: CHANGES, settled: false });
    }
    const praise = kind === this.status.kind ? this.status.praise : null;
    this.notice({ ...this.status, params: all, kind, praise });
  }

  /** The first time, the light has already come up a little while the camera was on its way down. */
  headStart(): void {
    if (this.time === 0 && !this.status.paused) this.run(1);
  }

  /** Whether the learner looks at the air inside the lights now. */
  look(close: boolean): void {
    if (close !== this.status.close) this.update({ ...this.status, close });
  }

  /** Nothing waits here. */
  letGo(): void {}

  /** The sky is dark again, and the lights come up from the beginning. */
  launch(): void {
    for (const glow of [this.sky, this.rain, this.before]) between(noGlow(), noGlow(), 0, glow);
    Object.assign(this, { time: 0, ticks: 0, since: 0, takes: BEGINS, settled: false });
    this.column.empty(0);
    this.changes++;
    this.notice({ ...this.status, paused: false, launches: this.status.launches + 1 });
  }

  playOrPause(): void {
    this.update({ ...this.status, paused: !this.status.paused });
  }

  /** Pauses, then moves on by a visible amount. */
  stepForward(): void {
    this.run(this.status.close ? STEP.close : STEP.far);
    this.update({ ...this.status, paused: true });
  }

  private run(seconds: number): void {
    this.time += seconds;
    this.column.run(this.time, this.status.params.speed);
    const { changes } = this;
    for (; this.ticks < Math.floor(this.time / TICK + 1e-6); this.ticks++) if (!this.settled) this.tick();
    if (this.changes !== changes) this.notice(this.status);
  }

  private tick(): void {
    this.since += TICK;
    const part = Math.min(1, this.since / this.takes);
    between(this.before, this.steady, part * part * (3 - 2 * part), this.rain);
    follow(this.sky, this.rain, TICK * FASTER);
    this.changes++;
    const { sky, steady } = this;
    const near = (a: Float64Array, b: Float64Array) => Math.abs(most(a) - most(b)) <= CLOSE * most(b);
    if (part === 1 && near(sky.red, steady.red) && near(sky.green, steady.green)) this.settle();
  }

  /** Nothing is on its way any more. */
  private settle(): void {
    for (const glow of [this.sky, this.rain]) between(this.steady, this.steady, 0, glow);
    this.settled = true;
    this.changes++;
  }

  /** What can be told from the sky as it is now, if it is on its way to `kind`. */
  private seen(kind: Kind): Pick<GroundStatus, 'there' | 'afterglow' | 'named'> {
    const { sky, steady, heights } = this;
    const now = lookAt(sky);
    const share = (color: 'red' | 'green' | 'nitrogen') => most(sky[color]) / most(steady[color]);
    const near = (place: 'red' | 'green' | 'edge') => Math.abs(now[place] - heights[place]) <= NEAR[place];
    const named: Kind[] = [];
    if (heights.redShows && share('red') >= NAMED && near('red')) named.push('red');
    if (share('green') >= NAMED && near('green')) named.push('green');
    if (kind === 'purple' && share('nitrogen') >= NAMED && near('edge')) named.push('purple');
    // The red of a moment ago goes slowly. That doesn't keep the lower edge from being purple by now.
    const there = {
      red: () => now.mostlyRed && share('red') >= TOLD,
      green: () => !now.mostlyRed && near('green') && share('green') >= TOLD,
      purple: () => now.purpleEdge && near('edge') && share('nitrogen') >= TOLD,
    };
    return { there: there[kind](), afterglow: kind !== 'red' && now.mostlyRed, named };
  }

  /** Looks at the sky, and for goals in it. A goal counts once the sky has really come to it. */
  private notice(status: GroundStatus): void {
    const seen = this.seen(status.kind);
    const { there, afterglow, named } = seen;
    const same = there === status.there && afterglow === status.afterglow && `${named}` === `${status.named}`;
    if (status === this.status && same) return;
    const now = { ...status, ...seen };
    const goal = GOALS.find(({ id, reached }) => there && !now.done.has(id) && reached(now, this.time));
    this.update(goal ? { ...now, praise: goal.praise, done: new Set([...now.done, goal.id]) } : now);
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
  const { kind, there, afterglow, close } = getStatus();
  if (close && kind === 'red')
    return 'Slow electrons stop high up. It is so empty there that an atom of oxygen has time to wait, and shines red.';
  if (close && kind === 'purple')
    return `Fast electrons get down to ${about(edge)}, into the crowd. Nitrogen shines purple there as soon as it is hit.`;
  if (close)
    return `Most of these electrons stop between 100 and 150 km up. The nitrogen that they hit hands its energy to oxygen, which shines green.`;
  if (kind === 'red' && !there)
    return 'Slow electrons stop higher up. The red there comes slowly, because that oxygen waits long before it shines.';
  if (kind === 'red') return `Most of this light is red. It comes from oxygen, ${about(red)} up.`;
  if (kind === 'purple')
    return `Fast electrons get down to ${about(edge)}. The purple edge there is nitrogen, and the green above it is oxygen.`;
  if (afterglow)
    return 'These electrons get deeper and make green. The red from before fades slowly, because that oxygen waits long before it shines.';
  return `Most of this light is green. It comes from oxygen, ${about(green)} up.`;
}
