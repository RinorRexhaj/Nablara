import { EARTH_R, fieldAt, type Params } from '../../../charged-particle/solver.ts';
import { seeded } from '../scene/fleet.ts';

const DT = 1 / 240, SWING = 7, DRAG = 1.5;   // s; swings of a needle two Earth radii out, rad/s; damping, 1/s
/**
 * Compass needles lying on a sheet that cuts Earth through its poles.
 * Each needle obeys: acceleration = -k B sin(angle from the field) - drag x turning speed.
 * The field is lab 1's. It is stronger near Earth, so those needles swing faster and settle first.
 */
export class Needles {
  readonly at: number[] = []; readonly angle: Float32Array; readonly weight: number[] = []; private aim: Float32Array; private k: Float32Array; private spin: Float32Array; private rand = seeded(3); private acc = 0;
  constructor(x0: number, x1: number, y0: number, y1: number, gap: number) {
    const aim: number[] = [], k: number[] = [], at0 = fieldAt({ place: 'earth' } as Params, 2 * EARTH_R, 0, 0, [0, 0, 0]), B0 = Math.hypot(...at0);
    for (let row = 0, y = y0; y <= y1; y += gap * 0.866, row++) for (let x = x0 + (row % 2) * gap / 2; x <= x1; x += gap) {
      const px = x + (this.rand() - 0.5) * gap * 0.35, py = y + (this.rand() - 0.5) * gap * 0.35, r = Math.hypot(px, py); if (r < 1.08) continue;
      const b = fieldAt({ place: 'earth' } as Params, px * EARTH_R, py * EARTH_R, 0, [0, 0, 0]), B = Math.hypot(...b);
      this.at.push(px, py); aim.push(Math.atan2(b[1], b[0])); k.push(SWING * SWING * B / B0); this.weight.push(Math.min(1, Math.max(0, 0.55 + Math.log10(B / B0) * 0.4)));
    }
    this.aim = new Float32Array(aim); this.k = new Float32Array(k); this.angle = new Float32Array(aim.length); this.spin = new Float32Array(aim.length); this.shake();
  }
  shake() { for (let i = 0; i < this.angle.length; i++) { this.angle[i] = this.aim[i] + (this.rand() - 0.5) * Math.PI * 1.9; this.spin[i] = (this.rand() - 0.5) * 6; } }
  advance(seconds: number) {
    this.acc += Math.min(seconds, 0.1);
    for (; this.acc >= DT; this.acc -= DT) for (let i = 0; i < this.angle.length; i++) { this.spin[i] += (-this.k[i] * Math.sin(this.angle[i] - this.aim[i]) - DRAG * this.spin[i]) * DT; this.angle[i] += this.spin[i] * DT; }
  }
  /** Share of needles within 10 degrees of the field. */
  inLine() { let n = 0; for (let i = 0; i < this.angle.length; i++) if (Math.cos(this.angle[i] - this.aim[i]) > 0.985) n++; return n / this.angle.length; }
}
