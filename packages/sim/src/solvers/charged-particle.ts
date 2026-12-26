import type { Solver, Vec3 } from '../solver.ts';

/** Proton charge divided by mass, C/kg. */
export const CHARGE_TO_MASS = 9.5788e7;
/** m */
export const EARTH_RADIUS = 6.371e6;
/** Earth's field at the surface on the equator, T. */
export const EARTH_FIELD = 3.1e-5;
/** Where the particle meets the air, in Earth radii from the centre. About 130 km up. */
export const AIR_TOP = 1.02;
/** Where the particle starts above the equator, in Earth radii from the centre. */
export const START_RADIUS = 3;
/** Half the length of the chamber, along the field, m. */
export const CHAMBER_HALF_LENGTH = 1;

/** `chamber`: an even field along +x. `earth`: an upright dipole, with north along +y. */
export type Place = 'chamber' | 'earth';

export interface ParticleParams {
  /** Strength of the chamber's field, T. Not used around Earth. */
  field: number;
  /** Launch speed, m/s. */
  speed: number;
  /** Launch direction, in degrees away from the field. */
  aim: number;
  sign: 1 | -1;
}

/** `left`: went out of an end of the chamber. `air`: reached Earth's air. */
export type ParticleStatus = 'flying' | 'left' | 'air';

export interface ParticleState {
  /** m */
  position: Vec3;
  /** m/s */
  velocity: Vec3;
  status: ParticleStatus;
}

export const makeParticleState = (): ParticleState => ({ position: [0, 0, 0], velocity: [0, 0, 0], status: 'flying' });

/** Exact radius of the circle a particle makes around an even field, m. */
export function orbitRadius({ speed, aim }: Pick<ParticleParams, 'speed' | 'aim'>, field: number): number {
  return (speed * Math.sin((aim * Math.PI) / 180)) / (CHARGE_TO_MASS * field);
}

/** Writes the magnetic field at a point into `out`, T. */
export function fieldAt(place: Place, chamberField: number, x: number, y: number, z: number, out: Vec3): Vec3 {
  if (place === 'chamber') {
    out[0] = chamberField;
    out[1] = 0;
    out[2] = 0;
    return out;
  }
  const r2 = x * x + y * y + z * z;
  const strength = EARTH_FIELD * (EARTH_RADIUS / Math.sqrt(r2)) ** 3;
  const alongRadius = (-3 * y) / r2;
  out[0] = strength * alongRadius * x;
  out[1] = strength * (alongRadius * y + 1);
  out[2] = strength * alongRadius * z;
  return out;
}

/**
 * The magnet's push on the particle divided by its mass, m/s². It is always at right angles to the motion and to the field,
 * so it turns the particle and never speeds it up.
 */
export function magneticAcceleration(
  place: Place,
  { field, sign }: Pick<ParticleParams, 'field' | 'sign'>,
  position: Vec3,
  velocity: Vec3,
): Vec3 {
  const b = fieldAt(place, field, ...position, [0, 0, 0]);
  const [x, y, z] = velocity;
  const k = sign * CHARGE_TO_MASS;
  return [k * (y * b[2] - z * b[1]), k * (z * b[0] - x * b[2]), k * (x * b[1] - y * b[0])];
}

/**
 * The middle of the turn that the particle is on at this moment, m. In an even field it moves straight along the lines,
 * and around Earth very nearly so.
 */
export function middleOfTurn(
  place: Place,
  params: Pick<ParticleParams, 'field' | 'sign'>,
  position: Vec3,
  velocity: Vec3,
): Vec3 {
  const turning = CHARGE_TO_MASS * Math.hypot(...fieldAt(place, params.field, ...position, [0, 0, 0])); // radians per second
  const [x, y, z] = magneticAcceleration(place, params, position, velocity);
  return [position[0] + x / turning ** 2, position[1] + y / turning ** 2, position[2] + z / turning ** 2];
}

const STEP: Record<Place, number> = { chamber: 2.5e-7, earth: 3e-5 };

/**
 * One charged particle in a magnetic field, by the Boris method: half a drift, a rotation, half a drift.
 * The rotation keeps the speed exact, as a magnetic field must. Speeds are treated as far below the speed of light.
 */
export class ChargedParticleSolver implements Solver<ParticleParams, ParticleState> {
  readonly dt: number;
  private readonly place: Place;
  private params: ParticleParams = { field: 0, speed: 0, aim: 0, sign: 1 };
  private state = makeParticleState();
  private readonly field: Vec3 = [0, 0, 0];

  constructor(place: Place) {
    this.place = place;
    this.dt = STEP[place];
  }

  reset(params: ParticleParams): void {
    this.params = { ...params };
    const aim = (params.aim * Math.PI) / 180;
    const along = params.speed * Math.cos(aim);
    const across = params.speed * Math.sin(aim);
    if (this.place === 'earth') {
      this.state = { position: [START_RADIUS * EARTH_RADIUS, 0, 0], velocity: [0, along, across], status: 'flying' };
      return;
    }
    // Start one radius off the axis, so every path wraps around the middle of the chamber.
    const x = params.aim > 89.9 ? 0 : -CHAMBER_HALF_LENGTH;
    const y = -params.sign * orbitRadius(params, params.field);
    this.state = { position: [x, y, 0], velocity: [along, 0, across], status: 'flying' };
  }

  /**
   * `field` and `sign` act at once. `speed` and `aim` only matter at launch, so changing them here does nothing:
   * pass them to the runner's `reset` instead.
   */
  setParams(params: Partial<ParticleParams>): void {
    Object.assign(this.params, params);
  }

  step(): void {
    if (this.state.status !== 'flying') return;
    const { position: p, velocity: v } = this.state;
    const half = this.dt / 2;
    p[0] += v[0] * half;
    p[1] += v[1] * half;
    p[2] += v[2] * half;

    const b = fieldAt(this.place, this.params.field, p[0], p[1], p[2], this.field);
    const k = this.params.sign * CHARGE_TO_MASS * half;
    const tx = k * b[0];
    const ty = k * b[1];
    const tz = k * b[2];
    const f = 2 / (1 + tx * tx + ty * ty + tz * tz);
    const ux = v[0] + v[1] * tz - v[2] * ty;
    const uy = v[1] + v[2] * tx - v[0] * tz;
    const uz = v[2] + v[0] * ty - v[1] * tx;
    v[0] += f * (uy * tz - uz * ty);
    v[1] += f * (uz * tx - ux * tz);
    v[2] += f * (ux * ty - uy * tx);

    p[0] += v[0] * half;
    p[1] += v[1] * half;
    p[2] += v[2] * half;
    if (this.place === 'chamber') {
      if (Math.abs(p[0]) > CHAMBER_HALF_LENGTH) this.state.status = 'left';
    } else if (Math.hypot(...p) < AIR_TOP * EARTH_RADIUS) this.state.status = 'air';
  }

  read(out: ParticleState): ParticleState {
    out.position = [...this.state.position];
    out.velocity = [...this.state.velocity];
    out.status = this.state.status;
    return out;
  }

  snapshot(): Uint8Array {
    return encode(JSON.stringify([this.params, this.state])); // JSON keeps every digit of a number
  }

  restore(snapshot: Uint8Array): void {
    [this.params, this.state] = JSON.parse(decode(snapshot)) as [ParticleParams, ParticleState];
  }

  invariants(): { speed: number } {
    return { speed: Math.hypot(...this.state.velocity) };
  }
}

// The snapshot is plain ASCII, so these need no TextEncoder, which is a browser API and not part of the language.
const encode = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));
const decode = (bytes: Uint8Array) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
