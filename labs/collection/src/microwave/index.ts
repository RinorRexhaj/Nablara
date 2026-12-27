import { lab, part } from '@nablara/lab/define';
import { EchoSolver, OvenSolver } from '@nablara/sim/radio';

const warm = (v: number) => `${Math.round(v)} °C`;

export default lab({
  id: 'microwave',
  name: 'Microwave oven',
  question: 'Why does a microwave need a turning plate?',
  card: ['Let a wave meet its own echo', 'warm up your dinner'],
  idea: part({
    title: 'A wave that stands still',
    intro: 'A wave runs into a metal wall. Let the wall throw it back, and watch what the two do together.',
    solver: () => new EchoSolver(),
    start: { back: 0, wave: 0.122 },
    controls: [
      {
        kind: 'slider',
        key: 'back',
        label: 'What the wall throws back',
        min: 0,
        max: 100,
        step: 10,
        ends: ['Nothing', 'All of it'],
        unit: '%',
        size: 0.01,
        live: true,
      },
      {
        kind: 'slider',
        key: 'wave',
        label: 'Length of the waves',
        min: 60,
        max: 160,
        step: 1,
        ends: ['Short', 'Long'],
        unit: 'mm',
        size: 0.001,
        live: true,
      },
    ],
    pace: 0.6,
    timeLabel: 'Slowed four billion times',
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Make places that never move',
        praise:
          'There, wave and echo always cancel. In between they swing twice as far. This is called a standing wave.',
        reached: (_, p) => p.back > 0.95,
        by: [{ back: 1 }],
      },
      {
        text: 'Bring the still places 4 centimetres apart',
        praise: 'They are always half a wave apart. In a microwave oven, that is a little more than 6 centimetres.',
        reached: (_, p) => p.back > 0.75 && Math.abs(p.wave - 0.08) < 0.0021,
        by: [{ back: 1, wave: 0.08 }],
      },
    ],
    say: (_, p) => {
      if (p.back < 0.05) return 'The wave runs to the wall and is swallowed. Every place swings equally far.';
      if (p.back < 0.75)
        return 'Wave and echo add up. At some places they help each other, and at others they work against each other.';
      return p.back > 0.95
        ? 'The black wave runs nowhere. It swings on the spot, and some places never move.'
        : 'Nearly a standing wave. The quiet places still move a little.';
    },
    readouts: [
      {
        label: 'Between two still places',
        value: (_, p) => (p.back > 0.05 ? `${(p.wave * 50).toFixed(1)} cm` : 'there are none'),
      },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'Wave to the wall' },
      { mark: 'line', color: 'minus', text: 'Echo' },
      { mark: 'line', color: 'ink', text: 'Both together' },
      { mark: 'dot', color: 'push', text: 'Never moves' },
    ],
    views: [
      { name: '3D', from: [-0.45, 0.45, 1.6], fit: [3.1, 1.75] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.1, 1.6], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A wave runs to a metal wall and comes back. Together, wave and echo swing on the spot. Every half wave there is a place that never moves.',
    simplified: [
      'The waves are drawn as if they were ropes. Microwaves are swinging electric fields, and nothing is really moved up and down.',
      'They swing 2.45 billion times a second, like those in an oven, whatever length you choose.',
    ],
    rule: [
      'Two equal waves that run against each other make a standing wave.',
      '= *between still places* = *wavelength* / 2',
      '= *wavelength* = *speed of light* / *swings each second*',
    ],
    picture: { seconds: 1.5, set: { back: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Hot spots in your dinner',
    intro: 'The metal walls make standing waves in the oven, too. Switch it on, and watch where the food gets hot.',
    place: 'A microwave oven',
    solver: () => new OvenSolver(),
    start: { turning: 0, power: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'power',
        label: 'Power',
        min: 0,
        max: 1000,
        step: 100,
        ends: ['Off', 'Full'],
        unit: 'W',
        live: true,
      },
      {
        kind: 'choice',
        key: 'turning',
        label: 'The plate',
        options: [
          { value: 0, text: 'Stands still' },
          { value: 1, text: 'Turns' },
        ],
        live: true,
      },
    ],
    pace: 15,
    stepTime: 5,
    again: 'Fresh food',
    goals: [
      {
        text: 'Boil one spot while another is still under 30 °C',
        praise:
          'Hot spots and cold ones, a little more than 6 centimetres apart. That is what the turning plate is for.',
        reached: (s) => s.hottest > 99 && s.coldest < 30,
        by: [{ power: 800 }],
      },
      {
        text: 'Get all of the food above 45 °C, before anything boils',
        praise:
          'Every spot is carried through strong and weak places. It still isn’t even, so stir it once if you can.',
        reached: (s) => s.coldest > 45 && s.hottest < 99.5,
        by: [{ power: 800, turning: 1 }],
      },
    ],
    say: (s, p) => {
      if (p.power === 0)
        return s.hottest > 25
          ? 'The oven is off. The heat spreads very slowly from the hot spots.'
          : 'The food is as cold as the kitchen. Switch the oven on.';
      if (p.turning) return 'The hills of the wave stay where they are, and the plate carries the food through them.';
      return s.hottest > 95
        ? 'Water boils in the hot spots, and right next to them the food is cold.'
        : 'Only the spots under the hills of the wave get warm.';
    },
    readouts: [
      { label: 'Hottest spot', value: (s) => warm(s.hottest) },
      { label: 'Coldest spot', value: (s) => warm(s.coldest) },
      { label: 'On for', value: (s) => `${Math.floor(s.time / 60)} min ${Math.round(s.time % 60)} s` },
    ],
    key: [
      { mark: 'area', color: 'field', text: 'Where the waves are strong' },
      { mark: 'area', color: 'hot', text: 'Hot food' },
    ],
    views: [
      { name: '3D', from: [0.25, 0.75, 1.5], fit: [3.1, 1.9] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.9, 2.2], flat: true },
    ],
    middle: [0, 0.8, 0],
    unseen:
      'Food on a plate in a microwave oven. On a still plate, some spots boil while others stay cold. On a turning plate, the heat is spread in rings and is much more even.',
    simplified: [
      'The waves have the same pattern with and without food. In truth, the food changes it.',
      'All power goes into the food, and it is equally thick everywhere. Real food is warmed only 1 to 2 centimetres deep.',
      'Water that boils away leaves no dry spots here.',
    ],
    rule: [
      'Microwaves pull the water molecules to and fro, and their neighbours brake them. That makes heat.',
      '= *heat* ~ (*swing of the wave*)²',
      'Take out the turning plate and melt some chocolate: twice the way between two hot spots is one wave. With 2.45 billion swings a second, that gives the speed of light.',
    ],
    picture: { seconds: 6, set: { power: 800 } },
    scene: () => import('./world.ts'),
  }),
});
