import { FixedStepRunner } from '../../../../reference-kit/simulation.ts';
import { ParticleSolver, Q_OVER_M, fieldAt, gyroRadius, type Params, type State } from '../../../charged-particle/solver.ts';

/** Everything lab 1 knows, with no DOM and no three.js. The solver and the runner are lab 1's own, unchanged. */
export type Part = 'idea' | 'world';
export type Runner = FixedStepRunner<Params, State>;
export const SLOWDOWN: Record<Part, number> = { idea: 30_000, world: 8 };
const PLACE: Record<Part, Params['place']> = { idea: 'chamber', world: 'earth' };
export const EARTH_SPEED = 5.6e7;            // m/s, the fast proton lab 1 uses
export const makeState = (): State => ({ x: [0, 0, 0], v: [0, 0, 0], status: 'flying' });
export function makeRunner(part: Part, params: Params): Runner {
  const r = new FixedStepRunner<Params, State>(new ParticleSolver(PLACE[part]), params, 1, makeState);
  r.timeScale = 1 / SLOWDOWN[part]; return r;
}

export const GOALS: Record<Part, { id: string; text: string; praise: string }[]> = {
  idea: [
    { id: 'straight', text: 'Make it fly dead straight', praise: 'Dead straight. Along the lines there is no push.' },
    { id: 'circle', text: 'Make it circle on the spot', praise: 'Round and round. It never gets anywhere.' },
    { id: 'tight', text: 'Wind it into a very tight spiral', praise: 'Strong magnet, slow particle: a tight spiral.' },
  ],
  world: [
    { id: 'bounce', text: 'Trap it between north and south', praise: 'Trapped. It can bounce like this for a very long time.' },
    { id: 'aurora', text: 'Make the sky glow', praise: 'You made the northern lights.' },
  ],
};

export type LabEvent = 'launch' | 'landed' | 'goal' | 'part' | 'say' | 'pause';

export class Lab1 {
  part: Part = 'idea';
  params: Record<Part, Params> = {
    idea: { place: 'chamber', field: 1e-3, speed: 1e4, aim: 65, sign: 1 },
    world: { place: 'earth', field: 0, speed: EARTH_SPEED, aim: 50, sign: 1 },
  };
  runner = makeRunner('idea', this.params.idea);
  paused = false; landed = false; bounced = false; crossings = 0; elapsed = 0; now = ''; lastGoal = '';
  done = new Set<string>();
  private lastSide = 1; private listeners: ((e: LabEvent) => void)[] = [];

  get p() { return this.params[this.part]; }
  get s() { return this.runner.curr; }
  on(f: (e: LabEvent) => void) { this.listeners.push(f); }
  private emit(e: LabEvent) { for (const f of this.listeners) f(e); }

  setPart(part: Part) { this.part = part; this.emit('part'); this.launch(); }
  set(change: Partial<Params>) { Object.assign(this.p, change); this.launch(); }
  launch() {
    this.runner = makeRunner(this.part, this.p); this.landed = false; this.bounced = false; this.crossings = 0; this.lastSide = 1; this.elapsed = 0;
    this.setPaused(false); this.emit('launch'); this.say();
  }
  setPaused(p: boolean) { this.paused = p; this.runner.playing = !p; this.emit('pause'); }

  /** Advance by one frame. `sample` sees the state several times per frame, so tight turns are drawn smoothly. */
  advance(dt: number, sample: (s: State) => void, slices = 24) {
    if (this.paused || this.s.status !== 'flying') return;
    this.elapsed += dt;
    for (let i = 0; i < slices; i++) { this.runner.advance(dt / slices); sample(this.s); if (this.s.status !== 'flying') break; }
    const { aim, field } = this.p;
    if (this.part === 'world') {
      const side = Math.sign(this.s.x[1]) || 1;
      if (side !== this.lastSide) { this.lastSide = side; this.crossings++; if (this.crossings === 2) this.achieve('bounce'); }
      const b = fieldAt(this.p, this.s.x[0], this.s.x[1], this.s.x[2], [0, 0, 0]), v = this.s.v; // moving against the lines means it has turned back
      if (!this.bounced && this.elapsed > 0.5 && aim < 89 && v[0] * b[0] + v[1] * b[1] + v[2] * b[2] < 0) { this.bounced = true; this.say(); }
    } else if (this.elapsed > 1.5) {
      if (aim === 0) this.achieve('straight');
      if (aim === 90) this.achieve('circle');
      if (aim >= 30 && aim < 90 && gyroRadius(this.p, field) < 0.04) this.achieve('tight');
    }
    if (this.s.status !== 'flying' && !this.landed) {
      this.landed = true; this.emit('landed'); this.say(); if (this.s.status === 'air') this.achieve('aurora');
    }
  }
  private achieve(id: string) { if (this.done.has(id)) return; this.done.add(id); this.lastGoal = GOALS[this.part].find(g => g.id === id)!.praise; this.emit('goal'); }
  partDone(part: Part) { return GOALS[part].every(g => this.done.has(g.id)); }

  /** The size of the push: 1 means the starting settings of "The idea". Physics: charge x speed x field x sine of the aim. */
  push() {
    const b = fieldAt(this.p, this.s.x[0], this.s.x[1], this.s.x[2], [0, 0, 0]), v = this.s.v;
    const F = Q_OVER_M * Math.hypot(v[1] * b[2] - v[2] * b[1], v[2] * b[0] - v[0] * b[2], v[0] * b[1] - v[1] * b[0]);
    return F / (Q_OVER_M * 1e4 * 1e-3);
  }
  private say() { const t = describe(this); if (t !== this.now) { this.now = t; this.emit('say'); } }
}

/** One sentence or two on what is happening, in everyday words. */
export function describe(lab: Lab1): string {
  const { aim } = lab.p, status = lab.s.status;
  if (lab.part === 'idea') {
    if (aim === 0) return 'It flies straight. Moving along the lines, it feels no push at all.';
    if (aim === 90) return 'It goes round in a circle. The push is always sideways, so it turns the particle but never speeds it up.';
    if (status === 'left') return 'It spiralled along the lines and out the far end. The magnet turned it all the way.';
    return 'It spirals. The sideways push turns it in circles while it drifts along the lines.';
  }
  if (status === 'air') return 'It hit the air, and the air glows. The lines it follows only come down near the poles, so that is where the lights are.';
  if (lab.bounced) return 'It bounced back. The lines squeeze together near the poles and turn it around. Aim more along the lines to get it through.';
  if (aim > 88) return 'It circles above the equator and slowly drifts around Earth. It never gets near a pole.';
  return 'It spirals along one of Earth’s magnetic lines, heading north.';
}

export const aimWords = (a: number) => a === 0 ? 'straight along the lines' : a === 90 ? 'straight across the lines' : `${a}° off the lines`;
export const SLIDERS: Record<Part, { key: 'aim' | 'field' | 'speed'; label: string; min: number; max: number; step: number; ends: [string, string]; show: (v: number) => string }[]> = {
  idea: [
    { key: 'aim', label: 'Aim', min: 0, max: 90, step: 1, ends: ['Along the lines', 'Across them'], show: a => `${a}°` },
    { key: 'field', label: 'Magnet strength', min: 5e-4, max: 2e-3, step: 1e-4, ends: ['Weaker', 'Stronger'], show: v => `${Math.round(v / 5e-5)} × Earth’s` },
    { key: 'speed', label: 'Speed', min: 5e3, max: 1.5e4, step: 500, ends: ['Slower', 'Faster'], show: v => `${v / 1000} km per second` },
  ],
  world: [{ key: 'aim', label: 'Aim', min: 0, max: 90, step: 1, ends: ['Along the lines', 'Across them'], show: a => `${a}°` }],
};
export const COPY: Record<Part, { title: string; intro: string; simplified: string[]; rule: string }> = {
  idea: {
    title: 'Magnets push sideways',
    intro: 'The thin lines show which way the magnet points. Change one thing and see where the particle goes.',
    simplified: ['This is one proton in an empty box, and the magnet is perfectly even. A real one never is.', 'Time is slowed down 30,000 times.', 'The arrows show direction. A longer push arrow means a stronger push.'],
    rule: 'The push equals charge × speed × magnet strength, at right angles to both the motion and the lines.',
  },
  world: {
    title: 'Now the magnet is Earth',
    intro: 'The particle starts high above the equator. Aim it so that it reaches the air.',
    simplified: [
      'Distances are to scale and time is slowed 8 times. The glow is drawn much taller than it is.',
      'This proton is unusually fast, about a fifth of the speed of light, so its spiral is wide enough to see. Most northern lights come from much slower electrons, which get an extra push on the way down.',
      'Those electrons follow lines from farther out, so the real lights sit closer to the poles. This ring passes near Copenhagen. On a calm night the real one is farther north, near places like Tromsø in Norway.',
      'The map leans a little, because the poles of Earth’s magnet are not quite at the map’s poles. The real magnet is also squashed by the solar wind.',
    ],
    rule: 'The same rule as before. Only the shape of the magnet’s lines has changed.',
  },
};
