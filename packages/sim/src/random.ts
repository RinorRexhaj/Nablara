/** Random numbers that are the same for the same seed (the "mulberry32" method). `state` is all it remembers. */
export class Dice {
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** From 0 up to 1. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  }

  between(least: number, most: number): number {
    return least + (most - least) * this.next();
  }

  /** From a bell curve around 0 with a standard deviation of 1. */
  normal(): number {
    return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next());
  }

  /** A unit vector that is equally likely to point anywhere. */
  direction(): [number, number, number] {
    const up = this.between(-1, 1);
    const around = 2 * Math.PI * this.next();
    const out = Math.sqrt(1 - up * up);
    return [out * Math.cos(around), up, out * Math.sin(around)];
  }
}

/** Random numbers from 0 up to 1 that are the same for the same seed. */
export function seeded(seed: number): () => number {
  const dice = new Dice(seed);
  return () => dice.next();
}
