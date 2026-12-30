import { lab, part } from '@nablara/lab/define';
import { type Buoy, type SailParams, SailSolver, type SailState } from '@nablara/sim/sail';

const DEGREE = Math.PI / 180;
/** The buoy lies straight into the wind, m. */
export const BUOY: Buoy = [0, 220, 16];
/** How many times faster than real the boat of the real place sails. */
export const PACE = 12;
export const asClock = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
const toBuoy = (s: SailState) => Math.hypot(s.x - BUOY[0], s.y - BUOY[1]);
/** Further than this from the middle of the way, the boat is far out, m. */
const FAR = 330;
/** On which side of the boat the buoy lies. */
function whereIsIt(s: SailState): string {
  const off = Math.atan2(BUOY[0] - s.x, BUOY[1] - s.y) - s.heading;
  const turn = Math.atan2(Math.sin(off), Math.cos(off)) / DEGREE;
  if (Math.abs(turn) < 30) return 'ahead';
  if (Math.abs(turn) > 150) return 'behind you';
  return turn > 0 ? 'to your right' : 'to your left';
}
const result = (s: SailState) => `You reached the buoy in ${asClock(s.arrived)}.`;
const flaps = (s: SailState) => Math.abs(s.drive) < 6 && Math.abs(s.shove) < 25;
const side = (v: number) =>
  v > 0 ? `${Math.round(v)}° to the right` : v < 0 ? `${Math.round(-v)}° to the left` : 'Into the wind';

export default lab({
  id: 'sailing',
  name: 'Sailing',
  question: 'How can a boat sail against the wind?',
  card: ['Set the sail and the bow', 'sail to a buoy that lies upwind'],
  idea: part<SailParams, SailState>({
    title: 'Pushed aside, moving ahead',
    intro: 'The wind can push a sail only square to its cloth. The keel hardly lets the boat slide sideways.',
    solver: () => new SailSolver(null, 0.6),
    start: { heading: 90 * DEGREE, sail: 45 * DEGREE, keel: 1, wind: 6, gusts: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'heading',
        label: 'Bow away from the wind',
        min: 0,
        max: 180,
        step: 5,
        ends: ['Into the wind', 'Before the wind'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'slider',
        key: 'sail',
        label: 'Let the sail out',
        min: 0,
        max: 90,
        step: 5,
        ends: ['Pulled in', 'Far out'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
      {
        kind: 'choice',
        key: 'keel',
        label: 'Keel',
        options: [
          { value: 1, text: 'In the water' },
          { value: 0, text: 'Pulled up' },
        ],
        live: true,
      },
    ],
    pace: 2,
    again: 'Start over',
    goals: [
      {
        text: 'Sail against the wind: at least half a metre closer to it every second',
        praise:
          'The wind pushed the sail back and aside. The keel took away the sideways part, and what was left went ahead.',
        reached: (s, p, time) =>
          p.keel === 1 && time > 5 && s.ahead * Math.cos(s.heading) - s.aside * Math.sin(s.heading) > 0.5,
        by: [{ heading: 50 * DEGREE, sail: 15 * DEGREE }],
      },
      {
        text: 'Do the same with the keel pulled up',
        praise: 'Now nothing holds the boat, and it slides away with the wind. Without a keel, no boat sails upwind.',
        reached: (s, p, time) => p.keel === 0 && p.heading < 65 * DEGREE && time > 5 && s.aside > 0.8 && !flaps(s),
        by: [{ heading: 50 * DEGREE, sail: 15 * DEGREE, keel: 0 }],
      },
    ],
    say: (s, p) => {
      if (flaps(s))
        return p.heading < 30 * DEGREE
          ? 'The sail only flaps. Straight into the wind, no boat can go.'
          : 'The sail flaps like a flag. Pull it in, so that the wind can push it.';
      if (s.aside > 0.6) return 'Without the keel, the boat slides sideways, away from the wind.';
      const up = s.ahead * Math.cos(s.heading);
      if (up > 0.4) return 'It gains ground against the wind, a little at a time.';
      return up < -0.4 ? 'It runs away with the wind.' : 'The wind comes from the side, and the boat goes ahead.';
    },
    readouts: [
      { label: 'Speed', value: (s) => `${Math.hypot(s.ahead, s.aside).toFixed(1)} m/s` },
      {
        label: 'Toward the wind',
        value: (s) =>
          `${(s.ahead * Math.cos(s.heading) - s.aside * Math.sin(s.heading)).toFixed(1)} m/s`.replace('-0.0', '0.0'),
      },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'Wind' },
      { mark: 'push', color: 'push', text: 'Push on the sail' },
      { mark: 'dash', color: 'push', text: 'Its parts: ahead and aside' },
      { mark: 'going', color: 'going', text: 'Where the boat goes' },
    ],
    views: [
      { name: '3D', from: [-0.35, 1.15, 1.7], fit: [3.1, 1.95] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.1, 2.3], flat: true },
    ],
    middle: [0, 0.35, 0],
    unseen:
      'A small sailing boat. The wind pushes its sail back and to the side. The keel stops the sideways part, so the boat moves ahead, even partly against the wind.',
    simplified: [
      'The boat stays in the middle, and the water goes by.',
      'The push of the wind is taken as square to the sail. A curved sail pulls a little further ahead than that.',
      'The boat never tips over. In a strong wind, sailors have to lean out against it.',
    ],
    rule: [
      'Two things act on the boat, and each works in one direction only: the sail square to its cloth, and the keel square to the boat.',
      '= *ahead* = *push* · sin(*sail*)',
      'The boat’s own speed adds to the wind. On board, the wind always seems to come from further ahead.',
    ],
    picture: { seconds: 6, set: { heading: 50 * DEGREE, sail: 15 * DEGREE } },
    scene: () => import('./idea.ts'),
  }),
  world: part<SailParams, SailState>({
    title: 'Zigzag into the wind',
    intro: 'The buoy lies 220 metres straight into the wind. No boat can go there directly. Find a way.',
    place: 'Sailing to a buoy',
    solver: () => new SailSolver(BUOY, 0.45),
    day: true,
    start: { heading: 0, sail: 15 * DEGREE, keel: 1, wind: 6, gusts: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'heading',
        label: 'Bow',
        min: -180,
        max: 180,
        step: 5,
        ends: ['Left', 'Right'],
        unit: '°',
        size: DEGREE,
        live: true,
        say: side,
      },
      {
        kind: 'slider',
        key: 'sail',
        label: 'Let the sail out',
        min: 0,
        max: 90,
        step: 5,
        ends: ['Pulled in', 'Far out'],
        unit: '°',
        size: DEGREE,
        live: true,
      },
    ],
    pace: PACE,
    stepTime: 3,
    again: 'Start over',
    praiseFor: 150,
    goals: [
      {
        text: 'Sail to the buoy',
        praise: 'You went to one side of the wind and then to the other. Sailors call this tacking.',
        reached: (s) => s.there === 1,
        result,
        by: [{ heading: 50 * DEGREE }, 11.8, { heading: -50 * DEGREE }],
      },
      {
        text: 'Get there in less than four and a half minutes',
        praise: 'Closer to the wind the way is shorter, but the boat is slower. You found a good middle.',
        reached: (s) => s.there === 1 && s.arrived < 270,
        result,
        by: [{ heading: 45 * DEGREE, sail: 20 * DEGREE }, 10.4, { heading: -45 * DEGREE }],
      },
    ],
    say: (s) => {
      if (Math.hypot(s.x, s.y - 110) > FAR)
        return `You are far out at sea. The buoy lies ${whereIsIt(s)}, about ${Math.round(toBuoy(s) / 100) * 100} metres away.`;
      if (s.there === 1) return `${result(s)} Its lamp is on. Sail on, or start over to be quicker.`;
      if (flaps(s))
        return Math.abs(s.heading) < 30 * DEGREE
          ? 'Straight into the wind the sail only flaps. Turn the bow to one side.'
          : 'The sail flaps. Pull it in.';
      const up = s.ahead * Math.cos(s.heading);
      if (up < -0.2) return 'You are sailing away from the buoy, with the wind.';
      return up > 0.4
        ? 'You gain ground against the wind, though not straight to the buoy.'
        : 'You go ahead, but hardly against the wind.';
    },
    readouts: [
      {
        label: 'Time',
        value: (s, _, time) => (s.there === 1 ? `${asClock(s.arrived)} to the buoy` : asClock(time)),
      },
      { label: 'To the buoy', value: (s) => `${Math.round(toBuoy(s))} m` },
      { label: 'Speed', value: (s) => `${(Math.hypot(s.ahead, s.aside) * 3.6).toFixed(0)} km/h` },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'Wind' },
      { mark: 'area', color: '#1a3350', text: 'Gust: stronger wind' },
      { mark: 'path', color: 'plus', text: 'Your way' },
    ],
    views: [
      { name: '3D', from: [0.42, 0.27, 1], fit: [1.35, 1] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.2, 2.7], flat: true },
      { name: 'Close to the water', from: [0.9, 0.07, 1], fit: [0.62, 0.42], at: [0, 0.2, 0] },
    ],
    middle: [0, 0.2, 0],
    nearest: 0.95,
    farthest: 10,
    unseen:
      'A white sailing boat on the open sea, with water as far as one can see. A buoy lies straight into the wind. The boat reaches it in a zigzag, first to one side of the wind and then to the other. Then a lamp on the buoy lights up, and the boat can sail on.',
    simplified: [
      'The wind gets up to a quarter stronger or weaker, but always comes from the same side. At sea it turns too, and good sailors use that.',
      'The boat turns by itself. A real one slows down when its bow goes through the wind.',
      'The waves are only drawn, in their real size and at their real speed. They rock the boat but don’t change its way. The boat goes 12 times faster than real.',
      'The boat is drawn about five times too big, and the buoy even more. The people who sail it are left out. Its two sails count as one.',
    ],
    rule: [
      'What counts is only the part of the speed that points into the wind.',
      '= *gain* = *speed* · cos(*bow away from the wind*)',
      'At 0° the boat stands still, and at 90° it gains nothing. The best is about halfway.',
    ],
    picture: { seconds: 5, set: { heading: 50 * DEGREE }, frame: [-0.08, -0.12, 0.88] },
    scene: () => import('./world.ts'),
  }),
});
