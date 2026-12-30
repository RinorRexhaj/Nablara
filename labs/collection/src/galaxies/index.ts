import { lab, part } from '@nablara/lab/define';
import { withDeepSky } from '@nablara/scene/deep-sky';
import { LIGHT_YEARS, NeighboursSolver, type Pair, PassingSolver } from '@nablara/sim/galaxies';

/** A thousand light years in the solver's unit of length. */
const THOUSAND = 1000 / LIGHT_YEARS;
/** When the real world's run is over, billions of years from today. */
export const END = 12.5;
const far = (kpc: number) =>
  kpc * LIGHT_YEARS > 9.95e5
    ? `${((kpc * LIGHT_YEARS) / 1e6).toFixed(1)} million light years`
    : `${(Math.round((kpc * LIGHT_YEARS) / 1e4) * 10_000).toLocaleString('en')} light years`;
/** Whether the middles of the two come closer to each other right now. */
const closing = ({ cores }: Pair) =>
  [0, 1, 2].reduce((sum, k) => {
    const [way = 0, going = 0] = [k, k + 3].map((i) => (cores[6 + i] ?? 0) - (cores[i] ?? 0));
    return sum + way * going;
  }, 0) < 0;

export default lab({
  id: 'galaxies',
  name: 'Colliding galaxies',
  question: 'What happens when two galaxies collide?',
  card: ['Let two galaxies fly past each other', 'find out if ours will hit Andromeda'],
  idea: part({
    title: 'Billions of stars, and no crash',
    intro: 'Two galaxies fly past each other. Their stars only follow the pull of both. Choose how close they come.',
    solver: () => new PassingSolver(),
    start: { near: 120 * THOUSAND, mass: 1, spin: 1 },
    controls: [
      {
        kind: 'slider',
        key: 'near',
        label: 'Closest distance',
        min: 30,
        max: 150,
        step: 10,
        ends: ['Close', 'Far apart'],
        unit: 'thousand light years',
        size: THOUSAND,
      },
      {
        kind: 'slider',
        key: 'mass',
        label: 'Mass of the pink one',
        min: 10,
        max: 200,
        step: 10,
        ends: ['Lighter', 'Heavier'],
        unit: '% of the blue one',
        size: 0.01,
      },
      {
        kind: 'choice',
        key: 'spin',
        label: 'The blue one turns',
        options: [
          { value: 1, text: 'With the pass' },
          { value: -1, text: 'Against it' },
        ],
      },
    ],
    pace: 0.24,
    timeLabel: '240 million years a second',
    stepTime: 0.02,
    again: 'Once more',
    rest: { at: 2, seconds: 2 },
    ended: (s) => s.time > 2,
    goals: [
      {
        text: 'Pull long arms of stars out of the blue galaxy',
        praise: 'Its stars moved along with the pink one for a while, so the pull had time to tear them out.',
        reached: (s) => s.pulled > 0.1,
        by: [{ near: 50 * THOUSAND }, 5],
      },
      {
        text: 'Let them come within 60,000 light years, and keep the blue disc whole',
        praise: 'Against the pass, the pull on each star keeps changing its direction, and nothing adds up.',
        reached: (s, p) => p.near < 60.5 * THOUSAND && s.time > 1.25 && s.pulled < 0.04,
        by: [{ near: 60 * THOUSAND, spin: -1 }, 6],
      },
    ],
    say: (s, p) => {
      if (s.near > p.near * 1.5) return 'The two galaxies fall toward each other. Each star feels the pull of both.';
      if (s.pulled > 0.1)
        return 'Long arms of stars swing out. Hardly any two stars touch: there is far too much room between them.';
      if (p.spin < 0) return 'The blue stars turned against the pass. Their disc is bent, but it holds together.';
      return s.time > 1
        ? 'They have passed at a safe distance. The discs are a little bent, and that is all.'
        : 'The near side of each disc feels a stronger pull than the far side. That stretches the discs.';
    },
    readouts: [
      { label: 'Time', value: (s) => `${Math.floor(s.time * 100) * 10} million years` },
      { label: 'Distance now', value: (s) => far(s.apart) },
      { label: 'Blue stars pulled out', value: (s) => `${Math.floor(100 * s.pulled)}%` },
    ],
    key: [
      { mark: 'dot', color: 'field', text: 'Stars of the blue galaxy' },
      { mark: 'dot', color: 'plus', text: 'Stars of the pink one' },
    ],
    views: [
      { name: '3D', from: [0.2, 0.75, 1.1], fit: [3.0, 1.9] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.0, 2.2], flat: true },
    ],
    farthest: 26,
    unseen:
      'Two flat, turning discs of stars fly past each other. When they come close, long curved arms of stars swing out of them, one on the near side and one on the far side.',
    simplified: [
      'Each galaxy has 800 stars here. A real one has a hundred billion or more.',
      'The stars pull at nothing. All the pull comes from the middles of the two galaxies.',
      'Real galaxies sit in large halos of dark matter. These brake them, so after such a pass they often come back and merge.',
      'One square of the floor is 50,000 light years wide.',
    ],
    rule: [
      'The pull gets weaker with distance, so the near side of a disc is pulled more than its middle, and the far side less. That stretches it on both sides.',
      '= *stretching* ∝ *M* / *r*^3^',
      'Between the Sun and its nearest neighbour, 29 million Suns would fit in a row. So stars almost never meet, even when galaxies do.',
    ],
    picture: { seconds: 4.3, set: { near: 60 * THOUSAND } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Our galaxy and Andromeda',
    intro: 'Andromeda comes toward us. How fast it moves sideways is hard to measure, and everything depends on it.',
    place: 'Our galaxy and Andromeda',
    solver: () => new NeighboursSolver(),
    start: { side: 57 },
    controls: [
      {
        kind: 'slider',
        key: 'side',
        label: 'Andromeda’s speed sideways',
        min: 0,
        max: 150,
        step: 1,
        ends: ['Straight at us', 'Past us'],
        unit: 'km/s',
      },
    ],
    pace: 0.6,
    timeLabel: '600 million years a second',
    stepTime: 0.1,
    again: 'Today',
    rest: { at: END, seconds: 3 },
    ended: (s) => s.time > END,
    goals: [
      {
        text: 'Let the two galaxies merge within ten billion years',
        praise: 'One large galaxy is left. The Sun would hardly notice: its neighbours stay light years away.',
        reached: (s) => s.time < 10 && NeighboursSolver.merged(s),
        by: [{ side: 20 }, 13],
      },
      {
        text: 'Let them stay two galaxies for the next ten billion years',
        praise: 'That may well be what happens. In a study from 2025, it was about as likely as a crash.',
        reached: (s) => s.time > 10 && s.near > 30,
        by: [{ side: 100 }, 17.5],
      },
    ],
    say: (s) => {
      if (NeighboursSolver.merged(s))
        return 'Both have become one large galaxy. Its stars fly around the middle in all directions.';
      if (s.near < 60)
        return 'They go through each other. Their halos of dark matter slow them down, and pull them back together.';
      if (!closing(s))
        return 'They have passed each other at a distance. Now it depends on how much their halos slowed them down.';
      // Whatever the slider says, the first pass is over by then.
      if (s.time > 4.85)
        return 'They come back. At the first pass, their halos of dark matter took away much of their speed.';
      return 'Andromeda falls toward us at 110 km each second. Even so, it will take billions of years.';
    },
    readouts: [
      { label: 'From today', value: (s) => `${s.time.toFixed(1)} billion years` },
      { label: 'Distance', value: (s) => far(s.apart) },
    ],
    key: [
      { mark: 'dot', color: '#6f9aff', text: 'Young stars' },
      { mark: 'dot', color: '#ffc98a', text: 'Old stars' },
      { mark: 'dot', color: 'push', text: 'A star at the Sun’s place' },
      { mark: 'line', color: '#9cc4ff', text: 'Our way' },
      { mark: 'line', color: '#ffcf9a', text: 'Andromeda’s way' },
    ],
    views: [
      { name: '3D', from: [-0.52, 0.44, -0.74], fit: [1.7, 1.25] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.7, 1.9], flat: true },
    ],
    nearest: 0.1,
    fromBelow: true,
    unseen:
      'Two spirals of stars far apart, in a nearly black sky with small far galaxies. Old yellow stars shine in their middles, and young blue ones in their arms. A line shows where each one will go, and changes with the speed sideways. Over billions of years they fall toward each other. If they move sideways only a little, they pass through each other, draw out long tails of stars, swing back and become one round cloud.',
    simplified: [
      'Distances and the sizes of the discs are to scale. The picture zooms in as they come closer.',
      'The pull is worked out for 800 stars in each galaxy. The finer points of light, the glow and the dark dust are only drawn: they go along with those stars.',
      'Arms are waves that go round the disc, and stars pass through them. Here the wave is only drawn, and it goes round more slowly than a real one.',
      'The halos keep their shape here. In a real crash they are shaken up as well, and new stars are born from colliding gas.',
      'After 12 billion years, time slows down and stops here. The real galaxy goes on.',
      'A third, smaller galaxy nearby and the pull of all others are left out.',
      'The paths ahead are worked out for the speed you chose. The masses of both galaxies are known only roughly, so nobody can tell the end for sure.',
    ],
    rule: [
      'A galaxy that flies through a halo of dark matter pulls its particles together behind it. They pull it back, like a brake.',
      '= *braking* ∝ *M* · *density* / *v*^2^',
      'We see how fast Andromeda comes closer from the colour of its light. Its motion sideways looks as slow as a fingernail that grows on the Moon. Two space telescopes measured it at about 60 km/s, with a large error.',
    ],
    picture: { seconds: 15.8, frame: [0, 0.2, 0.8] },
    scene: () => withDeepSky(import('./world.ts')),
  }),
});
