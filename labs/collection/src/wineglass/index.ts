import { lab, part } from '@nablara/lab/define';
import { BREAKS, GLASS, GlassSolver, SwingSolver, steadyGlass } from '@nablara/sim/sound';

const DEGREE = Math.PI / 180;
const millimetres = (v: number) => `${(v * 1000).toFixed(2)} mm`;

export default lab({
  id: 'wineglass',
  name: 'Breaking glass',
  question: 'Can a singer really break a glass?',
  card: ['Push a swing at the right moment', 'sing at a wine glass'],
  idea: part({
    title: 'Small pushes, big swings',
    intro: 'Somebody pushes a swing to and fro, always equally hard. Find out how often they have to push.',
    solver: () => new SwingSolver(),
    start: { beat: 0.7, push: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'beat',
        label: 'Pushes for each swing',
        min: 0.5,
        max: 1.5,
        step: 0.05,
        ends: ['Too few', 'Too many'],
        unit: '',
        live: true,
      },
      {
        kind: 'slider',
        key: 'push',
        label: 'Strength of the pushes',
        min: 0.5,
        max: 2,
        step: 0.5,
        ends: ['Soft', 'Hard'],
        unit: 'times',
        live: true,
      },
    ],
    pace: 3,
    stepTime: 0.2,
    again: 'Start over',
    goals: [
      {
        text: 'Make the swing go higher than 30 degrees',
        praise:
          'Now each push comes just when it helps. Many small ones add up to a big swing. That is called resonance.',
        reached: (s) => s.most > 30 * DEGREE,
        by: [{ beat: 1 }],
      },
      {
        text: 'Push with full strength, and still get no higher than 10 degrees',
        praise: 'At the wrong pace, half of the pushes work against the swing. Strength alone doesn’t help.',
        reached: (s, p, time) => p.push >= 2 && time > 30 && s.most > 0 && s.most < 10 * DEGREE,
        by: [{ push: 2, beat: 1.5 }],
      },
    ],
    say: (s, p) => {
      const off = Math.abs(p.beat - 1);
      if (off < 0.04)
        return s.most < 25 * DEGREE
          ? 'Every push comes at the right moment. The swing goes higher and higher.'
          : 'What each push adds, the rubbing of the air and the ropes takes away again.';
      if (off < 0.13) return 'Nearly right: for a while the pushes help, and then they work against the swing.';
      return p.beat < 1
        ? 'The pushes come too slowly for the swing. They soon work against it.'
        : 'The pushes come too fast for the swing. They soon work against it.';
    },
    readouts: [{ label: 'It swings up to', value: (s) => `${Math.round(s.most / DEGREE)}°` }],
    chart: { label: 'Angle of the swing', value: (s) => s.angle / DEGREE, from: -60, to: 60, seconds: 24 },
    key: [{ mark: 'push', color: 'push', text: 'Push' }],
    views: [
      { name: '3D', from: [0.45, 0.25, 1.6], fit: [2.9, 1.9] },
      { name: 'From the side', from: [0, 0, 1], fit: [2.9, 1.85], flat: true },
    ],
    middle: [0, 1.5, 0],
    unseen:
      'A child on a swing gets pushes that are always equally strong. When they come once for each swing, it goes higher and higher. When they come too often or too rarely, it hardly moves.',
    simplified: [
      'The push goes smoothly to and fro, and follows the swing with its hands. A real one is a short shove from behind.',
      'The child sits still. By swinging their legs, they could do it alone.',
    ],
    rule: [
      'Things that swing have a pace of their own. A push at just that pace always goes the way they are moving, and adds energy.',
      '= *own pace* = √(*g* / *length*) / 2π',
      'This swing is 2.5 metres long, and needs 3.2 seconds to and fro.',
    ],
    picture: { seconds: 12, set: { beat: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A glass has a note of its own',
    intro: 'The rim of a wine glass can swing, too: hundreds of times a second. Tap it, and then sing its note.',
    place: 'A singer and a wine glass',
    solver: () => new GlassSolver(),
    start: { note: 690, loud: 105, tap: 0 },
    controls: [
      { kind: 'button', key: 'tap', label: 'Tap the glass', live: true },
      {
        kind: 'slider',
        key: 'note',
        label: 'Note that is sung',
        min: 660,
        max: 760,
        step: 1,
        ends: ['Lower', 'Higher'],
        unit: 'Hz',
        live: true,
      },
      {
        kind: 'slider',
        key: 'loud',
        label: 'How loud it is at the glass',
        min: 90,
        max: 130,
        step: 1,
        ends: ['Loud', 'Painful'],
        unit: 'dB',
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'Glass drawn 500 times slower',
    stepTime: 0.05,
    again: 'New glass',
    ended: (s) => s.broken > 2.5,
    goals: [
      {
        text: 'Sing the note of the glass',
        praise: 'Only this note makes the rim swing more and more. One hertz beside it, and the glass stays calm.',
        reached: (s, p) =>
          Math.abs(p.note - GLASS.note) < 1.5 && s.moves > 0.6 * steadyGlass({ note: GLASS.note, loud: p.loud }),
        by: [{ note: GLASS.note }],
      },
      {
        text: 'Break the glass',
        praise:
          'So it is true! But it takes the exact note, a voice of great power right at the glass, and a thin glass.',
        reached: (s) => s.broken >= 0,
        by: [{ note: GLASS.note, loud: 126 }],
      },
    ],
    say: (s, p) => {
      if (s.broken >= 0)
        return 'The rim was bent too far, too often. A tiny scratch became a crack, and that ran through the glass.';
      if (Math.abs(p.note - GLASS.note) < 3)
        return s.moves > 0.8 * BREAKS
          ? 'It is close to breaking!'
          : 'The rim swings with the voice. A louder voice moves it further.';
      return s.taps > 0
        ? 'The voice doesn’t fit the glass, so it hardly moves. The tap showed you its own note.'
        : 'The voice doesn’t fit the glass. Tap it to find its own note.';
    },
    readouts: [
      { label: 'Note of the glass', value: (s) => (s.taps > 0 ? `${GLASS.note} Hz` : 'tap it') },
      { label: 'The rim moves by', value: (s) => millimetres(s.moves) },
      { label: 'It breaks at', value: () => millimetres(BREAKS) },
    ],
    key: [{ mark: 'line', color: 'field', text: 'Sound of the voice' }],
    views: [
      { name: '3D', from: [0.2, 0.45, 1.6], fit: [3.6, 2.3] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3, 1.6], flat: true },
    ],
    middle: [-0.5, 1.75, 0],
    unseen:
      'A singer holds a note next to a wine glass. When the note matches that of the glass, its rim swings between two ovals. When the voice is loud enough as well, the glass breaks.',
    simplified: [
      'The swinging of the rim is drawn 30 times too large.',
      'How much a glass can take depends on tiny scratches. This one is thin, and it has some.',
      'Singers reach about 110 dB a metre away. Right at the lips it is much louder, so they have to come very close.',
    ],
    rule: [
      'The glass loses little of its swing each time, so it can gather the small pushes of hundreds of waves.',
      '= *rim moves by* ~ *push of the sound* · *number of swings it gathers*',
      'A dull glass, or one with wine in it, gathers fewer. It is hard to break by singing.',
    ],
    picture: { seconds: 1.4, set: { note: GLASS.note, loud: 119 } },
    scene: () => import('./world.ts'),
  }),
});
