import { CITIES_ARE, EARTH_IS } from '@nablara/scene/earth/pictures';
import type { ParticleParams } from '@nablara/sim/charged-particle';
import { AIM } from '../aim.ts';
import { LineKey } from '../Key.tsx';
import type { PartWords } from '../Part.tsx';
import { describe, describeArrows, type WorldModel } from './model.ts';
import { VIEWS, WorldScene } from './scene.ts';

const SIMPLIFIED: readonly string[] = [
  'Distances are to scale. Time is slowed down 8 times, and only 2 times for the particles that follow yours. The particle is drawn far bigger than it is, and the lights about twice as tall.',
  'Every piece of light is where a computed particle hit the air. Its folds and rays are only drawn, to look like the real ones.',
  'This proton flies at nearly a fifth of the speed of light, so that its spiral is wide enough to see. Most northern lights come from electrons. They are far lighter, so they wind much tighter around the lines, and they get an extra push on the way down.',
  'Those electrons follow lines that reach farther out, so the real lights are closer to the poles. The ring here passes near Copenhagen and Montreal. On a calm night the real one is farther north, near places like Tromsø in Norway.',
  'The magnet is over 40 times as strong where the particle meets the air as where it starts. An arrow in proportion would leave the picture, so the push arrow grows more slowly than the push.',
  'Near a pole the particle turns too fast for anyone to follow, so the arrows are left out there until you pause.',
  'The sky glows on the day side too, but there the real lights are far too faint to see.',
  'The map leans a little, because the poles of Earth’s magnet are not quite at the map’s poles. The real magnet is also squashed by the wind of particles from the Sun.',
  `${EARTH_IS} ${CITIES_ARE}`,
];

function Rule() {
  return (
    <>
      <p>It is the same rule as before. Only the shape of the magnet’s lines has changed.</p>
      <p>
        Near a pole the lines crowd together, so part of the push points back toward the equator. That turns most
        particles around. Only those that fly almost along the lines get through.
      </p>
      <p className="eq">
        <i>F</i> = <i>q</i> <b>v</b> × <b>B</b>
      </p>
    </>
  );
}

export const WORLD: PartWords<ParticleParams, WorldModel> = {
  ground: 'world',
  title: 'Now the magnet is Earth',
  intro: 'The particle starts high above the equator. Aim it so that it reaches the air.',
  sliders: [AIM],
  charge: false,
  launch: 'Launch',
  pace: ({ slowdown }) => `Slowed ${slowdown.toLocaleString('en')} times`,
  unseen:
    'Aim across the lines and the particle bounces between north and south. Aim along them and it reaches the air near a pole, and the air glows.',
  simplified: SIMPLIFIED,
  Rule,
  views: VIEWS,
  Scene: WorldScene,
  say: (model, view) => {
    const status = model.getStatus();
    return view && !status.landed ? describeArrows(model, view) : describe(status);
  },
  key: (model, before) => <LineKey before={before} light={model.getStatus().landed} />,
  keyName: 'What the lines mean',
};
