export type Vec3 = [number, number, number];

/** A lab's physics. SI units, no three.js, no DOM, no clock and no random numbers: the seed is passed in. */
export interface Solver<P, S> {
  /** Fixed step, in simulated seconds. Never change it to gain speed. */
  readonly dt: number;
  reset(params: P, seed: number): void;
  /** Applied between steps only. */
  setParams(params: Partial<P>): void;
  step(): void;
  /** Copies the state into an object the caller owns. */
  read(out: S): S;
  /** Must include the current params, because replay depends on it. */
  snapshot(): Uint8Array;
  restore(snapshot: Uint8Array): void;
  /** Quantities that must stay constant, such as { energy, charge }. The tests read these. */
  invariants(): Record<string, number>;
}
