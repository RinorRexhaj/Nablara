import { lab, part } from '@nablara/lab/define';
import { CITIES_ARE, EARTH_IS, withEarth } from '@nablara/scene/earth/pictures';
import { MastSolver, SatSolver } from '@nablara/sim/satnav';

const MICRO = 1e-6;
const far = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);

export default lab({
  id: 'gps',
  name: 'Satellite navigation',
  question: 'How does your phone know where you are?',
  card: ['Find yourself with three radio masts', 'do it with satellites'],
  idea: part({
    title: 'Three distances give a place',
    intro: 'Each mast sends its time. Your phone sees how late it comes, and works out how far away the mast is.',
    solver: () => new MastSolver(),
    start: { masts: 1, clock: 3 * MICRO },
    controls: [
      {
        kind: 'choice',
        key: 'masts',
        label: 'Masts that the phone listens to',
        options: [
          { value: 1, text: 'One' },
          { value: 2, text: 'Two' },
          { value: 3, text: 'Three' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'clock',
        label: 'The clock of the phone is ahead by',
        min: -6,
        max: 6,
        step: 0.5,
        ends: ['Behind', 'Ahead'],
        unit: 'µs',
        size: MICRO,
        live: true,
      },
    ],
    pace: 1,
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Narrow it down to two places',
        praise:
          'Each distance gives a circle around its mast. Two circles cross at two places, and you are at one of them.',
        reached: (s) => s.places === 2,
        by: [{ masts: 2 }],
      },
      {
        text: 'Make three circles meet in a single point',
        praise:
          'Set the clock until they fit: a phone does just that. So it needs no good clock, only one more signal.',
        reached: (s) => s.places === 1,
        by: [{ masts: 3, clock: 0 }],
      },
    ],
    say: (s, p) => {
      if (p.masts < 2) return 'One distance: you could be anywhere on this circle.';
      if (p.masts < 3)
        return s.places
          ? 'Two distances: only two places are left. But a wrong clock moves both of them.'
          : 'These circles don’t even touch. The clock must be wrong.';
      return s.places === 1
        ? 'All three circles meet where you are. The clock is right.'
        : 'The three circles miss each other. The clock is wrong, and all three distances with it.';
    },
    readouts: [
      { label: 'Wrong by', value: (_, p) => far(Math.abs(p.clock) * 299_792) },
      { label: 'Places that are left', value: (s) => (s.places < 0 ? 'a whole circle' : `${s.places}`) },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'As far as the phone thinks' },
      { mark: 'area', color: 'ink', text: 'You' },
    ],
    views: [
      { name: '3D', from: [0.1, 1.1, 1.2], fit: [4.3, 2.9] },
      { name: 'From above', from: [0, 1, 0.001], fit: [4.3, 3.1], flat: true },
    ],
    unseen:
      'A map with three radio masts. Around each one is a circle with the distance that the phone worked out. When the clock is right, all three circles meet where you are.',
    simplified: [
      'The map is flat. In space, circles become balls, and you need one more signal.',
      'The signals always come straight. Between high houses they are thrown back by walls, and then the phone is wrong.',
    ],
    rule: [
      'Radio waves run as fast as light: 300 metres in a millionth of a second.',
      '= *distance* = *speed of light* · *time on the way*',
      'A clock that is a millionth of a second ahead makes every distance 300 metres too long.',
    ],
    picture: { seconds: 0.8, set: { masts: 3, clock: 0 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Clocks in the sky',
    intro: 'Satellites 20,000 km up send their time and place. Choose how many of them your phone listens to.',
    place: 'Satellites around Earth',
    solver: () => new SatSolver(),
    start: { use: 3, clock: 60 * MICRO },
    controls: [
      {
        kind: 'choice',
        key: 'use',
        label: 'Satellites that the phone uses',
        options: [
          { value: 3, text: '3' },
          { value: 4, text: '4' },
          { value: 6, text: '6' },
          { value: 12, text: 'All' },
        ],
        live: true,
      },
      {
        kind: 'slider',
        key: 'clock',
        label: 'The clock of the phone is ahead by',
        min: 0,
        max: 100,
        step: 1,
        ends: ['Exact', 'Way off'],
        unit: 'µs',
        size: MICRO,
        live: true,
      },
    ],
    pace: 300,
    stepTime: 60,
    again: 'Start over',
    goals: [
      {
        text: 'Find your place to within 20 metres, with this bad clock',
        praise:
          'With four signals or more, the phone works out its place and the right time together. More of them help further.',
        reached: (s, p) => p.clock > 20 * MICRO && s.off < 0.02,
        by: [{ use: 6 }],
      },
      {
        text: 'Get to within 100 metres with only three satellites',
        praise: 'It works, but only with a clock as good as those up there. A phone would cost as much as a house.',
        reached: (s, p) => p.use === 3 && s.off < 0.1,
        by: [{ clock: 0 }],
      },
    ],
    say: (s, p) => {
      if (p.use < 4)
        return p.clock > 0.5 * MICRO
          ? 'With three satellites the phone has to trust its clock. Each millionth of a second costs 300 metres.'
          : 'With a perfect clock, three satellites are enough.';
      return s.off > 0.03
        ? 'These satellites stand badly in the sky right now, too close together. Wait a little, or use more.'
        : 'The phone has found its place, and set its own clock.';
    },
    readouts: [
      { label: 'Wrong by', value: (s) => far(s.off) },
      { label: 'Satellites in sight', value: (s) => `${s.used.filter((v) => v >= 0).length}` },
      {
        label: 'Its clock is ahead by',
        value: (s, p) => (p.use < 4 ? 'it can’t tell' : `${(s.ahead / MICRO).toFixed(1)} µs`),
      },
    ],
    key: [
      { mark: 'line', color: 'field', text: 'Signals that it uses' },
      { mark: 'dot', color: 'ink', text: 'Satellites in sight' },
      { mark: 'line', color: 'push', text: 'From you to where it thinks you are' },
    ],
    views: [
      { name: '3D', from: [0.15, 0.4, 1.6], fit: [5.4, 4.5] },
      { name: 'From above', from: [0, 1, 0.001], fit: [5.4, 4.6], flat: true },
    ],
    nearest: 1.7,
    unseen:
      'Earth with 24 satellites around it. A phone in Europe listens to some of them. With three it is wrong by many kilometres, because its clock is wrong. With four or more it finds its place within a few metres.',
    simplified: [
      'You see them as from the turning Earth. Each satellite goes round twice a day.',
      'The mistake is drawn 60 times too large. Phone and satellites are far too large as well.',
      'Only the changing air makes the signals a little wrong here, by about 2.5 metres.',
      `${EARTH_IS} ${CITIES_ARE}`,
    ],
    rule: [
      'Four things are unknown: three for the place, and the time. So the phone needs four signals.',
      '= *measured* = *distance* + *speed of light* · *clock is ahead by*',
      'The satellites only send. They don’t know your phone, and it doesn’t tell them where you are.',
    ],
    picture: { seconds: 2, set: { use: 6 }, frame: [0, 0, 0.8] },
    scene: () => withEarth(import('./world.ts')),
  }),
});
