import type { Lab } from '@nablara/lab/define';
import artery from './artery/index.ts';
import balloon from './balloon/index.ts';
import battery from './battery/index.ts';
import billiards from './billiards/index.ts';
import blackhole from './blackhole/index.ts';
import bluesky from './bluesky/index.ts';
import boom from './boom/index.ts';
import cat from './cat/index.ts';
import coaster from './coaster/index.ts';
import compass from './compass/index.ts';
import ct from './ct/index.ts';
import diamond from './diamond/index.ts';
import dizzy from './dizzy/index.ts';
import doubleslit from './doubleslit/index.ts';
import drone from './drone/index.ts';
import eclipse from './eclipse/index.ts';
import engine from './engine/index.ts';
import exoplanet from './exoplanet/index.ts';
import fibre from './fibre/index.ts';
import fireworks from './fireworks/index.ts';
import freekick from './freekick/index.ts';
import fridge from './fridge/index.ts';
import galaxies from './galaxies/index.ts';
import gas from './gas/index.ts';
import generator from './generator/index.ts';
import glasses from './glasses/index.ts';
import gps from './gps/index.ts';
import gyroscope from './gyroscope/index.ts';
import hurricane from './hurricane/index.ts';
import microwave from './microwave/index.ts';
import mirror from './mirror/index.ts';
import motor from './motor/index.ts';
import mri from './mri/index.ts';
import orbit from './orbit/index.ts';
import orbital from './orbital/index.ts';
import pendulum from './pendulum/index.ts';
import phases from './phases/index.ts';
import plane from './plane/index.ts';
import quake from './quake/index.ts';
import rainbow from './rainbow/index.ts';
import reactor from './reactor/index.ts';
import sailing from './sailing/index.ts';
import seasons from './seasons/index.ts';
import ship from './ship/index.ts';
import siren from './siren/index.ts';
import skater from './skater/index.ts';
import slingshot from './slingshot/index.ts';
import snowflake from './snowflake/index.ts';
import threebody from './threebody/index.ts';
import tides from './tides/index.ts';
import tsunami from './tsunami/index.ts';
import wifi from './wifi/index.ts';
import wineglass from './wineglass/index.ts';
import wing from './wing/index.ts';

export interface Category {
  name: string;
  /** Every lab here works, in both parts. */
  labs: readonly Lab[];
}

/**
 * All labs made with this package, in the order the site shows them. The site builds its pages, cards and menu from this
 * list, without those in `ARCHIVED`. The tests play every lab in it, also those. Lab 1 has a package of its own and stands first
 * in the first category.
 */
export const CATEGORIES: readonly Category[] = [
  { name: 'Electricity and magnetism', labs: [compass, motor, generator, plane] },
  { name: 'Motion and forces', labs: [gyroscope, pendulum, skater, coaster, freekick, billiards, cat] },
  { name: 'Flight, wind and water', labs: [wing, balloon, drone, sailing, ship] },
  { name: 'Light', labs: [rainbow, bluesky, mirror, glasses, fibre, doubleslit] },
  { name: 'Waves and signals', labs: [siren, boom, wineglass, microwave, wifi, gps] },
  { name: 'Heat and engines', labs: [gas, fridge, engine] },
  { name: 'Atoms and chemistry', labs: [orbital, reactor, diamond, snowflake, battery, fireworks] },
  {
    name: 'Space',
    labs: [orbit, seasons, phases, eclipse, tides, slingshot, threebody, exoplanet, blackhole, galaxies],
  },
  { name: 'Earth and weather', labs: [quake, hurricane, tsunami] },
  { name: 'The body', labs: [artery, dizzy, mri, ct] },
];

/**
 * Labs that rest for now. The site doesn't show them, and their addresses say so. To bring one back, take its line out.
 * Nothing else has to change.
 */
export const ARCHIVED: readonly string[] = [
  'cat',
  'balloon',
  'wineglass',
  'rainbow',
  'microwave',
  'orbital',
  'reactor',
  'diamond',
  'snowflake',
  'battery',
  'fireworks',
  'eclipse',
  'slingshot',
  'threebody',
  'exoplanet',
  'quake',
  'hurricane',
  'tsunami',
  'artery',
  'dizzy',
  'mri',
  'ct',
];

/** The categories without these labs. One that has none left is gone, except the first, where lab 1 stands. */
export const without = (categories: readonly Category[], ids: readonly string[]): readonly Category[] =>
  categories
    .map(({ name, labs }) => ({ name, labs: labs.filter(({ id }) => !ids.includes(id)) }))
    .filter(({ labs }, i) => i === 0 || labs.length > 0);
