import { StateSolver } from '../state.ts';

const AIR = 1.2;
const G = 9.81;
/** A small boat with one sail: mass, kg, and sail, m². */
export const DINGHY = { mass: 260, sail: 10 };
/** How well a sail turns wind into push. A flat plate that stands square to the wind gets about 1.2; a full sail a bit more. */
const CATCH = 1.6;
/** The water holds the boat back: N for each (m/s)². Along, sideways with the keel down, and sideways without it. */
export const WATER = { along: 18, keel: 1500, bare: 60 };

// Both numbers are proposed, by eye: the boat then leans 5 to 15 degrees against the wind.
/** The part of the wind that leans the boat over works this high above the middle of the keel, m. */
const LEVER = 2.4;
/** How strongly boat and crew push back when it leans, as a length, m: their weight moves that far to the side when it lies flat. */
const STIFF = 1;
/**
 * How far the boat leans over, in radians, for a push to its side in N. There the wind turns it over as strongly as its weight and that
 * of the crew turn it back. The course doesn't feel it.
 */
export const leanOf = (shove: number): number => Math.atan((shove * LEVER) / (DINGHY.mass * G * STIFF));
/** How strongly the wind turns the boat over and its weight turns it back at a lean, Nm. */
export const turning = (shove: number, lean: number): readonly [over: number, back: number] => [
  shove * LEVER * Math.cos(lean),
  DINGHY.mass * G * STIFF * Math.sin(lean),
];

/** How much stronger and weaker the wind gets at most, as a share. */
export const GUST = 0.25;
/** The same gusts come again after so many metres, to the side and along the wind. */
export const GUSTS_AGAIN = 1760;
/** Each kind: how many to a round across the wind and along it, and where it begins. All the first numbers are odd. */
const LAYERS = [
  [5, 3, 0.4],
  [-7, 4, 2.3],
  [9, 2, 5.1],
  [-11, 5, 1.2],
  [13, 7, 3.6],
  [-3, 6, 4.4],
] as const;
/**
 * How strong the air is at a place, from −1 to 1. The wind carries it along unchanged. Half a round to the side every kind is turned
 * upside down, because its number is odd. So each strong place has a weak twin, and the mean over all places is exactly zero.
 */
export function gustAt(x: number, y: number): number {
  let sum = 0;
  for (const [across, along, from] of LAYERS)
    sum += Math.sin((2 * Math.PI * (across * x + along * y)) / GUSTS_AGAIN + from);
  // The top is a bit flatter than that of a sum of waves, so that there are clear patches.
  return Math.sin((Math.PI / 2) * Math.max(-1, Math.min(1, sum / 3)));
}

export type SailParams = {
  /** Where the bow points, in radians: 0 is straight into the wind, and positive turns it to the right. */
  heading: number;
  /** How far the rope lets the sail out from the middle of the boat, in radians. */
  sail: number;
  /** 1 with the keel down in the water, 0 without. */
  keel: number;
  /** m/s. */
  wind: number;
  /** 1 with gusts, 0 for a wind that is the same everywhere. */
  gusts: number;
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
  /** The wind over the water where the boat is, m/s, and how far it has carried its gusts, m. */
  wind: number;
  carried: number;
  /** How many times the bow went through the wind. */
  tacks: number;
  /** 1 once it has been at the buoy, and how long the way there took, s. The time counts only then. */
  there: number;
  arrived: number;
  /** How long it has sailed, s. */
  sailed: number;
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

  protected begin({ heading, sail, wind, gusts }: SailParams): SailState {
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
      wind: gusts ? wind * (1 + GUST * gustAt(0, 0)) : wind,
      carried: 0,
      tacks: 0,
      there: 0,
      arrived: 0,
      sailed: 0,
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
    s.carried += p.wind * dt;
    s.wind = p.gusts ? p.wind * (1 + GUST * gustAt(s.x, s.y + s.carried)) : p.wind;
    s.feltAhead = -s.wind * cos - s.ahead;
    s.feltAside = s.wind * sin - s.aside;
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
    s.sailed += dt;
    if (this.buoy && !s.there && Math.hypot(s.x - this.buoy[0], s.y - this.buoy[1]) < this.buoy[2]) {
      s.there = 1;
      s.arrived = s.sailed;
    }
  }
}
