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
    question: 'How can a space station turn around without burning any fuel?',
    pictures: ['drawings/gyroscope-idea.svg', 'drawings/gyroscope-world.svg'],
  },
  {
    name: 'Rainbow',
    question: 'Why can you never reach the end of a rainbow?',
    pictures: ['drawings/rainbow-idea.svg', 'drawings/rainbow-world.svg'],
  },
  {
    name: 'Gravity slingshot',
    question: 'Why did a probe to the Sun’s poles fly to Jupiter first?',
    pictures: ['drawings/slingshot-idea.svg', 'drawings/slingshot-world.svg'],
  },
  {
    name: 'Electric field',
    question: 'How can lightning hit a plane and not hurt the people inside?',
    pictures: ['drawings/electric-field-idea.svg', 'drawings/electric-field-world.svg'],
  },
];
