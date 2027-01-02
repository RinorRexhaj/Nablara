import { lab, part } from '@nablara/lab/define';
import { HoleSolver, RaySolver } from '@nablara/sim/blackhole';

const DEG = Math.PI / 180;

export default lab({
  id: 'blackhole',
  name: 'Black holes',
  question: 'What does a black hole look like?',
  card: ['Send light past a black hole', 'see its picture from every side'],
  idea: part({
    title: 'Light that can’t fly straight',
    intro: 'Send a flash of light past a black hole. Aim closer and closer, and see what becomes of it.',
    solver: () => new RaySolver(),
    start: { aim: 5 },
    controls: [
      {
        kind: 'slider',
        key: 'aim',
        label: 'Aim beside the middle',
        min: 0,
        max: 6,
        step: 0.01,
        ends: ['Straight at it', 'Far beside it'],
        unit: 'radii of the hole',
      },
    ],
    pace: 3,
    timeLabel: 'Slowed down',
    stepTime: 0.5,
    again: 'Flash',
    ended: (s) => s.end > 0,
    goals: [
      {
        text: 'Aim at least 2.4 radii beside the middle, and still lose the light',
        praise: 'It would have missed the hole by far. That is why the black spot looks much larger than the hole.',
        reached: (s, p) => s.end === 1 && p.aim >= 2.4,
        by: [{ aim: 2.5 }, 5],
      },
      {
        text: 'Make the light come back to where it came from',
        praise: 'With such light you could see the back of your own head, right beside the hole.',
        reached: (s) => s.end === 2 && Math.abs(s.turned - Math.PI) < 15 * DEG,
        by: [{ aim: 2.67 }, 8],
      },
      {
        text: 'Make the light go all the way around the hole, and still get away',
        praise: 'Around once, and gone! A hair closer, and it would have been lost for ever.',
        reached: (s) => s.end === 2 && s.turned > 2 * Math.PI,
        by: [{ aim: 2.6 }, 9],
      },
    ],
    say: (s, p) => {
      if (s.end === 1)
        return p.aim > 1.1
          ? 'It aimed beside the hole and fell in all the same. Nothing comes back out, not even light.'
          : 'It fell in. Nothing comes back out, not even light.';
      if (s.end < 2)
        return 'Light always flies straight on. But near the hole, space is bent, and straight on leads around it.';
      if (s.turned > 2 * Math.PI) return 'It went all the way around the hole, and then got away.';
      if (Math.abs(s.turned - Math.PI) < 15 * DEG)
        return 'It swung around the hole and flew back to where it came from.';
      return s.turned > 60 * DEG
        ? 'The hole has bent its way sharply. Closer in, it can do much more.'
        : 'It got away, on a bent way. So a star behind the hole seems to stand in the wrong place.';
    },
    readouts: [
      { label: 'Closest to the middle', value: (s) => `${s.near.toFixed(2)} radii` },
      { label: 'Its direction has turned', value: (s) => `${Math.round(s.turned / DEG)}°` },
    ],
    key: [
      { mark: 'path', color: '#d08c10', text: 'Your flash of light' },
      { mark: 'line', color: 'ink', text: 'Light that aims in here is lost' },
      { mark: 'dash', color: 'field', text: 'Here light could circle' },
    ],
    views: [
      { name: '3D', from: [0.55, 0.6, 1.1], fit: [2.85, 1.6] },
      { name: 'From above', from: [0, 1, 0.001], fit: [2.8, 2.1], flat: true },
    ],
    unseen:
      'A black ball with rays of light flying past it. Far out they bend a little. Closer in they swing around the ball, some all the way. Everything that aims within 2.6 radii of the middle falls in.',
    simplified: [
      'This hole doesn’t turn. A turning hole drags space along with it, and bends light more on one side.',
      'Seen from far away, light near the hole would seem to get slower and slower. Here it moves on at a steady pace.',
      'The size of the hole doesn’t matter. For one as heavy as the Sun, one radius is 3 km.',
    ],
    rule: [
      'Whatever comes closer than this radius can never leave again:',
      '= *r* = 2 *G* *M* / *c*^2^',
      'Light can circle a hole at 1.5 times that radius, but like a ball on the tip of a needle. Light that aims closer than this is lost:',
      '= *aim* = (3 √3 / 2) · *r* ≈ 2.6 *r*',
    ],
    picture: { seconds: 6.4, set: { aim: 2.6 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'The first one we ever saw',
    intro: 'Glowing gas circles the black hole in the galaxy M87. Look at it from every side, and let a star fall in.',
    place: 'The black hole in the galaxy M87',
    solver: () => new HoleSolver(),
    start: { tilt: 75 * DEG, eyes: 0, stars: 0 },
    controls: [
      { kind: 'button', key: 'stars', label: 'Let a star fall in', live: true },
      {
        kind: 'slider',
        key: 'tilt',
        label: 'You look from',
        min: 0,
        max: 90,
        step: 1,
        ends: ['Above the disc', 'Its edge'],
        unit: '°',
        size: DEG,
        live: true,
      },
      {
        kind: 'choice',
        key: 'eyes',
        label: 'Seen with',
        options: [
          { value: 0, text: 'Perfect eyes' },
          { value: 1, text: 'Telescopes' },
        ],
        live: true,
      },
    ],
    pace: 5,
    timeLabel: 'Five days a second',
    stepTime: (s) => (s.star ? 2 : 0.5),
    again: 'Start over',
    goals: [
      {
        text: 'See it as the world did in 2019: through telescopes, from 17° beside the axis',
        praise: 'A ring with a dark middle. Eight telescopes across the whole Earth took this picture together.',
        reached: (_, p) => p.eyes === 1 && Math.abs(p.tilt / DEG - 17) < 2.6,
        by: [{ eyes: 1, tilt: 17 * DEG }, 2],
      },
      {
        text: 'Look at the edge of the disc, and find its far side above the hole',
        praise: 'The hole hides the far side of the disc. But its light bends over the top, and under the bottom.',
        reached: (_, p) => p.eyes === 0 && p.tilt > 82 * DEG,
        by: [{ tilt: 85 * DEG }, 2],
      },
      {
        text: 'Make both sides equally bright',
        praise: 'From above, no gas comes toward you. From the side, half of it does, and that makes it brighter.',
        reached: (s, p) => p.eyes === 0 && s.sides < 1.12,
        by: [{ tilt: 2 * DEG }, 2],
      },
    ],
    say: (s, p) => {
      if (s.star && p.eyes)
        return 'A star is falling in. It is much too small for the telescopes. Look with perfect eyes.';
      if (s.star === 1) return 'An old, swollen star falls toward the hole. Its own pull still holds it together.';
      if (s.star && s.lost > 0.65)
        return 'Most of the star is gone. The rest just missed the hole, and flies out again as a long, thin thread.';
      if (s.star && s.lost > 0)
        return 'The front of the star falls into the hole, and its light fades. The rest is drawn out behind it.';
      if (s.star)
        return 'The hole pulls harder on the near side of the star than on the far side. This draws it out like spaghetti.';
      if (p.eyes) return 'All the telescopes together see only this much. The dark middle is the shadow of the hole.';
      if (p.tilt > 65 * DEG)
        return 'The bow above the hole is the far side of the disc. Its light was bent over the top of the hole.';
      if (s.sides < 1.12)
        return 'From above, the gas forms a ring. The thin inner ring is light that went around the hole.';
      return 'On the left the gas comes toward you, nearly as fast as light. That makes it look brighter.';
    },
    readouts: [
      { label: 'Time', value: (s) => `${Math.floor(s.time)} days` },
      { label: 'Left side brighter', value: (s) => `${s.sides.toFixed(1)} times` },
      {
        label: 'Length of the star',
        value: (s) => (s.star ? `${s.long < 10 ? s.long.toFixed(1) : Math.round(s.long)} times` : '–'),
      },
    ],
    key: [
      { mark: 'area', color: '#ff8a3c', text: 'Glowing gas' },
      { mark: 'dot', color: '#bcd6ff', text: 'A star' },
      { mark: 'line', color: 'field', text: 'Way of Neptune, for size' },
    ],
    views: [
      { name: '3D', from: [0, 0, 1], fit: [2.6, 1.7], rise: 0.05 },
      { name: 'Closer', from: [0, 0, 1], fit: [1.35, 1.05], flat: true },
    ],
    nearest: 3.2,
    fromBelow: true,
    unseen:
      'A black, round shadow with a bright, thin ring around it. A disc of glowing gas passes in front of the hole, and the far side of the disc is seen as a bow above it. The left side of the disc, where the gas comes toward you, is much brighter.',
    simplified: [
      'The gas forms a thin, flat disc here. Around the real hole it is thicker and in turmoil.',
      'The hole doesn’t turn, and the light of the knot in the gas needs no time to arrive.',
      'The colours are made up. The telescopes caught radio waves, which have no colour. A real red giant is orange. This one is blue, so that you can tell it from the gas.',
      'The star is drawn 70 times too large, or you would hardly see it. Until it reaches the hole, it is stretched as much as a small one. But a part of it misses the hole only because it is so large here. The real star would fall in whole. The gas doesn’t slow it down.',
      'The hole also bends the light of the stars behind it. That is left out here.',
      'How fast the glow fades outward was chosen so that the ring is as wide as the real one.',
    ],
    rule: [
      'The hole is 6.5 billion times as heavy as the Sun and 55 million light years away.',
      'The shadow is wider than the hole, because light that passes close by falls in too.',
      '= *width of the shadow* = 3 √3 · *r* ≈ 5.2 *r*',
      'The star is a red giant, a hundred times as wide as the Sun. A star like the Sun would fall in whole, because this hole is so large that its pull changes only slowly from place to place.',
      'For this hole, that is 100 billion kilometres. From here it looks as wide as an orange on the Moon.',
    ],
    picture: { seconds: 1.2, set: { tilt: 80 * DEG } },
    scene: () => import('./world.ts'),
  }),
});
