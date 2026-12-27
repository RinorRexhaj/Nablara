import { StateSolver } from '../state.ts';

const DEG = Math.PI / 180;
/** Days in a year. */
export const YEAR = 365.25;
export const HOURS = 24;
const DAY = 86_400;
/** Sunlight above the air at the mean distance, W/m². */
export const SUNLIGHT = 1361;
/** Mean distance to the Sun, m. */
export const SUN_FAR = 1.495979e11;
/** How much Earth's way around the Sun differs from a circle. */
export const STRETCH = 0.0167;
/** Earth is closest to the Sun about three and a half days after the year begins. */
const NEAREST = 3.4;
/** Where the Sun stands among the stars on that day, counted from where it stands when spring begins. */
const NEAREST_AT = 283 * DEG;

/** Where Earth is on a day of the year: the angle since the start of spring, and the distance in mean distances. */
export function onItsWay(day: number, stretch = STRETCH): { angle: number; far: number } {
  const mean = (2 * Math.PI * (day - NEAREST)) / YEAR;
  // Kepler's equation has no closed answer. Newton's way finds it to the last digit.
  let e = mean;
  for (let i = 0; i < 8; i++) e -= (e - stretch * Math.sin(e) - mean) / (1 - stretch * Math.cos(e));
  const turns = Math.round(e / (2 * Math.PI)) * 2 * Math.PI;
  const true_ = 2 * Math.atan(Math.sqrt((1 + stretch) / (1 - stretch)) * Math.tan((e - turns) / 2)) + turns;
  return { angle: true_ + NEAREST_AT - 2 * Math.PI, far: 1 - stretch * Math.cos(e) };
}

/** How far north of the equator the Sun stands overhead, in radians. */
export const sunNorth = (angle: number, tilt: number): number => Math.asin(Math.sin(tilt) * Math.sin(angle));

/** Half of the day as an angle: how far Earth turns from noon until the Sun sets. */
const halfDay = (place: number, north: number): number => {
  const cos = -Math.tan(place) * Math.tan(north);
  return cos >= 1 ? 0 : cos <= -1 ? Math.PI : Math.acos(cos);
};
/** Hours from sunrise to sunset. */
export const dayLength = (place: number, north: number): number => (halfDay(place, north) * HOURS) / Math.PI;

/** Sunlight that falls on one square metre of level ground in a whole day, J, if there were no air. */
export function sunshine(place: number, north: number, far: number): number {
  const half = halfDay(place, north);
  const [up, along] = [Math.sin(place) * Math.sin(north), Math.cos(place) * Math.cos(north)];
  return ((SUNLIGHT * DAY) / Math.PI / far ** 2) * (half * up + along * Math.sin(half));
}

/** The direction to the Sun: east, up and north. `hour` counts from noon. */
export function sunward(place: number, north: number, hour: number): [number, number, number] {
  const turn = (hour * 2 * Math.PI) / HOURS;
  const [sp, cp, sn, cn] = [Math.sin(place), Math.cos(place), Math.sin(north), Math.cos(north)];
  return [-cn * Math.sin(turn), sp * sn + cp * cn * Math.cos(turn), cp * sn - sp * cn * Math.cos(turn)];
}

/** The places whose days are compared, in radians north. */
export const NORTH = 50 * DEG;

export type YearParams = {
  /** How far Earth's axis leans, in radians. */
  tilt: number;
  /** 1 for Earth's real way around the Sun, and 0 for a perfect circle. */
  real: number;
};
export type YearState = {
  /** Days since the year began. */
  time: number;
  /** Where Earth is, as an angle since the start of spring. */
  angle: number;
  /** In mean distances. */
  far: number;
  /** Hours of day at 50 degrees north and south. */
  north: number;
  south: number;
};

/** A year on the way around the Sun, day after day. */
export class YearSolver extends StateSolver<YearParams, YearState> {
  readonly dt = 0.25;

  protected begin(): YearState {
    return { time: 0, angle: 0, far: 1, north: 0, south: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    const { angle, far } = onItsWay(s.time, p.real ? STRETCH : 0);
    const north = sunNorth(angle, p.tilt);
    Object.assign(s, { angle, far, north: dayLength(NORTH, north), south: dayLength(-NORTH, north) });
  }
  step(): void {
    this.s.time += this.dt;
    this.changed();
  }
  override invariants() {
    return { angle: this.s.angle };
  }
}

export type SkyParams = {
  /** How far north the place is, in radians. South is negative. */
  place: number;
  /** Day of the year. */
  day: number;
};
export type SkyState = {
  /** Seconds since midnight, by the Sun. */
  time: number;
  /** Direction to the Sun: east, up, north. */
  sun: number[];
  /** Sunlight that has fallen on level ground so far today, J/m². */
  got: number;
};
export const TILT = 23.44 * DEG;

/** One day under the sky of a place. */
export class SkySolver extends StateSolver<SkyParams, SkyState> {
  readonly dt = 60;
  private north = 0;
  private strong = 0;

  protected override prepare(): void {
    const { angle, far } = onItsWay(this.p.day);
    this.north = sunNorth(angle, TILT);
    this.strong = SUNLIGHT / far ** 2;
  }
  protected begin(): SkyState {
    return { time: 0, sun: [0, 0, 0], got: 0 };
  }
  private look(time: number): [number, number, number] {
    return sunward(this.p.place, this.north, time / 3600 - 12);
  }
  protected override changed(): void {
    this.s.sun = this.look(this.s.time);
  }
  step(): void {
    const { s, dt } = this;
    // Each midnight, the count begins again.
    if (s.time % DAY === 0) s.got = 0;
    s.got += this.strong * Math.max(0, this.look(s.time + dt / 2)[1]) * dt;
    s.time += dt;
    s.sun = this.look(s.time);
  }
}
