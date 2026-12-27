import { lab, part } from '@nablara/lab/define';
import { CAR, COIL, DriveSolver, type DriveState, LoopSolver } from '@nablara/sim/magnets';

const TURN = 2 * Math.PI;
/** The motor is always drawn this many times slower than it turns, or it would only be a grey blur. From close by, in the second of the views, everything is. */
export const SLOWER = 60;
export const CLOSE = 1;
/** The coil of the small motor has a weak field, which is drawn this many times too strong. */
export const COIL_SHOWN = 100;

/** What the wheels push the road back with, N. */
const push = (s: DriveState) => (CAR.grip * s.current * CAR.gear) / CAR.wheel;

export default lab({
  id: 'motor',
  name: 'Electric motor',
  question: 'What turns the wheels of an electric car?',
  card: ['Send a current through a coil', 'drive an electric car'],
  idea: part({
    title: 'A coil that never comes to rest',
    intro: 'A coil hangs between two magnets. A current makes it a magnet too, so the other two turn it.',
    solver: () => new LoopSolver(),
    start: { volts: 3, field: 0.3, swap: 0, apart: 0 },
    arrival: { from: { apart: 1 }, seconds: 3 },
    controls: [
      {
        kind: 'choice',
        key: 'swap',
        label: 'The current in the coil',
        options: [
          { value: 0, text: 'Always one way' },
          { value: 1, text: 'Swaps each half turn' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'volts',
        label: 'Battery',
        min: -9,
        max: 9,
        step: 1.5,
        ends: ['Backward', 'Forward'],
        unit: 'volts',
        live: true,
      },
      {
        kind: 'slider',
        key: 'field',
        label: 'Magnets',
        min: 0.1,
        max: 0.6,
        step: 0.1,
        ends: ['Weak', 'Strong'],
        unit: 'tesla',
        live: true,
      },
      {
        kind: 'slider',
        key: 'apart',
        label: 'Take apart',
        min: 0,
        max: 100,
        step: 5,
        ends: ['Together', 'Apart'],
        unit: '%',
        size: 0.01,
        live: true,
      },
    ],
    pace: 0.25,
    stepTime: 0.01,
    again: 'Start over',
    goals: [
      {
        text: 'Make the coil turn round and round',
        praise: 'Each time it would come to rest, the current swaps, and the pull becomes a push.',
        reached: (s) => s.angle > 2.5 * TURN && s.turning > 5,
        by: [{ swap: 1 }],
      },
      {
        text: 'Make it run the other way',
        praise: 'The current goes round the other way now, so both sides of the coil are pushed the other way.',
        reached: (s, p) => p.swap === 1 && s.turning < -10,
        by: [{ swap: 1, volts: -6 }],
      },
    ],
    say: (s, p) => {
      if (p.apart > 0)
        return 'The parts are apart. No brush touches the ring, so no current flows, and nothing turns the coil.';
      if (p.volts === 0) return 'Without a current, the magnets don’t pull on the coil at all.';
      if (!p.swap)
        return Math.abs(s.turning) < 2
          ? 'The coil has turned to face the magnets. There it stays: up and down now only pull it apart.'
          : 'The magnets turn the coil until it faces them. It swings to and fro around that place.';
      return Math.abs(s.turning) > 6
        ? 'Round and round. The current swaps at every half turn, so the push always goes the same way round.'
        : 'The current swaps at every half turn. It gets going.';
    },
    readouts: [
      { label: 'Turns a second', value: (s) => Math.abs(s.turning / TURN).toFixed(1) },
      { label: 'Current', value: (s) => `${Math.abs(s.current).toFixed(1)} A` },
    ],
    formula: {
      line: '{push} = {current} · {wire} · {field}',
      terms: {
        push: {
          word: 'push',
          sign: 'F',
          value: (s, p) => Math.abs(s.current) * COIL.wires * COIL.long * p.field,
          unit: 'N',
        },
        current: { word: 'current', sign: 'I', value: (s) => Math.abs(s.current), unit: 'A' },
        wire: { word: 'wire', sign: 'L', value: () => COIL.wires * COIL.long, unit: 'm' },
        field: { word: 'field', sign: 'B', value: (_, p) => p.field, unit: 'T' },
      },
    },
    key: [
      { mark: 'line', color: 'field', text: 'Magnetic field' },
      { mark: 'push', color: 'push', text: 'Push on the wires' },
      { mark: 'dot', color: 'minus', text: 'Current' },
    ],
    views: [
      { name: '3D', from: [0.6, 0.62, 1.35], fit: [2.95, 2.2], at: [0, -0.3, 0.45] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.75, 1.7], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A small motor: a copper coil between two curved magnets, a ring with two brushes, and a battery. With a steady current the coil only turns until it faces the magnets. When the current swaps at every half turn, it goes round and round.',
    simplified: [
      'The coil has 60 windings, and you see seven of them.',
      'The field of the coil is drawn 100 times too strong. Really, it hardly bends the field of the magnets.',
      'A single coil has two places where nothing pushes it, and only its swing carries it on. Real motors have many coils.',
    ],
    rule: [
      'A wire with a current in a magnetic field is pushed sideways: square to the wire, and square to the field.',
      '= *F* = *I* · *L* · *B*',
      'When the coil turns, it makes a voltage of its own against the battery. That is why it doesn’t get faster and faster.',
    ],
    picture: { seconds: 5, set: { swap: 1, volts: 6 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A field that runs ahead',
    intro: 'In a car the coils stand still, and a magnet turns inside. The current makes a field that runs round.',
    place: 'An electric car',
    day: true,
    solver: () => new DriveSolver(),
    start: { pedal: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'pedal',
        label: 'Pedal',
        min: -100,
        max: 100,
        step: 5,
        ends: ['Slow down', 'Go'],
        unit: '%',
        size: 0.01,
        live: true,
      },
    ],
    pace: 1,
    timeLabel: (_, view) =>
      view === CLOSE ? `Drawn ${SLOWER} times slower` : `Real time, motor ${SLOWER} times slower`,
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'Reach 100 km/h',
        praise: 'The field ran ever faster, and the magnet always followed a quarter turn behind.',
        reached: (s) => s.speed > 100 / 3.6,
        by: [{ pedal: 1 }],
      },
      {
        text: 'Drive fast, then stop, and get more than half of the energy back',
        praise: 'The motor became a generator: the moving car filled its own battery. Normal brakes only make heat.',
        reached: (s) => s.fastest > 12 && s.speed < 0.3 && s.back > 0.5 * s.used,
        by: [{ pedal: 1 }, 4, { pedal: -0.6 }],
      },
    ],
    say: (s, p) => {
      if (s.speed < 0.3)
        return p.pedal > 0 ? 'Off it goes.' : 'The car stands still. Use the pedal, or hold the whole car down.';
      if (p.pedal > 0)
        return s.current < 0.9 * p.pedal * 660
          ? 'So fast, the magnet’s own voltage leaves little of the battery’s. The push gets weaker.'
          : 'The field of the coils runs a quarter turn ahead, and pulls the magnet round.';
      if (p.pedal < 0) return 'Now the field runs behind the magnet and holds it back. The motor makes electricity.';
      return 'The car rolls. The coils carry no current.';
    },
    readouts: [
      { label: 'Speed', value: (s) => `${Math.round(s.speed * 3.6)} km/h` },
      { label: 'Used', value: (s) => `${(s.used / 3.6e6).toFixed(2)} kWh` },
      { label: 'Won back', value: (s) => `${(s.back / 3.6e6).toFixed(2)} kWh` },
    ],
    formula: {
      line: '{power} = {push} · {speed}',
      terms: {
        power: { word: 'power', sign: 'P', value: (s) => push(s) * s.speed, unit: 'kW', size: 1000, decimals: 1 },
        push: { word: 'push', sign: 'F', value: push, unit: 'N' },
        speed: { word: 'speed', sign: 'v', value: (s) => s.speed, unit: 'm/s', decimals: 1 },
      },
    },
    key: [
      { mark: 'dot', color: '#ffcf3f', text: 'Energy in the cables' },
      { mark: 'arrows', color: 'field', text: 'Field of the coils' },
      { mark: 'area', color: '#2b343d', text: 'North end of the magnet' },
      { mark: 'push', color: 'push', text: 'Push on the road' },
    ],
    views: [
      { name: '3D', from: [0.62, 0.34, 1.5], fit: [2.75, 1.4] },
      { name: 'The motor', from: [0.16, 0.2, 1], fit: [0.5, 0.31], at: [-1.12, 0.4, 0], nearest: 0.6 },
      { name: 'From the front', from: [1.13, 0.2, 1], fit: [2.5, 1.55] },
    ],
    middle: [0, 0.78, 0],
    // Closer by, the viewer could stand inside the car.
    nearest: 2.6,
    unseen:
      'A pale, low electric car with a round glass roof on a road between fields, with hills and a lake behind and a robot at the wheel whose foot follows the pedal. The panels in its sides and over its wheels are clear. Behind them, cables lead from the battery in the floor to a motor at the back axle. In the motor the field of the still coils runs round, and a magnet in the middle follows it.',
    simplified: [
      'The motor and its gears are drawn 60 times slower than they turn. At 100 km/h the magnet turns 117 times a second, and you would only see a grey blur. The wheels and the road have their real speed.',
      'The yellow dots only show which way the energy goes: to the motor, or back into the battery.',
      'The car has 1,800 kg and a motor of 330 newton metres. Its electronics and battery lose nothing here, only the wires get warm.',
      'Real cars have no such clear panels in their sides. Here they do, so that you see the battery, the motor and what holds the wheels. What the paint and the windows mirror is painted: it stays the same wherever the car is. The soft light around the lamps is painted, too.',
      'The land behind the walls is drawn six times smaller, nearer and slower than it is. So it passes as it would far away. The waves on its lake are only drawn.',
      'The blue of the sky follows how air really scatters sunlight. Haze and clouds are only drawn.',
      'Real motors have more magnets and many more coils. Then the field needs fewer turns for one turn of the wheel.',
    ],
    rule: [
      'The push is largest when the field runs a quarter turn ahead of the magnet. Electronics measure where the magnet is, and set the current for that.',
      '= *power* = *twist* · *turning*',
      'Run it the other way, and motion becomes electricity: motor and generator are the same machine.',
    ],
    picture: { seconds: 3.2, set: { pedal: 0.8 } },
    scene: async () => {
      const [{ world }, model, land, car] = await Promise.all([
        import('./world.ts'),
        import('@nablara/scene/figure').then(({ loadFigure }) => loadFigure('robot')),
        import('@nablara/scene/land').then(({ loadLand }) => loadLand('country')),
        import('./car.ts').then(({ makeCar }) => makeCar()),
      ]);
      return { default: world(model, land, car) };
    },
  }),
});
