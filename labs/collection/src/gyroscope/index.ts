import { lab, part } from '@nablara/lab/define';
import { CITIES_ARE, EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import { ABOUT_AXLE, type GyroParams, GyroSolver, STATION, StationSolver, WHEEL } from '@nablara/sim/gyro';

const TURN = 2 * Math.PI;
const DEGREE = Math.PI / 180;
const degrees = (radians: number) => `${Math.round(radians / DEGREE)}°`;

/** The pull of the wheel's weight, and of the extra one at the end, times how far out each hangs. */
const twist = ({ load }: GyroParams) => (WHEEL.mass * WHEEL.axle + load * 2 * WHEEL.axle) * 9.81;

export default lab({
  id: 'gyroscope',
  name: 'Gyroscope',
  question: 'Why doesn’t a spinning wheel fall over?',
  card: ['Hang a spinning wheel by one end', 'turn a space station without fuel'],
  idea: part({
    title: 'Held at one end, and still up',
    intro: 'A bicycle wheel turns on an axle that is held at one end only. Nothing else holds it.',
    solver: () => new GyroSolver(),
    start: { spin: 5 * TURN, load: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'spin',
        label: 'Spin of the wheel',
        min: 0,
        max: 12,
        step: 0.5,
        ends: ['None', 'Fast'],
        unit: 'turns a second',
        size: TURN,
      },
      {
        kind: 'slider',
        key: 'load',
        label: 'Weight at the end',
        min: 0,
        max: 1.5,
        step: 0.1,
        ends: ['None', 'Heavy'],
        unit: 'kg',
      },
    ],
    pace: 1,
    again: 'Let go',
    ended: (s) => s.fell > 0,
    goals: [
      {
        text: 'Let go of the wheel while it doesn’t spin',
        praise: 'It falls, as anything would. So it’s the spin that keeps the wheel up.',
        reached: (s) => s.fell > 0,
        by: [{ spin: 0 }],
      },
      {
        text: 'Make it swing all the way round in under three seconds',
        praise: 'A stronger pull or less spin takes it round faster. But with too little spin, it falls.',
        reached: (s, _, time) => !s.fell && Math.abs(s.round) > TURN && time < 3,
        by: [{ load: 1, spin: 4 * TURN }],
      },
    ],
    say: (s, p) => {
      if (s.fell) return 'It fell. Its spin was too small to turn the pull aside.';
      if (p.spin < 0.1) return 'Without spin, it falls at once.';
      if (p.spin < 2.6 * TURN || p.load > 0.7) return 'It sinks and rises while it goes round. Its weight almost wins.';
      return 'Its weight pulls down, and yet it goes round sideways. That’s what a pull does to something that spins.';
    },
    readouts: [
      {
        label: 'Once round takes',
        value: (s, _, time) =>
          Math.abs(s.round) < 0.3 || s.fell ? '–' : `${((time * TURN) / Math.abs(s.round)).toFixed(1)} s`,
      },
    ],
    formula: {
      line: '{round} = {twist} / {spin}',
      terms: {
        round: {
          word: 'turns round',
          sign: 'Ω',
          value: (s, p) => twist(p) / (s.fell ? NaN : p.spin * ABOUT_AXLE),
          unit: 'rad/s',
        },
        twist: { word: 'twist', sign: 'τ', value: (_, p) => twist(p), unit: 'N·m' },
        spin: { word: 'spin', sign: 'L', value: (_, p) => p.spin * ABOUT_AXLE, unit: 'kg·m²/s' },
      },
    },
    key: [
      { mark: 'push', color: 'push', text: 'Pull of its weight' },
      { mark: 'path', color: 'plus', text: 'Path of the axle’s end' },
    ],
    views: [
      { name: '3D', from: [0.6, 0.55, 1.6], fit: [3.1, 2.25] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [2.8, 2.5], flat: true },
    ],
    middle: [0, 0.1, 0],
    unseen:
      'A spinning wheel hangs by one end of its axle. It doesn’t fall: it slowly swings round its support. Without spin, it falls at once.',
    simplified: [
      'Nothing rubs. A real wheel slows down, swings round faster and faster, and falls in the end.',
      'The wheel is a thin ring, and the axle has no weight.',
    ],
    rule: [
      'A pull adds spin of its own, and that spin points sideways. Added to a large spin along the axle, it only changes where the axle points.',
      '= *turns round* = *weight* · *lever* / *spin*',
      'So a faster wheel swings round more slowly. Without spin there is nothing to add to, and the wheel falls.',
    ],
    picture: { seconds: 5 },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Turning without fuel',
    intro: 'Four heavy wheels spin inside the space station. Tip them, and the whole station answers.',
    place: 'The Space Station',
    solver: () => new StationSolver(),
    start: { tilt: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'tilt',
        label: 'Tip the wheels',
        min: -90,
        max: 90,
        step: 5,
        ends: ['Up', 'Down'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
    ],
    pace: 600,
    timeLabel: '10 minutes every second',
    stepTime: 300,
    again: 'Start over',
    goals: [
      {
        text: 'Turn the station by a quarter, and stop it there',
        praise: 'It turned 400 tonnes with no fuel. To stop, the wheels had to stand up again.',
        reached: (s) =>
          Math.abs(Math.abs(s.turned) - Math.PI / 2) < 6 * DEGREE && Math.abs(s.turning) < 1e-9 && s.most > 1,
        by: [{ tilt: 60 * DEGREE }, 20.7, { tilt: 0 }],
      },
      {
        text: 'Then bring it back to where it began',
        praise: 'All of it can be undone. The wheels never lost their spin, and nothing was used up.',
        reached: (s) => s.most > 1 && Math.abs(s.turned) < 6 * DEGREE && Math.abs(s.turning) < 1e-9,
        by: [{ tilt: 60 * DEGREE }, 15, { tilt: -60 * DEGREE }, 16, { tilt: 0 }],
      },
    ],
    say: (s) => {
      if (Math.abs(s.turning) < 1e-7)
        return Math.abs(s.turned) < 0.02
          ? 'The wheels cancel each other: two spin one way, and two the other. So the station keeps still.'
          : 'The wheels stand as at the start, so the station stands still again.';
      return `The wheels now spin a little ${s.tilt > 0 ? 'downward' : 'upward'}. To make up for that, the station turns the other way.`;
    },
    readouts: [
      { label: 'It has turned', value: (s) => degrees(s.turned) },
      { label: 'It turns at', value: (s) => `${Math.abs((s.turning / DEGREE) * 3600).toFixed(0)}° an hour` },
      {
        label: 'Time',
        value: (_, __, time) =>
          `${Math.floor(time / 3600)} h ${String(Math.floor((time % 3600) / 600) * 10).padStart(2, '0')} min`,
      },
    ],
    formula: {
      line: '{station} = 4 · {wheel} · sin({tilt})',
      terms: {
        station: { word: 'station’s spin', sign: 'L', value: (s) => STATION.inertia * s.turning, unit: 'N·m·s' },
        wheel: { word: 'wheel’s spin', sign: 'h', value: () => STATION.spin, unit: 'N·m·s' },
        tilt: { word: 'tilt', sign: 'β', value: (s) => s.tilt, unit: '°', size: DEGREE, decimals: 0 },
      },
    },
    key: [
      { mark: 'going', color: 'going', text: 'Spin of each wheel' },
      { mark: 'dash', color: 'soft', text: 'Where the station pointed first' },
      { mark: 'line', color: 'ink', text: 'Where it points now' },
      { mark: 'dot', color: 'going', text: 'The station, from far away' },
    ],
    views: [
      { name: '3D', from: [0.7, 0.66, 1.7], fit: [3.75, 2.15] },
      { name: 'From above', from: [0.001, 1, 0.02], fit: [3.5, 3.1], flat: true },
      { name: 'Far away', from: [0.5, 0.3, 1.7], fit: [2.2, 2.15] },
    ],
    middle: [0, 0.05, 0],
    unseen:
      'The Space Station floats above Earth, with solar wings on a long beam and rooms below it. In the middle of the beam, a part is cut open. In it stand four wheels, each in a frame that can tip over. When its four wheels are tipped, the whole station slowly turns the other way. When they stand up again, it stops.',
    simplified: [
      'The four wheels are drawn about twelve times too large. In truth each is 64 cm wide. The part that holds them is enlarged too, and cut open.',
      'The station is our own simpler drawing. In the real one, the wheels sit in a frame of their own, on top of one of the rooms.',
      'The real wheels spin 110 times a second. Here you see about one turn a second.',
      'In ten minutes the station flies a ninth of the way round Earth. Up close, Earth is drawn standing still.',
      'Earth’s clouds are made up. From far away, the dot is about a thousand times bigger than the station.',
      `${EARTH_IS} ${CITIES_ARE}`,
      'Air and gravity also twist the station a little. Its wheels have to make up for that all day long.',
      'The wheels can only take up so much spin. When they can’t take more, the station does use fuel.',
    ],
    rule: [
      'No twist comes from outside, so all the spin inside the station adds up to the same number for ever. What the wheels gain in one direction, the station gets in the other.',
      '= *spin of the station* = 4 · *spin of a wheel* · sin(*tilt*)',
      'NASA once turned the whole station by 180 degrees like this, on 3 March 2007.',
    ],
    picture: { seconds: 6, set: { tilt: 50 * DEGREE } },
    scene: async () => {
      const [{ world }, station] = await Promise.all([
        withEarth(import('./world.ts'), ['relief', 'lights', 'below']),
        import('./station.ts').then(({ makeStation }) => makeStation()),
      ]);
      return { default: world(station) };
    },
  }),
});
