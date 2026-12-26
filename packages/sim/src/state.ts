import { Dice } from './random.ts';
import type { Solver } from './solver.ts';

type List = number[] | Float64Array;
/** What every state here is made of. The types of solvers stay their own, so this one is only used inside. */
type Numbers = Record<string, number | List>;

/** Copies a state into one that the caller owns, and makes the lists it doesn't have yet. */
export function copyState<S extends object>(from: S, to: S): S {
  const [source, target] = [from as Numbers, to as Numbers];
  for (const key in source) {
    const value = source[key] as number | List;
    const old = target[key];
    if (typeof value === 'number') target[key] = value;
    else if (typeof old !== 'object' || old.length !== value.length) target[key] = value.slice();
    else if (value instanceof Float64Array && old instanceof Float64Array) old.set(value);
    else for (let i = 0; i < value.length; i++) old[i] = value[i] as number;
  }
  return to;
}

/** What lies between two states: `share` 0 is the first and 1 is the second. */
export function blendStates<S extends object>(from: S, to: S, share: number, out: S): S {
  const [a, b, mix] = [from as Numbers, to as Numbers, out as Numbers];
  for (const key in b) {
    const [first, second] = [a[key], b[key] as number | List];
    if (typeof second === 'number') {
      mix[key] = typeof first === 'number' ? first + (second - first) * share : second;
      continue;
    }
    let list = mix[key];
    if (typeof list !== 'object' || list.length !== second.length) list = mix[key] = second.slice();
    const start = typeof first === 'object' && first.length === second.length ? first : second;
    if (start instanceof Float64Array && second instanceof Float64Array && list instanceof Float64Array)
      blendGrids(start, second, share, list);
    else for (let i = 0; i < second.length; i++) list[i] = between(start[i] as number, second[i] as number, share);
  }
  return out;
}
const between = (a: number, b: number, share: number): number => a + (b - a) * share;
/** On its own, so that the browser can make it fast: large lists are always of this kind. */
function blendGrids(from: Float64Array, to: Float64Array, share: number, out: Float64Array): void {
  for (let i = 0; i < to.length; i++) out[i] = between(from[i] as number, to[i] as number, share);
}

/** How many numbers a state takes in a row. */
function sizeOf(state: Numbers): number {
  let size = 0;
  for (const key in state) {
    const value = state[key] as number | List;
    size += typeof value === 'number' ? 1 : 1 + value.length;
  }
  return size;
}
/** Writes all numbers in a row, from `start` on. Each list is written after its length. Returns where the row ends. */
function flatten(state: Numbers, into: Float64Array, start: number): number {
  let at = start;
  for (const key in state) {
    const value = state[key] as number | List;
    if (typeof value === 'number') into[at++] = value;
    else {
      into[at++] = value.length;
      into.set(value, at);
      at += value.length;
    }
  }
  return at;
}
function unflatten(state: Numbers, from: Float64Array, start: number): number {
  let at = start;
  for (const key in state) {
    const value = state[key] as number | List;
    if (typeof value === 'number') state[key] = from[at++] as number;
    else {
      const length = from[at++] as number;
      const part = from.slice(at, at + length);
      state[key] = value instanceof Float64Array ? part : [...part];
      at += length;
    }
  }
  return at;
}

/**
 * A solver whose whole state is one object of numbers and lists of numbers. It keeps the settings, the seed, and copies of
 * the state, so that each solver only says how things start and what one step does.
 */
export abstract class StateSolver<P extends object, S extends object> implements Solver<P, S> {
  abstract readonly dt: number;
  protected p = {} as P;
  protected s = {} as S;
  protected readonly dice = new Dice(1);

  /** The state at the start. Each list keeps its kind and its place in the object. */
  protected abstract begin(p: Readonly<P>): S;
  abstract step(): void;
  /** Works out what follows from the settings and is kept outside the state, such as a table. */
  protected prepare(): void {}
  /** The settings are new. This is the place to change the state, such as when a button lets something in. */
  protected changed(): void {}

  reset(params: P, seed: number): void {
    this.dice.state = seed >>> 0;
    this.p = { ...params };
    this.prepare();
    this.s = this.begin(this.p);
    this.changed();
  }

  setParams(params: Partial<P>): void {
    Object.assign(this.p, params);
    this.prepare();
    this.changed();
  }

  read(out: S): S {
    return copyState(this.s, out);
  }

  snapshot(): Uint8Array {
    const [p, s] = [this.p as Numbers, this.s as Numbers];
    const numbers = new Float64Array(1 + sizeOf(p) + sizeOf(s));
    numbers[0] = this.dice.state;
    flatten(s, numbers, flatten(p, numbers, 1));
    return new Uint8Array(numbers.buffer);
  }

  restore(snapshot: Uint8Array): void {
    const numbers = new Float64Array(snapshot.slice().buffer);
    this.dice.state = numbers[0] as number;
    unflatten(this.s as Numbers, numbers, unflatten(this.p as Numbers, numbers, 1));
    this.prepare();
  }

  invariants(): Record<string, number> {
    return {};
  }
}
