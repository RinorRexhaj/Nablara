import { directionWords, type ViewAxes } from '@nablara/controls/directions';
import {
  CHARGE_TO_MASS,
  EARTH_RADIUS,
  fieldAt,
  type ParticleParams,
  START_RADIUS,
} from '@nablara/sim/charged-particle';
import { type Goal, PartModel, type Status } from '../part-model.ts';
import { EARTH_SLOWDOWN, EARTH_SPEED, Swarm } from '../swarm.ts';

export interface WorldStatus extends Status {
  /** How often the magnet has turned the particle back: first in the north, then in the south, and so on. */
  turns: number;
  /** The particle has reached the air. */
  landed: boolean;
}

/** The push at the start when it is aimed straight across the lines, m/s². Arrow lengths are measured against it. */
export const FULL_PUSH =
  CHARGE_TO_MASS * EARTH_SPEED * Math.hypot(...fieldAt('earth', 0, START_RADIUS * EARTH_RADIUS, 0, 0, [0, 0, 0]));
const BARELY = FULL_PUSH / 50;
const START: ParticleParams = { field: 0, speed: EARTH_SPEED, aim: 90, sign: 1 };
/** Aimed wider than this, it stays so close to the equator that nobody could see it swing north and south. */
const CIRCLES_ABOVE = 86;
/** After a landing, this many more particles come from every side. */
const OTHERS = 56;
const SEED = 9;
/** They come in this many times faster than the learner's own particle, which has to be slow enough to follow. */
const OTHERS_FASTER = 4;
/** The first of them set off this many seconds after the landing, and the last this many. */
const [FIRST_AFTER, LAST_AFTER] = [0.2, 2.8];
/** Seconds after the last landing until the picture stands still. By then the light is up and the paths are gone. */
const REST = 1.5;
/** States of the others in one press of Step: as long to watch as one press is for the learner's own particle. */
const OTHERS_STEP = 5 * OTHERS_FASTER;

const GOALS: readonly Goal<WorldStatus>[] = [
  {
    id: 'trap',
    text: 'Trap it between north and south',
    praise: 'Trapped. It can bounce between north and south like this for a very long time.',
    reached: ({ turns }) => turns >= 2,
  },
  {
    id: 'glow',
    text: 'Make the sky glow',
    praise: 'You made the northern lights. More follow from every side, and the lines bring them down near the poles.',
    reached: ({ landed }) => landed,
  },
];

/** Part 2 of the lab, "In the real world": the same particle, high above the equator, with Earth as the magnet. */
export class WorldModel extends PartModel<WorldStatus> {
  /** Once the learner's particle has reached the air: more of them, aimed no wider, so they reach it too. */
  others: Swarm | null = null;

  constructor({ paused = false } = {}) {
    super(
      // One press of Step is about a sixth of a turn at the start.
      { place: 'earth', start: START, slowdown: EARTH_SLOWDOWN, stepTicks: 300, goals: GOALS },
      { params: START, paused, ended: false, launches: 1, praise: null, done: new Set(), turns: 0, landed: false },
      paused,
    );
  }

  /** Seconds watched since the launch, up to the latest state. */
  get watched(): number {
    return this.time * EARTH_SLOWDOWN + (this.others?.time ?? 0) / OTHERS_FASTER;
  }

  override get slowdown(): number {
    return this.others ? EARTH_SLOWDOWN / OTHERS_FASTER : EARTH_SLOWDOWN;
  }

  /** Metres above the ground. */
  get height(): number {
    return Math.hypot(...this.state.position) - EARTH_RADIUS;
  }

  /** Seconds of watching that one turn around the magnet's lines takes here. Near the poles it is far shorter. */
  get turnTime(): number {
    return ((2 * Math.PI) / (CHARGE_TO_MASS * Math.hypot(...this.field))) * EARTH_SLOWDOWN;
  }

  override advance(frameSeconds: number): number {
    if (!this.others) return super.advance(frameSeconds);
    if (this.running) this.others.advance(frameSeconds);
    this.check();
    return 1;
  }

  protected override step(): void {
    if (!this.others) super.step();
    else for (let i = 0; i < OTHERS_STEP; i++) this.others.step();
  }

  protected override fresh(status: WorldStatus): WorldStatus {
    this.others = null;
    return { ...super.fresh(status), turns: 0, landed: false };
  }

  protected notice(): Partial<WorldStatus> | null {
    const { params, turns, landed } = this.status;
    if (landed)
      return this.others && this.others.quietFor > REST * OTHERS_FASTER ? { ended: true, praise: null } : null;
    if (this.state.status === 'air') {
      this.others = moreLikeIt(params.aim);
      return { landed: true, praise: null };
    }
    // It has turned back when it moves against the way it was heading, in the half of the sky it was heading for.
    const heading = turns % 2 ? -1 : 1;
    const { position, velocity } = this.state;
    const [x, y, z] = this.field;
    const along = velocity[0] * x + velocity[1] * y + velocity[2] * z;
    const turned = params.aim <= CIRCLES_ABOVE && position[1] * heading > 0 && along * heading < 0;
    return turned ? { turns: turns + 1 } : null;
  }

  private get field(): [number, number, number] {
    return fieldAt('earth', 0, ...this.state.position, [0, 0, 0]);
  }
}

/** One flight each, evenly spread around Earth. Half of them go south. */
function moreLikeIt(aim: number): Swarm {
  const sent = new Set<number>();
  const swarm = new Swarm(OTHERS, SEED, (index, random) => {
    const wait = FIRST_AFTER + (LAST_AFTER - FIRST_AFTER) * random();
    const again = sent.has(index);
    sent.add(index);
    const off = aim * random();
    return {
      aim: index % 2 ? 180 - off : off,
      turn: ((index + 0.5) / OTHERS) * 2 * Math.PI,
      wait: again ? Number.POSITIVE_INFINITY : wait * OTHERS_FASTER,
      life: 12,
    };
  });
  swarm.rate = OTHERS_FASTER;
  return swarm;
}

/** What is going on, in everyday words. */
export function describe({ params: { aim }, turns, landed, ended, done }: WorldStatus): string {
  if (ended) return 'That is why the northern lights appear near the poles, and almost nowhere else.';
  if (landed)
    return 'It hit the air, and the air glows. More follow, and the lines bring them all down near the poles.';
  if (aim > CIRCLES_ABOVE)
    return 'It circles high above the equator and slowly drifts around Earth. It never gets near a pole.';
  if (turns > 0) {
    const why = 'It turned back. The lines crowd together near the poles and push it away.';
    if (!done.has('trap')) return `${why} Watch where it goes next.`;
    return done.has('glow') ? why : `${why} Aim more along the lines.`;
  }
  return aim === 0
    ? 'It flies along one of Earth’s lines, heading north.'
    : 'It spirals along one of Earth’s lines, heading north.';
}

/** Where the particle is and where both arrows point, for the moment the lab is paused at. */
export function describeArrows(model: WorldModel, view: ViewAxes): string {
  const { push, state, height } = model;
  const km = (Math.round(height / 1e5) * 100).toLocaleString('en');
  const where = `It is ${km} km high, moving ${directionWords(state.velocity, view)}.`;
  return Math.hypot(...push) < BARELY
    ? `${where} There is almost no push.`
    : `${where} The push points ${directionWords(push, view)}.`;
}
