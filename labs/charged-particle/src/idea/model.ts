import { directionWords, type ViewAxes } from '@nablara/controls/directions';
import { CHARGE_TO_MASS, EARTH_FIELD, orbitRadius, type ParticleParams } from '@nablara/sim/charged-particle';
import { type Goal, PartModel, type Status } from '../part-model.ts';

export const START: ParticleParams = { field: 32 * EARTH_FIELD, speed: 1e4, aim: 65, sign: 1 };
/** The push at the starting speed and strength, aimed straight across the lines, m/s². Arrow lengths are measured against it. */
const FULL_PUSH = CHARGE_TO_MASS * START.field * START.speed;

const turns = ({ field }: ParticleParams, time: number) => (CHARGE_TO_MASS * field * time) / (2 * Math.PI);
/** From one turn of the spiral to the next, along the lines, m. */
const gap = ({ field, speed, aim }: ParticleParams) =>
  (2 * Math.PI * speed * Math.cos((aim * Math.PI) / 180)) / (CHARGE_TO_MASS * field);
/** A spiral looks tight when its turns are small and also close together. Each depends on other sliders. */
const hasSmallTurns = (params: ParticleParams) => orbitRadius(params, params.field) < 0.055;
const hasCloseTurns = (params: ParticleParams) => gap(params) < 0.1;
/** A goal counts once the learner has had time to see it happen. */
const GOALS: readonly Goal<Status>[] = [
  {
    id: 'straight',
    text: 'Make it fly dead straight',
    praise: 'Dead straight. Along the lines there is no push.',
    reached: ({ params: { aim, speed } }, time) => aim === 0 && speed * time > 0.5,
  },
  {
    id: 'circle',
    text: 'Make it circle on the spot',
    praise: 'Round and round. It never gets anywhere.',
    reached: ({ params }, time) => params.aim === 90 && turns(params, time) > 1,
  },
  {
    id: 'tight',
    text: 'Wind it into a very tight spiral',
    praise: 'Small turns, close together: a tight spiral.',
    reached: ({ params }, time) =>
      params.aim < 90 && hasSmallTurns(params) && hasCloseTurns(params) && turns(params, time) > 2,
  },
];

/** Part 1 of the lab, "The idea": one particle in an even field. */
export class IdeaModel extends PartModel {
  constructor({ paused = false } = {}) {
    super(
      // One press of Step is about a twelfth of a turn at the starting settings.
      {
        place: 'chamber',
        start: START,
        slowdown: 30_000,
        stepTicks: 20,
        goals: GOALS,
        whatNow: 'Now try a magnet the size of Earth.',
      },
      { params: START, paused, ended: false, launches: 1, praise: null, done: new Set() },
      paused,
    );
  }

  /** The particle has left the box. */
  protected notice(): Partial<Status> | null {
    return this.state.status === 'flying' ? null : { ended: true, praise: null };
  }
}

/** How hard the magnet pushes: 1 is the starting speed and strength, aimed straight across the lines. */
export const pushStrength = ({ field, speed, aim }: ParticleParams): number =>
  (CHARGE_TO_MASS * field * speed * Math.sin((aim * Math.PI) / 180)) / FULL_PUSH;

/** What is going on, in everyday words. */
export function describe({ params, ended, done }: Pick<Status, 'params' | 'ended' | 'done'>): string {
  const { aim } = params;
  if (aim === 90)
    return 'It goes round in a circle. The push is always sideways, so it turns the particle but never speeds it up.';
  if (ended)
    return aim === 0
      ? 'It flew straight out of the far end. Nothing ever pushed it sideways.'
      : 'It spiralled along the lines and out of the far end. The magnet turned it all the way.';
  if (aim === 0) return 'It flies straight. Moving along the lines, it feels no push at all.';
  const [small, close] = [hasSmallTurns(params), hasCloseTurns(params)];
  if (!done.has('tight') && close && !small)
    return 'It spirals. The turns are close together, but wide. A stronger magnet or a slower particle makes them smaller.';
  if (!done.has('tight') && small && !close && aim >= 30)
    return 'It spirals. The turns are small, but far apart. Aim more across the lines to bring them together.';
  return 'It spirals. The sideways push turns it in circles while it drifts along the lines.';
}

export const aimWords = (aim: number): string =>
  aim === 0 ? 'along the lines' : aim === 90 ? 'across the lines' : `${aim}° off the lines`;

/** Where the two arrows point, for the moment the lab is paused at. Directions are as the viewer sees them. */
export function describeArrows(model: IdeaModel, view: ViewAxes): string {
  const { aim } = model.getStatus().params;
  const going = `It is moving ${directionWords(model.state.velocity, view)}, ${aimWords(aim)}.`;
  return aim === 0 ? `${going} There is no push.` : `${going} The push points ${directionWords(model.push, view)}.`;
}
