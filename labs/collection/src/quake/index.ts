import { lab, part } from '@nablara/lab/define';
import { CITIES_ARE, EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import { EARTHS_RING, PlanetSolver, STATIONS, StationSolver } from '@nablara/sim/quake';

/** After this time, no first wave is on its way any more. */
const LAST_WAVE = 27 * 60;
const minutes = (time: number) => `${Math.floor(time / 60)} min`;
const close = (value: number, want: number) => Math.abs(value - want) <= 4;

export default lab({
  id: 'quake',
  name: 'Inside the Earth',
  question: 'How do we know what is inside the Earth?',
  card: ['Shake a planet and listen', 'find Earth’s inner core like Inge Lehmann'],
  idea: part({
    title: 'A quake lights up a planet',
    intro: 'Stations all around a planet wait for the waves of a quake at the top. Give the planet a core, and listen.',
    solver: () => new PlanetSolver(),
    start: { core: 0, speed: 11_000 },
    controls: [
      {
        kind: 'slider',
        key: 'core',
        label: 'Size of the core',
        min: 0,
        max: 80,
        step: 1,
        ends: ['None', 'Huge'],
        unit: '% of the planet',
        size: 0.01,
      },
      {
        kind: 'slider',
        key: 'speed',
        label: 'Speed of waves in the core',
        min: 5,
        max: 12,
        step: 0.5,
        ends: ['Slow', 'Fast'],
        unit: 'km/s',
        size: 1000,
      },
    ],
    pace: 150,
    timeLabel: '150 times as fast',
    stepTime: 20,
    again: 'Shake it',
    ended: (s) => s.time > s.last + 60,
    goals: [
      {
        text: 'Find a planet with a ring of stations that feel nothing',
        praise: 'The core throws a shadow. Waves that go into it are bent away from that ring.',
        reached: (s) => s.time > s.last && s.to - s.from > 8,
        by: [{ core: 0.4 }, 11],
      },
      {
        text: 'Make the silent ring fit Earth’s, which is marked outside',
        praise: 'So we know the size of Earth’s core: 55% of the way up. No drill has ever got deeper than 13 km.',
        reached: (s) => s.time > s.last && close(s.from, EARTHS_RING[0]) && close(s.to, EARTHS_RING[1]),
        by: [{ core: 0.55, speed: 8000 }, 11],
      },
    ],
    say: (s) => {
      if (s.time < s.last)
        return 'The waves spread through the whole planet. Each station that they reach begins to shake.';
      if (!s.to) return 'Every station has felt the quake. So nothing in here throws a shadow.';
      return 'The dark stations never felt a wave. Where the silence begins tells the size of the core.';
    },
    readouts: [
      { label: 'Since the quake', value: (s) => minutes(s.time) },
      {
        label: 'Silent ring',
        value: (s) =>
          s.time < s.last ? 'wait for it' : s.to ? `${Math.round(s.from)}° to ${Math.round(s.to)}°` : 'none',
      },
    ],
    key: [
      { mark: 'path', color: 'plus', text: 'Way of the waves' },
      { mark: 'dot', color: 'push', text: 'Station that shakes' },
      { mark: 'dot', color: 'ink', text: 'Station at rest' },
      { mark: 'dash', color: 'ink', text: 'Earth’s silent ring' },
    ],
    views: [
      { name: '3D', from: [0.72, 0.36, 1], fit: [1.95, 1.65] },
      { name: 'From the front', from: [0, 0, 1], fit: [1.95, 1.6], flat: true },
    ],
    fromBelow: true,
    unseen:
      'A planet cut in half, with a quake at the top. Waves spread through it as curved lines. With a core inside, the lines are bent at its edge, and on each side a stretch of the surface stays without any wave.',
    simplified: [
      'Rock and core are each of one kind here. The real mantle has layers.',
      'Only pressure waves are shown, and none that are thrown back at the core.',
      'Real waves also creep a little around the edge of the core. So on Earth the silent ring begins at about 104° and not at 98°.',
    ],
    rule: [
      'Waves are faster in stiffer rock. Deep down the rock is stiffer, so waves bend back up. When they get into a slower core, they bend the other way.',
      `= *distance from the middle* · sin *angle* / *speed* = **constant**`,
      `Each of the ${STATIONS} stations on a side stands 5° from the next.`,
    ],
    picture: { seconds: 9.2, set: { core: 0.55, speed: 8000 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'New Zealand, 17 June 1929',
    intro: 'A strong quake shakes the whole Earth. Put your station anywhere, and see which of its waves arrive there.',
    place: 'Earth, during a strong quake',
    solver: () => new StationSolver(),
    start: { away: 60, inner: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'away',
        label: 'Your station, from the quake',
        min: 10,
        max: 180,
        step: 5,
        ends: ['Close', 'Other side'],
        unit: '°',
      },
      {
        kind: 'choice',
        key: 'inner',
        label: 'In the middle of the core',
        options: [
          { value: 0, text: 'Only liquid' },
          { value: 1, text: 'A solid ball' },
        ],
      },
    ],
    pace: 150,
    timeLabel: '150 times as fast',
    stepTime: 20,
    again: 'Shake it',
    ended: (s) => s.time > LAST_WAVE + 120,
    goals: [
      {
        text: 'Find a place that the first wave reaches, but not the second',
        praise: 'S waves shake sideways, and a liquid can’t be shaken like that. So the outer core must be liquid.',
        reached: (s) => s.firstP > 0 && !s.firstS && s.time > s.firstP + 60,
        by: [{ away: 160 }, 12],
      },
      {
        text: 'Catch a faint wave where it should be silent, between 110° and 140°',
        praise: 'In 1936, Inge Lehmann saw such waves and explained them: a solid ball deep inside bends them there.',
        reached: (s, p) => p.away >= 110 && p.away <= 140 && s.firstP > 0 && s.time > s.firstP + 60,
        by: [{ away: 130, inner: 1 }, 12],
      },
    ],
    say: (s) => {
      const [p, both] = [s.firstP > 0 && s.time > s.firstP, s.firstS > 0 && s.time > s.firstS];
      if (both) return 'The S waves are here too. They are slower than the P waves, but shake more strongly.';
      if (p)
        return s.firstS
          ? 'The P waves are here. The later the S waves follow, the farther away the quake is.'
          : 'The P waves are here. S waves never get to this place: they end at the liquid core.';
      if (s.time > LAST_WAVE) return 'Nothing arrived. Your station stands in the shadow of the core.';
      return 'P waves run ahead: they squeeze the rock. S waves shake it sideways, and are slower.';
    },
    readouts: [
      { label: 'Since the quake', value: (s) => minutes(s.time) },
      {
        label: 'P waves',
        value: (s) => (s.time > s.firstP && s.firstP ? `after ${minutes(s.firstP)}` : 'not here yet'),
      },
      {
        label: 'S waves',
        value: (s) => (s.time > s.firstS && s.firstS ? `after ${minutes(s.firstS)}` : 'not here yet'),
      },
    ],
    chart: { label: 'How the ground moves at your station', value: (s) => s.shake, from: -2.6, to: 2.6, seconds: 1740 },
    key: [
      { mark: 'dot', color: 'plus', text: 'P waves' },
      { mark: 'dot', color: 'minus', text: 'S waves' },
      { mark: 'dot', color: 'push', text: 'Your station' },
    ],
    views: [
      { name: '3D', from: [0.78, 0.38, 1], fit: [2.05, 1.6] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.05, 1.5], flat: true },
    ],
    nearest: 1.7,
    fromBelow: true,
    unseen:
      'Earth cut in half, with rock outside, a liquid core and a small solid ball in the middle. From New Zealand at the top, two kinds of waves spread. The slower ones end at the liquid core. The faster ones cross it, and are bent toward the far side.',
    simplified: [
      'The shaking is drawn slower than it is, and all waves that are thrown back or creep along the surface are left out.',
      'At the edge of the core, part of each S wave goes on as a P wave. That is left out too.',
      'The quake starts at the surface. Real ones start many kilometres below it.',
      `${EARTH_IS} ${CITIES_ARE}`,
    ],
    rule: [
      'How fast the waves are at each depth comes from thousands of quakes. The speeds used here are those of a model of Earth from 1981 that is still in use.',
      '= *distance from the middle* · sin *angle* / *speed* = **constant**',
      'S waves need something that springs back when it is bent. Rock does, a liquid doesn’t.',
    ],
    picture: { seconds: 6.9, set: { away: 145, inner: 1 } },
    scene: () => withEarth(import('./world.ts')),
  }),
});
