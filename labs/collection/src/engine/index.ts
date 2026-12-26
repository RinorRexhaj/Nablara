import { lab, part } from '@nablara/lab/define';
import { MotorSolver, OneFireSolver } from '@nablara/sim/heat-engines';

const turns = (turning: number) => Math.round((turning * 60) / (2 * Math.PI));
const share = (s: { done: number; burned: number }) => (s.burned > 1 ? Math.max(0, s.done / s.burned) : 0);
/** The parts are drawn this many times slower than they turn. */
export const SLOWER = 40;

export default lab({
  id: 'engine',
  name: 'Engine',
  question: 'How does an engine turn fire into motion?',
  card: ['Light the gas at the right moment', 'press the pedal of a car engine'],
  idea: part({
    title: 'You are the spark',
    intro: 'A push has set the wheel turning. Light the gas at the right moment, and the fire keeps it going.',
    solver: () => new OneFireSolver(),
    start: { squeeze: 7, fire: 0 },
    controls: [
      { kind: 'button', key: 'fire', label: 'Light it', live: true },
      {
        kind: 'slider',
        key: 'squeeze',
        label: 'The piston squeezes the gas',
        min: 4,
        max: 10,
        step: 1,
        ends: ['A little', 'Tightly'],
        unit: 'times',
      },
    ],
    pace: 0.08,
    timeLabel: 'Slowed 12 times',
    stepTime: 0.005,
    again: 'Push the wheel',
    ended: (s) => s.turning < 0.5,
    goals: [
      {
        text: 'Make the wheel turn faster with one fire',
        praise:
          'The hot gas pushed the piston down with great force. The rod and the crank made a turn out of that push.',
        reached: (s) => s.fires > 0 && s.turning > 27,
        by: [2.0, { fire: 1 }],
      },
      {
        text: 'Bring the wheel to 400 turns a minute',
        praise: 'One fire for each turn, always just after the top. In a car, the engine’s computer picks this moment.',
        reached: (s) => turns(s.turning) >= 400,
        by: [
          2.0,
          { fire: 1 },
          2.65,
          { fire: 2 },
          2.05,
          { fire: 3 },
          1.75,
          { fire: 4 },
          1.6,
          { fire: 5 },
          1.5,
          { fire: 6 },
        ],
      },
    ],
    say: (s) => {
      if (s.turning < 0.5) return 'The wheel stands still. Push it again, and light the gas a little later.';
      if (s.fires === 0) return 'The piston squeezes the gas each time it goes up. Light it when it’s at the top.';
      if (s.turning >= s.best - 0.6)
        return 'The fire makes the gas hot, and it pushes the piston down hard. The wheel gets faster.';
      return 'The wheel slows down. Light the gas when the piston has just passed the top.';
    },
    readouts: [
      { label: 'Turns a minute', value: (s) => `${turns(s.turning)}` },
      {
        label: 'Push on the piston',
        value: (s) => `${Math.max(0, Math.round(((s.pressure - 1) * 101325 * 5.4e-3) / 9.81 / 10) * 10)} kg`,
      },
    ],
    key: [
      { mark: 'area', color: 'hot', text: 'Hot gas' },
      { mark: 'push', color: 'push', text: 'Push on the piston' },
    ],
    views: [
      { name: '3D', from: [0.7, 0.3, 1.6], fit: [2.4, 1.95] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.4, 1.95], flat: true },
    ],
    middle: [0, 0.75, 0],
    unseen:
      'A cylinder with a piston, a rod, a crank and a heavy wheel. When the gas above the piston is lit at the top, it pushes the piston down and the wheel turns faster.',
    simplified: [
      'Fresh gas replaces the burned gas all at once, when the piston is at the bottom. Real engines need a whole turn for that.',
      'The gas burns in an instant. In truth the fire takes a moment, so real engines light it shortly before the top.',
      'No heat is lost to the walls here.',
    ],
    rule: [
      'Fire makes the gas hot, and hot gas in a small space presses hard. The push counts as long as the piston can move.',
      '= *work* = *push* · *way*',
      'The more the gas was squeezed before, the longer it can push, and the more of its heat becomes motion.',
    ],
    picture: { seconds: 2.2, set: { fire: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Four cylinders, always one that pushes',
    intro: 'This is a car’s petrol engine, cut open. Its four cylinders take turns. Press the pedal.',
    place: 'A car engine',
    solver: () => new MotorSolver(),
    start: { gas: 0.25, squeeze: 7, load: 40 },
    controls: [
      {
        kind: 'slider',
        key: 'gas',
        label: 'Pedal',
        min: 20,
        max: 100,
        step: 5,
        ends: ['Almost up', 'Down'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'squeeze',
        label: 'The pistons squeeze the gas',
        min: 6,
        max: 14,
        step: 1,
        ends: ['A little', 'Tightly'],
        unit: 'times',
        live: true,
      },
      {
        kind: 'choice',
        key: 'load',
        label: 'The road goes',
        options: [
          { value: 40, text: 'Level' },
          { value: 80, text: 'Uphill' },
          { value: 120, text: 'Steeply up' },
        ],
        live: true,
      },
    ],
    pace: 1,
    timeLabel: `Drawn ${SLOWER} times slower`,
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Bring it to 5,000 turns a minute',
        praise: 'At this speed there are 167 fires in every second.',
        reached: (s) => turns(s.turning) >= 5000,
        by: [{ gas: 1, squeeze: 11 }],
      },
      {
        text: 'Turn more than 40% of the fire’s heat into motion, without knocking',
        praise:
          'Squeezing more helps, until the gas lights itself too early. That limit is why petrol comes in several kinds.',
        reached: (s, _, time) => !s.knocks && time > 2 && share(s) > 0.405,
        by: [{ gas: 1, squeeze: 11 }],
      },
    ],
    say: (s, p) => {
      if (s.turning < 20) return 'The engine has died. Start it again, and press the pedal further.';
      if (s.knocks) return 'It knocks: squeezed this much, the gas gets so hot that it lights itself before the spark.';
      if (p.gas > 0.75) return 'Pedal down: much air and fuel come in, and every fire pushes hard.';
      return 'One takes in air and fuel, one squeezes them, one burns, and one pushes the smoke out.';
    },
    readouts: [
      { label: 'Turns a minute', value: (s) => `${(Math.round(turns(s.turning) / 50) * 50).toLocaleString('en-US')}` },
      { label: 'Heat that becomes motion', value: (s) => `${(100 * share(s)).toFixed(0)}%` },
    ],
    key: [
      { mark: 'area', color: 'hot', text: 'Hot gas' },
      { mark: 'area', color: 'field', text: 'Fresh air and fuel' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.36, 1.6], fit: [3.1, 2.35] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.1, 2.25], flat: true },
    ],
    middle: [0, 0.98, 0],
    unseen:
      'Four pistons in a row on one crank. At any moment one takes in fuel and air, one squeezes, one burns and pushes, and one pushes the smoke out.',
    simplified: [
      'The gas is taken as air, and it burns in an instant. A third of the heat goes straight into the cold walls.',
      'A car’s gears are left out. The road just asks for more the faster the engine turns.',
      'Petrol lights itself a little earlier or later, depending on its kind. Here the limit is at about 600 °C.',
    ],
    rule: [
      'The more the gas is squeezed, the more of its heat can become motion. With *r* times less room, it can never be more than:',
      '= 1 − 1 / *r* ^0.4^',
      'Squeezed 10 times that’s 60%. Cold walls and rubbing take a good part of it, and the rest leaves as hot smoke.',
    ],
    picture: { seconds: 2.03, set: { gas: 0.8, squeeze: 11 } },
    scene: () => import('./world.ts'),
  }),
});
