import { lab, part } from '@nablara/lab/define';
import { EYE_LENGTH, GlassesSolver, LensSolver } from '@nablara/sim/lens';

const MM = 1e-3;
const FAR = 1e4;
/** Below this many radians a letter looks sharp here. */
const SHARP = 8e-4;

export default lab({
  id: 'glasses',
  name: 'Glasses',
  question: 'How do glasses make a blurry world sharp?',
  card: ['Bend light to a point with a lens', 'find the right glasses for an eye'],
  idea: part({
    title: 'A lens brings light together',
    intro: 'Change the shape of the glass, and see where the light goes.',
    solver: () => new LensSolver(),
    start: { strength: 2, screen: 0.2, lamp: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'strength',
        label: 'Shape of the glass',
        min: -8,
        max: 12,
        step: 0.5,
        ends: ['Hollow', 'Bulging'],
        unit: 'dioptres',
      },
      {
        kind: 'slider',
        key: 'screen',
        label: 'Distance to the screen',
        min: 10,
        max: 40,
        step: 1,
        ends: ['Closer', 'Further'],
        unit: 'cm',
        size: 0.01,
      },
      {
        kind: 'choice',
        key: 'lamp',
        label: 'The light comes from',
        options: [
          { value: 0, text: 'Far away' },
          { value: 0.4, text: 'A lamp' },
        ],
      },
    ],
    pace: 0,
    goals: [
      {
        text: 'Make a sharp point of light on the screen',
        praise: 'Sharp! Each part of the glass bends the light by just the right amount to meet in one point.',
        reached: (s) => s.spot < 0.004,
        by: [{ strength: 5 }],
      },
      {
        text: 'Find a shape that spreads the light out',
        praise: 'Hollow glass bends light the other way. Keep that in mind for part 2.',
        reached: (s, p) => p.strength < 0 && s.spot > 0.08,
        by: [{ strength: -3 }],
      },
      {
        text: 'Put the lamp close, and make its light sharp too',
        praise: 'Light from close by spreads as it comes, so it takes a stronger lens or a screen further away.',
        reached: (s, p) => p.lamp > 0 && s.spot < 0.005,
        by: [{ lamp: 0.4, strength: 7.5 }],
      },
    ],
    whatNow: 'Your eye does the same.',
    say: (s, p) => {
      if (s.spot < 0.004) return 'All the light meets on the screen. A sharp point.';
      if (p.strength < 0) return 'Hollow glass is thicker at the edge. It bends the light outward.';
      if (p.strength === 0) return 'Flat glass hardly changes anything. The light goes straight on.';
      const meets = p.strength - (p.lamp ? 1 / p.lamp : 0);
      if (meets <= 0) return 'The glass is too weak to bring this light together at all.';
      return 1 / meets > p.screen
        ? 'The light would meet behind the screen. The spot is blurry.'
        : 'The light meets in front of the screen, and spreads again. The spot is blurry.';
    },
    readouts: [
      { label: 'Spot on the screen', value: (s) => `${(s.spot * 1000).toFixed(s.spot < 0.01 ? 1 : 0)} mm wide` },
    ],
    key: [
      { mark: 'going', color: 'going', text: 'Light' },
      { mark: 'area', color: 'line', text: 'Glass' },
    ],
    views: [
      { name: '3D', from: [-0.9, 0.75, 1.9], fit: [3.6, 1.55] },
      { name: 'From the side', from: [0, 0, 1], fit: [4.1, 1.3], flat: true },
    ],
    middle: [0.2, -0.1, 0],
    unseen:
      'Bulging glass bends the light together until it meets in a point. Hollow glass spreads it. On a screen at the meeting point, the light is sharp.',
    simplified: [
      'The light has one colour. White light would leave a faint coloured edge, because blue bends a little more than red.',
      'Nineteen rays stand for all the light. A little of it is thrown back at each side of the glass, and that is left out.',
      'The two sides of the glass are parts of balls, as in real lenses. That is why even the best spot is not a perfect point.',
      'Everything is to scale. The lens is 10 cm wide.',
    ],
    rule: [
      'Light is slower in glass. When it goes in or out at an angle, it bends. How much depends on the angle, so a curved surface bends light most at the edge.',
      '= sin *a* = *n* · sin *b*',
      'A lens of 5 dioptres brings light from far away together after one fifth of a metre.',
      '= 1/*lamp* + 1/*screen* = *strength*',
    ],
    picture: { seconds: 0, set: { strength: 5 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'An eye that needs glasses',
    intro: 'This eye is a little too long, so far things are blurry. Find the glasses that make them sharp.',
    place: 'Glasses for an eye',
    solver: () => new GlassesSolver(),
    start: { longer: 1.2 * MM, glasses: 0, distance: FAR, reserve: 8 },
    controls: [
      {
        kind: 'slider',
        key: 'glasses',
        label: 'Glasses',
        min: -8,
        max: 6,
        step: 0.25,
        ends: ['Hollow', 'Bulging'],
        unit: 'dioptres',
      },
      {
        kind: 'slider',
        key: 'longer',
        label: 'Length of the eye',
        min: -1,
        max: 2,
        step: 0.1,
        ends: ['Shorter', 'Longer'],
        unit: 'mm off',
        size: MM,
      },
      {
        kind: 'choice',
        key: 'distance',
        label: 'It looks at',
        options: [
          { value: FAR, text: 'A far sign' },
          { value: 0.35, text: 'A book' },
        ],
      },
      {
        kind: 'choice',
        key: 'reserve',
        label: 'Its age',
        options: [
          { value: 8, text: '20 years' },
          { value: 1, text: '60 years' },
        ],
      },
    ],
    pace: 0,
    goals: [
      {
        text: 'Give this short-sighted eye a sharp view of the far sign',
        praise:
          'Sharp. Hollow glasses spread the light a little, so it meets further back, on the back of the longer eye.',
        reached: (s, p) => p.longer > 0.5 * MM && p.distance > 100 && s.blur < SHARP,
        by: [{ glasses: -3.25 }],
      },
      {
        text: 'Help a 60-year-old eye of normal length read a book',
        praise: 'Reading glasses! The lens inside an old eye gets stiff, so bulging glass does the work for it.',
        reached: (s, p) => Math.abs(p.longer) < 0.05 * MM && p.distance < 1 && p.reserve < 2 && s.blur < SHARP,
        by: [{ longer: 0, reserve: 1, distance: 0.35, glasses: 2 }],
      },
    ],
    say: (s, p) => {
      const near = p.distance < 1;
      if (s.blur < SHARP)
        return s.effort > 0.5
          ? 'Sharp. The lens inside the eye bulges a little to manage it.'
          : 'Sharp. The light meets exactly on the back of the eye.';
      if (s.focus < s.length)
        return `The light meets before it reaches the back of the eye, so the ${near ? 'book' : 'sign'} is blurry.`;
      return `The light would meet behind the eye, so the ${near ? 'book' : 'sign'} is blurry. The lens inside can’t bulge any more.`;
    },
    readouts: [
      {
        label: 'The light meets',
        value: (s) => {
          const off = (s.focus - s.length) / MM;
          return Math.abs(off) < 0.05
            ? 'on the back'
            : `${Math.abs(off).toFixed(1)} mm ${off < 0 ? 'before it' : 'behind it'}`;
        },
      },
    ],
    key: [
      { mark: 'going', color: 'going', text: 'Light' },
      { mark: 'area', color: 'land', text: 'The back of the eye, which sees' },
    ],
    views: [
      { name: '3D', from: [-0.85, 0.55, 1.9], fit: [3.8, 2.35] },
      { name: 'From the side', from: [0, 0, 1], fit: [3.6, 1.9], flat: true },
    ],
    middle: [0.95, 0.3, 0],
    fromBelow: true,
    unseen:
      'In an eye that is too long, light from far away meets too early and the picture is blurry. Hollow glasses of about −3.25 dioptres move the meeting point onto the back of the eye.',
    simplified: [
      'A real eye bends light at its front and again at the lens inside. Here the front does all of it, with the same total strength of 60 dioptres.',
      `Lengths are to scale. A normal eye of this simple kind is ${(EYE_LENGTH / MM).toFixed(0)} mm long. A real one is about 24 mm.`,
      'The picture on the card is worked out from the size of the blur. Your brain can clean up a little more.',
      'The reserve of the lens inside is 8 dioptres at 20 and 1 at 60. Every person is a little different.',
    ],
    rule: [
      'An eye is sharp when the light from one point meets in one point on its back. In a longer eye it meets too early. One extra millimetre makes about 2.5 dioptres.',
      'Glasses don’t make the eye better. They bend the light just enough beforehand, so the eye’s own bending ends in the right place.',
      '= sin *a* = *n* · sin *b*',
    ],
    picture: { seconds: 0, frame: [0.1, 0, 0.9] },
    scene: () => import('./world.ts'),
  }),
});
