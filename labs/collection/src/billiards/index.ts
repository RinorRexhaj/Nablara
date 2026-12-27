import { lab, part } from '@nablara/lab/define';
import { type BilliardParams, BilliardSolver, type BilliardState, POOL_BALL, type Table } from '@nablara/sim/billiards';

const DEGREE = Math.PI / 180;
/** Part 1: the white ball, and the red one 30 cm away, m. */
export const STRAIGHT: Table = {
  half: null,
  pockets: [],
  pocket: 0,
  balls: [
    [0, 0],
    [0.3, 0],
  ],
};
/** Part 2: a table of nine feet, m. White, red and the far corner lie on one line. */
const [LONG, WIDE] = [1.27, 0.635];
export const POOL: Table = {
  half: [LONG, WIDE],
  pockets: [
    [LONG, WIDE],
    [LONG, -WIDE],
    [-LONG, WIDE],
    [-LONG, -WIDE],
    [0, WIDE + 0.045],
    [0, -WIDE - 0.045],
  ],
  // The cushions leave the corners open for 8.5 cm to each side, as on a real table.
  pocket: 0.09,
  balls: [
    [0.17, 0.035],
    [0.83, 0.395],
  ],
};
/** Where the white ball started, along the table, m. */
const HOME = 0.17;

const tip: {
  kind: 'slider';
  key: 'tip';
  label: string;
  min: number;
  max: number;
  step: number;
  ends: [string, string];
  unit: string;
  size: number;
  say: (v: number) => string;
} = {
  kind: 'slider',
  key: 'tip',
  label: 'Where the cue hits it',
  min: -50,
  max: 50,
  step: 5,
  ends: ['Low', 'High'],
  unit: '',
  size: 0.01,
  say: (v) => (v === 0 ? 'In the middle' : `${Math.abs(v)}% of the way ${v > 0 ? 'up' : 'down'}`),
};
const x = (s: BilliardState) => s.at[0] ?? 0;
const beyond = (s: BilliardState) => x(s) - (s.hit[0] ?? 0);

export default lab({
  id: 'billiards',
  name: 'Pool shot',
  question: 'How can the white ball stop dead, or even roll back?',
  card: ['Hit the white ball high or low', 'pot the red and bring the white back'],
  idea: part<BilliardParams, BilliardState>({
    title: 'Speed can be passed on, spin can’t',
    intro: 'The white ball hits the red one head on. Choose how high the cue hits the white ball.',
    solver: () => new BilliardSolver(STRAIGHT),
    start: { speed: 2.4, tip: 0, aim: 0 },
    controls: [
      tip,
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 1,
        max: 4,
        step: 0.2,
        ends: ['Gentle', 'Hard'],
        unit: 'm/s',
      },
    ],
    pace: 0.22,
    stepTime: 0.03,
    again: 'Hit it',
    ended: (s, _, time) => time > 0.3 && (Math.abs(s.going[0] ?? 0) < 0.012 || Math.abs(x(s)) > 1 || time > 4),
    goals: [
      {
        text: 'Make the white ball roll back to where it started',
        praise: 'The hit takes all its speed, but not its spin. It still turns backward, and that takes it back.',
        reached: (s) => !!s.hit[2] && x(s) < 0,
        by: [{ tip: -0.5 }],
      },
      {
        text: 'Make the white ball stop dead where they meet',
        praise: 'All its speed went to the red ball, and it had no spin left to roll on or back.',
        reached: (s, _, time) =>
          !!s.hit[2] && time > 0.3 && Math.abs(s.going[0] ?? 0) < 0.012 && Math.abs(beyond(s)) < 0.015,
        by: [{ tip: -0.1 }],
      },
    ],
    whatNow: 'Now use it on a table.',
    say: (s) => {
      const spin = (s.spin[2] ?? 0) * POOL_BALL;
      if (!s.hit[2])
        return spin > 0.1
          ? 'It slides ahead while it turns backward. The cloth rubs against that.'
          : 'On its way to the red ball.';
      if (Math.abs(beyond(s)) < 0.015) return 'They met. The red ball took over all of its speed.';
      return beyond(s) > 0
        ? 'The red ball took its speed. But it still turned forward, and so it rolls on.'
        : 'It still turned backward, so the cloth sends it back.';
    },
    readouts: [
      { label: 'Its speed', value: (s) => `${(s.going[0] ?? 0).toFixed(1)} m/s` },
      { label: 'Its spin alone would roll it at', value: (s) => `${(-(s.spin[2] ?? 0) * POOL_BALL).toFixed(1)} m/s` },
    ],
    key: [
      { mark: 'going', color: 'going', text: 'Where it’s going' },
      { mark: 'push', color: 'push', text: 'How the cloth rubs' },
    ],
    views: [
      { name: '3D', from: [0.25, 0.42, 1], fit: [3.6, 1.35] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.7, 1.3], flat: true },
    ],
    middle: [1.1, 0.3, 0],
    unseen:
      'A white ball hits a red ball head on. Hit high, the white ball follows the red one. Hit low, it comes back. In between, it stops dead.',
    simplified: [
      'The balls don’t rub on each other when they meet, and 4 percent of the speed is lost in the click.',
      'The cloth always rubs with the same strength while a ball slides, whatever its speed.',
      'The stripes are only there to show how a ball turns.',
    ],
    rule: [
      'When two equal balls meet head on, the moving one hands all its speed to the other. Its spin stays, because smooth balls hardly rub.',
      'Then the cloth rubs on the turning ball until speed and spin fit together.',
      '= *v* = ω *r*',
      'From spin alone, a ball gets two sevenths of the speed that would fit to the spin.',
    ],
    picture: { seconds: 2.6, set: { tip: -0.5 }, frame: [-0.1, 0.05, 0.45] },
    scene: () => import('./idea.ts'),
  }),
  world: part<BilliardParams, BilliardState>({
    title: 'Pot it, and come back',
    intro: 'The red ball lies in line with the corner. The danger is that the white one follows it.',
    place: 'A game of pool',
    solver: () => new BilliardSolver(POOL),
    start: { speed: 2.4, tip: 0, aim: 24 * DEGREE },
    controls: [
      {
        kind: 'slider',
        key: 'aim',
        label: 'Aim',
        min: 0,
        max: 60,
        step: 0.5,
        ends: ['Along the table', 'Across it'],
        unit: '°',
        size: DEGREE,
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed',
        min: 1,
        max: 5,
        step: 0.2,
        ends: ['Gentle', 'Hard'],
        unit: 'm/s',
      },
      tip,
    ],
    pace: 0.8,
    stepTime: 0.05,
    again: 'Shoot',
    ended: (s) => !s.moving,
    goals: [
      {
        text: 'Pot the red ball, and keep the white one on the table',
        praise: 'Well played. The white ball gave its speed away, and didn’t follow.',
        reached: (s) => !!s.gone[1] && !s.gone[0] && !s.moving,
        by: [{ aim: 28.5 * DEGREE, tip: -0.3 }],
      },
      {
        text: 'Pot it, and bring the white ball back past where it started',
        praise: 'Hit low and hard, it arrives still turning backward. That’s how players get to their next shot.',
        reached: (s) => !!s.gone[1] && !s.gone[0] && !s.moving && x(s) < HOME,
        by: [{ aim: 28.5 * DEGREE, tip: -0.5, speed: 4 }],
      },
    ],
    say: (s) => {
      if (s.gone[0])
        return s.gone[1]
          ? 'The white ball followed the red one into the pocket.'
          : 'The white ball is in a pocket. That’s a foul.';
      if (s.gone[1])
        return s.moving
          ? 'The red ball is in. Where will the white one stop?'
          : 'The red ball is in, and the white one is still on the table.';
      if (s.moving) return s.hit[2] ? 'They met, and part.' : 'The white ball is on its way.';
      return s.hit[2] ? 'The red ball missed the pocket. Aim a little to the side.' : 'It missed the red ball.';
    },
    key: [
      { mark: 'dash', color: 'soft', text: 'Where it will go' },
      { mark: 'path', color: 'plus', text: 'Path of the white ball' },
    ],
    views: [
      { name: '3D', from: [-0.5, 1.3, 1.5], fit: [2.75, 1.75] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [2.4, 1.3], flat: true },
    ],
    middle: [0, 0, 0],
    unseen:
      'A pool table with a white and a red ball. Hit low, the white ball pots the red one and rolls back. Hit high, it follows it into the pocket.',
    simplified: [
      'The cushions send every ball back with 80 percent of its speed, whatever its angle and spin.',
      'A ball that comes close enough to a pocket always falls in.',
      'The cue always hits the ball at its middle or right above or below it, never to a side.',
    ],
    rule: [
      'Equal balls that meet at an angle part at a right angle, if the white one has no spin at that moment.',
      '= *v*² = *a*² + *b*²',
      'With spin, the white ball then curves: forward if it was rolling, backward if it was hit low.',
    ],
    picture: { seconds: 2.2, set: { aim: 28.5 * DEGREE, tip: -0.5, speed: 4 } },
    scene: () => import('./world.ts'),
  }),
});
