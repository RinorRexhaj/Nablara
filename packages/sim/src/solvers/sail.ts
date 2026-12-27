import { StateSolver } from '../state.ts';

const AIR = 1.2;
/** A small boat with one sail: mass, kg, and sail, m². */
export const DINGHY = { mass: 260, sail: 10 };
/** How well a sail turns wind into push. A flat plate that stands square to the wind gets about 1.2; a full sail a bit more. */
const CATCH = 1.6;
/** The water holds the boat back: N for each (m/s)². Along, sideways with the keel down, and sideways without it. */
export const WATER = { along: 18, keel: 1500, bare: 60 };

export type SailParams = {
  /** Where the bow points, in radians: 0 is straight into the wind, and positive turns it to the right. */
  heading: number;
  /** How far the rope lets the sail out from the middle of the boat, in radians. */
  sail: number;
  /** 1 with the keel down in the water, 0 without. */
  keel: number;
  /** m/s. */
  wind: number;
};
export type SailState = {
  /** x is to the right, and y straight into the wind, m. */
  x: number;
  y: number;
  /** Speed along the boat and to its right, m/s. */
  ahead: number;
  aside: number;
  /** Where the bow points now, and where the sail stands: positive when it is out to the right. */
  heading: number;
  boom: number;
  /** Push of the wind on the sail, N: along the boat and to its right. */
  drive: number;
  shove: number;
  /** The wind as the boat feels it, m/s: along the boat and to its right. */
  feltAhead: number;
  feltAside: number;
  /** How many times the bow went through the wind. */
  tacks: number;
  /** 1 once it is at the buoy. */
  there: number;
};
/** Where a buoy lies: x and y, m, and how close counts. */
export type Buoy = readonly [x: number, y: number, close: number];

/**
 * A sailing boat. The wind can push the sail only square to its cloth. The keel hardly lets the boat go sideways, so of that
 * push only the part along the boat is left.
 */
export class SailSolver extends StateSolver<SailParams, SailState> {
  readonly dt = 1 / 100;
  private readonly buoy: Buoy | null;
  /** How fast the bow turns, radians per second. */
  private readonly quick: number;

  constructor(buoy: Buoy | null, quick: number) {
    super();
    this.buoy = buoy;
    this.quick = quick;
  }

  protected begin({ heading, sail }: SailParams): SailState {
    return {
      x: 0,
      y: 0,
      ahead: 0,
      aside: 0,
      heading,
      boom: heading >= 0 ? sail : -sail,
      drive: 0,
      shove: 0,
      feltAhead: 0,
      feltAside: 0,
      tacks: 0,
      there: 0,
    };
  }

  step(): void {
    const { s, p, dt } = this;
    const before = s.heading;
    let off = p.heading - s.heading;
    // It turns the short way, unless that is not how it was told to go.
    if (Math.abs(off) > Math.PI) off -= 2 * Math.PI * Math.sign(off);
    s.heading += Math.min(this.quick * dt, Math.max(-this.quick * dt, off));
    if (Math.abs(s.heading) > Math.PI) s.heading -= 2 * Math.PI * Math.sign(s.heading);
    if (before * s.heading < 0 && Math.abs(before) < 1) s.tacks++;
    const [sin, cos] = [Math.sin(s.heading), Math.cos(s.heading)];

    // The wind comes from straight ahead when the heading is 0. On board it also has the boat's own speed in it.
    s.feltAhead = -p.wind * cos - s.ahead;
    s.feltAside = p.wind * sin - s.aside;
    // The felt wind blows the sail out to the far side, as far as the rope lets it.
    const free = Math.atan2(s.feltAside, -s.feltAhead);
    const out = Math.min(p.sail, Math.abs(free));
    // With the wind from behind it could stand on either side, and it stays where it is.
    const side = Math.abs(free) > 2.9 ? Math.sign(s.boom || 1) : Math.sign(free || 1);
    s.boom += (side * out - s.boom) * (1 - Math.exp(-dt / 0.4));
    // The cloth lies along (−cos boom, sin boom), so this is square to it.
    const square = [Math.sin(s.boom), Math.cos(s.boom)] as const;
    const across = s.feltAhead * square[0] + s.feltAside * square[1];
    const push = 0.5 * AIR * DINGHY.sail * CATCH * Math.hypot(s.feltAhead, s.feltAside) * across;
    s.drive = push * square[0];
    s.shove = push * square[1];

    // Drag of the water, worked out so that it can only slow the boat.
    const hold = WATER.bare + (WATER.keel - WATER.bare) * p.keel;
    s.ahead = (s.ahead + (s.drive / DINGHY.mass) * dt) / (1 + (WATER.along * Math.abs(s.ahead) * dt) / DINGHY.mass);
    s.aside = (s.aside + (s.shove / DINGHY.mass) * dt) / (1 + (hold * Math.abs(s.aside) * dt) / DINGHY.mass);
    s.x += (s.ahead * sin + s.aside * cos) * dt;
    s.y += (s.ahead * cos - s.aside * sin) * dt;
    if (this.buoy && Math.hypot(s.x - this.buoy[0], s.y - this.buoy[1]) < this.buoy[2]) s.there = 1;
  }
}
