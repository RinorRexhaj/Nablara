import { lab, part } from '@nablara/lab/define';
import { ChainSolver, LIMIT, RodSolver } from '@nablara/sim/chain';

const megawatts = (v: number) => `${v.toFixed(v < 10 ? 1 : 0)} MW`;

export default lab({
  id: 'reactor',
  name: 'Nuclear reactor',
  question: 'How does a nuclear reactor keep from running away?',
  card: ['Start a chain of splitting atoms', 'steer a reactor'],
  idea: part({
    title: 'One splits two, and two split four',
    intro: 'A flying neutron can split an atom, and that sets two or three new ones free. Shoot some into this ball.',
    solver: () => new ChainSolver(),
    start: { size: 1, catch: 0, shoot: 0 },
    controls: [
      { kind: 'button', key: 'shoot', label: 'Shoot in six neutrons', live: true },
      {
        kind: 'slider',
        key: 'size',
        label: 'Size of the ball',
        min: 1,
        max: 4,
        step: 0.5,
        ends: ['Small', 'Large'],
        unit: 'flights',
        live: true,
      },
      {
        kind: 'slider',
        key: 'catch',
        label: 'Neutrons that rods catch',
        min: 0,
        max: 60,
        step: 10,
        ends: ['None', 'Most'],
        unit: '%',
        size: 0.01,
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'Slowed very much',
    stepTime: 0.2,
    again: 'Fresh ball',
    ended: (s) => s.away === 1,
    goals: [
      {
        text: 'Start a chain that grows and grows',
        praise:
          'In a large ball, few neutrons get out before they hit something. Each split starts more than one new split.',
        reached: (s) => s.away === 1,
        by: [{ size: 4, shoot: 1 }],
      },
      {
        text: 'Let the chain die out, even in the largest ball',
        praise: 'What counts is only this: does each split start more than one new split, or less than one?',
        reached: (s, p) => p.size >= 4 && p.catch > 0 && s.splits > 2 && s.now === 0 && s.shot > 0,
        by: [{ size: 4, catch: 0.6, shoot: 1 }],
      },
    ],
    say: (s, p) => {
      if (s.away) return 'The chain has run away: there are too many neutrons to follow.';
      if (s.now === 0) return 'The chain has died out. Shoot in some new neutrons.';
      if (p.catch > 0.3) return 'The rods catch many neutrons before they can split an atom.';
      return p.size < 2
        ? 'Most neutrons fly out of the ball before they hit anything.'
        : 'Many neutrons hit an atom, and each split sets two or three new ones free.';
    },
    readouts: [
      { label: 'Neutrons now', value: (s) => `${Math.round(s.now)}` },
      { label: 'Atoms split', value: (s) => Math.floor(s.splits).toLocaleString('en-US') },
    ],
    chart: { label: 'Neutrons', value: (s) => s.now, from: 0, to: 300, seconds: 14 },
    key: [
      { mark: 'dot', color: 'ink', text: 'Neutrons' },
      { mark: 'dot', color: 'push', text: 'An atom splits' },
      { mark: 'area', color: 'shade', text: 'Rods that catch neutrons' },
    ],
    views: [
      { name: '3D', from: [0.4, 0.4, 1.5], fit: [2.7, 1.95] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.7, 1.95], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A ball full of atoms with neutrons flying through it. In a small ball most neutrons escape, and the chain of splits dies out. In a large ball the chain grows, unless rods catch enough neutrons.',
    simplified: [
      'This is a toy. Its numbers belong to no real material.',
      'One flight is how far a neutron gets on average before it hits something.',
      'In a real reactor, water slows the neutrons down first. Slow ones split atoms more easily.',
    ],
    rule: [
      'Count how many new splits each split starts. Below 1 the chain dies out, and above 1 it grows.',
      '= *next round* = *this round* × *k*',
      'A reactor is steered so that *k* is exactly 1.',
    ],
    picture: { seconds: 3.4, set: { size: 4, shoot: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A small reactor in a pool',
    intro:
      'Pull out the rods to let the chain grow. Water cools the core, and shines blue where fast particles race through.',
    place: 'A research reactor in a pool of water',
    solver: () => new RodSolver(),
    start: { out: 0.75 },
    controls: [
      {
        kind: 'slider',
        key: 'out',
        label: 'Rods pulled out',
        min: 0,
        max: 100,
        step: 1,
        ends: ['All in', 'All out'],
        unit: '%',
        size: 0.01,
        live: true,
      },
    ],
    pace: 5,
    stepTime: 2,
    again: 'Start over',
    goals: [
      {
        text: 'Raise the power to 10 megawatts, and hold it for 20 seconds',
        praise:
          'Now each split starts exactly one new split. A hotter core slows the chain a little, and that helps you.',
        reached: (s) => s.held > 20,
        by: [{ out: 0.77 }],
      },
      {
        text: 'Try to make it run away',
        praise:
          'Above 20 megawatts the rods drop by themselves. They hang from magnets, so they fall even without power.',
        reached: (s) => s.dropped === 1,
        by: [{ out: 1 }],
      },
      {
        text: 'Push all rods in, and find out what still heats the core',
        praise:
          'The chain has stopped, but the pieces of the split atoms go on heating. So a core needs cooling for years.',
        reached: (s, p) => p.out === 0 && s.dropped === 0 && s.out < 0.01 && s.heat - s.power > 3 * s.power,
        by: [{ out: 0 }],
      },
    ],
    say: (s, p) => {
      if (s.dropped) return 'It got too strong, and the rods have dropped by themselves. The chain is over.';
      if (s.out < 0.6)
        return s.power > 0.3
          ? 'The rods catch the neutrons. The chain is dying out.'
          : 'The chain is over. What is left of the split atoms still gives off heat.';
      if (Math.abs(p.out - s.out) > 0.004) return 'Motors move the rods. They pull them out only slowly.';
      return s.held > 0
        ? 'It holds at 10 megawatts. Each split starts exactly one new split.'
        : 'The power settles where the heat of the core balances the rods.';
    },
    readouts: [
      { label: 'Power of the chain', value: (s) => megawatts(s.power) },
      { label: 'All heat', value: (s) => megawatts(s.heat) },
      { label: 'Core is warmer than the water by', value: (s) => `${Math.round(s.fuel)} °C` },
    ],
    chart: { label: 'Power', value: (s) => s.power, from: 0, to: LIMIT + 4, seconds: 150 },
    key: [
      { mark: 'area', color: '#4aa3ff', text: 'Blue glow' },
      { mark: 'area', color: 'soft', text: 'Rods that catch neutrons' },
      { mark: 'dot', color: 'hot', text: 'Warm water' },
    ],
    views: [
      { name: '3D', from: [0.4, 0.5, 1.5], fit: [2.9, 2.5] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.9, 2.5], flat: true },
    ],
    middle: [0, 0.15, 0],
    unseen:
      'A pool of water with the core of a small reactor at its bottom. Rods hang into the core. Pulled out, they let the power grow, and the water glows blue. Pushed in, they stop the chain, but some heat is left.',
    simplified: [
      'All fuel is treated as one piece with one temperature.',
      'A real reactor has several sets of rods, and people who watch over it all the time.',
      'The heat after switching off is that of a reactor that has run for a long time.',
    ],
    rule: [
      'Most neutrons come at once, but 7 in 1,000 come seconds later. Only thanks to these is there time to steer.',
      '= *late neutrons* = 0.65%',
      'Ten seconds after stopping, nearly 5% of the heat is still there. After an hour it is a little over 1%.',
    ],
    picture: { seconds: 16, set: { out: 0.78 } },
    scene: () => import('./world.ts'),
  }),
});
