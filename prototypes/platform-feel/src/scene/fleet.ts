import { EARTH_R, type Params, type State } from '../../../charged-particle/solver.ts';
import { EARTH_SPEED, makeRunner, type Runner } from '../lab/model.ts';

/** Small seeded random numbers, so the opening looks the same on every visit. */
export function seeded(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export interface Flyer { runner: Runner; aim: number; cos: number; sin: number; pos: number[]; vel: number[]; last: number[]; age: number; life: number; wait: number; live: boolean; }
type Next = (i: number) => { aim: number; lon: number; wait: number; life?: number } | null;
/**
 * Many protons around Earth, each flown by lab 1's solver.
 * The solver starts every particle at one point above the equator. Earth's field here is the same all the way round, so
 * turning a computed path about the pole gives another exact path. That is how they arrive from every side.
 */
export class Fleet {
  readonly flyers: Flyer[]; launched = 0; landed = 0;
  onSegment: (f: Flyer, a: number[], b: number[]) => void = () => {}; onLand: (f: Flyer, at: number[]) => void = () => {};
  private next: Next; private maxAge: number; private minStep: number;
  constructor(n: number, next: Next, maxAge = 9, minStep = 0.02) {
    this.next = next; this.maxAge = maxAge; this.minStep = minStep;
    this.flyers = Array.from({ length: n }, (_, i) => { const f = { pos: [0, 0, 0], vel: [0, 0, 0], last: [0, 0, 0], live: false, wait: 0 } as unknown as Flyer; this.launch(f, i); return f; });
  }
  private launch(f: Flyer, i: number) {
    const n = this.next(i); if (!n) { f.live = false; f.wait = Infinity; return; }
    const params: Params = { place: 'earth', field: 0, speed: EARTH_SPEED, aim: n.aim, sign: 1 };
    f.runner = makeRunner('world', params); // a fresh runner, so its stored snapshots never pile up
    f.aim = n.aim; f.cos = Math.cos(n.lon); f.sin = Math.sin(n.lon); f.wait = n.wait; f.life = n.life ?? this.maxAge; f.age = 0; f.live = false;
    this.read(f, f.runner.curr); f.last = [...f.pos];
  }
  private read(f: Flyer, s: State) {
    const turn = (v: number[], out: number[], k: number) => { out[0] = (v[0] * f.cos + v[2] * f.sin) * k; out[1] = v[1] * k; out[2] = (v[2] * f.cos - v[0] * f.sin) * k; };
    turn(s.x, f.pos, 1 / EARTH_R); turn(s.v, f.vel, 1);
  }
  advance(dt: number, slices = 6) {
    for (let i = 0; i < this.flyers.length; i++) {
      const f = this.flyers[i];
      if (!f.live) { f.wait -= dt; if (f.wait > 0) continue; f.live = true; this.launched++; }
      f.age += dt;
      for (let k = 0; k < slices; k++) {
        f.runner.advance(dt / slices); const s = f.runner.curr; this.read(f, s);
        if (s.status === 'air' || Math.hypot(f.pos[0] - f.last[0], f.pos[1] - f.last[1], f.pos[2] - f.last[2]) > this.minStep) { this.onSegment(f, f.last, f.pos); f.last[0] = f.pos[0]; f.last[1] = f.pos[1]; f.last[2] = f.pos[2]; }
        if (s.status === 'air') { this.landed++; this.onLand(f, f.pos); this.launch(f, i); break; }
      }
      if (f.live && f.age > f.life) this.launch(f, i);
    }
  }
  get flying() { return this.flyers.reduce((n, f) => n + (f.live ? 1 : 0), 0); }
}
