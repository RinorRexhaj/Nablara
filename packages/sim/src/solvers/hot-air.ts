import { StateSolver } from '../state.ts';

const G = 9.81;
/** Air at sea level and 15 °C: density in kg/m³, and temperature in kelvin. */
const SEA = { air: 1.225, warm: 288.15 };
export const FREEZING = 273.15;
/** The higher, the thinner the air: e times thinner after this many metres, when all of it is equally warm. */
const THINNER = (287.05 * SEA.warm) / G;

export type HotAirParams = {
  /** Temperature that the burner aims at, in kelvin. */
  inside: number;
  /** What hangs below, kg. */
  load: number;
};
export type HotAirState = {
  height: number;
  /** m/s. Up is positive. */
  rise: number;
  /** Air inside now, in kelvin. */
  inside: number;
  /** Where the wind has carried it, m: x east and z south. */
  x: number;
  z: number;
  /** Weights and push, N: the air inside with everything that hangs on it, and the air it pushes aside. */
  weight: number;
  push: number;
  /** The highest it was, and the furthest from where it started, m. */
  highest: number;
  furthest: number;
};
export interface HotAirPlace {
  /** m³. */
  volume: number;
  /** Skin, basket and burner, kg. */
  own: number;
  /** Temperature outside, in kelvin. */
  outside: number;
  /** How long the air inside takes to change, in seconds. */
  slow: number;
  /** m, for a hall. */
  ceiling?: number;
  /** The wind at a height, toward x and z, m/s. */
  wind?: (height: number) => readonly [number, number];
}

/** How dense air is at a height, kg/m³. */
export const airAt = (height: number, warm: number): number =>
  ((SEA.air * SEA.warm) / warm) * Math.exp(-height / ((THINNER * warm) / SEA.warm));
/** The temperature inside that just carries the balloon at a height. */
export function floats({ volume, own, outside }: HotAirPlace, load: number, height: number): number {
  return outside / (1 - (own + load) / (airAt(height, outside) * volume));
}

/** A bag of hot air. It is open below, so the pressure is the same inside and out, and warm air is only thinner. */
export class HotAirSolver extends StateSolver<HotAirParams, HotAirState> {
  readonly dt: number;
  private readonly place: HotAirPlace;

  constructor(place: HotAirPlace, dt: number) {
    super();
    this.place = place;
    this.dt = dt;
  }

  protected begin(): HotAirState {
    const { outside } = this.place;
    return { height: 0, rise: 0, inside: outside, x: 0, z: 0, weight: 0, push: 0, highest: 0, furthest: 0 };
  }

  protected override changed(): void {
    this.weigh();
  }

  step(): void {
    const { s, p, place, dt } = this;
    s.inside += (p.inside - s.inside) * (1 - Math.exp(-dt / place.slow));
    const mass = this.weigh();
    const air = airAt(s.height, place.outside);
    const front = Math.PI * ((3 * place.volume) / (4 * Math.PI)) ** (2 / 3);
    // Drag grows with the square of the speed, so half a step of the old speed and half of the new one keep it steady.
    const drag = 0.5 * air * 0.45 * front;
    // To move, it has to move air out of the way too: half as much as it takes up.
    const whole = mass + (air * place.volume) / 2;
    const pull = (s.push - s.weight) / whole;
    s.rise = (s.rise + pull * dt) / (1 + (drag * Math.abs(s.rise) * dt) / whole);
    s.height += s.rise * dt;
    if (s.height < 0 || (place.ceiling !== undefined && s.height > place.ceiling)) {
      s.height = s.height < 0 ? 0 : (place.ceiling as number);
      s.rise = 0;
    }
    if (place.wind && s.height > 0) {
      const [x, z] = place.wind(s.height);
      s.x += x * dt;
      s.z += z * dt;
    }
    s.highest = Math.max(s.highest, s.height);
    s.furthest = Math.max(s.furthest, Math.hypot(s.x, s.z));
  }

  /** The mass of everything, kg. */
  private weigh(): number {
    const { s, p, place } = this;
    const air = airAt(s.height, place.outside);
    const inside = (air * place.outside * place.volume) / s.inside;
    s.weight = (inside + place.own + p.load) * G;
    s.push = air * place.volume * G;
    return inside + place.own + p.load;
  }
}
