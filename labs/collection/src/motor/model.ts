import type { BufferGeometry } from 'three';
import { loadPieces } from '../shared/pieces.ts';

/** Made in Blender: assets/car/build_car.py. */
const FILE = new URL('../../../../assets/car/car.glb', import.meta.url).href;
/** The pieces in the order that the file counts in, and their colours. Yellow, orange, blue and red already have a meaning here. */
const PIECES = {
  seat: '#56616a',
  seam: '#2c3338',
  battery: '#525d65',
  module: '#a3adb3',
  frame: '#737e86',
  bright: '#d5dbde',
  disc: '#949ea4',
  dash: '#3b444b',
  caliper: '#3a434a',
  paint: '#7b858b',
  trim: '#1b2024',
  gloss: '#0d1013',
  gap: '#0b0d0f',
  window: '#0f1417',
  clear: '#cfdade',
  white: '#ffffff',
  lens: '#dfe9f2',
  red: '#ff2a1c',
  tyre: '#2c3033',
  rimdark: '#394147',
  edge: '#c6cfd2',
};
/** How much of what is behind them these keep away. All others are solid. */
const SHARES: Record<string, number> = { window: 0.42, clear: 0.12, edge: 0.7 };
const PARTS = [
  'floor',
  'inside',
  'seat',
  'corner',
  'paint',
  'panes',
  'lamps',
  'tail',
  'tyre',
  'spokes',
  'hull',
] as const;
export type CarModel = Record<(typeof PARTS)[number], BufferGeometry>;

let load: Promise<CarModel | null> | null = null;
/** Loads the car once. Without it the lab still runs, so a failed download is no error: then there is no model. */
export function loadCar(): Promise<CarModel | null> {
  load ??= loadPieces(FILE, PARTS, PIECES, { shares: SHARES, clear: ['panes'], lit: ['lamps', 'tail'] }).catch(
    (error) => {
      console.warn('The car did not load, so a simpler one is drawn.', error);
      load = null;
      return null;
    },
  );
  return load;
}

/** The other half: the same shape, seen in a mirror that stands at z = 0. */
export function mirrored(half: BufferGeometry): BufferGeometry {
  const other = half.clone();
  for (const name of ['position', 'normal']) {
    const side = other.getAttribute(name);
    for (let i = 0; i < side.count; i++) side.setZ(i, -side.getZ(i));
  }
  const order = other.index;
  if (order)
    for (let i = 0; i < order.count; i += 3) {
      const second = order.getX(i + 1);
      order.setX(i + 1, order.getX(i + 2)).setX(i + 2, second);
    }
  return other;
}
