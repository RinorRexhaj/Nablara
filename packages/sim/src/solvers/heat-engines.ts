import { StateSolver } from '../state.ts';

export const FREEZING = 273.15;
/** For air: how much faster it warms when squeezed than when only heated. */
export const GAMMA = 1.4;
const R = 8.314;
const ATMOSPHERE = 101325;

export type SqueezeParams = {
  /** How much room the gas gets, as a share of all: 1 is the whole cylinder. */
  room: number;
  /** 1 when heat can pass through the walls, 0 when it can’t. */
  open: number;
};
export type SqueezeState = {
  room: number;
  /** Temperature of the gas, in kelvin, and its pressure, in atmospheres. */
  warm: number;
  pressure: number;
  /** Heat that came in, and work done on the gas, J. */
  heat: number;
  work: number;
  coldest: number;
  hottest: number;
};
/** A litre of air at room temperature. */
export const ROOM = FREEZING + 20;
const LITRE = 1e-3;
const MOLES = (ATMOSPHERE * LITRE) / (R * ROOM);
const HEAT_ONE = (MOLES * R) / (GAMMA - 1);
/** The piston moves by this share of the cylinder in a second, and the walls let most heat through in a few seconds. */
const PISTON = 0.55;
const WALLS = 1.6;

/** Gas in a cylinder. Squeezing puts work into it, so it gets warm. When it expands, it gives work away and gets cold. */
export class SqueezeSolver extends StateSolver<SqueezeParams, SqueezeState> {
  readonly dt = 1 / 1000;

  protected begin(): SqueezeState {
    return { room: 1, warm: ROOM, pressure: 1, heat: 0, work: 0, coldest: ROOM, hottest: ROOM };
  }

  step(): void {
    const { s, p, dt } = this;
    const before = s.room;
    s.room += Math.min(PISTON * dt, Math.max(-PISTON * dt, p.room - s.room));
    // Without heat, temperature × room^(γ − 1) stays the same. That is exact, however large the step.
    const squeezed = s.warm * (before / s.room) ** (GAMMA - 1);
    s.work += HEAT_ONE * (squeezed - s.warm);
    const after = p.open ? ROOM + (squeezed - ROOM) * Math.exp(-dt / WALLS) : squeezed;
    s.heat += HEAT_ONE * (after - squeezed);
    s.warm = after;
    s.pressure = s.warm / ROOM / s.room;
    s.coldest = Math.min(s.coldest, s.warm);
    s.hottest = Math.max(s.hottest, s.warm);
  }

  override invariants(): Record<string, number> {
    return { energy: HEAT_ONE * (this.s.warm - ROOM) - this.s.heat - this.s.work };
  }
}

export type FridgeParams = {
  /** 1 while the fridge is switched on. */
  on: number;
  /** 1 while the door is open. */
  door: number;
};
export type FridgeState = {
  /** Temperatures in kelvin: food and air inside, the kitchen, the cold pipes inside and the warm ones behind. */
  inside: number;
  kitchen: number;
  cold: number;
  hot: number;
  /** 1 while the pump runs. It rests when the inside is cold enough. */
  running: number;
  /** Heat that is carried out, and power of the pump, W. */
  carried: number;
  power: number;
  /** How far the liquid has gone round. */
  round: number;
  /** For how long the door was open while the fridge was on, in seconds. */
  opened: number;
};
/** Watts that the pump takes, and how close it comes to the best that nature allows. */
const PUMP = 90;
const GOOD = 0.4;
/** Heat that one degree takes, J: what is inside, a small closed kitchen with its walls' surface, and the pipes. */
const HOLDS = { inside: 9e3, kitchen: 180e3, pipes: 900 };
/** Heat that passes for each degree of difference, W: through the walls, through an open door, and through the pipes. */
const PASSES = { walls: 1.2, door: 28, cold: 14, hot: 16 };
const LIQUID = 0.0009;
/** Between these temperatures its thermostat keeps the inside, in kelvin. */
export const COLD_ENOUGH = [FREEZING + 3, FREEZING + 6] as const;

/** A fridge in a closed kitchen. Its pump carries heat from inside to the pipes behind it, and its own power ends there too. */
export class FridgeSolver extends StateSolver<FridgeParams, FridgeState> {
  readonly dt = 1;

  protected begin(): FridgeState {
    return {
      inside: ROOM,
      kitchen: ROOM,
      cold: ROOM,
      hot: ROOM,
      running: 1,
      carried: 0,
      power: 0,
      round: 0,
      opened: 0,
    };
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.inside < COLD_ENOUGH[0]) s.running = 0;
    if (s.inside > COLD_ENOUGH[1]) s.running = 1;
    s.power = p.on * s.running * PUMP;
    // The best possible pump carries cold / (hot − cold) times its own work. This one manages less than half of that.
    const lift = Math.max(6, s.hot - s.cold);
    s.carried = Math.min(4 * s.power, (s.power * GOOD * s.cold) / lift);
    const into = PASSES.cold * (s.inside - s.cold);
    const out = PASSES.hot * (s.hot - s.kitchen);
    const leaks = (PASSES.walls + (p.door ? PASSES.door : 0)) * (s.kitchen - s.inside);
    s.cold += ((into - s.carried) / HOLDS.pipes) * dt;
    s.hot += ((s.carried + s.power - out) / HOLDS.pipes) * dt;
    s.inside += ((leaks - into) / HOLDS.inside) * dt;
    s.kitchen += ((out - leaks) / HOLDS.kitchen) * dt;
    s.round += s.power * LIQUID * dt;
    if (p.door && p.on) s.opened += dt;
  }

  /** All heat in the room, less what came in through the plug. */
  override invariants(): Record<string, number> {
    const { inside, kitchen, cold, hot, round } = this.s;
    const heat = HOLDS.inside * inside + HOLDS.kitchen * kitchen + HOLDS.pipes * (cold + hot);
    return { heat: heat - round / LIQUID };
  }
}

/** One cylinder of an engine: bore area m², stroke m, and length of the rod between piston and crank, m. */
export const CYLINDER = { area: 5.4e-3, stroke: 0.09, rod: 0.15 };
const HALF = CYLINDER.stroke / 2;
/** How far the piston is below its top, for a crank angle, m. */
export const pistonAt = (angle: number): number =>
  HALF * (1 - Math.cos(angle)) + CYLINDER.rod - Math.sqrt(CYLINDER.rod ** 2 - (HALF * Math.sin(angle)) ** 2);
/** How much the piston moves for each radian, m. */
export const leverAt = (angle: number): number =>
  HALF * Math.sin(angle) +
  (HALF ** 2 * Math.sin(angle) * Math.cos(angle)) / Math.sqrt(CYLINDER.rod ** 2 - (HALF * Math.sin(angle)) ** 2);
/** The room left above the piston at its top, m³, for a cylinder that squeezes its gas by this much. */
const leftover = (squeeze: number) => (CYLINDER.area * CYLINDER.stroke) / (squeeze - 1);
const spaceAt = (angle: number, squeeze: number) => leftover(squeeze) + CYLINDER.area * pistonAt(angle);
/** The best share of its heat that such an engine can turn into motion. */
export const bestShare = (squeeze: number): number => 1 - squeeze ** (1 - GAMMA);

export type OneFireParams = {
  /** How many times smaller the space gets when the piston goes up. */
  squeeze: number;
  /** Counts how often the learner lit the gas. */
  fire: number;
};
export type OneFireState = {
  /** The crank, in radians: 0 when the piston is at its top. */
  angle: number;
  /** Radians per second. */
  turning: number;
  warm: number;
  /** In atmospheres. */
  pressure: number;
  fires: number;
  /** 1 while there is fresh gas that can burn, and how much light the last fire still gives. */
  fresh: number;
  flame: number;
  best: number;
};
/** Heat of one fire, J, and how hard the heavy wheel is to turn, kg m². */
export const SPARK_HEAT = 400;
export const HEAVY_WHEEL = 0.9;
/** How fast it turns when it is let go, radians per second. */
const PUSHED = 24;

/** One cylinder with a heavy wheel. It burns only when the learner lights it, and takes in fresh gas at the bottom. */
export class OneFireSolver extends StateSolver<OneFireParams, OneFireState> {
  readonly dt = 1 / 4000;

  protected begin(): OneFireState {
    const angle = Math.PI * 1.02;
    return { angle, turning: PUSHED, warm: ROOM, pressure: 1, fires: 0, fresh: 1, flame: 0, best: PUSHED };
  }

  protected override changed(): void {
    const { s, p } = this;
    if (p.fire > s.fires && s.fresh) {
      const moles = (ATMOSPHERE * spaceAt(Math.PI, p.squeeze)) / (R * ROOM);
      s.warm += SPARK_HEAT / ((moles * R) / (GAMMA - 1));
      s.fresh = 0;
      s.flame = 1;
    }
    s.fires = p.fire;
  }

  step(): void {
    const { s, p, dt } = this;
    const whole = spaceAt(Math.PI, p.squeeze);
    const before = spaceAt(s.angle, p.squeeze);
    const angle = s.angle + s.turning * dt;
    const after = spaceAt(angle, p.squeeze);
    s.warm *= (before / after) ** (GAMMA - 1);
    s.pressure = ((s.warm / ROOM) * whole) / after;
    const twist = (s.pressure - 1) * ATMOSPHERE * CYLINDER.area * leverAt(angle);
    s.turning = (s.turning + (twist / HEAVY_WHEEL) * dt) / (1 + 0.3 * dt);
    // At the bottom the old gas leaves and fresh gas comes in.
    const half = Math.PI;
    if (Math.floor((s.angle + half) / (2 * half)) !== Math.floor((angle + half) / (2 * half))) {
      s.warm = ROOM;
      s.fresh = 1;
    }
    s.angle = angle;
    s.flame *= Math.exp(-dt / 0.03);
    s.best = Math.max(s.best, s.turning);
  }
}

export type MotorParams = {
  /** How far the pedal is down: how much fuel and air gets in, from 0 to 1. */
  gas: number;
  squeeze: number;
  /** What the car asks for at 3,000 turns a minute, N m at the crank. It asks for less when it goes slower. */
  load: number;
};
export type MotorState = {
  angle: number;
  turning: number;
  /** For each cylinder: temperature in kelvin, pressure in atmospheres, and what it is doing: 0 in, 1 squeeze, 2 push, 3 out. */
  warm: number[];
  pressure: number[];
  stage: number[];
  /** Heat burned over the last turns, and what the gas did with it at the pistons, J. */
  burned: number;
  done: number;
  /** 1 while the gas lights itself too early. */
  knocks: number;
  /** Highest temperature after squeezing, before the spark. */
  squeezed: number;
};
export const CYLINDERS = 4;
/** Fires come in this order, so that the pushes are even: when each cylinder is at the top, in half turns. */
export const ORDER = [0, 3, 1, 2];
/** Heat of a full charge, J, and the share of it that the cold walls take at once. */
const CHARGE = 1100;
const COLD_WALLS = 0.3;
/** Above this temperature petrol and air light by themselves, in kelvin. */
const LIGHTS_ITSELF = 880;
/** Rubbing of the engine itself, N m. */
const RUBBING = 14;
const FLYWHEEL = 0.28;

/** The air is this warm when it comes in, in kelvin. */
const FRESH = 330;
/** By how much one fire warms the gas, in kelvin. `whole` is the room in the cylinder at the bottom. */
function fire(gas: number, whole: number): number {
  const moles = (gas * ATMOSPHERE * whole) / (R * FRESH);
  return (CHARGE * gas * (1 - COLD_WALLS)) / ((moles * R) / (GAMMA - 1));
}

/** Four cylinders on one crank. Each takes in, squeezes, burns and pushes out, over two turns. */
export class MotorSolver extends StateSolver<MotorParams, MotorState> {
  readonly dt = 1 / 20000;

  protected begin(): MotorState {
    const four = () => Array.from({ length: CYLINDERS }, () => 0);
    return {
      angle: 0,
      turning: 150,
      warm: four().map(() => FRESH),
      pressure: four().map(() => 1),
      stage: four(),
      burned: 0,
      done: 0,
      knocks: 0,
      squeezed: 0,
    };
  }

  /**
   * What the gas in a cylinder is like at a point of its two turns. It depends on nothing but that point and the settings, so
   * a picture can show the engine more slowly than it runs.
   */
  static gasAt(
    phase: number,
    { gas, squeeze }: Readonly<MotorParams>,
  ): { warm: number; pressure: number; stage: number } {
    const stage = Math.floor(phase / Math.PI) % 4;
    if (stage === 0) return { warm: FRESH, pressure: 0.35 + 0.65 * gas, stage };
    const whole = spaceAt(Math.PI, squeeze);
    const tight = (whole / spaceAt(stage === 3 ? Math.PI : phase, squeeze)) ** (GAMMA - 1);
    const burning = stage === 1 ? 0 : fire(gas, whole) * squeeze ** (1 - GAMMA);
    const warm = (FRESH + burning) * tight;
    if (stage === 3) return { warm: 800 + (warm - 800) * Math.exp(-(phase - 3 * Math.PI) * 2), pressure: 1.05, stage };
    return { warm, pressure: (gas * (warm / FRESH) * whole) / spaceAt(phase, squeeze), stage };
  }

  /** Where one cylinder is in its two turns, in radians from the start of taking in. */
  static phase(angle: number, cylinder: number): number {
    const whole = 4 * Math.PI;
    const at = angle - (ORDER[cylinder] ?? 0) * Math.PI;
    return ((at % whole) + whole) % whole;
  }

  step(): void {
    const { s, p, dt } = this;
    const { squeeze } = p;
    const angle = s.angle + s.turning * dt;
    const whole = spaceAt(Math.PI, squeeze);
    let twist = 0;
    for (let i = 0; i < CYLINDERS; i++) {
      const [was, now] = [MotorSolver.phase(s.angle, i), MotorSolver.phase(angle, i)];
      const stage = Math.floor(now / Math.PI);
      const [before, after] = [spaceAt(was, squeeze), spaceAt(now, squeeze)];
      let warm = s.warm[i] as number;
      let pressure = 1;
      if (stage === 1 || stage === 2) {
        warm *= (before / after) ** (GAMMA - 1);
        if (stage === 2 && s.stage[i] === 1) {
          // The spark. A full charge holds less gas when the pedal is up, and just as much less heat.
          s.squeezed = warm;
          s.knocks = warm > LIGHTS_ITSELF ? 1 : 0;
          warm += fire(p.gas, whole);
          s.burned += CHARGE * p.gas;
        }
        pressure = (p.gas * (warm / FRESH) * whole) / after;
      } else {
        // Open to the outside: fresh gas comes in, or the burned gas goes out.
        warm = stage === 0 ? FRESH : warm + (800 - warm) * dt * 200;
        pressure = stage === 0 ? 0.35 + 0.65 * p.gas : 1.05;
      }
      s.warm[i] = warm;
      s.pressure[i] = pressure;
      s.stage[i] = stage;
      const push = (pressure - 1) * ATMOSPHERE * CYLINDER.area * leverAt(now);
      twist += s.knocks && stage === 2 ? push * 0.85 : push;
    }
    const against = (RUBBING + (p.load * s.turning) / 314 + 2.2e-4 * s.turning ** 2) * Math.min(1, s.turning / 5);
    s.done += twist * s.turning * dt;
    s.turning = Math.max(0, s.turning + ((twist - against) / FLYWHEEL) * dt);
    s.angle = angle;
    // Old turns count less and less, so the share follows the settings within a second.
    const fade = Math.exp(-dt / 0.5);
    s.burned *= fade;
    s.done *= fade;
  }
}
