import { lab, part } from '@nablara/lab/define';
import { AIR_MOLECULE, BOLTZMANN, GasSolver, ZERO_CELSIUS } from '@nablara/sim/gas';

const NANO = 1e-9;
const ROOM_AIR = 20 + ZERO_CELSIUS;
/** Side of the small box, m. */
export const SIDE = 21.5 * NANO;
/** The gap between the two walls of a flask, and how much of the walls we look at, m. */
export const GAP = 36 * NANO;
/** The average speed of a molecule at a temperature, m/s. */
export const speedAt = (heat: number) => Math.sqrt((8 * BOLTZMANN * heat) / (Math.PI * AIR_MOLECULE));

export default lab({
  id: 'gas',
  name: 'Heat',
  question: 'What is heat, really?',
  card: ['Warm up a tiny box of air', 'stop heat from crossing the wall of a flask'],
  idea: part({
    title: 'Heat is motion',
    intro: 'This box is so small that you can see single molecules of air. Warm it up.',
    solver: () => new GasSolver({ size: [SIDE, SIDE, SIDE], count: 240, most: 480, group: 60, memory: 60e-12 }),
    start: { heat: ROOM_AIR, right: 0, room: 1, pumped: 0, share: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'heat',
        label: 'Temperature of the box',
        min: -200,
        max: 1000,
        step: 20,
        ends: ['Colder', 'Hotter'],
        unit: '°C',
        zero: ZERO_CELSIUS,
        live: true,
      },
      {
        kind: 'slider',
        key: 'room',
        label: 'Room for the air',
        min: 30,
        max: 100,
        step: 5,
        ends: ['Squeezed', 'Whole box'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      { kind: 'button', key: 'pumped', label: 'Pump in more air' },
    ],
    pace: 8e-12,
    timeLabel: 'Slowed about 100 billion times',
    stepTime: 4e-12,
    again: 'Start',
    goals: [
      {
        text: 'Make the molecules twice as fast as at the start',
        praise: 'Twice as fast takes four times the heat, counted from the coldest cold there is: −273 °C.',
        reached: (s) => s.heat > 4 * ROOM_AIR * 0.94,
        by: [{ heat: 1000 + ZERO_CELSIUS }, 12],
      },
      {
        text: 'Double the push on the walls without heating',
        praise: 'More hits on the walls make a bigger push. That is what keeps a tyre hard.',
        reached: (s, p, time) =>
          time > 60e-12 && Math.abs(p.heat - ROOM_AIR) < 30 && s.pressure > 2 * START_PUSH * 0.95,
        by: [{ room: 0.4 }, 25],
      },
    ],
    whatNow: 'Now keep some heat where it is.',
    say: (_, p) => {
      if (p.heat < 120) return 'So cold that they crawl. The colder something is, the slower its molecules are.';
      if (p.heat > 900) return 'Hot air. Each molecule flies about twice as fast, and hits the walls hard.';
      if (p.room < 0.7) return 'Less room, so they hit the walls more often. The push goes up.';
      if (p.pumped > 0) return 'More molecules, so more hits on the walls. The push goes up.';
      return 'They fly straight until they hit a wall or each other. Nothing ever slows them down for good.';
    },
    readouts: [
      { label: 'Average speed', value: (s) => `${(Math.round(speedAt(s.heat) / 10) * 10).toLocaleString('en')} m/s` },
      { label: 'Push on the walls', value: (s) => `${(s.pressure / 101325).toFixed(1)} × air pressure` },
    ],
    key: [
      { mark: 'dot', color: 'soft', text: 'Slow molecule' },
      { mark: 'dot', color: 'hot', text: 'Fast molecule' },
      { mark: 'going', color: 'going', text: 'Trail of one of them' },
    ],
    views: [
      { name: '3D', from: [1.4, 0.75, 2.4], fit: [2, 1.8] },
      { name: 'From the side', from: [0, 0, 1], fit: [1.5, 1.25], flat: true },
    ],
    unseen:
      'Small balls fly about in a box and bounce off its walls and each other. When the box gets hotter, they fly faster and push harder on the walls.',
    simplified: [
      'Air is a mix of gases, and most of its molecules are two atoms joined together. Here all are the same round ball, with the average weight.',
      'Molecules also pull on each other a little when they are close. That matters when air gets so cold that it turns liquid, and it is left out.',
      'The box is about 20 millionths of a millimetre wide. The balls are drawn to scale.',
    ],
    rule: [
      'Temperature is how much energy the motion of each molecule has, on average.',
      '= ½*mv*² = ³⁄₂ *kT*',
      'The push on the walls is all the small hits together. Nobody told the computer this law. It comes out when the hits are counted.',
      '= *pV* = *NkT*',
      '*T* counts from −273 °C, where all motion would stop.',
    ],
    picture: { seconds: 2, set: { heat: 700 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'How a flask keeps tea hot',
    intro: 'A flask has two walls with a gap between them. Here is a tiny piece of that gap. Take the air out.',
    place: 'A flask of tea',
    solver: () =>
      new GasSolver({ size: [GAP, 26 * NANO, 26 * NANO], count: 600, most: 600, group: 0, memory: 400e-12 }),
    start: { heat: 90 + ZERO_CELSIUS, right: ROOM_AIR, room: 1, pumped: 0, share: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'share',
        label: 'Air left in the gap',
        min: 0,
        max: 100,
        step: 1,
        ends: ['None', 'All of it'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'heat',
        label: 'The drink',
        min: 0,
        max: 95,
        step: 5,
        ends: ['Ice water', 'Hot tea'],
        unit: '°C',
        zero: ZERO_CELSIUS,
        live: true,
      },
    ],
    pace: 16e-12,
    timeLabel: 'Slowed about 60 billion times',
    stepTime: 8e-12,
    goals: [
      {
        text: 'Keep the tea hot: stop nine tenths of the heat',
        praise: 'With no molecules in the gap, nothing carries the heat across. That is the whole secret of a flask.',
        reached: (_, p) => p.heat > 60 + ZERO_CELSIUS && p.share <= 0.1,
        by: [{ share: 0.05 }, 2],
      },
      {
        text: 'Pour in ice water, with air in the gap, and see where the heat goes',
        praise: 'The heat comes in from the room now. A flask keeps cold drinks cold in just the same way.',
        reached: (s, p, time) => p.heat < 6 + ZERO_CELSIUS && p.share > 0.3 && s.flow < 0 && time > 30e-12,
        by: [{ heat: ZERO_CELSIUS, share: 1 }, 40],
      },
    ],
    say: (_, p) => {
      if (p.share < 0.02) return 'Nothing is left in the gap, so nothing carries heat across it.';
      if (Math.abs(p.heat - ROOM_AIR) < 4) return 'The drink is as warm as the room, so no heat goes either way.';
      if (p.share <= 0.1) return 'Only a few molecules are left to carry heat across the gap.';
      if (p.heat < ROOM_AIR) return 'Molecules carry heat from the warm room to the cold drink.';
      return 'Molecules carry heat from the hot tea to the room. They leave the hot wall fast and the cool wall slowly.';
    },
    readouts: [
      {
        label: 'Heat getting across',
        value: (s) => {
          const share = Math.round((100 * Math.abs(s.flow)) / FULL_FLOW);
          return share < 2 ? 'almost none' : `${share}%, ${s.flow > 0 ? 'out' : 'in'}`;
        },
      },
    ],
    key: [
      { mark: 'dot', color: 'soft', text: 'Slow molecule' },
      { mark: 'dot', color: 'hot', text: 'Fast molecule' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.5, 2.6], fit: [4.1, 2.1] },
      { name: 'Only the gap', from: [0, 0, 1], fit: [1.95, 1.5], aside: 1.15, flat: true },
    ],
    unseen:
      'Molecules in the gap carry heat from the wall with the hot tea to the outer wall. When the air is pumped out, almost no heat gets across.',
    simplified: [
      'The gap of a real flask is about 100,000 times wider. There, taking out half of the air changes little, because the molecules block each other’s way. Only when almost none are left does the heat stop.',
      '100% is the heat that crosses with hot tea at 90 °C and all the air in the gap.',
      'Some heat also crosses as light that we can’t see. That is why the inside of a real flask shines like a mirror. More gets out through the lid.',
      'The molecules are drawn a little bigger than they are.',
    ],
    rule: [
      'Heat goes from hot to cold because fast molecules hit slow ones and give some of their motion away. Through empty space, there is nothing to hit.',
      'Each molecule that crosses the empty gap from one wall to the other and back carries this much energy, on average:',
      '= 2*k* (*T*_hot_ − *T*_cold_)',
    ],
    picture: { seconds: 3 },
    scene: () => import('./world.ts'),
  }),
});

/** The push at the start of part 1, Pa, by the gas law. */
const START_PUSH = (240 * BOLTZMANN * ROOM_AIR) / SIDE ** 3;
/** What crosses at the start of part 2, W/m². A test checks that the molecules still add up to it. */
export const FULL_FLOW = 4.8e6;
