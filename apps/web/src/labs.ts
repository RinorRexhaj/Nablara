/** What the page of labs says about a lab, and where it is. */
export interface Card {
  id: string;
  name: string;
  /** What the lab answers. It leads the lab's card and its page. */
  question: string;
  /** What the learner does in part 1. */
  idea: string;
  /** What they do with it in part 2. */
  andThen: string;
  /** The name of the real place in part 2. Only the search uses it here. */
  place?: string | undefined;
  /** Part 2 is by day. */
  day?: boolean | undefined;
}
/** Part 2 of a lab has a page of its own, under the lab's. */
export const REAL_WORLD = 'real-world/';
export const ALL_LABS = '/labs/';
export const addressOf = (id: string): string => `${ALL_LABS}${id}/`;

/** Lab 1. It has a package of its own, so it isn't in the catalogue. Part 2 as a page title is `world`. */
export const CHARGED_PARTICLE = {
  id: 'charged-particle',
  name: 'Charged particle',
  question: 'Why do the northern lights appear near the poles, and almost nowhere else?',
  idea: 'Steer a particle with a magnet',
  andThen: 'use Earth’s',
  world: 'The northern lights',
} satisfies Card & { world: string };
