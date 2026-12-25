/** Solver side: SI units, no three.js import, no wall clock, no Math.random. */
export interface Solver<P, S> {
  readonly dt: number;                       // fixed step in simulated seconds
  reset(params: P, seed: number): void;
  setParams(params: Partial<P>): void;       // applied between steps only
  step(): void;
  read(out: S): S;                           // copy state into a caller-owned object
  snapshot(): Uint8Array;                    // must include current params: replay depends on it
  restore(snapshot: Uint8Array): void;
  invariants(): Record<string, number>;      // e.g. { energy, charge }, read by the test harness
}

/** Owns time. The view asks for two states and a blend factor, never for a step. */
export class FixedStepRunner<P extends object, S> {
  tick = 0; timeScale = 1; playing = true;
  private acc = 0; private keyframes = new Map<number, Uint8Array>();
  private inputs: { tick: number; params: Partial<P> }[] = [];
  private solver: Solver<P, S>; private params: P; private seed: number; prev: S; curr: S;
  private keyEvery = 240;                    // steps between keyframes
  constructor(solver: Solver<P, S>, params: P, seed: number, makeState: () => S) {
    this.solver = solver; this.params = params; this.seed = seed;
    this.prev = makeState(); this.curr = makeState(); this.reset();
  }

  reset() {
    this.solver.reset(this.params, this.seed); this.tick = 0; this.acc = 0; this.inputs = [];
    this.keyframes.clear(); this.keyframes.set(0, this.solver.snapshot());
    this.solver.read(this.prev); this.solver.read(this.curr);
  }
  setParams(params: Partial<P>) {            // editing the past discards the old future
    this.inputs = this.inputs.filter(i => i.tick <= this.tick);
    for (const k of this.keyframes.keys()) if (k > this.tick) this.keyframes.delete(k);
    this.inputs.push({ tick: this.tick, params }); this.solver.setParams(params);
  }
  /** Returns the interpolation factor in [0, 1). */
  advance(frameSeconds: number): number {
    if (!this.playing) return this.acc / this.solver.dt;
    // A frame longer than 0.1 s drops time, so slow devices lag instead of spiralling.
    this.acc += Math.min(frameSeconds, 0.1) * this.timeScale;
    while (this.acc >= this.solver.dt) { this.stepOnce(); this.acc -= this.solver.dt; }
    return this.acc / this.solver.dt;
  }
  private applyInputs() { for (const i of this.inputs) if (i.tick === this.tick) this.solver.setParams(i.params); }
  stepOnce() {
    this.applyInputs();
    this.solver.read(this.prev); this.solver.step(); this.tick++; this.solver.read(this.curr);
    if (this.tick % this.keyEvery === 0) this.keyframes.set(this.tick, this.solver.snapshot());
  }
  seek(target: number) {
    let base = 0; for (const k of this.keyframes.keys()) if (k <= target && k > base) base = k;
    this.solver.restore(this.keyframes.get(base)!); this.acc = 0;
    for (this.tick = base; this.tick < target; this.tick++) { this.applyInputs(); this.solver.step(); }
    this.applyInputs(); this.solver.read(this.prev); this.solver.read(this.curr);
  }
}
