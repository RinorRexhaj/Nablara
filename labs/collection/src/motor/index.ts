import { lab, part } from '@nablara/lab/define';
import { CAR, COIL, DriveSolver, type DriveState, LoopSolver } from '@nablara/sim/magnets';

const TURN = 2 * Math.PI;
/** The motor is drawn this many times slower than it turns. */
export const SLOWER = 60;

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
    start: { volts: 3, field: 0.3, swap: 0 },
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
        step: 1,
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
      { mark: 'line', color: 'field', text: 'Field of the magnets' },
      { mark: 'push', color: 'push', text: 'Push on the wires' },
      { mark: 'dot', color: 'minus', text: 'Current' },
    ],
    views: [
      { name: '3D', from: [0.5, 0.95, 1.35], fit: [2.75, 1.75] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.75, 1.6], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A coil between two magnets. With a steady current it only turns until it faces the magnets. When the current swaps at every half turn, the coil goes round and round.',
    simplified: [
      'The coil is one loop here, but it counts as 60 windings.',
      'A single coil has two places where nothing pushes it, and only its swing carries it on. Real motors have many coils.',
    ],
    rule: [
      'A wire with a current in a magnetic field is pushed sideways: square to the wire, and square to the field.',
      '= *F* = *I* · *L* · *B*',
      'When the coil turns, it makes a voltage of its own against the battery. That is why it doesn’t get faster and faster.',
    ],
    picture: { seconds: 5, set: { swap: 1, volts: 5 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A field that runs ahead',
    intro: 'In a car the coils stand still, and a magnet turns inside. The current makes a field that runs round.',
    place: 'An electric car',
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
    timeLabel: `Drawn ${SLOWER} times slower`,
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
      if (s.speed < 0.3) return p.pedal > 0 ? 'Off it goes.' : 'The car stands still. Press the pedal.';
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
      { mark: 'arrows', color: 'field', text: 'Field of the coils' },
      { mark: 'area', color: 'ink', text: 'North end of the magnet' },
      { mark: 'push', color: 'push', text: 'Push on the road' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.42, 1.7], fit: [3.2, 1.95] },
      { name: 'From the front', from: [0, 0, 1], fit: [3.2, 1.85], flat: true },
    ],
    middle: [0.15, 0.95, 0],
    unseen:
      'The motor of an electric car, cut open. The field of the still coils runs round, and a magnet in the middle follows it. A gear hands the motion on to a wheel.',
    simplified: [
      'The car has 1,800 kg and a motor of 330 newton metres. Its electronics and battery lose nothing here, only the wires get warm.',
      'Real motors have more magnets and many more coils. Then the field needs fewer turns for one turn of the wheel.',
    ],
    rule: [
      'The push is largest when the field runs a quarter turn ahead of the magnet. Electronics measure where the magnet is, and set the current for that.',
      '= *power* = *twist* · *turning*',
      'Run it the other way, and motion becomes electricity: motor and generator are the same machine.',
    ],
    picture: { seconds: 3.2, set: { pedal: 0.8 } },
    scene: () => import('./world.ts'),
  }),
});
