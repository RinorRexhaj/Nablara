import { lab, part } from '@nablara/lab/define';
import { BoxSolver, ChestSolver, NATURAL } from '@nablara/sim/ct';

/** As long as the natural radiation of our surroundings needs for this much. */
const asLongAs = (dose: number) => {
  const days = (dose / NATURAL) * 365;
  if (days < 45) return `${Math.round(days)} days`;
  return days < 700 ? `${Math.round(days / 30.4)} months` : `${(days / 365).toFixed(1)} years`;
};

export default lab({
  id: 'ct',
  name: 'CT scanner',
  question: 'How do doctors look inside you without cutting?',
  card: ['Find out what is in a closed box', 'search for a lump in a lung'],
  idea: part({
    title: 'A picture made of shadows',
    intro: 'What is in the closed box? X-rays cast a shadow of it, and each shadow is smeared back over the picture.',
    solver: () => new BoxSolver(),
    start: { directions: 6, sharp: 1, open: 0 },
    controls: [
      {
        kind: 'slider',
        key: 'directions',
        label: 'Shadows from',
        min: 2,
        max: 120,
        step: 2,
        ends: ['Few', 'Many'],
        unit: 'directions',
      },
      {
        kind: 'choice',
        key: 'sharp',
        label: 'Before smearing back',
        options: [
          { value: 1, text: 'Sharpen edges' },
          { value: 0, text: 'Do nothing' },
        ],
      },
      {
        kind: 'choice',
        key: 'open',
        label: 'The box',
        options: [
          { value: 0, text: 'Closed' },
          { value: 1, text: 'See-through' },
        ],
        live: true,
      },
    ],
    pace: 1.5,
    timeLabel: 'Slowed about 24 times',
    stepTime: 0.15,
    again: 'New picture',
    ended: (s, p) => s.taken >= p.directions && s.turn >= Math.PI,
    goals: [
      {
        text: 'Get a picture that is at least 90% like what is in the box',
        praise: 'A ring, a rod and two balls! Each new direction removes some of the streaks.',
        reached: (s, p) => s.taken >= p.directions && s.alike > 0.9,
        by: [{ directions: 40 }, 7],
      },
      {
        text: 'Use at least 100 directions without sharpening, and compare',
        praise:
          'Many shadows alone are not enough. Every point smears into its surroundings, so edges must be sharpened first.',
        reached: (s, p) => p.sharp === 0 && p.directions >= 100 && s.taken >= p.directions,
        by: [{ directions: 100, sharp: 0 }, 7],
      },
    ],
    say: (s, p) => {
      if (s.taken < p.directions)
        return s.taken < 3
          ? 'One shadow says how much is in the way, but not how far away it is. So all of the way is painted.'
          : 'Where the smears of many shadows meet, something must be in the box.';
      if (!p.sharp) return 'You can guess the shapes, but everything is blurred, as if seen through fog.';
      if (s.alike < 0.6)
        return 'With so few directions, many different things could cast these shadows. The picture is full of streaks.';
      return s.alike < 0.9
        ? 'The shapes show, with streaks between them.'
        : 'The picture shows what is in the box, without opening it.';
    },
    readouts: [
      { label: 'Shadows', value: (s, p) => `${Math.round(s.taken)} of ${p.directions}` },
      { label: 'Picture is right', value: (s) => `${Math.round(100 * s.alike)}%` },
    ],
    key: [
      { mark: 'line', color: 'push', text: 'X-rays' },
      { mark: 'area', color: 'field', text: 'Shadow' },
    ],
    views: [
      { name: '3D', from: [0.1, 0.75, 1.15], fit: [3.15, 1.7] },
      { name: 'From above', from: [0, 1, 0.001], fit: [3.05, 1.65], flat: true },
    ],
    unseen:
      'A lamp and a detector travel half way around a closed round box. A curve on the detector shows the shadow. Beside it lies a picture: at first only stripes, then a ring, a slanted rod and two small balls appear.',
    simplified: [
      'The rays run side by side here. In a scanner they spread out like a fan.',
      'Only one slice is shown. A scanner takes hundreds of slices, one after the other.',
    ],
    rule: [
      'Each point of a shadow is a sum: everything that the ray met on its way.',
      '= *shadow* = sum of *thickness* · *way*',
      'To get the picture back, each shadow is sharpened, smeared back over the picture, and all of them are added up. This is called filtered back-projection.',
    ],
    picture: { seconds: 6.3, set: { directions: 60, open: 1 } },
    scene: () => import('./idea.ts'),
  }),
  world: part({
    title: 'A lump in the lung',
    intro: 'In one lung hides a lump, one centimetre wide. Find it, but with as little radiation as you can.',
    place: 'A CT scanner',
    solver: () => new ChestSolver(),
    start: { directions: 20, dose: 0.5 },
    controls: [
      {
        kind: 'slider',
        key: 'directions',
        label: 'Shadows from',
        min: 10,
        max: 360,
        step: 10,
        ends: ['Few', 'Many'],
        unit: 'directions',
      },
      {
        kind: 'slider',
        key: 'dose',
        label: 'Radiation',
        min: 0.1,
        max: 8,
        step: 0.1,
        ends: ['Little', 'Much'],
        unit: 'mSv',
      },
    ],
    pace: 0.05,
    timeLabel: 'Slowed 20 times',
    stepTime: 0.0125,
    again: 'New scan',
    ended: (s, p) => s.taken >= p.directions && s.turn >= Math.PI - 1e-9,
    goals: [
      {
        text: 'Find the lump: make it stand out 5 times as much as the grain',
        praise: 'It is the bright dot in the lung on the right. In an ordinary X-ray, ribs and heart would hide it.',
        reached: (s, p) => s.taken >= p.directions && s.clear > 5,
        by: [{ directions: 360, dose: 6 }, 7],
      },
      {
        text: 'Find it with no more than 1.5 mSv, a quarter of a usual scan',
        praise: 'Many directions with little light in each: nothing is lost, and the streaks disappear.',
        reached: (s, p) => s.taken >= p.directions && s.clear > 5 && p.dose <= 1.5,
        by: [{ directions: 360, dose: 1.5 }, 7],
      },
    ],
    say: (s, p) => {
      if (s.taken < p.directions)
        return 'The ring turns around the chest. Bones swallow most of the X-rays, and lungs hardly any.';
      if (s.clear > 5)
        return 'There it is: a small bright dot in the lung on the right. Heart, ribs and spine show clearly, too.';
      if (p.directions < 90)
        return 'Streaks run across the picture. There are too few directions to tell what is real.';
      return 'The picture is grainy, because too few grains of X-ray light got through. The lump gets lost in it.';
    },
    readouts: [
      { label: 'Radiation', value: (_, p) => `${p.dose.toFixed(1)} mSv` },
      { label: 'As much as outdoors in', value: (_, p) => asLongAs(p.dose) },
      { label: 'The lump stands out', value: (s) => (s.taken < 8 ? '–' : `${s.clear.toFixed(1)} times`) },
    ],
    key: [
      { mark: 'area', color: '#ffffff', text: 'Bone' },
      { mark: 'area', color: '#9aa3ab', text: 'Muscle, heart' },
      { mark: 'area', color: '#20262c', text: 'Lung' },
      { mark: 'line', color: 'push', text: 'X-rays' },
    ],
    views: [
      { name: '3D', from: [0.12, 0.16, 1.2], fit: [2.75, 1.5] },
      { name: 'From the front', from: [0, 0, 1], fit: [2.65, 1.4], flat: true },
    ],
    unseen:
      'A person lies in a ring, and a lamp turns around the chest. Beside it grows a picture of a slice: a light oval with two dark lungs, white ribs and spine. With enough directions and light, a small bright dot appears in the lung on the right.',
    simplified: [
      'The chest is a drawing made of ovals. The picture has 128 by 128 points, and a real one 512 by 512.',
      'How grainy the picture gets differs from scanner to scanner. Here it was chosen so that the difference shows.',
      'A real scanner turns all the time while the bed moves, and so it gets the whole chest within seconds.',
    ],
    rule: [
      'On each centimetre, tissue swallows a certain part of the X-rays that are left.',
      '= *I* = *I*_0_ · *e*^−(*μ*₁*d*₁ + *μ*₂*d*₂ + …)^',
      'X-rays come in single grains. Four times as many of them make a picture that is half as grainy.',
      'A usual scan of the chest gives about 6 mSv, a low-dose one 1.5, and a plain X-ray 0.1. Nature gives us about 3 a year.',
    ],
    picture: { seconds: 5.2, set: { directions: 360, dose: 6 }, frame: [0.3, 0, 0.85] },
    scene: () => import('./world.ts'),
  }),
});
