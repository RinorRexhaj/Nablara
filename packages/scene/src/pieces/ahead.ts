/** Milliseconds of work between two pictures. */
const PIECE = 6;

/** Does all of it at once. */
export function finish<T>(work: Generator<void, T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/**
 * Something that takes long to make and is needed later. It is made once, in small pieces between the pictures, so that nothing
 * stands still meanwhile. Each `yield` in `make` is a place to stop. If it is needed earlier, the rest is made at once.
 */
export class Ahead<T> {
  private readonly make: () => Generator<void, T>;
  private work: Generator<void, T> | null = null;
  private made: { value: T } | null = null;
  private coming: Promise<void> | null = null;

  constructor(make: () => Generator<void, T>) {
    this.make = make;
  }

  /** Begins, or goes on. What it returns ends when all is made. */
  begin(): Promise<void> {
    this.coming ??= new Promise((done) => {
      const go = () => {
        const end = performance.now() + PIECE;
        while (!this.made && performance.now() < end) this.step();
        if (this.made) done();
        else setTimeout(go, 10);
      };
      setTimeout(go);
    });
    return this.coming;
  }

  /** What was made, or what is made now. */
  now(): T {
    while (!this.made) this.step();
    return this.made.value;
  }

  /** Whether all is made. */
  get ready(): boolean {
    return !!this.made;
  }

  /** Makes one piece, for something else that is made in pieces and needs this. */
  step(): void {
    if (this.made) return;
    this.work ??= this.make();
    const { done, value } = this.work.next();
    if (!done) return;
    this.made = { value: value as T };
    this.work = null;
  }
}
