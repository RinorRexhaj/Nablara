import type { Solver } from './solver.ts';

/** Steps between stored snapshots, to begin with. Seeking re-simulates from the nearest one. */
const KEYFRAME_EVERY = 240;
/** With more snapshots than this, every second one goes. So a run that never ends doesn't fill the memory. */
const MOST_KEYFRAMES = 512;
/** The same for labs with a large state, such as a gas or a grid. */
const MOST_BYTES = 16e6;
/** A longer frame drops time, so a slow device lags instead of falling further and further behind. */
const LONGEST_FRAME_SECONDS = 0.1;
/** How long a value must stay the same before a new run sets off, in real seconds. */
const SETTLE_SECONDS = 0.3;

/** Owns time. The view asks for two states and a blend factor, never for a step. */
export class FixedStepRunner<P extends object, S> {
  tick = 0;
  /** Simulated seconds per real second. */
  timeScale = 1;
  playing = true;
  prev: S;
  curr: S;
  /** Called after every step, so a drawn path is the same at any frame rate. Seeking does not call it. */
  onStep: ((state: S) => void) | null = null;

  private readonly solver: Solver<P, S>;
  private readonly seed: number;
  private params: P;
  private accumulated = 0;
  /** Real seconds until time may pass, while someone is still choosing a value. */
  private waiting = 0;
  private readonly keyframes = new Map<number, Uint8Array>();
  private keyframeEvery = KEYFRAME_EVERY;
  private inputs: { tick: number; params: Partial<P> }[] = [];

  constructor(solver: Solver<P, S>, params: P, seed: number, makeState: () => S) {
    this.solver = solver;
    this.params = params;
    this.seed = seed;
    this.prev = makeState();
    this.curr = makeState();
    this.reset();
  }

  /** Starts again from tick 0, with the same starting params unless new ones are given. */
  reset(params: P = this.params): void {
    this.params = params;
    this.solver.reset(params, this.seed);
    this.tick = 0;
    this.accumulated = 0;
    this.waiting = 0;
    this.inputs = [];
    this.keyframes.clear();
    this.keyframeEvery = KEYFRAME_EVERY;
    this.keyframes.set(0, this.solver.snapshot());
    this.readBoth();
  }

  /** Changes params at the current tick. Changing the past discards the old future. */
  setParams(params: Partial<P>): void {
    this.inputs = this.inputs.filter((input) => input.tick <= this.tick);
    for (const tick of this.keyframes.keys()) if (tick > this.tick) this.keyframes.delete(tick);
    this.inputs.push({ tick: this.tick, params });
    this.solver.setParams(params);
    this.solver.read(this.curr);
  }

  /** Time stands still until nothing has changed for a moment. Call it again at every change. */
  waitUntilSettled(): void {
    this.waiting = SETTLE_SECONDS;
  }

  /** Time passes again at once. */
  settled(): void {
    this.waiting = 0;
  }

  /** Takes the whole steps that fit in this frame. Returns the blend factor between `prev` and `curr`, in [0, 1). */
  advance(frameSeconds: number): number {
    // After a stall nobody knows yet whether the value has settled, or how far things should have moved.
    const passed = Math.min(frameSeconds, LONGEST_FRAME_SECONDS);
    if (this.playing && this.waiting > 0) this.waiting -= passed;
    else if (this.playing) {
      this.accumulated += passed * this.timeScale;
      while (this.accumulated >= this.solver.dt) {
        this.stepOnce();
        this.accumulated -= this.solver.dt;
      }
    }
    return this.accumulated / this.solver.dt;
  }

  stepOnce(): void {
    this.applyInputs();
    this.solver.read(this.prev);
    this.solver.step();
    this.tick++;
    this.solver.read(this.curr);
    if (this.tick % this.keyframeEvery === 0) this.store();
    this.onStep?.(this.curr);
  }

  /** Jumps to a tick, past or future. Afterwards `prev` and `curr` are the same, so there is nothing to blend. */
  seek(target: number): void {
    let from = 0;
    for (const tick of this.keyframes.keys()) if (tick <= target && tick > from) from = tick;
    const snapshot = this.keyframes.get(from);
    if (!snapshot) throw new Error(`No snapshot at tick ${from}`);
    this.solver.restore(snapshot);
    this.accumulated = 0;
    for (this.tick = from; this.tick < target; this.tick++) {
      this.applyInputs();
      this.solver.step();
    }
    this.applyInputs();
    this.readBoth();
  }

  private store(): void {
    const snapshot = this.solver.snapshot();
    this.keyframes.set(this.tick, snapshot);
    if (this.keyframes.size <= Math.min(MOST_KEYFRAMES, MOST_BYTES / snapshot.byteLength)) return;
    this.keyframeEvery *= 2;
    for (const tick of this.keyframes.keys()) if (tick % this.keyframeEvery) this.keyframes.delete(tick);
  }

  private applyInputs(): void {
    for (const input of this.inputs) if (input.tick === this.tick) this.solver.setParams(input.params);
  }

  private readBoth(): void {
    this.solver.read(this.prev);
    this.solver.read(this.curr);
  }
}
