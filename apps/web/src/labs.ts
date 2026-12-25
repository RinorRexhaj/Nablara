export interface Lab {
  name: string;
  /** What the lab answers. It leads the lab's card and its page. */
  question: string;
  /** Part 1, "The idea". */
  idea: string;
  /** Part 2, "In the real world". */
  world: string;
  /** Pictures of both parts, in src/stills or src/drawings. */
  pictures: [idea: string, world: string];
  /** Which parts can be tried. */
  built: 'nothing' | 'idea' | 'both';
  /** A lab without a page isn't built yet, so nothing links to it. */
  page?: string;
}

export const CHARGED_PARTICLE: Lab = {
  name: 'Charged particle',
  question: 'Why do the northern lights appear near the poles, and almost nowhere else?',
  idea: 'Steer a particle with a magnet',
  world: 'The northern lights',
  pictures: ['stills/charged-particle-idea.jpg', 'stills/charged-particle-world.jpg'],
  built: 'idea',
  page: '/labs/charged-particle/',
};

/** The labs in docs/PRODUCT.md, in order. */
export const LABS: readonly Lab[] = [
  CHARGED_PARTICLE,
  {
    name: 'Gyroscope',
    question: 'How does a space telescope turn around without burning any fuel?',
    idea: 'Spin a wheel and push it',
    world: 'Turning a space telescope',
    pictures: ['drawings/gyroscope-idea.svg', 'drawings/gyroscope-world.svg'],
    built: 'nothing',
  },
  {
    name: 'Lenses and mirrors',
    question: 'How can a thin piece of glass make a blurry world sharp?',
    idea: 'Bend light with one lens',
    world: 'Glasses for short sight',
    pictures: ['drawings/lenses-idea.svg', 'drawings/lenses-world.svg'],
    built: 'nothing',
  },
  {
    name: 'Collisions',
    question: 'Drop one ball on a row of five. Why does just one fly off the other end?',
    idea: 'Crash two carts on a track',
    world: 'A Newton’s cradle',
    pictures: ['drawings/collisions-idea.svg', 'drawings/collisions-world.svg'],
    built: 'nothing',
  },
  {
    name: 'Electric field',
    question: 'Why are you safer from lightning inside a car?',
    idea: 'Wrap a surface around a charge',
    world: 'A car in a storm',
    pictures: ['drawings/electric-field-idea.svg', 'drawings/electric-field-world.svg'],
    built: 'nothing',
  },
];
