import { lab, part } from '@nablara/lab/define';
import { BOHR, CloudSolver, energy, LampSolver, meanDistance, shapeOf } from '@nablara/sim/atoms';

const picometres = (v: number) => `${Math.round(v * BOHR * 1e12)} pm`;
/** Falls that end at the second level: from the third, the fourth and the fifth. */
const [RED, GREEN, VIOLET] = [2, 4, 7] as const;

export default lab({
  id: 'orbital',
  name: 'Atoms',
  question: 'What does an atom really look like?',
  card: ['Look for the electron again and again', 'make hydrogen glow'],
  idea: part({
    title: 'An electron is not a little planet',
    intro: 'A hydrogen atom has one electron. Look where it is, thousands of times: each look gives one dot.',
    solver: () => new CloudSolver(),
    start: { level: 1, shape: 0, slice: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'level',
        label: 'Energy level',
        options: [
          { value: 1, text: 'Lowest' },
          { value: 2, text: 'Second' },
          { value: 3, text: 'Third' },
        ],
      },
      {
        kind: 'choice',
        key: 'shape',
        label: 'Shape of the cloud',
        options: [
          { value: 0, text: 'Ball' },
          { value: 1, text: 'Two halves' },
          { value: 2, text: 'Cloverleaf' },
        ],
      },
      {
        kind: 'choice',
        key: 'slice',
        label: 'Look at',
        options: [
          { value: 0, text: 'All of it' },
          { value: 1, text: 'A thin slice' },
        ],
      },
    ],
    pace: 1,
    timeLabel: '480 looks a second',
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Find a cloud that comes in two halves',
        praise:
          'The electron is in one half or the other, but never in the plane between them. And yet it is only one.',
        reached: (s, p) => shapeOf(p) === 1 && s.found > 400,
        by: [{ level: 2, shape: 1 }],
      },
      {
        text: 'Make the atom nine times as large as it is at the lowest level',
        praise: 'Three times three. Atoms with this much energy are huge, and they never keep it for long.',
        reached: (s, p) => p.level === 3 && shapeOf(p) === 0 && s.found > 400,
        by: [{ level: 3, shape: 0 }],
      },
    ],
    say: (s, p) => {
      if (p.shape > shapeOf(p))
        return p.level === 1
          ? 'At the lowest level there is only the ball. Other shapes need more energy.'
          : 'The cloverleaf needs the third level. Here you see two halves.';
      if (s.found < 900)
        return 'Each dot is one look: that is where the electron was. Nobody can tell where it will be next.';
      if (shapeOf(p) === 1) return 'You find it above or below, but never right between the halves.';
      if (shapeOf(p) === 2) return 'Four leaves, with two planes between them where the electron is never found.';
      if (p.level === 1)
        return 'The dots pile up to a cloud. It is thickest near the nucleus, and it has no sharp edge.';
      return p.slice
        ? 'Between the shells there are gaps. The electron is never found there.'
        : 'This ball hides smaller ones inside. Look at a thin slice to see them.';
    },
    readouts: [
      { label: 'Looks so far', value: (s) => Math.floor(s.found).toLocaleString('en-US') },
      { label: 'Mean distance from the nucleus', value: (_, p) => picometres(meanDistance(p)) },
    ],
    key: [
      { mark: 'dot', color: 'minus', text: 'The electron was here' },
      { mark: 'dot', color: 'plus', text: 'Nucleus' },
      { mark: 'line', color: 'shade', text: 'Size at the lowest level' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.35, 1.5], fit: [2.6, 2] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.6, 2], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A nucleus with a cloud of dots around it. Each dot is a place where the electron was found. At the lowest level the cloud is a ball. At higher levels it is larger, and it can come in two halves or in four leaves.',
    simplified: [
      'You can’t look thousands of times at one atom: a look disturbs it. Think of thousands of equal atoms, each looked at once.',
      'The nucleus is drawn far too large. At this size it would be thinner than a hair.',
    ],
    rule: ['Quantum mechanics only tells how likely each place is.', '= *how likely* = |ψ|²', '= *size* ~ *level*²'],
    picture: { seconds: 7.5, set: { level: 3, shape: 2 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Hydrogen in a lamp',
    intro: 'Electrons shoot through a tube with hydrogen. Hit its atoms harder and harder, and watch the light.',
    place: 'A glowing hydrogen lamp',
    solver: () => new LampSolver(),
    start: { hit: 9 },
    controls: [
      {
        kind: 'slider',
        key: 'hit',
        label: 'Energy of the electrons that hit',
        min: 9,
        max: 13.2,
        step: 0.1,
        ends: ['Soft hits', 'Hard hits'],
        unit: 'eV',
        live: true,
      },
    ],
    pace: 1e-8,
    timeLabel: 'Slowed 100 million times',
    stepTime: 2e-9,
    again: 'Start over',
    goals: [
      {
        text: 'Make the lamp glow red',
        praise:
          'Atoms fell from the third level to the second. Each fall sends one packet of light, always of the same red.',
        reached: (s) => (s.count[RED] ?? 0) >= 4,
        by: [{ hit: 12.3 }],
      },
      {
        text: 'Get a violet line as well',
        praise: 'Every kind of atom has its own set of lines. That is how we know what the stars are made of.',
        reached: (s) => (s.count[VIOLET] ?? 0) >= 1,
        by: [{ hit: 13.2 }],
      },
    ],
    say: (_, p) => {
      if (p.hit < energy(2))
        return 'The electrons bounce off. An atom takes exactly the right amount of energy, or nothing at all.';
      if (p.hit < energy(3))
        return 'Now atoms jump to the second level. They do shine, but in ultraviolet, which no eye can see.';
      if (p.hit < energy(4))
        return 'Some atoms reach the third level. When they fall back to the second, they send red light.';
      if (p.hit < energy(5))
        return 'From the fourth level, a new colour comes in: blue-green. A longer fall gives bluer light.';
      return 'The longer the fall, the bluer the light: red, blue-green and violet.';
    },
    readouts: [
      {
        label: 'Lines that you can see',
        value: (s) => `${[RED, GREEN, VIOLET].filter((k) => (s.count[k] ?? 0) > 0).length}`,
      },
      {
        label: 'Level that hits can reach',
        value: (_, p) => `${[5, 4, 3, 2].find((n) => energy(n) <= p.hit) ?? 'only the lowest'}`,
      },
    ],
    key: [
      { mark: 'dot', color: 'ink', text: 'Atoms on their levels' },
      { mark: 'line', color: '#ff3a2f', text: 'Light you can see' },
      { mark: 'dash', color: 'soft', text: 'Light you can’t see' },
    ],
    views: [
      { name: '3D', from: [0.2, 0.18, 1.6], fit: [3.9, 2.35] },
      { name: 'From the front', from: [0, 0, 1], fit: [3.9, 2.3], flat: true },
    ],
    unseen:
      'A lamp with hydrogen, a ladder with the energy levels of its atoms, and a screen where the light is split into colours. When the hits are hard enough, atoms jump up the ladder. They fall back and send red, blue-green and violet light.',
    simplified: [
      'The levels above the fifth are left out. Their lines lie close together in the violet.',
      'In a real tube, the electrons also split hydrogen molecules, and those glow a little in other colours.',
      'The atoms in the tube are far too many to draw. 120 of them stand for all.',
    ],
    rule: [
      'The energy that an atom loses goes into one packet of light.',
      '= *energy of the light* = *upper level* − *lower level*',
      '= *level* = −13.6 eV / *number*²',
    ],
    picture: { seconds: 14, set: { hit: 13.2 } },
    scene: () => import('./world.ts'),
  }),
});
