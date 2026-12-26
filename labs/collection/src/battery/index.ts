import { lab, part } from '@nablara/lab/define';
import { CellSolver, ChargeSolver } from '@nablara/sim/lithium';

/** Charging at this power, W, would fill an empty phone battery of 3 ampere hours in one hour. */
const FULL_HOUR = 11.6;
const percent = (v: number) => `${Math.round(100 * v)}%`;
const minutes = (seconds: number) => `${Math.floor(seconds / 60)} min`;

export default lab({
  id: 'battery',
  name: 'Battery',
  question: 'How does a battery push electricity?',
  card: ['Let lithium change sides', 'charge a phone as fast as you dare'],
  idea: part({
    title: 'Lithium wants to the other side',
    intro:
      'Lithium sits between layers of carbon, but it would rather be on the right. The way there splits it in two.',
    solver: () => new CellSolver(),
    start: { joined: 0, strong: 2 },
    controls: [
      {
        kind: 'choice',
        key: 'joined',
        label: 'Connect to the wire',
        options: [
          { value: 0, text: 'Nothing' },
          { value: 1, text: 'A lamp' },
          { value: 2, text: 'A charger' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'strong',
        label: 'Strength of the lamp or charger',
        min: 1,
        max: 4,
        step: 1,
        ends: ['Weak', 'Strong'],
        unit: '',
        live: true,
      },
    ],
    pace: 600,
    stepTime: 200,
    again: 'Full battery',
    goals: [
      {
        text: 'Use up half of the battery',
        praise:
          'Each lithium ion went through the liquid. Its electron can’t swim there, so it had to go through your lamp.',
        reached: (s) => s.full < 0.5,
        by: [{ joined: 1, strong: 4 }],
      },
      {
        text: 'Then fill it up again',
        praise: 'The charger pushes the electrons back, and the ions follow. That takes more energy than the lamp got.',
        reached: (s) => s.least < 0.5 && s.full > 0.95,
        by: [{ joined: 1, strong: 4 }, 9, { joined: 2, strong: 4 }],
      },
    ],
    say: (s, p) => {
      if (p.joined === 0)
        return 'The electrons have no way to the other side. So the ions stay as well, and nothing happens.';
      if (p.joined === 1)
        return s.full > 0.02
          ? 'Ions pass through the liquid, and electrons through the lamp. The lithium gets what it wants.'
          : 'All lithium has changed sides. The battery is empty.';
      return s.full < 0.999
        ? 'The charger pulls electrons to the left. The ions follow them, back between the layers of carbon.'
        : 'The battery is full again.';
    },
    readouts: [
      { label: 'Battery', value: (s) => percent(s.full) },
      { label: 'Voltage', value: (s) => `${s.volts.toFixed(2)} V` },
      { label: 'Current', value: (s) => `${Math.abs(s.current).toFixed(1)} A` },
    ],
    key: [
      { mark: 'dot', color: 'plus', text: 'Lithium ions' },
      { mark: 'dot', color: 'minus', text: 'Electrons' },
      { mark: 'line', color: 'shade', text: 'Layers of carbon' },
      { mark: 'line', color: 'field', text: 'Layers of metal oxide' },
    ],
    views: [
      { name: '3D', from: [0.3, 0.3, 1.5], fit: [2.9, 2.1] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.9, 2.1], flat: true },
    ],
    middle: [0, 0.3, 0],
    fromBelow: true,
    unseen:
      'A battery with two stacks of layers and a liquid between them. Lithium ions pass through the liquid from left to right. For each ion, one electron goes through the wire above and lights the lamp. A charger drives both back.',
    simplified: [
      'Each ball stands for a huge number of ions: about 2% of the battery.',
      'A thin film keeps the two sides apart, so that they never touch. It isn’t drawn.',
      'The voltage follows a typical curve. Each kind of battery has its own.',
    ],
    rule: [
      'The voltage tells how much energy each electron gets for its trip.',
      '= *energy* = *charge* · *voltage*',
      'About 4 volts is a lot for one step: that is why lithium batteries are so light.',
    ],
    picture: { seconds: 5, set: { joined: 1, strong: 3 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Fast charging, seen from inside',
    intro: 'This is one grain of carbon in a phone battery, cut open. Lithium enters from outside and drifts inward.',
    place: 'A grain in the battery of a phone',
    solver: () => new ChargeSolver(),
    start: { rate: 8 / FULL_HOUR, warm: 25 },
    controls: [
      {
        kind: 'slider',
        key: 'rate',
        label: 'Charging power',
        min: 0,
        max: 36,
        step: 2,
        ends: ['Off', 'Very fast'],
        unit: 'W',
        size: 1 / FULL_HOUR,
        live: true,
      },
      {
        kind: 'slider',
        key: 'warm',
        label: 'Temperature of the battery',
        min: 0,
        max: 45,
        step: 5,
        ends: ['Freezing', 'Hot'],
        unit: '°C',
        live: true,
      },
    ],
    pace: 120,
    stepTime: 60,
    again: 'Charge again',
    ended: (s) => s.mean + s.metal > 0.985,
    goals: [
      {
        text: 'Charge it to 80% within 35 minutes, without any metal',
        praise:
          'Warm grains take in lithium faster. And near the end you have to slow down: phones do that by themselves.',
        reached: (s) => s.mean >= 0.8 && s.time <= 35 * 60 && s.metal < 1e-4,
        by: [{ rate: 28 / FULL_HOUR, warm: 45 }],
      },
      {
        text: 'Find out what goes wrong when you charge a cold battery fast',
        praise:
          'The surface was full, so lithium piled up outside as metal. That harms the battery, and can even short it.',
        reached: (s) => s.metal > 0.02,
        by: [{ rate: 36 / FULL_HOUR, warm: 0 }],
      },
    ],
    say: (s, p) => {
      if (s.metal > 1e-4) return 'The surface is full. Lithium that finds no place turns to metal on the outside.';
      if (p.rate === 0) return 'Nothing comes in. The lithium in the grain spreads out evenly.';
      if (s.surface > 0.9) return 'The surface is nearly full, though there is still room inside. Slow down!';
      return p.warm < 12
        ? 'In the cold, lithium drifts slowly. It gets crowded near the surface.'
        : 'Lithium enters at the surface and drifts to the middle.';
    },
    readouts: [
      { label: 'Charge', value: (s) => percent(s.mean) },
      { label: 'Time', value: (s) => minutes(s.time) },
      { label: 'Surface is full to', value: (s) => percent(s.surface) },
    ],
    chart: { label: 'Charge', value: (s) => s.mean, from: 0, to: 1, seconds: 4800 },
    key: [
      { mark: 'dot', color: 'plus', text: 'Lithium' },
      { mark: 'area', color: 'soft', text: 'Lithium turned to metal' },
    ],
    views: [
      { name: '3D', from: [0.95, 0.5, 1.1], fit: [2.8, 2.05] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.8, 2.05], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A round grain of carbon, cut open. While the battery charges, lithium enters through its surface and drifts to the middle. When it is charged too fast or too cold, the surface fills up, and lithium metal grows on it.',
    simplified: [
      'One grain stands for the billions in a battery. They are all equally large here.',
      'The liquid around the grain, and the other side of the battery, are taken as fast enough.',
      'How fast lithium drifts is a typical value. It differs from battery to battery.',
    ],
    rule: [
      'The lithium at the surface runs ahead of the mean. By how much depends on the power and on the size of the grain.',
      '= *surface* − *mean* = *power* · *radius*² / (15 · *drift*)',
      'So makers use small grains for fast charging, and phones warm their battery first.',
    ],
    picture: { seconds: 11, set: { rate: 18 / FULL_HOUR } },
    scene: () => import('./world.ts'),
  }),
});
