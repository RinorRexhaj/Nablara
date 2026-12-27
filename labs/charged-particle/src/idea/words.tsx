import type { ParticleParams } from '@nablara/sim/charged-particle';
import { EARTH_FIELD } from '@nablara/sim/charged-particle';
import { AIM } from '../aim.ts';
import { LineKey } from '../Key.tsx';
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

export const IDEA: PartWords<ParticleParams, IdeaModel> = {
  ground: 'bench',
  title: 'Magnets push sideways',
  intro:
    'This is a tiny charged particle, like those from space. The two rings show where the magnet is. Change one thing and see where it goes.',
  sliders: [
    AIM,
    {
      key: 'field',
      label: 'Magnet strength',
      min: 16,
      max: 64,
      step: 1,
      ends: ['Weaker', 'Stronger'],
      unit: '× Earth’s',
      size: EARTH_FIELD,
    },
    {
      key: 'speed',
      label: 'Speed',
      min: 5,
      max: 15,
      step: 0.1,
      ends: ['Slower', 'Faster'],
      unit: 'km per second',
      size: 1000,
    },
  ],
  charge: true,
  launch: 'Launch',
  pace: ({ slowdown }) => `Slowed ${slowdown.toLocaleString('en')} times`,
  unseen:
    'Aim the particle along the lines and it flies straight. Aim it across them and it goes round in a circle. Anything in between makes a spiral.',
  simplified: SIMPLIFIED,
  Rule,
  views: VIEWS,
  Scene: IdeaScene,
  say: (model, view) => (view ? describeArrows(model, view) : describe(model.getStatus())),
  key: (_, before) => <LineKey before={before} light={false} />,
  keyName: 'What the lines mean',
};
