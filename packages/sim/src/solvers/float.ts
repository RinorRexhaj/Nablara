import { StateSolver } from '../state.ts';

const G = 9.81;
const FRESH = 1000;
const STEEL = 7850;

/** Part 1: ten kilograms of steel, hammered into an open box 10 cm high. */
export const BLOCK = { steel: 7.85, high: 0.1 };
/** The water in the tank is this deep, m. */
export const TANK = 0.42;

export type BlockParams = {
  /** Length of each side, m. At 10 cm it is a solid block. */
  wide: number;
  /** What lies in it, kg. */
  load: number;
};
export type BlockState = {
  /** From the water's surface to its bottom, m. Positive is under water. */
  deep: number;
  sinking: number;
  /** Water that ran in over the edge, as a share of the space inside. */
  full: number;
  /** Push of the water and weight, N. */
  push: number;
  weight: number;
  /** 1 while it floats at rest, 2 once it lies on the ground. */
  rests: number;
};
/** How deep a box of this width floats, m. If that is more than its height, it sinks. */
export const floatsAt = ({ wide, load }: BlockParams): number => (BLOCK.steel + load) / (FRESH * wide * wide);

/** A box of steel in water. The water pushes up with the weight of the water that the box takes the place of. */
export class BlockSolver extends StateSolver<BlockParams, BlockState> {
  readonly dt = 1 / 1000;

  protected begin(): BlockState {
    // It is let go with its bottom just in the water.
    return { deep: 0, sinking: 0, full: 0, push: 0, weight: 0, rests: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.rests === 2) return;
    const area = p.wide ** 2;
    const hollow = Math.max(0, area * BLOCK.high - BLOCK.steel / STEEL);
    const under = Math.min(1, Math.max(0, s.deep / BLOCK.high));
    // Once its edge is under water, the box fills.
    if (s.deep > BLOCK.high && s.full < 1) s.full = Math.min(1, s.full + dt / 0.35);
    const water = hollow * s.full * FRESH;
    s.push = area * BLOCK.high * under * FRESH * G;
    s.weight = (BLOCK.steel + p.load + water) * G;
    const mass = BLOCK.steel + p.load + water + 0.5 * FRESH * area * BLOCK.high * under;
    const drag = 0.5 * FRESH * 1.1 * area * under;
    // At the surface it makes waves, and they take its movement away.
    const waves = under < 1 ? 1000 * p.wide * under : 0;
    s.sinking += ((s.weight - s.push) / mass) * dt;
    s.sinking /= 1 + ((drag * Math.abs(s.sinking) + waves) * dt) / mass;
    s.deep += s.sinking * dt;
    if (s.deep > TANK) {
      s.deep = TANK;
      s.sinking = 0;
      s.rests = 2;
    } else s.rests = Math.abs(s.sinking) < 1e-3 && Math.abs(s.push - s.weight) < 0.02 * s.weight ? 1 : 0;
  }
}

const SEA = 1025;
/**
 * One of the largest container ships, m. Its hull gets narrow at both ends, so it carries as much as a plain box of 290 m.
 * The rest is its own mass, kg, and how high its middle lies, m.
 */
export const SHIP = { long: 400, box: 290, wide: 61, high: 33, own: 65e6, middle: 15 };
/** The mean mass of a box, kg, and how many the ship can take. */
export const CARGO = { each: 10e3, most: 20000 };

export type ShipParams = {
  /** How many containers it carries. */
  boxes: number;
  /** Where the heavy ones are: 0 at the bottom, 1 on top. */
  top: number;
  /** How far the middle of the cargo lies to the right, m. */
  aside: number;
  /** Height of the waves that come from the side, m. */
  waves: number;
};
export type ShipState = {
  /** How far it leans to the right, in radians, and how fast that changes. */
  lean: number;
  rolling: number;
  /** How deep it lies, m, and how high its mass lies above its bottom. */
  draught: number;
  middle: number;
  /** How far the push of the water moves out for each radian of lean, less how far the weight does, m. Below 0, it tips. */
  steady: number;
  most: number;
  /** 1 once its deck is in the water. */
  over: number;
  /** Where the wave is, in radians. */
  wave: number;
};

export function shipAt({ boxes, top }: ShipParams): { mass: number; draught: number; middle: number; steady: number } {
  const cargo = boxes * CARGO.each;
  const mass = SHIP.own + cargo;
  const draught = mass / (SEA * SHIP.box * SHIP.wide);
  // More boxes stand higher, and heavy ones on top lift the middle of the cargo.
  const stack = stackOf(boxes);
  const middle = (SHIP.own * SHIP.middle + cargo * (2 + stack * (0.4 + 0.24 * top))) / mass;
  return { mass, draught, middle, steady: draught / 2 + SHIP.wide ** 2 / (12 * draught) - middle };
}

/** The waves that come from the side: from crest to crest, m, and from one crest to the next, s. Deep water gives 13.9 s for that length. */
export const SWELL = { long: 300, time: 14 };
/** How much the water slopes under the middle of the ship: down to its right where it is positive, so that the ship leans to the right. */
export const swellSlope = (waves: number, wave: number): number => ((Math.PI * waves) / SWELL.long) * Math.sin(wave);
/**
 * How high the water stands `x` metres to the right of the middle of the ship. This is the one wave with that slope, that length and that
 * height from trough to crest, and it runs to the right.
 */
export const swellAt = (x: number, waves: number, wave: number): number =>
  (-waves / 2) * Math.cos((2 * Math.PI * x) / SWELL.long - wave);
/** How far the push of the water lies beside the weight, m, for a ship that leans so far from the water under it. Positive turns it back. */
export const righting = (lean: number, { draught, steady }: { draught: number; steady: number }): number =>
  Math.sin(lean) * (steady + (SHIP.wide ** 2 / (24 * draught)) * Math.tan(lean) ** 2);
/** How high the containers are stacked, m. */
export const stackOf = (boxes: number): number => 4 + 46 * (boxes / CARGO.most);

/** A loaded ship that rolls. Its weight pulls down at its middle, and the water pushes up where the hull is deeper. */
export class ShipSolver extends StateSolver<ShipParams, ShipState> {
  readonly dt = 1 / 50;

  protected begin(p: ShipParams): ShipState {
    const { draught, middle, steady } = shipAt(p);
    return { lean: 0.02, rolling: 0, draught, middle, steady, most: 0.02, over: 0, wave: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.over) return;
    const { mass, draught, steady, middle } = shipAt(p);
    s.draught = draught;
    s.steady = steady;
    s.middle = middle;
    // How hard it is to roll: as if all mass were 0.4 widths from the middle.
    const inertia = mass * (0.4 * SHIP.wide) ** 2;
    s.wave += ((2 * Math.PI) / SWELL.time) * dt;
    // The surface of the waves tilts, and the ship tries to stand square to it.
    const back = righting(s.lean - swellSlope(p.waves, s.wave), s);
    const load = (p.boxes * CARGO.each * p.aside) / mass;
    const twist = mass * G * (load * Math.cos(s.lean) - back);
    s.rolling = (s.rolling + (twist / inertia) * dt) / (1 + 0.035 * dt);
    s.lean += s.rolling * dt;
    s.most = Math.max(s.most, Math.abs(s.lean));
    // The deck is wet when the lower edge of the hull's top reaches the water.
    if (Math.tan(Math.abs(s.lean)) > (SHIP.high - draught) / (SHIP.wide / 2)) s.over = 1;
  }

  override invariants(): Record<string, number> {
    const { mass, steady, draught } = shipAt(this.p);
    const { lean, rolling } = this.s;
    const inertia = mass * (0.4 * SHIP.wide) ** 2;
    const wide = SHIP.wide ** 2 / (12 * draught);
    const height = steady * (1 - Math.cos(lean)) + (wide / 2) * (1 / Math.cos(lean) + Math.cos(lean) - 2);
    return { energy: (inertia * rolling ** 2) / 2 + mass * G * height };
  }
}
