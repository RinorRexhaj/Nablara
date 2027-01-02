import { lab, part } from '@nablara/lab/define';
import { BLOCK, BlockSolver, CARGO, floatsAt, ShipSolver, shipAt } from '@nablara/sim/float';
import { CUT } from './shape.ts';
import { MIDDLE, PACE, UNIT } from './size.ts';

const CM = 0.01;
const DEGREE = Math.PI / 180;

export default lab({
  id: 'ship',
  name: 'Steel ship',
  question: 'Why does a steel ship float?',
  card: ['Hammer a block of steel into a hull', 'load a giant container ship'],
  idea: part({
    title: 'The same steel, another shape',
    intro: 'Eight kilograms of steel are let into water. Hammer the block out into a wide box, and try again.',
    solver: () => new BlockSolver(),
    start: { wide: 10 * CM, load: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'wide',
        label: 'Width of the box',
        min: 10,
        max: 50,
        step: 2,
        ends: ['A solid block', 'A wide box'],
        unit: 'cm',
        size: CM,
      },
      {
        kind: 'slider',
        key: 'load',
        label: 'Load in it',
        min: 0,
        max: 20,
        step: 1,
        ends: ['Nothing', 'Heavy'],
        unit: 'kg',
      },
    ],
    pace: 0.7,
    stepTime: 0.1,
    again: 'Let it in',
    ended: (s, _, time) => s.rests === 2 || time > 7,
    goals: [
      {
        text: 'Make the steel float',
        praise:
          'The box takes the place of much more water than the block. And that water’s weight is what pushes it up.',
        reached: (s, _, time) => s.rests === 1 && time > 2,
        by: [{ wide: 40 * CM }],
      },
      {
        text: 'Make it carry more than its own weight',
        praise: 'It sinks deeper with the load, until it takes the place of enough water again.',
        reached: (s, p, time) => s.rests === 1 && p.load > BLOCK.steel && time > 2,
        by: [{ wide: 50 * CM, load: 12 }],
      },
    ],
    say: (s, p) => {
      if (s.rests === 2)
        return p.wide < 0.12
          ? 'The block sinks. The water it pushes aside weighs far less than the steel.'
          : 'Water ran in over the edge, and it sank.';
      if (s.full > 0) return 'The edge is under water, and the box fills.';
      if (s.rests === 1)
        return 'It floats. The water it takes the place of weighs exactly as much as box and load together.';
      return floatsAt(p) < BLOCK.high
        ? 'It dips in, until the water pushes as hard as its weight.'
        : 'It goes down. The water can’t push hard enough.';
    },
    readouts: [
      { label: 'Steel and load weigh', value: (_, p) => `${(BLOCK.steel + p.load).toFixed(1)} kg` },
      { label: 'The water pushes with', value: (s) => `${(s.push / 9.81).toFixed(1)} kg` },
    ],
    key: [
      { mark: 'push', color: 'push', text: 'Push of the water, and weight' },
      { mark: 'area', color: 'field', text: 'Water' },
    ],
    views: [
      { name: '3D', from: [0.6, 0.42, 1.8], fit: [3.95, 2.75], field: 24 },
      { name: 'From the side', from: [0, 0, 1], fit: [3, 1.75], flat: true },
    ],
    middle: [0, MIDDLE, 0],
    nearest: 3.2,
    unseen:
      'A block of steel sinks in a tank of water. Shaped into a wide box, the same steel floats, and can even carry a load.',
    simplified: [
      'The box always stays level. A real one tips easily, above all with water in it.',
      'The walls get thinner as the box gets wider, so that it’s always the same steel.',
    ],
    rule: [
      'Water pushes a thing up with the weight of the water that would be in its place. It doesn’t matter what the thing is made of.',
      '= *push* = ρ *g V*',
      'Steel is almost eight times as dense as water. So a steel thing floats if at least seven eighths of it are empty.',
    ],
    picture: { seconds: 3, set: { wide: 40 * CM, load: 3 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Loading a giant',
    intro: 'A ship of 400 metres has to carry 20,000 containers, and it must not tip over.',
    place: 'A container ship',
    day: true,
    solver: () => new ShipSolver(),
    start: { boxes: 16000, top: 1, aside: 0, waves: 2 },
    controls: [
      {
        kind: 'slider',
        key: 'boxes',
        label: 'Containers',
        min: 0,
        max: 20,
        step: 1,
        ends: ['None', 'Full'],
        unit: 'thousand',
        size: 1000,
        live: true,
      },
      {
        kind: 'choice',
        key: 'top',
        label: 'The heavy ones go',
        options: [
          { value: 1, text: 'On top' },
          { value: 0.5, text: 'Mixed in' },
          { value: 0, text: 'Below' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'waves',
        label: 'Waves from the side',
        min: 0,
        max: 8,
        step: 1,
        ends: ['Calm sea', 'High'],
        unit: 'm',
        live: true,
      },
    ],
    pace: PACE,
    again: 'Start over',
    ended: (s) => s.over === 1,
    goals: [
      {
        text: 'Carry all 20,000 containers through waves of 4 metres, and stay upright for a minute',
        praise: 'The heavy ones hold it down like the weight in a toy that always stands up again.',
        reached: (s, p, time) =>
          p.boxes >= CARGO.most &&
          p.waves >= 4 &&
          time > 60 &&
          Math.abs(s.lean) < 8 * DEGREE &&
          s.steady > 0 &&
          !s.over,
        by: [{ boxes: 20000, top: 0, waves: 4 }, 12],
      },
      {
        text: 'Load it so badly that it leans over by itself, in a calm sea',
        praise: 'Its weight is too high now. When it leans, the weight moves out further than the push of the water.',
        reached: (s, p) => p.waves === 0 && s.steady < 0 && Math.abs(s.lean) > 8 * DEGREE,
        by: [{ boxes: 20000, top: 1, waves: 0 }],
      },
    ],
    say: (s, p) => {
      if (s.over) return 'Its deck is in the water, and the ship is lost.';
      const { steady } = shipAt(p);
      if (steady < 0)
        return 'Too much weight too high up. It can’t stand upright any more, and leans over to one side.';
      if (steady < 5) return 'It stands upright, and rolls slowly. A low weight would hold it better.';
      return p.boxes < 6000
        ? 'Almost empty, it lies high in the water and jerks back quickly from every wave.'
        : 'It lies deep in the water and comes back upright by itself.';
    },
    readouts: [
      { label: 'It lies in the water', value: (_, p) => `${shipAt(p).draught.toFixed(1)} m deep` },
      { label: 'It weighs', value: (_, p) => `${Math.round(shipAt(p).mass / 1e6)} thousand t` },
      { label: 'It leans', value: (s) => `${Math.round(Math.abs(s.lean) / DEGREE)}°` },
    ],
    key: [
      { mark: 'push', color: 'push', text: 'Its weight, and the push of the water' },
      { mark: 'dash', color: 'push', text: 'The line each of them pulls or pushes along' },
      { mark: 'area', color: '#46586a', text: 'Dark: heavy containers' },
      { mark: 'pane', color: '#e6ddc6', text: 'Pale: light ones' },
    ],
    views: [
      { name: '3D', from: [1, 0.34, 0.8], fit: [6.2, 3.6] },
      { name: 'Cut open', from: [0, 0, 1], at: [0, 0.35, CUT / UNIT], fit: [2.7, 2.3], flat: true },
    ],
    middle: [0, 0.35, 0],
    nearest: 5.6,
    unseen:
      'A container ship on the open sea, with waves from the side. The near side of its hull is clear, so that its load can be seen. With heavy containers at the bottom it stays upright. With too many heavy ones on top, it leans over.',
    simplified: [
      'It has the size of the largest ships: 400 by 61 metres. The side of the hull near you is drawn clear, and each box in it stands for about five containers.',
      'Only the long waves from the side are worked out, and only they move the ship. The small ones are just drawn.',
      'It goes up and down with the water under its middle, so it always lies as deep as in a calm sea.',
      'The containers weigh ten tonnes each on average.',
      'The hull is worked out as a plain box that is shorter than the ship, because a real hull is narrow at both ends.',
      'Real ships also fill tanks at the bottom with sea water, to bring their weight down.',
    ],
    rule: [
      'When a ship leans, its hull goes deeper on one side, and there the water pushes harder. That turns it back.',
      '= *steadiness* = *B*² / 12*T* + *T* / 2 − *K*',
      '*B* is its width, *T* how deep it lies, and *K* how high its weight is. Below zero, it can’t stand.',
    ],
    picture: { seconds: 4, set: { boxes: 18000, top: 0, waves: 5 } },
    scene: () => import('./world.ts'),
  }),
});
