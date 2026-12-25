export interface Lab {
  name: string;
  /** What the lab answers. It leads the lab's card and its page. */
  question: string;
  /** Pictures of both parts: stills of the running lab once it is built, and drawings until then. */
  pictures: [idea: string, world: string];
}
export interface BuiltLab extends Lab {
  /** The address of part 1. */
  page: string;
  /** What the learner does in part 1. */
  idea: string;
  /** What they do with it in part 2. */
  andThen: string;
  /** Part 2 as a page title. */
  world: string;
}
/** Part 2 of a lab has a page of its own, under the lab's. */
export const REAL_WORLD = 'real-world/';
export const ALL_LABS = '/labs/';

export const CHARGED_PARTICLE = {
  name: 'Charged particle',
  question: 'Why do the northern lights appear near the poles, and almost nowhere else?',
  pictures: ['stills/charged-particle-idea.jpg', 'stills/charged-particle-world.jpg'],
  page: '/labs/charged-particle/',
  idea: 'Steer a particle with a magnet',
  andThen: 'use Earth’s',
  world: 'The northern lights',
} satisfies BuiltLab;

export const BUILT: readonly BuiltLab[] = [CHARGED_PARTICLE];
/** The next labs in docs/PRODUCT.md, in order. Nothing links to them. */
export const NOT_BUILT: readonly Lab[] = [
  {
    name: 'Gyroscope',
    question: 'How does a space telescope turn around without burning any fuel?',
    pictures: ['drawings/gyroscope-idea.svg', 'drawings/gyroscope-world.svg'],
  },
  {
    name: 'Lenses and mirrors',
    question: 'How can a thin piece of glass make a blurry world sharp?',
    pictures: ['drawings/lenses-idea.svg', 'drawings/lenses-world.svg'],
  },
  {
    name: 'Collisions',
    question: 'Drop one ball on a row of five. Why does just one fly off the other end?',
    pictures: ['drawings/collisions-idea.svg', 'drawings/collisions-world.svg'],
  },
  {
    name: 'Electric field',
    question: 'Why are you safer from lightning inside a car?',
    pictures: ['drawings/electric-field-idea.svg', 'drawings/electric-field-world.svg'],
  },
];
