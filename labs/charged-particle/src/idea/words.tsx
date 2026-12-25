import { EARTH_FIELD } from '@nablara/sim/charged-particle';
import { AIM } from '../aim.ts';
import type { PartWords } from '../Part.tsx';
import { describe, describeArrows, type IdeaModel } from './model.ts';
import { IdeaScene, VIEWS } from './scene.ts';

const SIMPLIFIED: readonly string[] = [
  'This magnet is perfectly even: the same strength everywhere in the box. A real one never is.',
  'The two rings only show where the magnet is. Two real rings this far apart would be about four times weaker in the middle than at each ring.',
  'There is one particle in an empty box. It has the charge and the mass of a proton, and “Negative” changes only its charge.',
  'Time is slowed down 30,000 times.',
  'Arrow lengths are in proportion. A push arrow twice as long means twice the push.',
  '“Earth’s” is the strength of Earth’s own magnet on the ground at the equator.',
];

function Rule() {
  return (
    <>
      <p>
        The push equals charge × speed × magnet strength, for a particle that moves straight across the lines. It gets
        weaker as the aim turns toward the lines, and along them it is zero.
      </p>
      <p>The push is always at right angles to both the motion and the lines.</p>
      <p className="eq">
        <i>F</i> = <i>q</i> <b>v</b> × <b>B</b>
      </p>
    </>
  );
}

export const IDEA: PartWords<IdeaModel> = {
  ground: 'bench',
  title: 'Magnets push sideways',
  intro: 'The thin lines show which way the magnet points. Change one thing and see where the particle goes.',
  sliders: [
    AIM,
    {
      key: 'field',
      label: 'Magnet strength',
      min: 5e-4,
      max: 2e-3,
      step: 1e-4,
      ends: ['Weaker', 'Stronger'],
      show: (field) => `${Math.round(field / EARTH_FIELD)} × Earth’s`,
    },
    {
      key: 'speed',
      label: 'Speed',
      min: 5e3,
      max: 1.5e4,
      step: 500,
      ends: ['Slower', 'Faster'],
      show: (speed) => `${speed / 1000} km per second`,
    },
  ],
  charge: true,
  unseen:
    'Aim the particle along the lines and it flies straight. Aim it across them and it goes round in a circle. Anything in between makes a spiral.',
  simplified: SIMPLIFIED,
  Rule,
  views: VIEWS,
  Scene: IdeaScene,
  say: (model, view) => (view ? describeArrows(model, view) : describe(model.getStatus())),
};
