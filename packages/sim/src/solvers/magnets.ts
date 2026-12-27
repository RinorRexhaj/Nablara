import { StateSolver } from '../state.ts';

/** The magnetic constant over 4π, T m/A. */
const MU = 1e-7;

export type NeedleState = {
  /** Where the needle points, in radians from the first direction toward the second. */
  angle: number;
  turning: number;
  /** The field where it stands, T, and where that points. */
  strength: number;
  wanted: number;
};
/** How strongly a field turns the needle: its magnet over how hard it is to turn. One swing at 50 µT takes 1.5 seconds. */
const NEEDLE = 3.5e5;
/** How much slower a needle turns after a second, on its point and in the air. */
const RUBBING = 1.3;
/** How hard a field pulls a needle round until it lies along it, in radians a second every second. */
function pull(angle: number, first: number, second: number): number {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const off = second * cos - first * sin;
  // Exactly the wrong way round, nothing would turn it. In truth the smallest shake is enough.
  const least = 0.01 * Math.sqrt(first * first + second * second);
  return NEEDLE * (first * cos + second * sin < 0 && Math.abs(off) < least ? least : off);
}

/**
 * The needle of a compass: a little magnet that turns about one axle. `field` gives the field along two directions that are
 * square to each other and to the axle, T.
 */
export class NeedleSolver<P extends object> extends StateSolver<P, NeedleState> {
  readonly dt = 1 / 480;
  private readonly field: (p: Readonly<P>) => readonly [number, number];
  private readonly rubbing: number;
  private now: readonly [number, number] = [0, 0];

  constructor(field: (p: Readonly<P>) => readonly [number, number], rubbing = RUBBING) {
    super();
    this.field = field;
    this.rubbing = rubbing;
  }

  protected begin(): NeedleState {
    const angle = Math.atan2(this.now[1], this.now[0]);
    return { angle, turning: 0, strength: Math.hypot(...this.now), wanted: angle };
  }
  protected override prepare(): void {
    this.now = this.field(this.p);
  }
  protected override changed(): void {
    this.s.strength = Math.hypot(...this.now);
    this.s.wanted = Math.atan2(this.now[1], this.now[0]);
  }

  step(): void {
    const { s, dt, now } = this;
    s.turning = (s.turning + pull(s.angle, ...now) * dt) * Math.exp(-this.rubbing * dt);
    s.angle += s.turning * dt;
  }

  /** Half the square of its speed, and how far it is from lying along the field. */
  override invariants(): Record<string, number> {
    const { angle, turning } = this.s;
    return { energy: turning ** 2 / 2 - NEEDLE * (this.now[0] * Math.cos(angle) + this.now[1] * Math.sin(angle)) };
  }
}
/** The time of one small swing in a field, s. */
export const swingTime = (strength: number): number => (2 * Math.PI) / Math.sqrt(NEEDLE * strength);

export type TableParams = {
  /** How far the bar magnet lies from the compass, m, and on which side of it: 0 is north of it, a quarter turn east. */
  away: number;
  around: number;
  /** Where its north end points: 0 is north, a quarter turn east. */
  turn: number;
};
/** Earth's field along the table, T, and the bar magnet, A m². */
export const EARTH_HERE = 20e-6;
export const BAR = 1;
/** The field on the table, T: its parts to the north and to the east. The compass is at 0, 0. */
export function tableField(
  { away, around, turn }: Readonly<TableParams>,
  east = 0,
  north = 0,
): [north: number, east: number] {
  const [x, y] = [east - away * Math.sin(around), north - away * Math.cos(around)];
  const r = Math.max(0.02, Math.hypot(x, y));
  const [mx, my] = [BAR * Math.sin(turn), BAR * Math.cos(turn)];
  const along = (3 * (mx * x + my * y)) / r ** 5;
  return [EARTH_HERE + MU * (along * y - my / r ** 3), MU * (along * x - mx / r ** 3)];
}

export type TableState = NeedleState & {
  /** Of the little needles on the table: where each one points, and how fast it turns. */
  angles: Float64Array;
  speeds: Float64Array;
};
/**
 * A compass and a bar magnet on a table that is full of little needles. Each of them swings by itself in the field at its
 * place, as slowly or as fast as the needle of a compass would there. They don't pull on one another.
 */
export class TableSolver extends StateSolver<TableParams, TableState> {
  readonly dt = 1 / 480;
  private readonly spots: readonly (readonly [east: number, north: number])[];
  private readonly slows = Math.exp(-RUBBING * this.dt);
  private now: readonly [number, number] = [0, 0];
  /** The field at each little needle: north, east, north, east. */
  private readonly fields: Float64Array;

  constructor(spots: readonly (readonly [east: number, north: number])[]) {
    super();
    this.spots = spots;
    this.fields = new Float64Array(spots.length * 2);
  }

  /** Everything rests along the field. */
  protected begin(): TableState {
    const { now, fields } = this;
    const angle = Math.atan2(now[1], now[0]);
    const angles = Float64Array.from(this.spots, (_, i) =>
      Math.atan2(fields[i * 2 + 1] as number, fields[i * 2] as number),
    );
    const speeds = new Float64Array(this.spots.length);
    return { angle, turning: 0, strength: Math.hypot(...now), wanted: angle, angles, speeds };
  }
  protected override prepare(): void {
    this.now = tableField(this.p);
    for (const [i, [east, north]] of this.spots.entries()) this.fields.set(tableField(this.p, east, north), i * 2);
  }
  protected override changed(): void {
    this.s.strength = Math.hypot(...this.now);
    this.s.wanted = Math.atan2(this.now[1], this.now[0]);
  }

  step(): void {
    const { s, dt, now, fields, slows } = this;
    s.turning = (s.turning + pull(s.angle, ...now) * dt) * slows;
    s.angle += s.turning * dt;
    const { angles, speeds } = s;
    for (let i = 0; i < angles.length; i++) {
      const angle = angles[i] as number;
      const twist = pull(angle, fields[i * 2] as number, fields[i * 2 + 1] as number);
      const speed = ((speeds[i] as number) + twist * dt) * slows;
      speeds[i] = speed;
      angles[i] = angle + speed * dt;
    }
  }
}

export type PlaceParams = {
  /** How far north of Earth's magnetic equator, in radians. */
  latitude: number;
  /** 1 as today, −1 when Earth's magnet is turned round. */
  way: number;
};
/** Earth's field at its magnetic equator, T. */
const EQUATOR = 30e-6;
/** The field over the ground, T: its parts to the north and downward, as if Earth held one bar magnet. */
export const groundField = ({ latitude, way }: Readonly<PlaceParams>): [north: number, down: number] => [
  way * EQUATOR * Math.cos(latitude),
  way * 2 * EQUATOR * Math.sin(latitude),
];

/** A flat coil between two magnets: windings, how long the coil is, m, area m², resistance Ω, how hard it is to turn kg m², and rubbing N m s. */
export const COIL = { wires: 60, long: 0.08, area: 0.0048, ohms: 3, heavy: 6e-4, rub: 6e-4 };
export type LoopParams = {
  volts: number;
  /** Field of the magnets, T. */
  field: number;
  /** 1 when the current changes its way in the coil at every half turn. */
  swap: number;
  /** How far the parts are taken apart, from 0 to 1. Then the brushes don't touch the ring, and no current flows. */
  apart: number;
};
export type LoopState = {
  /** From where the coil would come to rest, in radians. */
  angle: number;
  turning: number;
  /** In the coil, A: + one way round, − the other. */
  current: number;
  twist: number;
  apart: number;
};

/** The simplest electric motor: a coil with a current, between two magnets. */
export class LoopSolver extends StateSolver<LoopParams, LoopState> {
  readonly dt = 1 / 4000;

  protected begin(): LoopState {
    return { angle: -2.2, turning: 0, current: 0, twist: 0, apart: this.p.apart };
  }
  protected override changed(): void {
    this.s.apart = this.p.apart;
  }

  step(): void {
    const { s, p, dt } = this;
    const sine = Math.sin(s.angle);
    // How much the field turns the coil for each ampere. The same number is the voltage that turning makes.
    const swap = p.swap && sine > 0 ? -1 : 1;
    const grip = -COIL.wires * COIL.area * p.field * sine * swap;
    const amps = p.apart > 0 ? 0 : (p.volts - grip * s.turning) / COIL.ohms;
    s.current = amps * swap;
    s.twist = grip * amps;
    s.turning = (s.turning + (s.twist / COIL.heavy) * dt) / (1 + (COIL.rub / COIL.heavy) * dt);
    s.angle += s.turning * dt;
  }
}

/** An electric car: mass kg, wheels m, gear, its motor's push for each ampere N m/A, its wire Ω, its battery V. */
export const CAR = { mass: 1800, wheel: 0.34, gear: 9, grip: 0.5, ohms: 0.01, volts: 400, most: 660 };
export type DriveParams = {
  /** From −1, brake with the motor, to 1, all the way down. */
  pedal: number;
};
export type DriveState = {
  along: number;
  speed: number;
  /** Of the motor's magnet, in radians. */
  angle: number;
  current: number;
  /** Energy out of the battery, back into it, and lost as heat or to the air, J. */
  used: number;
  back: number;
  lost: number;
  fastest: number;
};

/** The motor of an electric car. Its electronics keep the field of the coils a quarter turn ahead of the magnet inside. */
export class DriveSolver extends StateSolver<DriveParams, DriveState> {
  readonly dt = 1 / 1000;

  protected begin(): DriveState {
    return { along: 0, speed: 0, angle: 0, current: 0, used: 0, back: 0, lost: 0, fastest: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    const { mass, wheel, gear, grip, ohms, volts, most } = CAR;
    const turning = (s.speed / wheel) * gear;
    // The turning magnet makes a voltage of its own, and the battery can only push against what is left.
    const own = grip * turning;
    let wanted = p.pedal * most;
    if (wanted < 0 && s.speed < 0.05) wanted = 0;
    s.current = Math.min(wanted, Math.max(0, (volts - own) / ohms));
    const force = (grip * s.current * gear) / wheel;
    const against = s.speed > 0 ? 180 + 0.39 * s.speed ** 2 : 0;
    const before = s.speed;
    s.speed = Math.max(0, s.speed + ((force - against) / mass) * dt);
    const middle = (before + s.speed) / 2;
    const power = ((grip * gear) / wheel) * s.current * middle + ohms * s.current ** 2;
    if (power > 0) s.used += power * dt;
    else s.back -= power * dt;
    s.lost += (ohms * s.current ** 2 + against * middle) * dt;
    s.along += middle * dt;
    s.angle += (middle / wheel) * gear * dt;
    s.fastest = Math.max(s.fastest, s.speed);
  }

  /** What left the battery is now in the car's motion, or lost. */
  override invariants(): Record<string, number> {
    const { speed, used, back, lost } = this.s;
    return { energy: used - back - lost - (CAR.mass * speed ** 2) / 2 };
  }
}

/** A magnet that is turned in front of a coil: its field in the coil T, the coil's area m², and the resistances Ω. */
export const CRANK = { field: 0.25, area: 0.004, wire: 0.004, lamp: 12 };
export type CrankParams = {
  /** Turns a second. */
  speed: number;
  /** How often the wire goes round. */
  wires: number;
  /** 1 while the lamp is connected. */
  lamp: number;
};
export type CrankState = {
  angle: number;
  turning: number;
  volts: number;
  amps: number;
  /** How hard it is to turn, N m, and the power in the lamp, W, both as a mean over about a turn. */
  hard: number;
  glow: number;
  /** Work of the hand, and heat in lamp and wire, J. */
  worked: number;
  heat: number;
};

/** The simplest generator. A hand turns a magnet, and the changing field drives a current through a lamp. */
export class CrankSolver extends StateSolver<CrankParams, CrankState> {
  readonly dt = 1 / 2000;

  protected begin(): CrankState {
    return { angle: 0, turning: 0, volts: 0, amps: 0, hard: 0, glow: 0, worked: 0, heat: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    const { field, area, wire, lamp } = CRANK;
    s.turning += (2 * Math.PI * p.speed - s.turning) * (1 - Math.exp(-dt / 0.25));
    // Voltage: how fast the field through the coil changes, times the windings.
    const grip = p.wires * field * area * Math.sin(s.angle);
    s.volts = grip * s.turning;
    const ohms = lamp + wire * p.wires;
    s.amps = p.lamp ? s.volts / ohms : 0;
    // The current in the coil is a magnet too, and it always holds the turning one back.
    const twist = grip * s.amps;
    s.worked += twist * s.turning * dt;
    s.heat += s.amps ** 2 * ohms * dt;
    const share = 1 - Math.exp(-dt / 0.35);
    s.hard += (twist - s.hard) * share;
    s.glow += (s.amps ** 2 * lamp - s.glow) * share;
    s.angle += s.turning * dt;
  }

  override invariants(): Record<string, number> {
    return { energy: this.s.worked - this.s.heat };
  }
}

export const AIR = 1.225;
/** The largest share of the wind's power that any wheel can take (Betz). */
export const BETZ = 16 / 27;
/** What this one takes at best, and how many times faster than the wind the tips of its blades then move. */
const BEST = { share: 0.45, tips: 7 };
/** It never makes more than this for each square metre that its blades sweep, W. Then it turns the blades out of the wind. */
const FULL = 420;
export type TurbineParams = {
  wind: number;
  /** Length of a blade, m. */
  blade: number;
  /** 1 when the wind rises and falls around `wind`, 0 when it blows evenly. */
  gusts: number;
};
export type TurbineState = {
  angle: number;
  turning: number;
  /** The wind at the blades now, m/s, and how much air has gone by, m. */
  wind: number;
  passed: number;
  /** Electric power, W, and energy made, J. */
  power: number;
  made: number;
  /** The power as a mean over about one gust, W. */
  mean: number;
  /** Energy that the blades took out of the wind, and what was lost to rubbing while they ran down, J. */
  caught: number;
  lost: number;
  /** Share of the wind's power that it takes, and by which share the wind is slower in its wheel. */
  share: number;
  slowed: number;
};
/** The share of the wind's power for a speed of the blades' tips, in winds. */
const shareAt = (tips: number) => Math.max(0, BEST.share * ((2 * tips) / BEST.tips - (tips / BEST.tips) ** 2));

/** How much stronger and weaker the wind gets at most, as a share. */
const GUST = 0.25;
/** The same gusts come again after so much air, m. */
export const GUSTS_AGAIN = 1200;
/** The gusts lie in the air one behind the other: how many to a round, how strong, and where each kind begins. */
const LAYERS = [
  [3, 0.45, 0.4],
  [4, 0.35, 2.3],
  [7, 0.2, 5.1],
] as const;
/**
 * How strong the air is that lies `along` metres into the stream, from −1 to 1. The wind carries it past unchanged. So where
 * the turbine will be in a moment, the gust can already be seen on its way.
 */
export function gust(along: number): number {
  let sum = 0;
  for (const [many, strong, from] of LAYERS)
    sum += strong * Math.sin((2 * Math.PI * many * along) / GUSTS_AGAIN + from);
  return sum;
}

/** A wind turbine. The wind turns its blades, and a generator holds them back. */
export class TurbineSolver extends StateSolver<TurbineParams, TurbineState> {
  readonly dt = 1 / 100;

  protected begin(): TurbineState {
    const wind = this.blowing(0);
    return {
      angle: 0,
      turning: 0,
      wind,
      passed: 0,
      power: 0,
      made: 0,
      mean: 0,
      caught: 0,
      lost: 0,
      share: 0,
      slowed: 0,
    };
  }
  protected override changed(): void {
    this.s.wind = this.blowing(this.s.passed);
  }
  private blowing(passed: number): number {
    const { wind, gusts } = this.p;
    return gusts ? wind * (1 + GUST * gust(passed)) : wind;
  }

  /** Power of the wind that blows through its wheel, W. */
  static wind({ wind, blade }: Readonly<Pick<TurbineParams, 'wind' | 'blade'>>): number {
    return 0.5 * AIR * Math.PI * blade ** 2 * wind ** 3;
  }

  step(): void {
    const { s, p, dt } = this;
    const wind = this.blowing(s.passed);
    const area = Math.PI * p.blade ** 2;
    const all = TurbineSolver.wind({ wind, blade: p.blade });
    const tips = wind > 0.1 ? (s.turning * p.blade) / wind : 0;
    const full = FULL * area;
    // Taking power slows the air down: share = 4 a (1 − a)², solved for a with a few steps of Newton.
    const share = all > 0 ? Math.min(shareAt(tips), (full * 1.02) / all) : 0;
    let a = share / 4;
    for (let i = 0; i < 6; i++) a -= (4 * a * (1 - a) ** 2 - share) / (4 * (1 - a) * (1 - 3 * a));
    s.share = share;
    s.slowed = a;
    // Near standstill the wind pushes on the blades, although they take no power yet.
    const twist =
      s.turning > 0.02 ? (share * all) / s.turning : wind > 2.5 ? (0.45 * (2 / BEST.tips) * all * p.blade) / wind : 0;
    // The generator takes what keeps the blades at their best speed.
    const best = (0.5 * AIR * area * p.blade ** 3 * BEST.share) / BEST.tips ** 3;
    const hold = Math.min(best * s.turning ** 2, s.turning > 0.01 ? full / s.turning : 0);
    const heavy = 0.06 * AIR * p.blade ** 5;
    const before = s.turning;
    const free = Math.max(0, before + ((twist - hold) / heavy) * dt);
    s.turning = free * (wind < 2.5 ? 1 - 0.1 * dt : 1);
    s.power = hold * s.turning;
    s.made += s.power * dt;
    // Work is the push times the way, and on the way the blades turned at a speed between the two.
    s.caught += twist * ((before + free) / 2) * dt;
    s.lost += (heavy / 2) * (free ** 2 - s.turning ** 2);
    s.mean += (s.power - s.mean) * (1 - Math.exp((-p.wind * dt) / 300));
    s.wind = wind;
    // The air goes by at the speed that is set. A gust is a part of it that is a little faster.
    s.passed += p.wind * dt;
    s.angle += s.turning * dt;
  }
  /** What was caught and is neither made into power, nor lost, nor in the turning of the blades. */
  override invariants(): Record<string, number> {
    const { caught, made, lost, turning } = this.s;
    return { energy: caught - made - lost - 0.03 * AIR * this.p.blade ** 5 * turning ** 2 };
  }
}
