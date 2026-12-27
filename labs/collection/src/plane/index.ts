import { lab, part } from '@nablara/lab/define';
import { ShellSolver, STORM, StormSolver } from '@nablara/sim/lightning';

const kilovolts = (field: number) =>
  `${(Math.round(field / 1000 / (field > 2e4 ? 5 : 1)) * (field > 2e4 ? 5 : 1)).toLocaleString('en-US')} kV/m`;
const left = (s: { inside: number; without: number }) => (s.without > 0 ? s.inside / s.without : 0);

/** The view from the side of the storm, which is flat. */
export const SIDE = 1;
/** How high the plane flies, in squares of the solver. */
export const UP = 32;

const KILOVOLTS = { unit: 'kV/m', size: 1000, decimals: 0 };

export default lab({
  id: 'plane',
  name: 'Electric field',
  question: 'How can lightning hit a plane and not hurt the people inside?',
  card: ['Bring a charge near a hollow metal ball', 'fly a plane through a thunderstorm'],
  idea: part({
    title: 'Metal pushes the field out',
    intro:
      'A charged ball hangs next to a hollow one. Drag it, and its field moves along. It goes right through plastic. Try metal.',
    solver: () => new ShellSolver(),
    start: { charge: 1e-6, away: 0.24, metal: 0 },
    controls: [
      {
        kind: 'choice',
        key: 'metal',
        label: 'The hollow ball is',
        options: [
          { value: 0, text: 'Plastic' },
          { value: 1, text: 'Metal' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'charge',
        label: 'Charge of the small ball',
        min: -2,
        max: 2,
        step: 0.5,
        ends: ['Minus', 'Plus'],
        unit: 'µC',
        size: 1e-6,
        live: true,
      },
      {
        kind: 'slider',
        key: 'away',
        label: 'Its distance',
        min: 18,
        max: 36,
        step: 1,
        ends: ['Close', 'Far'],
        unit: 'cm',
        size: 0.01,
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.05,
    again: 'Start over',
    goals: [
      {
        text: 'Get rid of the field inside the hollow ball',
        praise:
          'The electrons ran along the metal until nothing pushed them any more. Then nothing is pushed inside, either.',
        reached: (s, p) => p.metal === 1 && Math.abs(p.charge) > 4e-7 && left(s) < 0.1,
        by: [{ metal: 1 }],
      },
      {
        text: 'Drive the electrons to the far side of the metal',
        praise: 'A minus charge pushes them away. The field outside turned round, but inside it is still gone.',
        reached: (s, p) => p.metal === 1 && p.charge < -9e-7 && left(s) < 0.1,
        by: [{ metal: 1, charge: -1.5e-6 }],
      },
    ],
    say: (s, p) => {
      if (p.charge === 0) return 'Without a charge there is no field, inside or outside.';
      if (!p.metal) return 'In plastic the electrons are stuck. The field goes through as if there were nothing.';
      if (left(s) > 0.12) return 'The electrons run, as long as the field pushes them.';
      return p.charge > 0
        ? 'The electrons have crowded on the side of the plus charge. Inside, their field cancels its field.'
        : 'The electrons have run to the far side. Inside, the fields cancel.';
    },
    readouts: [{ label: 'Field left inside', value: (s) => `${Math.round(100 * left(s))}%` }],
    formula: {
      line: '{field} = 9·10⁹ · {charge} / {away}² − {electrons}',
      terms: {
        field: { word: 'field inside', sign: 'E', value: (s) => s.inside, ...KILOVOLTS },
        charge: { word: 'charge', sign: 'Q', value: (_, p) => Math.abs(p.charge), unit: 'µC', size: 1e-6, decimals: 1 },
        away: { word: 'distance', sign: 'r', value: (_, p) => p.away, unit: 'm' },
        electrons: {
          word: 'electrons’ push',
          sign: 'E′',
          value: (s) => s.without - s.inside,
          ...KILOVOLTS,
        },
      },
    },
    key: [
      { mark: 'arrows', color: 'field', text: 'Electric field' },
      { mark: 'dot', color: 'minus', text: 'Electrons (minus)' },
      { mark: 'dot', color: 'plus', text: 'Plus charge' },
    ],
    views: [
      { name: '3D', from: [-0.25, 0.45, 1.7], fit: [3.05, 1.85] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.05, 1.8], flat: true },
    ],
    middle: [0.9, 0, 0],
    fromBelow: true,
    unseen:
      'A charged ball next to a hollow one. The field goes through plastic. In metal the electrons move along the skin until no field is left inside.',
    simplified: [
      'Only 520 electrons stand for the billions of billions that can move in real metal. With so few, a few percent of the field stay.',
      'In real metal they need far less than a billionth of a second. Here you can watch them.',
    ],
    rule: [
      'Charges in metal can move. They stop only when no field pushes them, so in metal at rest there is no field.',
      '= *E* inside = 0',
      'That holds for a hollow ball too, and for a cage or a car. It’s called a Faraday cage.',
    ],
    picture: { seconds: 3, set: { metal: 1, charge: 1.5e-6 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A plane in the way of lightning',
    intro: 'Lightning feels its way down, step by step. The plane’s metal draws it in. What does the cabin notice?',
    place: 'A plane in a thunderstorm',
    day: true,
    solver: () => new StormSolver(),
    start: { across: 48, up: UP, metal: 1, strike: 0 },
    controls: [
      { kind: 'button', key: 'strike', label: 'Lightning', live: true },
      {
        kind: 'slider',
        key: 'across',
        label: 'Where the plane flies',
        min: 16,
        max: 80,
        step: 4,
        ends: ['Left', 'Right'],
        unit: '',
        live: true,
      },
      {
        kind: 'choice',
        key: 'metal',
        label: 'The plane’s skin',
        options: [
          { value: 1, text: 'Metal' },
          { value: 0, text: 'Plastic' },
        ],
        live: true,
      },
    ],
    pace: 1,
    timeLabel: (s) => (s.stage === 1 || s.stage === 2 ? 'Over 70 times slower' : 'Real time'),
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'Let lightning go through a metal plane',
        praise:
          'It came in at one end and left at the other, all along the skin. In the cabin the field stayed at zero.',
        reached: (s, p) => p.metal === 1 && s.stage === 2 && s.hit === 1,
        by: [{ strike: 1 }, 11, { strike: 1 }, 11, { strike: 1 }],
      },
      {
        text: 'Try a plane of plastic, and see what the cabin gets',
        praise: 'Now the field goes right through the cabin. So planes of plastic have a net of metal in their skin.',
        reached: (s, p) => p.metal === 0 && s.strokes > 0 && s.stage > 0 && s.within > 0.3 * s.outside,
        by: [{ metal: 0, strike: 1 }],
      },
    ],
    say: (s, p) => {
      if (s.stage === 0)
        return p.metal
          ? 'The field is strongest where the metal sticks out, such as at the tail fin. Lightning likes such places.'
          : 'A plane of plastic changes nothing. The field goes right through it.';
      if (s.stage === 1)
        return s.hit
          ? 'It has reached the plane, and goes on from there.'
          : 'The lightning feels its way toward the ground.';
      if (!s.hit) return 'It reached the ground and missed the plane. Try again.';
      return p.metal
        ? 'The current ran along the metal skin. The people inside only saw a flash and heard a bang.'
        : 'It went through plastic, which doesn’t lead it around the cabin.';
    },
    readouts: [
      { label: 'Field at the skin', value: (s) => kilovolts(s.outside) },
      { label: 'Field in the cabin', value: (s) => kilovolts(s.within) },
    ],
    formula: {
      line: '{field} = {volts} / {high}',
      terms: {
        field: { word: 'cabin’s field', sign: 'E', value: (s) => s.within, ...KILOVOLTS },
        volts: {
          word: 'voltage',
          sign: 'U',
          value: (s) => s.within * STORM.cell,
          unit: 'kV',
          size: 1000,
          decimals: 0,
        },
        high: { word: 'distance', sign: 'd', value: () => STORM.cell, unit: 'm' },
      },
    },
    key: [
      { mark: 'streak', color: '#ffffff', text: 'Lightning' },
      { mark: 'arrows', color: 'field', text: 'Electric field' },
    ],
    views: [
      { name: '3D', from: [0.72, 0.34, 1.7], fit: [3.9, 2.55] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.9, 2.5], flat: true },
    ],
    middle: [0, 2.45, 0],
    // Further out, the viewer would stand in the hills or in the cloud.
    farthest: 9.5,
    unseen:
      'A plane flies over fields, lakes and hills, under a thundercloud. It passes arrows for the electric field, which stand still in the air. Lightning grows down in many branches, reaches the plane, runs along its metal skin and goes on to the ground. In the cabin there is no field.',
    simplified: [
      'The lightning grows in one flat slice through cloud, plane and ground. Beside it, the arrows show the calm field.',
      'The plane is ten times too big here, and the houses and trees more than twice.',
      'Real lightning would be down in about a sixtieth of a second. Here it is 70 to 800 times slower. Some strokes take longer than others, because each finds its own way.',
      'Real lightning starts deep in the cloud, and planes often set it off themselves.',
      'The voltage between cloud and ground is taken as 60 million volts.',
      'The soft light around the lightning is painted. It fades with the flash. The waves on the water are only drawn.',
    ],
    rule: [
      'Lightning grows most likely where the field is strongest, and that is at tips. All of a metal plane has one voltage.',
      '= *E* = *voltage between two places* / *distance*',
      'With one voltage everywhere, there is no field inside, and so no current through the people.',
    ],
    picture: { seconds: 2.55, set: { strike: 1 } },
    scene: async () => {
      const [{ world }, land, storm] = await Promise.all([
        import('./world.ts'),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('highland')),
        import('@nablara/scene/sky').then(({ loadStorm }) => loadStorm()),
      ]);
      return { default: world(land, storm) };
    },
  }),
});
