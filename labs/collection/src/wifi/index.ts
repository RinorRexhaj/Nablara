import { lab, part } from '@nablara/lab/define';
import { AntennaSolver, ENOUGH, HomeSolver, ROOMS } from '@nablara/sim/radio';

const DEGREE = Math.PI / 180;
const dBm = (v: number) => `−${Math.abs(Math.round(v))} dBm`;
/** A room has a good signal if more than this share of it has. */
const GOOD = 0.93;
const good = (rooms: readonly number[]) => rooms.filter((share) => share > GOOD).length;

export default lab({
  id: 'wifi',
  name: 'Wi-Fi',
  question: 'Where should you put your Wi-Fi router?',
  card: ['Lean an antenna over', 'place a router in a flat'],
  idea: part({
    title: 'An antenna doesn’t send everywhere',
    intro: 'In the antenna, electrons swing up and down. That shakes loose waves. Lean it over, and move the phone.',
    solver: () => new AntennaSolver(),
    start: { lean: 30 * DEGREE, away: 4 },
    controls: [
      {
        kind: 'slider',
        key: 'lean',
        label: 'Lean the antenna toward the phone',
        min: 0,
        max: 90,
        step: 5,
        ends: ['Upright', 'Points at it'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'away',
        label: 'Distance of the phone',
        min: 1,
        max: 6,
        step: 0.5,
        ends: ['Close', 'Far'],
        unit: 'm',
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'Slowed two billion times',
    stepTime: 0.1,
    again: 'Start over',
    goals: [
      {
        text: 'Make the phone lose the signal completely',
        praise: 'An antenna sends nothing off its ends. Pointing it at your phone is the worst that you can do.',
        reached: (s) => s.gets < 1e-6,
        by: [{ lean: 90 * DEGREE }],
      },
      {
        text: 'Give the phone at least five times as much signal as at the start',
        praise: 'Half the distance gives four times the signal, and an upright antenna sends best to the side.',
        reached: (s) => s.gets > 5 * 0.0468,
        by: [{ lean: 0, away: 2 }],
      },
    ],
    say: (_, p) => {
      if (p.lean > 85 * DEGREE)
        return 'The antenna points at the phone. Seen from there, nothing swings to and fro, so no waves come.';
      if (p.lean > 50 * DEGREE) return 'The antenna leans over, and most of its waves pass above and below the phone.';
      return p.away <= 2
        ? 'Close by, the waves are strong. They haven’t spread out much yet.'
        : 'The waves spread out like a ring-shaped cake. At twice the distance, only a quarter is left.';
    },
    readouts: [{ label: 'The phone gets', value: (s) => `${(100 * s.gets).toFixed(s.gets < 0.1 ? 1 : 0)}%` }],
    key: [
      { mark: 'area', color: 'field', text: 'Waves' },
      { mark: 'area', color: 'push', text: 'How much it sends to each side' },
    ],
    views: [
      { name: '3D', from: [0.35, 0.35, 1.6], fit: [3.1, 1.9] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.1, 1.9], flat: true },
    ],
    middle: [0.4, 0, 0],
    fromBelow: true,
    unseen:
      'An antenna sends out waves. They are strongest square to the antenna, and there are none off its ends. A phone beside it gets a quarter of the signal at twice the distance.',
    simplified: [
      '100% is what a phone gets one metre away from an upright antenna.',
      'The waves are drawn five times longer than they are. Those of Wi-Fi measure about 12 centimetres.',
      'Many routers have their antennas inside, and send more evenly than this one.',
    ],
    rule: [
      'What counts is how much of the swinging the phone sees from where it is.',
      '= *signal* ~ sin²(*angle to the antenna*) / *distance*²',
    ],
    picture: { seconds: 1.2, set: { lean: 15 * DEGREE, away: 3 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Find the best place in this flat',
    intro: 'The router stands in the corner, next to the TV. The walls are concrete. Drag it to a better place.',
    place: 'A flat with five rooms',
    solver: () => new HomeSolver(),
    start: { x: -5.5, z: 4, walls: 2 },
    controls: [
      {
        kind: 'slider',
        key: 'x',
        label: 'Router: left and right',
        min: -5.5,
        max: 5.5,
        step: 0.5,
        ends: ['Left', 'Right'],
        unit: 'm',
        live: true,
      },
      {
        kind: 'slider',
        key: 'z',
        label: 'Router: back and front',
        min: -4,
        max: 4,
        step: 0.5,
        ends: ['Back', 'Front'],
        unit: 'm',
        live: true,
      },
      {
        kind: 'choice',
        key: 'walls',
        label: 'Walls',
        options: [
          { value: 0, text: 'Plaster' },
          { value: 1, text: 'Brick' },
          { value: 2, text: 'Concrete' },
        ],
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'Slowed 250 million times',
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Reach all five rooms, through walls of concrete',
        praise: 'In the middle, near the doors, there is hardly a wall on the way to any room. High up is even better.',
        reached: (s, p) => p.walls === 2 && good(s.rooms) === ROOMS.length,
        by: [{ x: -0.5, z: -0.5 }],
      },
      {
        text: 'Leave the router in its corner, and still reach every room',
        praise: 'Thin walls take only half of the signal. Concrete with steel in it takes 97%, at every single wall.',
        reached: (s, p) => p.x < -5 && p.z > 3.4 && p.walls < 2 && good(s.rooms) === ROOMS.length,
        by: [{ walls: 0 }],
      },
    ],
    say: (s, p) => {
      const n = good(s.rooms);
      if (n === ROOMS.length)
        return p.walls === 2
          ? 'Every room gets a good signal. From here, few walls are in the way.'
          : 'Every room gets a good signal. These walls take little of it.';
      const weak = ROOMS.filter((_, i) => (s.rooms[i] ?? 0) <= GOOD).map(({ name }) => `the ${name.toLowerCase()}`);
      const names = weak.length > 1 ? `${weak.slice(0, -1).join(', ')} and ${weak.at(-1)}` : weak[0];
      return `The signal is weak in ${names}. The red dots show where a video would keep stopping.`;
    },
    readouts: [
      { label: 'Rooms with a good signal', value: (s) => `${good(s.rooms)} of ${ROOMS.length}` },
      { label: 'Weakest spot', value: (s) => dBm(s.weakest) },
      { label: 'A video needs', value: () => dBm(ENOUGH) },
    ],
    key: [
      { mark: 'area', color: 'field', text: 'Strong signal' },
      { mark: 'dot', color: 'hot', text: 'Too weak' },
    ],
    views: [
      { name: '3D', from: [-0.16, 1.3, 1.2], fit: [6.3, 4.1] },
      { name: 'From above', from: [0, 1, 0.001], fit: [5.3, 4.5], flat: true, rise: 0.05, aside: 0.25 },
    ],
    middle: [-0.1, 0, 0.3],
    nearest: 3,
    unseen:
      'A furnished flat with five rooms on the top floor of a house, in the evening. Above waist height its walls and the roof are like glass. Rings leave the router all the time and get paler behind each wall. With the router in a corner and walls of concrete, two rooms have a weak signal. With the router in the middle, all rooms are reached.',
    simplified: [
      'The signal goes straight here, through walls and doorways. In truth it is also thrown back and bends around corners, so there is a little everywhere.',
      'The rings are drawn 80 centimetres apart. Real waves of Wi-Fi are 6 to 12 centimetres long, and their rings are balls.',
      'The roof and the upper part of the walls are drawn like glass, only so that you can look in.',
      'Furniture, people and mirrors take some of the signal too. Here only the walls do, and the furniture is there to look at.',
      'The router sends with 100 milliwatts to all sides.',
    ],
    rule: [
      'Signals are counted in decibels. 10 decibels less means that a tenth is left.',
      '= *signal* = −20 dBm − 20 · log(*distance*) − *walls*',
      'One wall takes about 3 decibels if it is plaster, 8 if it is brick, and 15 if it is concrete.',
    ],
    picture: { seconds: 0, frame: [-0.16, 0, 1] },
    scene: async () => {
      const [{ world }, home, trees] = await Promise.all([
        import('./world.ts'),
        import('../shared/home.ts').then(({ loadHome }) => loadHome('flat', ['flat'])),
        import('@nablara/scene/land').then(({ loadPlants }) => loadPlants('summer')),
      ]);
      return { default: world(home?.flat ?? null, trees) };
    },
  }),
});
