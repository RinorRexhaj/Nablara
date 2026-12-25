import type { Solver } from '../../reference-kit/simulation.ts';

export const Q_OVER_M = 9.5788e7;            // proton charge / mass, C/kg
export const EARTH_R = 6.371e6;              // m
export const EARTH_B = 3.1e-5;               // T, at the surface on the equator
export const AIR_TOP = 1.02;                 // Earth radii: where the particle meets the air (about 130 km up)
export const START_L = 3;                    // Earth radii: where the particle starts, above the equator
export const CHAMBER = 1;                    // m, half length along the field

export interface Params {
  place: 'chamber' | 'earth';
  field: number;                             // T, chamber only
  speed: number;                             // m/s
  aim: number;                               // degrees away from the field direction
  sign: 1 | -1;
}
export interface State { x: number[]; v: number[]; status: 'flying' | 'left' | 'air' }

export const gyroRadius = (p: Params, B: number) => p.speed * Math.sin(p.aim * Math.PI / 180) / (Q_OVER_M * B);

/** Chamber: uniform field along x. Earth: untilted dipole, north is +y. Metres, SI throughout. */
export function fieldAt(p: Params, x: number, y: number, z: number, out: number[]) {
  if (p.place === 'chamber') { out[0] = p.field; out[1] = 0; out[2] = 0; return out; }
  const r2 = x * x + y * y + z * z, r = Math.sqrt(r2), k = EARTH_B * (EARTH_R / r) ** 3, d = -3 * y / r2;
  out[0] = k * d * x; out[1] = k * (d * y + 1); out[2] = k * d * z; return out;
}

/** Drift, Boris rotation, drift. The rotation keeps speed exact, as a magnetic field must. */
export class ParticleSolver implements Solver<Params, State> {
  readonly dt: number;
  private p!: Params; private s = new Float64Array(7); private b = [0, 0, 0];
  constructor(place: Params['place']) { this.dt = place === 'chamber' ? 2.5e-7 : 3e-5; }

  reset(p: Params) {
    this.p = { ...p }; const a = p.aim * Math.PI / 180, along = p.speed * Math.cos(a), across = p.speed * Math.sin(a);
    if (p.place === 'chamber') // offset by one radius, so every path wraps around the middle of the chamber
      this.s.set([p.aim > 89.9 ? 0 : -CHAMBER, -p.sign * gyroRadius(p, p.field), 0, along, 0, across, 0]);
    else this.s.set([START_L * EARTH_R, 0, 0, 0, along, across, 0]);
  }
  setParams(p: Partial<Params>) { Object.assign(this.p, p); }
  step() {
    const s = this.s; if (s[6]) return;
    const h = this.dt / 2, k = this.p.sign * Q_OVER_M * h;
    for (let i = 0; i < 3; i++) s[i] += s[3 + i] * h;
    const [bx, by, bz] = fieldAt(this.p, s[0], s[1], s[2], this.b), tx = k * bx, ty = k * by, tz = k * bz;
    const f = 2 / (1 + tx * tx + ty * ty + tz * tz), [, , , vx, vy, vz] = s;
    const ux = vx + vy * tz - vz * ty, uy = vy + vz * tx - vx * tz, uz = vz + vx * ty - vy * tx;
    s[3] += f * (uy * tz - uz * ty); s[4] += f * (uz * tx - ux * tz); s[5] += f * (ux * ty - uy * tx);
    for (let i = 0; i < 3; i++) s[i] += s[3 + i] * h;
    if (this.p.place === 'chamber') { if (Math.abs(s[0]) > CHAMBER) s[6] = 1; }
    else if (Math.hypot(s[0], s[1], s[2]) < AIR_TOP * EARTH_R) s[6] = 2;
  }
  read(o: State) { for (let i = 0; i < 3; i++) { o.x[i] = this.s[i]; o.v[i] = this.s[3 + i]; } o.status = (['flying', 'left', 'air'] as const)[this.s[6]]; return o; }
  snapshot() { return new TextEncoder().encode(JSON.stringify([this.p, [...this.s]])); }
  restore(b: Uint8Array) { const [p, s] = JSON.parse(new TextDecoder().decode(b)); this.p = p; this.s.set(s); }
  invariants() { return { speed: Math.hypot(this.s[3], this.s[4], this.s[5]) }; }
}
