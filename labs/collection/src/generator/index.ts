import { lab, part } from '@nablara/lab/define';
import { AIR, CRANK, CrankSolver, type TurbineParams, TurbineSolver, type TurbineState } from '@nablara/sim/magnets';

/** The power that counts for a goal: in gusts the mean, so that a single one isn't enough. */
const steady = (s: TurbineState, p: TurbineParams) => (p.gusts ? s.mean : s.power);

const watts = (power: number) =>
  power < 1e6 ? `${Math.round(power / 1e4) * 10} kW` : `${(power / 1e6).toFixed(1)} MW`;

/** One lit window stands for this much power, W. That is about 240 homes in the EU, which use 3,600 kWh a year each. */
export const WINDOW = 1e5;

export default lab({
  id: 'generator',
  name: 'Wind turbine',
  question: 'How does a wind turbine make electricity?',
  card: ['Turn a crank and light a lamp', 'stand a wind turbine in the wind'],
  idea: part({
    title: 'Turn a magnet, get a current',
    intro: 'A magnet turns between two coils of wire. You turn the crank, and the lamp hangs on the wire.',
    solver: () => new CrankSolver(),
    start: { speed: 0.5, wires: 200, lamp: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'speed',
        label: 'Turn the crank',
        min: 0,
        max: 4,
        step: 0.5,
        ends: ['Not at all', 'Fast'],
        unit: 'turns a second',
        live: true,
      },
      {
        kind: 'slider',
        key: 'wires',
        label: 'Windings of the coils',
        min: 50,
        max: 500,
        step: 50,
        ends: ['Few', 'Many'],
        unit: '',
        live: true,
      },
      {
        kind: 'choice',
        key: 'lamp',
        label: 'The lamp is',
        options: [
          { value: 1, text: 'Connected' },
          { value: 0, text: 'Cut off' },
        ],
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Make the lamp shine with at least one watt',
        praise: 'Faster turning and more windings both help. The field in the coils has to change as fast as it can.',
        reached: (s) => s.glow > 1,
        by: [{ speed: 4, wires: 300 }],
      },
      {
        text: 'Turn the crank fast, and with no effort at all',
        praise: 'Without a current, nothing holds the magnet back. All the light of the lamp comes out of your arm.',
        reached: (s, p) => p.speed >= 2 && s.turning > 10 && s.hard < 0.002,
        by: [{ speed: 3, lamp: 0 }],
      },
    ],
    say: (s, p) => {
      if (p.speed === 0)
        return 'The magnet stands still. Its field doesn’t change, so there is no current, however strong it is.';
      if (!p.lamp) return 'There is a voltage, but no way round for a current. The crank turns by itself.';
      if (s.glow > 0.8) return 'The lamp shines brightly, and the crank is hard to turn.';
      return s.glow > 0.05
        ? 'The field in the coils keeps changing, and that drives a current to and fro through the lamp.'
        : 'There is a current, but the lamp needs more to glow.';
    },
    readouts: [
      { label: 'Light and heat of the lamp', value: (s) => `${s.glow.toFixed(1)} W` },
      { label: 'Your arm has to push with', value: (s) => `${((s.hard / 0.12 / 9.81) * 1000).toFixed(0)} g` },
    ],
    chart: { label: 'Voltage', value: (s) => s.volts, from: -13, to: 13, seconds: 3 },
    formula: {
      line: '{volts} = {wires} · {field} · {area} · 2π · {speed}',
      terms: {
        volts: {
          word: 'highest voltage',
          sign: 'U',
          value: (s, p) => p.wires * CRANK.field * CRANK.area * s.turning,
          unit: 'V',
        },
        wires: { word: 'windings', sign: 'N', value: (_, p) => p.wires },
        field: { word: 'field', sign: 'B', value: () => CRANK.field, unit: 'T' },
        area: { word: 'area', sign: 'A', value: () => CRANK.area, unit: 'm²' },
        speed: { word: 'turns a second', sign: 'f', value: (s) => s.turning / (2 * Math.PI) },
      },
    },
    key: [
      { mark: 'line', color: 'field', text: 'Field of the magnet' },
      { mark: 'area', color: 'ink', text: 'North end' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.45, 1.7], fit: [2.75, 1.75] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.75, 1.7], flat: true },
    ],
    middle: [0, 0.15, 0],
    fromBelow: true,
    unseen:
      'A magnet turns between two coils, and a lamp glows. The faster it turns, the brighter the lamp gets, and the harder it is to turn.',
    simplified: [
      'The coils have no iron in them here. With iron, real generators catch far more of the field.',
      'The crank is 12 cm long, and its bearings don’t rub at all.',
      'A real lamp gets dark and bright with every half turn. Here you see the mean.',
    ],
    rule: [
      'Only a *changing* field drives a current. The faster it changes, and the more windings it goes through, the higher the voltage.',
      '= *voltage* = *windings* · *change of the field each second*',
      'The current is a magnet too, and it always works against the change that made it. So you have to push.',
    ],
    picture: { seconds: 3.1, set: { speed: 3, wires: 400 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Taking power out of moving air',
    intro:
      'The wind turns the crank now. Change the wind and the size of the blades, and see how much power comes out.',
    place: 'A wind turbine',
    day: true,
    solver: () => new TurbineSolver(),
    start: { wind: 6, blade: 30, gusts: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'wind',
        label: 'Wind',
        min: 0,
        max: 20,
        step: 1,
        ends: ['Calm', 'Storm'],
        unit: 'm/s',
        live: true,
      },
      {
        kind: 'slider',
        key: 'blade',
        label: 'Length of a blade',
        min: 20,
        max: 80,
        step: 5,
        ends: ['Short', 'Long'],
        unit: 'm',
      },
      {
        kind: 'choice',
        key: 'gusts',
        label: 'The wind blows',
        options: [
          { value: 1, text: 'In gusts' },
          { value: 0, text: 'Evenly' },
        ],
        live: true,
      },
    ],
    pace: 4,
    stepTime: 1,
    again: 'Start over',
    goals: [
      {
        text: 'Make 5 megawatts',
        praise:
          'Twice the wind gives eight times the power, and twice the blade gives four times. So turbines grow, and go out to sea.',
        reached: (s, p) => steady(s, p) > 5e6,
        by: [{ wind: 13, blade: 70 }],
      },
      {
        text: 'Make half a megawatt out of a weak wind of 6 metres a second',
        praise: 'Long blades catch the wind of a huge circle. That is worth more than any trick with their shape.',
        reached: (s, p) => p.wind <= 6 && steady(s, p) > 0.5e6,
        by: [{ wind: 6, blade: 60 }],
      },
    ],
    say: (s, p) => {
      if (p.wind < 3) return 'There is too little wind. The turbine stands and waits.';
      const caught = steady(s, p) / (Math.PI * p.blade ** 2);
      // In gusts the sentence stays the same while they come and go.
      if (p.gusts && caught <= 380) {
        if ((s.turning * p.blade) / p.wind < 4.5) return 'The wind sets the heavy blades turning. That takes a while.';
        return p.blade < 50
          ? 'Watch a gust come over the grass. The blades catch more power, speed up, and only then make more.'
          : 'Gusts come and go. Blades this long and heavy hardly turn faster, but the power still changes.';
      }
      if (caught < 380 && s.share < 0.4) return 'The wind sets the heavy blades turning. That takes a while.';
      if (caught > 380)
        return 'The wind is stronger than it needs. It turns its blades a little out of the wind, or it would break.';
      return 'The blades slow the wind down, and take almost half of its energy.';
    },
    readouts: [
      { label: 'Wind now', value: (s) => `${s.wind.toFixed(1)} m/s` },
      { label: 'Power made', value: (s) => watts(s.power) },
      { label: 'Tips of the blades', value: (s, p) => `${Math.round((s.turning * p.blade * 3.6) / 10) * 10} km/h` },
    ],
    formula: {
      line: '{power} = ½ · {air} · {circle} · {wind}³ · {share}',
      terms: {
        power: {
          word: 'power caught',
          sign: 'P',
          value: (s, p) => s.share * TurbineSolver.wind({ wind: s.wind, blade: p.blade }),
          unit: 'MW',
          size: 1e6,
        },
        air: { word: 'air', sign: 'ρ', value: () => AIR, unit: 'kg/m³' },
        circle: { word: 'circle', sign: 'A', value: (_, p) => Math.PI * p.blade ** 2, unit: 'm²' },
        wind: { word: 'wind', sign: 'v', value: (s) => s.wind, unit: 'm/s' },
        share: { word: 'share', sign: 'C', value: (s) => s.share },
      },
    },
    key: [
      { mark: 'streak', color: '#ffffff', text: 'Wind. Shorter lines are slower' },
      { mark: 'pane', color: '#ffd257', text: 'Power for about 240 homes' },
    ],
    views: [
      { name: '3D', from: [1.15, 0.5, 1.75], fit: [3.2, 2.85] },
      { name: 'From the front', from: [1, 0.12, 0.001], fit: [3.1, 2.8] },
    ],
    middle: [-0.4, 1.95, 0],
    farthest: 13,
    unseen:
      'A wind turbine in green country, with wooded hills, fields, a river with a small lake, and a village. Gusts run over the grass and bend the trees. The air behind its blades is slower than in front, because the blades have taken energy out of it. The more power it makes, the more windows light up.',
    simplified: [
      'It takes 45% of the wind’s energy at best. That is what good real ones reach.',
      'Its blades always face the wind, and the wind is as strong near the ground as high up. Its gusts come again after 1.2 km of air.',
      'Where the air goes, and how it turns behind the blades, is worked out. The whirls from their tips, the river, and how grass and trees move are only drawn.',
      'The blue of the sky follows how air really scatters sunlight. Mist and clouds are only drawn.',
      'The houses are drawn larger than they are. One lit window stands for the power that about 240 homes use on average in Europe.',
    ],
    rule: [
      'The power in the wind grows with the circle that the blades sweep, and with the third power of the wind.',
      '= *P* = ½ ρ *A* *v*³ · *share*',
      'Nobody can take all of it: then the air would stand still behind the blades, and no new air could come. The limit is 59%.',
    ],
    picture: { seconds: 45, set: { wind: 11, blade: 60 } },
    scene: async () => {
      const [{ world }, land] = await Promise.all([
        import('./world.ts'),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('farmland')),
      ]);
      return { default: world(land) };
    },
  }),
});
