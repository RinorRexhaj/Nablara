import { lab, part } from '@nablara/lab/define';
import { ElectronSolver, MOST, SlitSolver, TINY, waveOfElectron } from '@nablara/sim/slits';

export default lab({
  id: 'doubleslit',
  name: 'Double slit',
  question: 'How can one particle go through two holes?',
  card: ['Send light through two slits', 'do it with single electrons'],
  idea: part({
    title: 'Light plus light can make dark',
    intro:
      'Light is a wave. It runs through a narrow slit and spreads out on the other side. Open the second slit, too.',
    solver: () => new SlitSolver(),
    start: { open: 1, apart: 50e-6, wave: 540e-9 },
    controls: [
      {
        kind: 'choice',
        key: 'open',
        label: 'Open slits',
        options: [
          { value: 1, text: 'One' },
          { value: 2, text: 'Both' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'apart',
        label: 'Distance of the slits',
        min: 30,
        max: 90,
        step: 10,
        ends: ['Close', 'Far apart'],
        unit: 'µm',
        size: 1e-6,
        live: true,
      },
      {
        kind: 'slider',
        key: 'wave',
        label: 'Length of the waves',
        min: 420,
        max: 680,
        step: 20,
        ends: ['Violet', 'Red'],
        unit: 'nm',
        size: 1e-9,
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'Slowed very much',
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'Make places on the screen darker by letting in more light',
        praise: 'Where a crest from one slit meets a trough from the other, they cancel. Only waves can do that.',
        reached: (_, p) => p.open === 2,
        by: [{ open: 2 }],
      },
      {
        text: 'Get stripes that are more than 2 cm apart',
        praise:
          'Longer waves and closer slits spread the stripes. This is how people first measured how long light waves are.',
        reached: (s) => s.stripes > 0.02,
        by: [{ open: 2, apart: 30e-6, wave: 680e-9 }],
      },
    ],
    say: (_, p) =>
      p.open < 2
        ? 'One slit gives one wide patch of light.'
        : 'Both waves add up. Where they swing together it is bright, and where they swing against each other it is dark.',
    readouts: [
      {
        label: 'Between two stripes',
        value: (s) => (s.stripes ? `${(s.stripes * 1000).toFixed(1)} mm` : 'no stripes'),
      },
    ],
    key: [{ mark: 'area', color: 'ink', text: 'Wall with two slits' }],
    views: [
      { name: '3D', from: [-0.5, 0.85, 1.35], fit: [3.7, 2.1] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.2, 2.1], flat: true },
    ],
    middle: [0, 0.2, 0],
    unseen:
      'Waves of light run through slits in a wall and on to a screen. With one slit open, there is one wide patch on the screen. With both open, bright and dark stripes appear.',
    simplified: [
      'The screen is one metre away. The waves and the slits are drawn thousands of times too large, and the stripes with them.',
      'The light has one single colour, and all of its waves swing together, as from a laser.',
    ],
    rule: [
      'A place is bright if the way from one slit is longer than from the other by a whole number of waves.',
      '= *between stripes* = *wavelength* · *way to the screen* / *distance of the slits*',
    ],
    picture: { seconds: 2, set: { open: 2 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'One electron at a time',
    intro: 'Electrons are particles: each hits the screen at one spot. Send them one by one, and wait for many.',
    place: 'An electron microscope',
    solver: () => new ElectronSolver(),
    start: { volts: 600, open: 2, watch: 0, rate: 20 },
    controls: [
      {
        kind: 'slider',
        key: 'rate',
        label: 'Electrons',
        min: 10,
        max: 200,
        step: 10,
        ends: ['Few', 'Many'],
        unit: 'a second',
        live: true,
      },
      {
        kind: 'choice',
        key: 'watch',
        label: 'Watch which slit each one takes',
        options: [
          { value: 0, text: 'No' },
          { value: 1, text: 'Yes' },
        ],
      },
      {
        kind: 'choice',
        key: 'open',
        label: 'Open slits',
        options: [
          { value: 1, text: 'One' },
          { value: 2, text: 'Both' },
        ],
      },
    ],
    pace: 1,
    stepTime: 0.2,
    again: 'Clean the screen',
    ended: (s) => s.count >= MOST,
    goals: [
      {
        text: 'Catch 1,000 electrons that make stripes',
        praise: 'Each came alone, so it can’t have met another. Its wave went through both slits, and met itself.',
        reached: (s, p) => s.count >= 1000 && !p.watch && p.open === 2,
        by: [{ rate: 200 }],
      },
      {
        text: 'Make the stripes vanish with both slits open',
        praise: 'As soon as you can know the slit, the stripes are gone. No trick has ever got around that.',
        reached: (s, p) => s.count >= 400 && p.watch === 1 && p.open === 2,
        by: [{ watch: 1, rate: 200 }],
      },
    ],
    say: (s, p) => {
      if (s.count < 120) return 'Each electron hits one place. Where the next one will hit, nobody can say.';
      if (p.open < 2) return 'With one slit there is one patch, and no stripes.';
      if (p.watch)
        return 'A flash of light shows the slit of each electron. Now they behave like little balls, and there are no stripes.';
      return s.count < 700
        ? 'Do you see it? They like some places, and stay away from others.'
        : 'Stripes, as with light! Only chance decides about each one, but a wave decides about the chances.';
    },
    readouts: [
      { label: 'Electrons', value: (s) => Math.floor(s.count).toLocaleString('en-US') },
      {
        label: 'Length of their waves',
        value: (_, p) => `${(waveOfElectron(p.volts) * 1e12).toFixed(0)} trillionths of a metre`,
      },
    ],
    key: [
      { mark: 'dot', color: 'glow', text: 'Hits' },
      { mark: 'line', color: 'ink', text: 'How many hits, across the screen' },
    ],
    views: [
      { name: '3D', from: [0.72, 0.35, 1.4], fit: [3.2, 2] },
      { name: 'The screen', from: [1, 0, 0.0001], fit: [2.3, 1.7], flat: true },
    ],
    middle: [0.35, 0, 0],
    fromBelow: true,
    unseen:
      'Single electrons fly through two tiny slits and hit a screen, one spot at a time. After a thousand of them, stripes appear. When somebody watches the slits, there are no stripes.',
    simplified: [
      `The slits are ${(TINY.slit * 1e9).toFixed(0)} nm wide and ${(TINY.apart * 1e9).toFixed(0)} nm apart, as in a real experiment of 2013. They are drawn far too large.`,
      'Watching is all or nothing here. In truth, a vague look only makes the stripes weaker.',
    ],
    rule: [
      'Each particle has a wave. The faster and heavier the particle, the shorter its wave.',
      '= *wavelength* = *h* / (*mass* · *speed*)',
      'Where the waves through both slits add up, the chance to find the particle is large.',
    ],
    picture: { seconds: 11, set: { rate: 200 } },
    scene: () => import('./world.ts'),
  }),
});
