import { lab, part } from '@nablara/lab/define';
import { CaptainSolver, JAPAN, SHELF, ShelfSolver } from '@nablara/sim/tsunami';

const metres = (v: number) => `${v < 0 && v > -0.05 ? '0.0' : v.toFixed(1).replace('-', '−')} m`;
const minutes = (time: number) => `${Math.floor(time / 60)} min`;
/** Speed of an airliner, and one kilometre an hour, in m/s. */
const KMH = 1 / 3.6;
const PLANE = 800 * KMH;
/** The ship has not left yet, or never does. */
const inHarbour = (s: { ship: number }) => s.ship > JAPAN.harbour - 200;

export default lab({
  id: 'tsunami',
  name: 'Tsunamis',
  question: 'Why don’t ships notice a tsunami passing under them?',
  card: ['Send a tsunami up to the coast', 'save a ship off Japan'],
  idea: part({
    title: 'Low at sea, high at the coast',
    intro: 'A quake lifts the sea floor, and the sea above it. Follow the wave from the deep sea to the coast.',
    solver: () => new ShelfSolver(),
    start: { deep: 3000, shelf: 200 },
    controls: [
      {
        kind: 'slider',
        key: 'deep',
        label: 'Depth of the open sea',
        min: 1000,
        max: 7000,
        step: 250,
        ends: ['Shallow', 'Deep'],
        unit: 'm',
      },
      {
        kind: 'slider',
        key: 'shelf',
        label: 'Depth before the coast',
        min: 50,
        max: 400,
        step: 10,
        ends: ['Shallow', 'Deep'],
        unit: 'm',
      },
    ],
    pace: 300,
    timeLabel: '300 times as fast',
    stepTime: 60,
    again: 'New quake',
    ended: (s) => s.time > 125 * 60,
    goals: [
      {
        text: 'Send a wave through the open sea as fast as an airliner, at 800 km/h',
        praise: 'Yet the ship only goes up and down by one metre, within minutes. Nobody on board feels that.',
        reached: (s) => s.crest > SHELF.ship && s.crest < SHELF.slope && s.speed > PLANE,
        by: [{ deep: 6000 }, 4],
      },
      {
        text: 'Make the wave more than twice as high before the coast as out at sea',
        praise: 'In shallow water its front slows down first. The back catches up, and the water piles up.',
        reached: (s) => s.out > 0 && s.most > 2.03 * s.out,
        by: [{ deep: 5000, shelf: 80 }, 16],
      },
    ],
    say: (s, p) => {
      if (s.crest < SHELF.ship - 45e3)
        return 'Half of the hill of water runs to each side. It is low, but about a hundred kilometres long.';
      if (s.crest < SHELF.ship + 40e3)
        return 'The wave passes under the ship. It takes many minutes to lift it, so nobody notices.';
      if (s.crest < SHELF.edge) return 'The water gets shallower. The wave slows down, gets shorter, and grows.';
      return p.shelf < 90
        ? 'So shallow that the wave is slower than a car. It is steep now, and begins to break.'
        : 'Now the wave is high and slow, and it still brings all of its water along.';
    },
    readouts: [
      { label: 'Speed of the wave', value: (s) => `${Math.round(s.speed / KMH / 5) * 5} km/h` },
      { label: 'Height of the wave', value: (s) => metres(s.high) },
      { label: 'Height of the ship', value: (s) => metres(s.ship) },
    ],
    key: [
      { mark: 'area', color: 'field', text: 'Sea' },
      { mark: 'going', color: 'going', text: 'Speed of the wave' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.42, 1.5], fit: [3.2, 2.0] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.1, 1.9], flat: true },
    ],
    middle: [0, -0.25, 0],
    unseen:
      'The sea, cut open from the side. A low, wide wave runs from the deep water on the left to the coast on the right. A ship in deep water hardly moves. On the shallow shelf the wave gets slower, shorter and higher.',
    simplified: [
      'Heights of waves are drawn about 12,000 times too large for the width of the sea, and the depth on a scale that stretches the shallow part.',
      'Ship and houses are drawn far too large.',
      'Everything happens in one direction here. A real wave spreads out in circles and gets lower on its way.',
    ],
    rule: [
      'A wave that is much longer than the sea is deep moves all of the water, down to the floor. Its speed depends only on the depth.',
      '= *speed* = √(*g* · *depth*)',
      '= *height* ∝ 1 / *depth*^¼^',
      'The second rule holds until the wave gets so steep that it breaks.',
    ],
    picture: { seconds: 8.2, set: { deep: 5000, shelf: 100 }, frame: [0.3, 0, 0.8] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A captain’s choice',
    intro: 'A great quake shakes Japan. In half an hour the wave will be here. When does the ship leave the harbour?',
    place: 'The coast of Sanriku in Japan, 11 March 2011',
    solver: () => new CaptainSolver(),
    start: { leave: 14, speed: 20 * KMH },
    controls: [
      {
        kind: 'slider',
        key: 'leave',
        label: 'Leaves after the quake',
        min: 0,
        max: 40,
        step: 1,
        ends: ['At once', 'Too late'],
        unit: 'min',
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed of the ship',
        min: 10,
        max: 40,
        step: 5,
        ends: ['Slow', 'Fast'],
        unit: 'km/h',
        size: KMH,
      },
    ],
    pace: 150,
    timeLabel: '150 times as fast',
    stepTime: 60,
    again: 'The quake',
    ended: (s) => s.time > 55 * 60,
    goals: [
      {
        text: 'Meet the wave where the sea is more than 100 m deep',
        praise:
          'Many fishermen did this in 2011. In deep water the wave only lifted their boats. Others left too late.',
        reached: (s) => s.met > 100 && s.crest > s.ship + 3000,
        by: [{ leave: 1, speed: 35 * KMH }, 15],
      },
      {
        text: 'Stay in the harbour, and see how high the water gets there',
        praise: 'More than ten metres! Out at sea, the same wave was less than half as high.',
        reached: (s) => inHarbour(s) && s.harbour > 10,
        by: [{ leave: 40 }, 15],
      },
    ],
    say: (s, p) => {
      if (!s.met) {
        if (s.time < p.leave * 60)
          return 'The quake has lifted the sea floor. The wave is on its way, and the ship still lies in the harbour.';
        return 'The ship sails out, toward the wave. The deeper the water, the lower and gentler the wave.';
      }
      if (s.met > 100)
        return 'The ship is lifted by several metres within a few minutes, and comes down again. It is safe out here.';
      return s.met < 20
        ? 'The wave fills the whole harbour, and tears everything along. Up on the hill, people are safe.'
        : 'Here the water is shallow. The wave is steep, with strong currents, and can turn a ship over.';
    },
    readouts: [
      { label: 'Since the quake', value: (s) => minutes(s.time) },
      { label: 'Height of the ship', value: (s) => metres(s.lift) },
      { label: 'Speed of the wave', value: (s) => `${Math.round(s.speed / KMH / 5) * 5} km/h` },
    ],
    chart: { label: 'Height of the ship', value: (s) => s.lift, from: -9, to: 12, seconds: 55 * 60 },
    key: [
      { mark: 'area', color: 'field', text: 'Sea' },
      { mark: 'dot', color: 'hot', text: 'Your ship' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.42, 1.5], fit: [3.2, 2.0] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.1, 1.9], flat: true },
    ],
    middle: [0, -0.15, 0],
    unseen:
      'The sea off Japan, cut open from the side: a deep trench on the left, and a harbour on the right. A wide wave runs toward the coast and grows. A small ship sails out to meet it. In deep water it only lifts the ship. At the harbour it is more than ten metres high.',
    simplified: [
      'Heights of waves are drawn about 3,000 times too large for the width of the sea, and the depth on a scale that stretches the shallow part.',
      'The shape of the sea floor and the lift by the quake are plain curves, chosen so that a buoy in 200 m of water rises as much as the real one off Kamaishi did, by almost 7 m.',
      'Real harbours are narrow, and the water can climb much higher there.',
    ],
    rule: [
      'Near the coast every kilometre counts: the wave slows down from more than 600 km/h to less than 50, and grows as it does.',
      '= *speed* = √(*g* · *depth*)',
      '**In real life:** after a strong quake at the coast, leave the ship and run to high ground. Going out to sea only helps ships that reach water about 180 m deep in time.',
    ],
    picture: { seconds: 9.5, set: { leave: 1, speed: 35 * KMH }, frame: [0.3, 0, 0.8] },
    scene: () => import('./world.ts'),
  }),
});
