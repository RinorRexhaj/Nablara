import { lab, part } from '@nablara/lab/define';
import { HeartSolver, most, NORMAL, PipeSolver, REST, STAIRS } from '@nablara/sim/artery';

/** Millilitres a minute. */
const ml = (flow: number) => `${Math.round((flow * 6e7) / 5) * 5} ml a minute`;

export default lab({
  id: 'artery',
  name: 'Narrow arteries',
  question: 'Why is a slightly narrower artery so dangerous?',
  card: ['Squeeze a pipe a little', 'climb the stairs with a narrow artery'],
  idea: part({
    title: 'A little narrower, much less blood',
    intro: 'The same pressure pushes blood through two pipes. Change the width of the lower one, and compare the jars.',
    solver: () => new PipeSolver(),
    start: { wide: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'wide',
        label: 'Width of the lower pipe',
        min: 40,
        max: 130,
        step: 1,
        ends: ['Narrow', 'Wide'],
        unit: '% of the upper one',
        size: 0.01,
      },
    ],
    pace: 0.05,
    stepTime: 0.01,
    again: 'Empty the jars',
    ended: (s) => s.gotHealthy > 1.02e-6 || s.got > 1.45e-6,
    goals: [
      {
        text: 'Let through only half as much as the upper pipe',
        praise: 'It is only 16% narrower! The flow follows the width four times over.',
        reached: (s) => s.time > 0.35 && Math.abs(s.flow / NORMAL - 0.5) < 0.04,
        by: [{ wide: 0.84 }, 9],
      },
      {
        text: 'Let through more than twice as much as the upper pipe',
        praise: 'One fifth wider is enough. So the body steers its blood by widening arteries just a little.',
        reached: (s) => s.time > 0.35 && s.flow > 2 * NORMAL,
        by: [{ wide: 1.22 }, 9],
      },
    ],
    say: (s, p) => {
      if (s.time < 0.12)
        return 'The pressure sets the blood in motion. The wall holds it back, so the middle runs ahead.';
      if (p.wide === 1) return 'Both pipes are equally wide, and both jars fill equally fast.';
      if (p.wide > 1)
        return 'The wider pipe has more room, and its middle is farther from the walls. So it runs faster, too.';
      return p.wide < 0.62
        ? 'Hardly anything gets through. The walls are so close that they hold back all of the blood.'
        : 'The narrower pipe has less room, and its blood is slower, too. Both count twice.';
    },
    readouts: [
      { label: 'Upper pipe', value: (s) => `${Math.round((100 * s.flowHealthy) / NORMAL)}%` },
      { label: 'Lower pipe', value: (s) => `${Math.round((100 * s.flow) / NORMAL)}%` },
    ],
    key: [
      { mark: 'dot', color: '#b8323a', text: 'Blood' },
      { mark: 'line', color: 'going', text: 'Its speed, from wall to wall' },
    ],
    views: [
      { name: '3D', from: [0.25, 0.25, 1.4], fit: [2.75, 1.65] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.75, 1.55], flat: true },
    ],
    middle: [0.15, 0, 0],
    fromBelow: true,
    unseen:
      'Two glass pipes above each other, each running into a jar. Blood runs fastest in the middle of each pipe, and hardly at all along the wall. In the narrower pipe it is slower everywhere, and its jar fills much more slowly.',
    simplified: [
      'Blood is treated as an even liquid here. The dots only show how it moves.',
      'Pipes in the body give way with every heartbeat and branch again and again.',
    ],
    rule: [
      'Half the width means a quarter of the room, and a quarter of the speed: 16 times less blood.',
      '= *flow* ∝ *width*^4^ · *pressure* / *length*',
      'The full law: *flow* = π *r*^4^ Δ*p* / (8 *η* *L*). *η* says how sticky the liquid is.',
    ],
    picture: { seconds: 10, set: { wide: 0.75 }, frame: [0.3, 0, 0.95] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'An artery of the heart',
    intro:
      'Fat has settled in an artery that feeds the heart muscle. The small vessels behind it help as far as they can.',
    place: 'An artery of the heart',
    solver: () => new HeartSolver(),
    start: { narrow: 0.3, stairs: 0, stent: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'narrow',
        label: 'Closed part of the width',
        min: 0,
        max: 90,
        step: 1,
        ends: ['Open', 'Almost closed'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'choice',
        key: 'stairs',
        label: 'The person',
        options: [
          { value: 0, text: 'Rests' },
          { value: 1, text: 'Climbs stairs' },
        ],
        live: true,
      },
      {
        kind: 'choice',
        key: 'stent',
        label: 'Treatment',
        options: [
          { value: 0, text: 'None' },
          { value: 1, text: 'A stent' },
        ],
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'As fast as in life',
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Find an artery that is wide enough at rest, but not on the stairs',
        praise: 'So it can go unnoticed for years. Pain in the chest on the stairs is a warning, and needs a doctor.',
        reached: (s, p) => p.stairs === 1 && !p.stent && s.short > 3 && most(1 - p.narrow) > 1.1,
        by: [{ narrow: 0.7 }, 2, { stairs: 1 }, 12],
      },
      {
        text: 'Get such a person up the stairs, with an artery that is at least 70% closed',
        praise: 'The stent holds the artery open, and the muscle gets all the blood that it needs again.',
        reached: (s, p) => p.narrow >= 0.7 && p.stairs === 1 && s.enough > 3 && s.need > 0.95 * STAIRS * REST,
        by: [{ narrow: 0.75, stairs: 1, stent: 1 }, 16],
      },
    ],
    say: (s, p) => {
      const lacks = s.flow < 0.93 * s.need;
      if (p.stent)
        return lacks
          ? 'The artery is open again. The muscle recovers.'
          : 'The mesh of the stent holds the artery open. Blood runs freely.';
      if (lacks)
        return p.stairs
          ? 'The heart works harder and needs more blood, but no more gets through. The chest hurts.'
          : 'Too little gets through even at rest. This is an emergency: a heart attack threatens.';
      if (p.narrow > 0.45) return 'The small vessels behind have opened to make up for it. The person notices nothing.';
      return p.stairs
        ? 'The heart beats faster and gets more than three times as much blood. All is well.'
        : 'Enough blood gets through. The artery has large reserves.';
    },
    readouts: [
      { label: 'Gets through', value: (s) => ml(s.flow) },
      { label: 'Needed', value: (s) => ml(s.need) },
    ],
    chart: { label: 'What gets through', value: (s) => s.flow * 6e7, from: 0, to: 230, seconds: 24 },
    key: [
      { mark: 'dot', color: '#e0525a', text: 'Blood' },
      { mark: 'area', color: '#e8c26a', text: 'Fat in the wall' },
      { mark: 'area', color: '#8fa6bf', text: 'Muscle without enough blood' },
    ],
    views: [
      { name: '3D', from: [0.2, 0.3, 1.4], fit: [2.95, 1.95] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.95, 1.85], flat: true },
    ],
    fromBelow: true,
    unseen:
      'An artery, cut open along its length, with a yellow lump that narrows it. Blood shoots through the narrow place. Behind it a heart beats. When too little blood comes through, its muscle turns from red to pale.',
    simplified: [
      'The blood cells are drawn 15 times slower than they are, and the heart much too small.',
      'What a heart needs differs from person to person. The numbers here are typical for one of its three large arteries.',
      'A clot can close a narrow artery within minutes. That is how most heart attacks happen, and it isn’t shown.',
    ],
    rule: [
      'In the narrow place the walls hold the blood back, and behind it the fast stream breaks up into swirls. Both cost pressure.',
      '= *lost pressure* = *a* · *flow* + *b* · *flow*²',
      'The small vessels behind can make up for it by opening wide. Once they are open, nothing is left for the stairs.',
      '**Pain or pressure in the chest that doesn’t go away is an emergency. Call for help at once.**',
    ],
    picture: { seconds: 10, set: { narrow: 0.65 } },
    scene: () => import('./world.ts'),
  }),
});
