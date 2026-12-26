import type { Lab } from '@nablara/lab/define';
import balloon from './balloon/index.ts';
import billiards from './billiards/index.ts';
import cat from './cat/index.ts';
import coaster from './coaster/index.ts';
import drone from './drone/index.ts';
import engine from './engine/index.ts';
import freekick from './freekick/index.ts';
import fridge from './fridge/index.ts';
import gas from './gas/index.ts';
import glasses from './glasses/index.ts';
import gyroscope from './gyroscope/index.ts';
import orbit from './orbit/index.ts';
import pendulum from './pendulum/index.ts';
import sailing from './sailing/index.ts';
import ship from './ship/index.ts';
import skater from './skater/index.ts';
import wing from './wing/index.ts';

export interface Category {
  name: string;
  /** Every lab here works, in both parts. */
  labs: readonly Lab[];
}

/**
 * All labs made with this package, in the order the site shows them. The site builds its pages, cards and menu from this
 * list, and the tests play every lab in it. Lab 1 has a package of its own and stands first in the first category.
 */
export const CATEGORIES: readonly Category[] = [
  { name: 'Electricity and magnetism', labs: [] },
  { name: 'Motion and forces', labs: [gyroscope, pendulum, skater, coaster, freekick, billiards, cat] },
  { name: 'Flight, wind and water', labs: [wing, balloon, drone, sailing, ship] },
  { name: 'Light', labs: [glasses] },
  { name: 'Heat and engines', labs: [gas, fridge, engine] },
  { name: 'Space', labs: [orbit] },
];
