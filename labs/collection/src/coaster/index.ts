import { lab, part } from '@nablara/lab/define';
import { LoopSolver, type LoopState } from '@nablara/sim/loop';

const CM = 0.01;
/** Height of the toy loop and of the real one, m. */
export const TOY = 0.3;
export const REAL = 26;

const fast = (s: LoopState) => Math.hypot(...s.going);
/** The track pushes as hard as the bend and the slope need together. So the push says how tight the bend is here, m. */
const radius = (s: LoopState) => {
  const bend = (s.feel - (s.up[1] ?? 1)) * 9.81;
  return s.stage === 3 ? NaN : Math.abs(bend) < 1e-6 ? Infinity : fast(s) ** 2 / bend;
};
/** How far it is tipped over: 0 is level, 90° straight up or down, and 180° upside down. */
const slope = (s: LoopState) => Math.acos(Math.min(1, Math.max(-1, s.up[1] ?? 1)));

export default lab({
  id: 'coaster',
  name: 'Loop',
  question: 'Why don’t you fall out at the top of a loop?',
  card: ['Send a ball through a toy loop', 'design a loop that people can ride'],
  idea: part({
    title: 'Fast enough to stay on',
    intro: 'Let the ball go from the hill. Nothing holds it on the track. The track can only push.',
    solver: () => new LoopSolver(1 / 4000),
    start: { height: 30 * CM, drop: 0, loop: TOY },
    controls: [
      {
        kind: 'slider',
        key: 'height',
        label: 'Height of the hill',
        min: 20,
        max: 70,
        step: 1,
        ends: ['Lower', 'Higher'],
        unit: 'cm',
        size: CM,
      },
    ],
    pace: 0.22,
    stepTime: 0.03,
    again: 'Let go',
    ended: (s) => s.stage === 4 || (s.stage === 3 && (s.at[1] ?? 0) <= 0),
    goals: [
      {
        text: 'Get the ball all the way round',
        praise: 'At the top it wants to fly straight on. The track bends its way down, and so they stay together.',
        reached: (s) => s.stage === 2,
        by: [{ height: 0.5 }],
      },
      {
        text: 'Find the lowest hill that still gets it round',
        praise: 'Now the track hardly pushes at the top. Its weight alone bends its way, just enough.',
        reached: (s) => s.stage === 2 && s.least < 0.5,
        by: [{ height: 0.4 }],
      },
    ],
    whatNow: 'Now with people in it.',
    say: (s) => {
      if (s.stage === 0) return 'It rolls down and gets faster. The orange arrow is the push of the track.';
      if (s.stage === 1) return 'In the loop the track pushes it toward the middle, and so its way bends.';
      if (s.stage === 2)
        return s.least < 0.5
          ? 'It got round, but only just.'
          : 'It got round, and was pressed against the track all the way.';
      if (s.stage === 5) return 'A belt pulls it back up the hill. Then the next round begins.';
      if (s.stage === 4) return 'It was too slow for the loop, and rolled back.';
      return 'Too slow at the top. Its weight bends its way more than the loop does, so it falls away from the track.';
    },
    readouts: [
      { label: 'Speed', value: (s) => `${Math.hypot(...s.going).toFixed(1)} m/s` },
      { label: 'Push of the track', value: (s) => `${Math.max(0, s.feel).toFixed(1)} × its weight` },
    ],
    formula: {
      line: '{push} = {speed}² / (9.81 · {bend}) + cos({slope})',
      terms: {
        push: {
          word: 'push',
          sign: 'n',
          value: (s) => (s.stage === 3 ? NaN : s.feel),
          unit: '× weight',
          decimals: 1,
        },
        speed: { word: 'speed', sign: 'v', value: fast, unit: 'm/s', decimals: 1 },
        bend: { word: 'bend radius', sign: 'r', value: radius, unit: 'm', endless: 'straight' },
        slope: { word: 'tilt', sign: 'θ', value: slope, unit: '°', size: Math.PI / 180, decimals: 0 },
      },
    },
    key: [
      { mark: 'going', color: 'going', text: 'Where it’s going' },
      { mark: 'push', color: 'push', text: 'Push of the track' },
      { mark: 'path', color: 'plus', text: 'Its path' },
    ],
    views: [
      { name: '3D', from: [0.75, 0.5, 2.3], fit: [4.1, 1.95] },
      { name: 'The whole track', from: [0.3, 0.75, 1.5], fit: [10.6, 5.4], at: [-2.2, 1.6, -0.7] },
      { name: 'From the side', from: [0, 0, 1], fit: [4.3, 2.1], flat: true },
    ],
    middle: [-1.5, 1.35, 0],
    unseen:
      'A ball rolls down a hill into a loop. From a low hill it falls off near the top. From about two and a half times the radius of the loop, it gets all the way round.',
    simplified: [
      'The ball slides without rubbing or rolling. A ball that rolls needs a slightly higher hill, because some of its energy goes into turning.',
      'The loop leans a little to the side, so that the ways in and out pass each other. That is left out of the sums.',
      'After the loop, brakes and a belt take over. They decide how fast the ball goes on the way back.',
    ],
    rule: [
      'Things fly straight on if nothing pushes them. To go round a bend, something has to push toward its middle.',
      '= *push* = *m v*² / *r*',
      'At the top, the weight pushes that way too. If the ball is so fast that it needs more than its weight, the track adds the rest. If it needs less, it falls off.',
      '= *v*² > *g r*',
    ],
    picture: { seconds: 5.2, set: { height: 0.5 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A loop for people',
    intro:
      'Build the ride, and test it with dummies first. People shouldn’t feel more than about five times their weight.',
    place: 'A roller coaster',
    day: true,
    solver: () => new LoopSolver(1 / 500),
    start: { height: 30, drop: 0, loop: REAL },
    controls: [
      {
        kind: 'choice',
        key: 'drop',
        label: 'Shape of the loop',
        options: [
          { value: 0, text: 'Round' },
          { value: 1, text: 'Teardrop' },
        ],
      },
      {
        kind: 'slider',
        key: 'height',
        label: 'Height of the hill',
        min: 25,
        max: 60,
        step: 1,
        ends: ['Lower', 'Higher'],
        unit: 'm',
      },
    ],
    pace: 1,
    again: 'Go',
    ended: (s) => s.stage === 4 || (s.stage === 3 && (s.at[1] ?? 0) <= 0),
    goals: [
      {
        text: 'Get the train through the round loop, and see how heavy people would feel',
        praise: 'More than six times their weight at the bottom! Early loops were round, and they hurt people.',
        reached: (s, p) => p.drop === 0 && s.stage === 2,
        by: [{ height: 40 }],
      },
      {
        text: 'Build a loop that never goes above five times',
        praise: 'Wide at the bottom, where the train is fast, and tight at the top, where it is slow.',
        reached: (s) => s.stage === 2 && s.most < 5,
        by: [{ drop: 1, height: 36 }],
      },
    ],
    say: (s) => {
      if (s.stage === 0) return 'Down the hill. All the speed for the loop comes from its height.';
      if (s.stage === 1)
        return (s.at[1] ?? 0) > 0.6 * REAL
          ? 'Upside down, and still pressed into the seat.'
          : 'The track bends up, and pushes everyone hard into their seats.';
      if (s.stage === 2)
        return s.most < 5
          ? 'Through the loop, and nobody was pressed too hard.'
          : 'Through the loop, but the push at the bottom was too much for people.';
      if (s.stage === 5) return 'The chain pulls the train up the hill again. All its speed comes from this height.';
      if (s.stage === 4) return 'Too slow for the loop. The train rolls back.';
      return 'Too slow. A real train has wheels on both sides of the rail, so it would hang there instead of falling.';
    },
    readouts: [
      { label: 'People feel', value: (s) => `${Math.max(0, s.feel).toFixed(1)} × their weight` },
      { label: 'Most so far', value: (s) => `${s.most.toFixed(1)} ×` },
      { label: 'Speed', value: (s) => `${Math.round(Math.hypot(...s.going) * 3.6)} km/h` },
    ],
    formula: {
      line: '{push} = {speed}² / (9.81 · {bend}) + cos({slope})',
      terms: {
        push: {
          word: 'push',
          sign: 'n',
          value: (s) => (s.stage === 3 ? NaN : s.feel),
          unit: '× weight',
          decimals: 1,
        },
        speed: { word: 'speed', sign: 'v', value: fast, unit: 'm/s', decimals: 1 },
        bend: { word: 'bend radius', sign: 'r', value: radius, unit: 'm', endless: 'straight' },
        slope: { word: 'tilt', sign: 'θ', value: slope, unit: '°', size: Math.PI / 180, decimals: 0 },
      },
    },
    key: [
      { mark: 'push', color: 'push', text: 'Push of the seat' },
      { mark: 'going', color: 'going', text: 'Where it’s going' },
    ],
    views: [
      { name: '3D', from: [1.25, 0.42, 1.7], fit: [4.6, 2.5] },
      { name: 'The whole ride', from: [0.3, 0.8, 1.35], fit: [12.4, 6.4], at: [-2.6, 1.5, -0.8] },
      { name: 'From the side', from: [0, 0, 1], fit: [8.6, 3.2], at: [-2.2, 2.9, 0], flat: true },
    ],
    // The view of the whole ride opens further out than one can usually zoom.
    farthest: 21,
    middle: [-0.7, 1.65, 0],
    unseen:
      'A train with riders goes through a loop. In a round loop they feel more than six times their weight at the bottom. In a teardrop loop it stays below five.',
    simplified: [
      'The train doesn’t rub on the rails or the air. A real one loses some speed, so its hill is higher.',
      'After the loop, brakes and a chain take over. They decide how fast the train goes on the way back.',
      'It is worked out for the car in the middle. In front and at the back it feels a little different.',
      'If it is too slow, it falls here. Real trains also have wheels under the rail that hold them on.',
      'The blue of the sky follows how air really scatters sunlight. The haze, the clouds and the waves on the lake are only drawn.',
    ],
    rule: [
      'The tighter the bend and the faster the train, the harder the push. At the bottom it is fastest, so there the bend has to be wide.',
      '= *push* = *m g* + *m v*² / *r*',
      'In a round loop that only just works, people feel six times their weight at the bottom, however big the loop is.',
    ],
    picture: { seconds: 10.1, set: { drop: 1, height: 40 }, frame: [0.15, -0.05, 0.85] },
    scene: async () => {
      const [{ world }, valley] = await Promise.all([
        import('./world.ts'),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('valley')),
      ]);
      return { default: world(valley) };
    },
  }),
});
