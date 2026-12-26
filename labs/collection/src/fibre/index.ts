import { lab, part } from '@nablara/lab/define';
import { BIT, BITS, CABLE, CableSolver, RodSolver, readMessage, stays } from '@nablara/sim/fibre';

const DEGREE = Math.PI / 180;
const percent = (v: number) => (v > 0.9995 ? '100%' : v < 0.001 ? '0%' : `${(100 * v).toFixed(v < 0.1 ? 1 : 0)}%`);
const amplifiers = (apart: number) => Math.round(CABLE.long / apart) - 1;

export default lab({
  id: 'fibre',
  name: 'Glass fibre',
  question: 'How does light carry the internet under the sea?',
  card: ['Trap light in a rod of glass', 'send a message across an ocean'],
  idea: part({
    title: 'Light that can’t get out',
    intro:
      'Light runs through a rod of clear glass. Nothing is painted on its sides. Tilt the light until it stays in.',
    solver: () => new RodSolver(),
    start: { tilt: 60 * DEGREE, around: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'tilt',
        label: 'Tilt of the light',
        min: 0,
        max: 80,
        step: 2,
        ends: ['Along the rod', 'Steep'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'choice',
        key: 'around',
        label: 'Around the glass is',
        options: [
          { value: 0, text: 'Air' },
          { value: 1, text: 'Water' },
          { value: 2, text: 'Other glass' },
        ],
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'Get all of the light to the far end, with some bounces on the way',
        praise: 'If light hits the wall flat enough, all of it is thrown back. No metal mirror is that good.',
        reached: (s, p) => p.around === 0 && s.bounces > 2 && s.keeps > 0.99999,
        by: [{ tilt: 40 * DEGREE }],
      },
      {
        text: 'Do it with other glass around the rod',
        praise: 'Real fibres are made like this. Glass around glass keeps dirt and scratches away from the light.',
        reached: (s, p) => p.around === 2 && s.bounces > 0 && s.keeps > 0.99999,
        by: [{ around: 2, tilt: 10 * DEGREE }],
      },
    ],
    say: (s, p) => {
      if (s.bounces === 0) return 'The light goes nearly straight to the end, and never touches a wall.';
      if (p.tilt < stays(p.around)) return 'The light can’t get out. Every bounce keeps all of it.';
      return `Too steep: at each bounce ${percent(1 - s.keeps)} of the light gets out through the wall.`;
    },
    readouts: [
      { label: 'Each bounce keeps', value: (s) => percent(s.keeps) },
      { label: 'At the far end', value: (s) => percent(s.arrives) },
      { label: 'It stays in below', value: (_, p) => `${(stays(p.around) / DEGREE).toFixed(0)}°` },
    ],
    key: [{ mark: 'line', color: '#e0322d', text: 'Light. Thinner means weaker' }],
    views: [
      { name: '3D', from: [0.4, 0.4, 1.7], fit: [3.15, 1.5] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.15, 1.5], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A beam of light zigzags through a rod of glass. When it is steep, some of it gets out at each bounce. When it is flat, all of it is thrown back every time.',
    simplified: [
      'The light stays in one flat slice through the rod. Real light can also wind around the axis.',
      'The glass is perfectly clear. A real fibre loses about half of its light in 15 kilometres.',
    ],
    rule: [
      'Light that comes out of glass bends away from the straight line. If it would have to bend by more than 90°, it can’t come out at all.',
      '= cos(*steepest tilt*) = *n* outside / *n* of the glass',
      '*n* says how many times slower light is: 1.5 in this glass, 1.33 in water, 1 in air.',
    ],
    picture: { seconds: 1, set: { tilt: 40 * DEGREE } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A word through 6,000 km of glass',
    intro:
      'Pulses of light carry the word HELLO. The glass weakens them. Amplifiers help, but each one adds some noise.',
    place: 'A cable under the ocean',
    solver: () => new CableSolver(),
    start: { apart: 200, power: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'apart',
        label: 'Between two amplifiers',
        min: 40,
        max: 200,
        step: 20,
        ends: ['Many of them', 'Few'],
        unit: 'km',
      },
      {
        kind: 'slider',
        key: 'power',
        label: 'Strength of the light',
        min: 1,
        max: 4,
        step: 1,
        ends: ['Weak', 'Strong'],
        unit: 'mW',
      },
    ],
    pace: 0.005,
    timeLabel: 'Slowed 200 times',
    stepTime: 0.0005,
    again: 'Send again',
    ended: (s) => s.done === BITS.length,
    goals: [
      {
        text: 'Get the whole word across without a mistake',
        praise: 'Many small steps beat a few large ones: a pulse must never sink so low that the noise can hide it.',
        reached: (s) => s.done === BITS.length && s.wrong === 0,
        by: [{ apart: 80 }],
      },
      {
        text: 'Do it with fewer than 45 amplifiers',
        praise:
          'Stronger light goes further. But more power has to come through the cable, and strong light disturbs itself.',
        reached: (s, p) => s.done === BITS.length && s.wrong === 0 && amplifiers(p.apart) < 45,
        by: [{ apart: 140, power: 4 }],
      },
    ],
    say: (s) => {
      if (s.done === BITS.length)
        return s.wrong
          ? `${s.wrong} of ${BITS.length} pulses were read wrong. The noise was too strong.`
          : 'Every pulse was read right.';
      if (s.done > 0) return 'The pulses arrive. A high one counts as 1, and a low one as 0.';
      return s.gone < 1200
        ? 'Light for 1, darkness for 0. Seven of them make a letter.'
        : 'Between amplifiers the pulses shrink. Each amplifier makes them, and their noise, large again.';
    },
    readouts: [
      { label: 'Arrived', value: (s) => readMessage(s.arrived) },
      {
        label: 'On the way for',
        value: (s) => `${((1000 * Math.min(s.gone, CABLE.long + BITS.length * BIT)) / CABLE.pace).toFixed(0)} ms`,
      },
      { label: 'Amplifiers', value: (_, p) => `${amplifiers(p.apart)}` },
    ],
    key: [
      { mark: 'line', color: '#ff4a45', text: 'How strong the light is' },
      { mark: 'dot', color: 'ink', text: 'Amplifiers' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.3, 1.7], fit: [4.7, 1.9] },
      { name: 'From the side', from: [0, 0, 1], fit: [4.5, 1.8], flat: true },
    ],
    middle: [0, 1.15, 0],
    unseen:
      'A cable on the floor of an ocean between two coasts. Pulses of light run through it, get weaker, and are made strong again by amplifiers. At the other end they are read as letters.',
    simplified: [
      'The ocean is drawn far too deep for its width. The pulses are 90 km apart here. Real ones follow each other within millimetres.',
      'The noise comes from the amplifiers alone. A real cable also repairs many mistakes with clever codes.',
    ],
    rule: [
      'After 100 km, one hundredth of the light is left. After another 100 km, one hundredth of that.',
      '= *left* = 10^−*km* / 50^',
      'An amplifier can’t tell light from noise. The further apart they are, the more each of them has to add.',
    ],
    picture: { seconds: 5, set: { apart: 100, power: 2 } },
    scene: () => import('./world.ts'),
  }),
});
