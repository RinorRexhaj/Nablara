import { AirKey, GasKey } from '../Key.tsx';
import type { PartWords } from '../Part.tsx';
import { FEWER, SLOWER } from './column.ts';
import { describe, FASTER, type GroundModel, type GroundParams, PERCENT } from './model.ts';
import { GroundScene, VIEWS } from './scene.ts';

const SIMPLIFIED: readonly string[] = [
  'These are electrons, not the heavy proton that you aimed. Real lights have electrons of many speeds at the same time. The slider sets the speed of a typical one.',
  'The colours and their heights come from the physics: how deep the electrons get, which gas they hit, and how long an atom waits before it shines. Where the curtain hangs, its folds and its rays are only drawn.',
  'It waves like a flag, but there is no wind. The air stays where it is, and the place where the electrons come down moves. Real folds move by up to 5 km in a second.',
  'The whole sky runs ten times faster than a real one. At real speed the folds are so far away that they hardly seem to move, and red light takes minutes to build up. How fast the electrons begin to rain down and change is made up.',
  'The colours are stronger than your eyes would see them, more like a photo. Dim light is drawn brighter than it is.',
  'Electrons that are knocked aside are left out, so the lights are a few kilometres too low.',
  'The lake and the hills are made up. The lights hang 400 km away, and they can be seen from even farther.',
];

/** The same for the view up close. */
const UP_CLOSE: readonly string[] = [
  'These are electrons, not the heavy proton that you aimed. They have many speeds at the same time, and the slider sets the speed of a typical one.',
  'How deep an electron gets, what it hits, how long the atom waits and what colour it shines come from the physics. So does the number of flashes. Only the atoms that no electron hits are there for show.',
  `Electrons are shown ${SLOWER} times slower than they are, because a real one is through in a few thousandths of a second. The waits of the atoms are ${FASTER} times shorter than in a real sky.`,
  'The atoms are drawn trillions of times too big, and far too few of them. Real air low down is a million times denser than high up. The heights are drawn closer together towards the top.',
  `An electron hits many more atoms than it seems. Most of them give off light that we can’t see, or none. Of the oxygen that is bumped before it can shine red, one in ${FEWER} is drawn.`,
  'A real electron winds around its line in turns a few metres wide, which is too small to draw. Electrons that are knocked aside are left out, and so is the oxygen that flies in pairs.',
];

function Rule() {
  return (
    <>
      <p>
        An electron loses speed with every atom it hits. The air gets denser on the way down, so slow electrons stop
        high up, and only fast ones get deep.
      </p>
      <p>
        An atom of oxygen waits before it shines: just under a second for green, over a minute for red. If something
        bumps it first, there is no light. So red needs the thinnest air, and close to the lower edge there isn’t even
        green. Nitrogen shines at once.
      </p>
      <p className="eq">
        share that shines = 1 ÷ (1 + <i>wait</i> × <i>bumps per second</i>)
      </p>
    </>
  );
}

export const GROUND: PartWords<GroundParams, GroundModel> = {
  ground: 'world',
  title: 'The same light, from the ground',
  intro:
    'Particles from the Sun, sped up by Earth’s magnet, rain down and make the air glow. Change how fast they are and watch the colours.',
  sliders: [
    {
      key: 'speed',
      label: 'Electron speed',
      min: 3,
      max: 33,
      step: 1,
      ends: ['Slow', 'Fast'],
      unit: '% of light’s',
      size: PERCENT,
      say: (percent) => `${percent}% of the speed of light`,
    },
  ],
  charge: false,
  launch: 'Start',
  pace: (model) =>
    model.getStatus().close
      ? `Electrons slowed ${SLOWER} times, atoms speeded up ${FASTER} times`
      : `Speeded up ${FASTER} times`,
  unseen:
    'Slow electrons stop high up, where oxygen glows red. Faster ones get deeper, where it glows green. The fastest get so deep that the lower edge turns purple, which is nitrogen.',
  simplified: SIMPLIFIED,
  Rule,
  views: VIEWS,
  Scene: GroundScene,
  say: (model) => describe(model),
  key: (model) => (model.getStatus().close ? <AirKey /> : <GasKey />),
  keyName: 'What the colours mean',
  instead: (model) =>
    model.getStatus().close
      ? {
          title: 'Inside the lights',
          intro:
            'Electrons race down along the magnet’s lines and hit the gas in the air. Change how fast they are, and watch how deep they get and what lights up.',
          simplified: UP_CLOSE,
          unseen:
            'Electrons come down along the magnet’s lines and hit atoms on their way. Slow ones stop high up, where oxygen waits and then shines red. Faster ones get into denser air, where it shines green. The fastest reach the crowd below, where nitrogen flashes purple.',
        }
      : null,
};
