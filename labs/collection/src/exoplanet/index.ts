import { lab, part } from '@nablara/lab/define';
import { EARTH_RADIUS, FoldSolver, planetAt, SEVEN, TransitSolver, yearAt } from '@nablara/sim/transit';

const DEG = Math.PI / 180;
const SUN = 6.957e8;
const found = (list: readonly number[]) => list.reduce((sum, one) => sum + Math.round(one), 0);
/** Which planets' dips stand nearly in columns, how many columns, and whether the pieces are a little too long. */
function nearly(fold: number) {
  for (const [i, { days }] of SEVEN.entries())
    for (const many of [1, 2, 3]) {
      const off = fold - many * days;
      if (Math.abs(off) < 0.012 * days * many) return { i, many, off };
    }
  return null;
}

export default lab({
  id: 'exoplanet',
  name: 'Hidden planets',
  question: 'How do we find planets we can’t see?',
  card: ['Let a planet dim its star', 'find seven planets in the light of one star'],
  idea: part({
    title: 'A star that gets a little darker',
    intro:
      'The planet is far too dark to see. But whenever it passes in front of its star, some of the star’s light is missing.',
    solver: () => new TransitSolver(),
    start: { size: 6 * EARTH_RADIUS, far: 6e9, lean: 2 * DEG },
    controls: [
      {
        kind: 'slider',
        key: 'size',
        label: 'Size of the planet',
        min: 1,
        max: 15,
        step: 0.5,
        ends: ['Like Earth', 'Over Jupiter’s size'],
        unit: 'Earth radii',
        size: EARTH_RADIUS,
      },
      {
        kind: 'slider',
        key: 'far',
        label: 'Distance from the star',
        min: 3,
        max: 12,
        step: 0.5,
        ends: ['Close', 'Farther'],
        unit: 'million km',
        size: 1e9,
      },
      {
        kind: 'slider',
        key: 'lean',
        label: 'How much its way leans',
        min: 0,
        max: 15,
        step: 0.5,
        ends: ['Edge toward us', 'Leaning'],
        unit: '°',
        size: DEG,
      },
    ],
    pace: 0.25,
    timeLabel: 'Six hours a second',
    stepTime: 1 / 48,
    again: 'Start over',
    goals: [
      {
        text: 'Find a planet that takes away 1% of the light',
        praise: 'As large as Jupiter! In 1999, the first dip like this was seen, with a small telescope.',
        reached: (s) => s.least < 0.99,
        by: [{ size: 12 * EARTH_RADIUS }, 5],
      },
      {
        text: 'Make it as small as Earth, and see how little is missing',
        praise: 'Less than one part in ten thousand. Only telescopes in space can see that.',
        reached: (s, p) => p.size < 1.01 * EARTH_RADIUS && s.dips > 0 && s.light === 1,
        by: [{ size: EARTH_RADIUS }, 5],
      },
      {
        text: 'Lean its way until the star never gets darker',
        praise: 'Now nobody here would find it. Most planets out there are hidden from us like this.',
        reached: (s, p, time) => s.dips === 0 && time > 1.3 * yearAt(p.far),
        by: [{ lean: 12 * DEG }, 17],
      },
    ],
    say: (s, p) => {
      if (s.light < 1) return 'The planet is in front of its star, and hides a little of the light.';
      if (p.far * Math.sin(p.lean) > SUN + p.size)
        return 'The planet passes below the star and then above it, but never in front. The light stays the same.';
      return s.dips < 0.5
        ? 'All the light arrives. Wait until the planet comes around to our side.'
        : 'All the light arrives again. The next dip comes exactly one of its years after the last.';
    },
    readouts: [
      { label: 'Light that arrives', value: (s) => `${(100 * s.light).toFixed(3)}%` },
      { label: 'Missing at most', value: (s) => `${(100 * (1 - s.least)).toFixed(3)}%` },
      { label: 'Its year', value: (_, p) => `${yearAt(p.far).toFixed(1)} days` },
    ],
    chart: { label: 'Light that arrives', value: (s) => 100 * s.light, from: 97.9, to: 100.2, seconds: 5 },
    key: [
      { mark: 'line', color: 'shade', text: 'Way of the planet' },
      { mark: 'dash', color: 'field', text: 'We look along here' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.62, 1.15], fit: [2.75, 1.75] },
      { name: 'From Earth', from: [0, 0, 1], fit: [2.95, 1.75], flat: true },
    ],
    unseen:
      'A planet goes around a star. Beside them, the star as we see it: a bright disc. Once a round, a small black dot moves across the disc, and the line that shows its light drops a little.',
    simplified: [
      'Star and distances are to scale. The planet on its way is drawn too large, but on the dark disc its size is right.',
      'The star shines equally all over. A real star is a little darker near its edge, and it flickers.',
      'From far away, a star is only a point of light. No telescope sees its disc like this.',
    ],
    rule: [
      'The part that is missing is the area of the planet’s disc, compared with that of the star.',
      '= *missing light* = (*r* of the planet / *r* of the star)^2^',
      'The time from dip to dip is the planet’s year. From it follows how far it is from its star: the farther, the slower.',
      '= *year*^2^ = 4π^2^ · *distance*^3^ / (*GM* of the star)',
    ],
    picture: { seconds: 1.62, set: { size: 14 * EARTH_RADIUS }, frame: [0.2, 0, 1] },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'Seven planets in one light',
    intro:
      'Sixty days of light from one star, cut into pieces and stacked. When marks form a column, you have found a planet’s year.',
    place: 'The star TRAPPIST-1',
    solver: () => new FoldSolver(),
    start: { fold: 5 },
    controls: [
      {
        kind: 'slider',
        key: 'fold',
        label: 'Length of each piece',
        min: 1,
        max: 20,
        step: 0.01,
        ends: ['Short', 'Long'],
        unit: 'days',
        live: true,
      },
    ],
    pace: 1,
    timeLabel: 'One day a second',
    stepTime: 0.05,
    again: 'Forget them all',
    goals: [
      {
        text: 'Find the innermost planet. Its year is shorter than two days',
        praise: 'One year in 36 hours! It goes around a small, cool star, very close to it.',
        reached: (s) => (s.found[0] ?? 0) === 1,
        by: [{ fold: 1.51 }, 2],
      },
      {
        text: 'Find four planets',
        praise: 'Each one has its own beat. That is how a computer finds them in the light of thousands of stars.',
        reached: (s) => found(s.found) >= 4,
        by: [{ fold: 1.51 }, 1, { fold: 2.42 }, 1, { fold: 4.05 }, 1, { fold: 6.1 }, 2],
      },
      {
        text: 'Find all seven',
        praise: 'All seven, and nobody has ever seen one of them. Some may be warm enough for liquid water.',
        reached: (s) => found(s.found) >= 7,
        by: SEVEN.flatMap(({ days }) => [{ fold: Math.round(days * 100) / 100 }, 1]).concat([1]),
      },
    ],
    say: (s, p) => {
      const near = nearly(p.fold);
      const here = planetAt(p.fold);
      if (here >= 0 && (s.found[here] ?? 0) >= 1)
        return `A column! These dips come back after every piece. You have found planet ${SEVEN[here]?.name}.`;
      if (near && near.many > 1 && Math.abs(near.off) < 0.02)
        return `The same planet stands in ${near.many === 2 ? 'two' : 'three'} columns. Your pieces hold ${near.many === 2 ? 'two' : 'three'} of its years.`;
      if (near && near.many === 1)
        return near.off > 0
          ? 'Nearly a column, but it leans to the left on its way down. Your pieces are a little too long.'
          : 'Nearly a column, but it leans to the right on its way down. Your pieces are a little too short.';
      return 'The dips of all planets are mixed up. Change the length until some of them line up.';
    },
    readouts: [
      { label: 'Planets found', value: (s) => `${found(s.found)} of 7` },
      { label: 'Light right now', value: (s) => `${(100 * s.light).toFixed(1)}%` },
    ],
    key: [
      { mark: 'area', color: 'ink', text: 'A dip in the light' },
      { mark: 'area', color: 'push', text: 'In a column' },
      { mark: 'area', color: 'field', text: 'Planet already found' },
    ],
    views: [
      { name: '3D', from: [0.16, 0.3, 1.2], fit: [2.75, 1.95] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.75, 1.95], flat: true },
    ],
    middle: [0, 0.05, 0],
    unseen:
      'A small red star, and below it a dark board with sixty days of its light. The light is cut into lines of equal length, and each dip is a mark. With the right length, the marks of one planet stand in a column, and the planet appears beside its star.',
    simplified: [
      'The dips are worked out from the measured years and sizes of the seven planets. When each one passed first is made up.',
      'The planets pull at each other, so real dips come some minutes early or late.',
      'Real light is noisy, and there are gaps when the star is below the horizon.',
      'Star and planets are drawn far too large for their distances.',
    ],
    rule: [
      'Something that repeats lines up when you cut time into pieces of exactly its length. If the pieces are a little too long, each dip comes a little earlier in its piece.',
      '= *place in the piece* = remainder of *time* / *length*',
      'The star is 41 light years away and has only 9% of the Sun’s mass.',
    ],
    picture: { seconds: 0.6, set: { fold: 2.42 } },
    scene: () => import('./world.ts'),
  }),
});
