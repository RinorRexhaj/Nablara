import { lab, part } from '@nablara/lab/define';
import { inertia, type SpinBody, SpinSolver } from '@nablara/sim/spin';

const TURN = 2 * Math.PI;
const turns = (spin: number) => `${(spin / TURN).toFixed(1)} turns a second`;
/** Where the weights are on the rod, m. */
export const WEIGHTS = { near: 0.13, far: 0.5 };

/** What turns: the rod with its two weights, and the skater with arms and one leg. */
const ROD: SpinBody = {
  core: 0.05,
  near: [WEIGHTS.near, WEIGHTS.near],
  far: [WEIGHTS.far, WEIGHTS.far],
  time: 1,
};
const SKATER: SpinBody = { core: 0.9, near: [0, 0.18], far: [0.15, 0.85], time: 0.6 };

export default lab({
  id: 'skater',
  name: 'Skater’s spin',
  question: 'Why do skaters spin faster when they pull their arms in?',
  card: ['Slide two weights along a spinning rod', 'spin on the ice with your arms'],
  idea: part({
    title: 'Closer in, faster round',
    intro: 'Two weights turn on a rod. Slide them in and out while they turn.',
    solver: () => new SpinSolver(ROD),
    start: { reach: 1, mass: 2, spin: 0.5 * TURN },
    controls: [
      {
        kind: 'slider',
        key: 'reach',
        label: 'Weights',
        min: 0,
        max: 100,
        step: 5,
        ends: ['Close in', 'Far out'],
        unit: '% out',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'mass',
        label: 'Mass of each weight',
        min: 0.5,
        max: 5,
        step: 0.5,
        ends: ['Lighter', 'Heavier'],
        unit: 'kg',
      },
    ],
    pace: 0.5,
    again: 'Spin',
    goals: [
      {
        text: 'Get it to turn five times as fast as at the start',
        praise: 'Nobody pushed it round. You only pulled the weights in, and that pull did the work.',
        reached: (s) => s.spin > 5 * 0.5 * TURN,
        by: [{ reach: 0 }, 8],
      },
      {
        text: 'Then slow it down to where it began, without a brake',
        praise: 'It turns as at the start. Something was kept the whole time: its spin.',
        reached: (s) => s.most > 3 * 0.5 * TURN && s.spin < 1.06 * 0.5 * TURN,
        by: [{ reach: 0 }, 6, { reach: 1 }, 8],
      },
    ],
    say: (s, p) => {
      if (Math.abs(p.reach - s.reach) > 0.01)
        return p.reach < s.reach
          ? 'The weights move in, and it turns faster and faster.'
          : 'The weights move out, and it slows down.';
      if (s.reach < 0.25)
        return 'The weights have a short way round now, so the same spin takes them round more often.';
      return 'The weights have a long way round, so it turns slowly.';
    },
    readouts: [{ label: 'It turns', value: (s) => turns(s.spin) }],
    formula: {
      line: '{spin} = {heavy} · 2π · {turns}',
      terms: {
        spin: { word: 'spin', sign: 'L', value: (s, p) => inertia(ROD, p.mass, s.reach) * s.spin, unit: 'kg·m²/s' },
        heavy: { word: 'how hard to turn', sign: 'I', value: (s, p) => inertia(ROD, p.mass, s.reach), unit: 'kg·m²' },
        turns: { word: 'turns a second', sign: 'f', value: (s) => s.spin / TURN },
      },
    },
    key: [{ mark: 'going', color: 'going', text: 'How fast the weight goes' }],
    views: [
      { name: '3D', from: [0.6, 0.9, 2.2], fit: [1.9, 1.15] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [1.9, 1.5], flat: true },
    ],
    unseen: 'A rod turns with two weights on it. When the weights slide toward the middle, it turns many times faster.',
    simplified: ['Nothing rubs. A real rod would slowly stop.', 'The weights are treated as points in their middle.'],
    rule: [
      'Everything that turns has spin. It is larger for more mass, for more speed, and for mass that is further out.',
      '= *spin* = (*m r*²) · *turns*',
      'Only a twist from outside can change it. Half as far out, a weight has to go round four times as often to keep it.',
    ],
    picture: { seconds: 3.2, set: { reach: 0.6 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A spin on the ice',
    intro: 'The skater has just started to spin, with arms and one leg wide out. Now it’s your turn.',
    place: 'A spinning skater',
    day: true,
    solver: () => new SpinSolver(SKATER),
    start: { reach: 1, mass: 5, spin: 1.2 * TURN },
    controls: [
      {
        kind: 'slider',
        key: 'reach',
        label: 'Arms and leg',
        min: 0,
        max: 100,
        step: 5,
        ends: ['Pulled in', 'Wide out'],
        unit: '% out',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'spin',
        label: 'Swing at the start',
        min: 0.5,
        max: 2,
        step: 0.1,
        ends: ['Gentle', 'Strong'],
        unit: 'turns a second',
        size: TURN,
      },
    ],
    pace: 0.4,
    again: 'Spin',
    goals: [
      {
        text: 'Spin faster than four turns a second',
        praise: 'The same spin, but now it is all close to the middle. So it goes round much more often.',
        reached: (s) => s.spin > 4 * TURN,
        by: [{ reach: 0 }, 6],
      },
      {
        text: 'Begin with a gentle swing, and still get past three turns',
        praise: 'It worked, but only just. The spin has to be there from the start. Arms can’t make any.',
        reached: (s, p) => p.spin < 1 * TURN && s.spin > 3 * TURN,
        by: [{ spin: 0.9 * TURN }, 1, { reach: 0 }, 6],
      },
    ],
    say: (s, p) => {
      if (Math.abs(p.reach - s.reach) > 0.01)
        return p.reach < s.reach
          ? 'Arms and leg come in, and the spin gets faster.'
          : 'Arms and leg open, and the spin gets slower.';
      if (s.reach < 0.25) return 'Everything is close to the middle. This is how a fast spin is held.';
      return 'With arms and leg wide out, the skater turns slowly. Opening them is also how a spin is ended.';
    },
    readouts: [{ label: 'The skater turns', value: (s) => turns(s.spin) }],
    formula: {
      line: '{spin} = {heavy} · 2π · {turns}',
      terms: {
        spin: { word: 'spin', sign: 'L', value: (s, p) => inertia(SKATER, p.mass, s.reach) * s.spin, unit: 'kg·m²/s' },
        heavy: {
          word: 'how hard to turn',
          sign: 'I',
          value: (s, p) => inertia(SKATER, p.mass, s.reach),
          unit: 'kg·m²',
        },
        turns: { word: 'turns a second', sign: 'f', value: (s) => s.spin / TURN },
      },
    },
    key: [{ mark: 'going', color: 'going', text: 'How fast a hand goes' }],
    views: [
      { name: '3D', from: [0.55, 0.2, 2.2], fit: [2.1, 1.42] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [2, 1.6], flat: true },
    ],
    middle: [0, 1.12, 0],
    // The nearest trees stand 16 m away, and the camera would look out from inside them.
    farthest: 13,
    unseen:
      'A skater spins on the ice with arms and a leg stretched out. When they pull them in, they turn almost four times as fast.',
    simplified: [
      'The body is a plain post, and each arm with half of the leg is a rod of 5 kg. A real body is close to that, but everyone is a little different.',
      'The ice doesn’t rub. In truth it slows a spin a little.',
      'It is slowed down, so that you can follow the turns.',
      'The blue of the sky follows how air really scatters sunlight. Haze, clouds and mountains are only drawn.',
    ],
    rule: [
      'Ice can’t twist a skater much, so their spin stays the same. How hard a body is to turn depends on how far out its parts are.',
      '= *spin* = *I* · *turns*',
      'Pulling the arms in takes strength: they want to fly outward. That work becomes the extra speed.',
    ],
    picture: { seconds: 2.5, set: { reach: 1 } },
    scene: async () => {
      const [{ world }, model, land] = await Promise.all([
        import('./world.ts'),
        import('@nablara/scene/figure').then(({ loadFigure }) => loadFigure()),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('winter')),
      ]);
      return { default: world(model, land) };
    },
  }),
});
