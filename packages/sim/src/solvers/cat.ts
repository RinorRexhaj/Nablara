import { StateSolver } from '../state.ts';

const G = 9.81;

/**
 * A body of two halves that is bent in the middle. Each half can roll about its own long axis. `stout` is how much harder it
 * is to tumble a half end over end than to roll it.
 *
 * Nothing outside turns the body, so its whole spin stays zero. When both halves roll one way, the bent body has to swing
 * round the other way, by this much for each bit of roll.
 */
export function swingBack(bend: number, stout: number): number {
  const half = bend / 2;
  const cos = Math.cos(half);
  return cos / (cos ** 2 + stout * Math.sin(half) ** 2);
}

export type BendParams = {
  /** Angle between the two halves: 0 is straight, in radians. */
  bend: number;
  /** How far the halves have rolled, in radians. */
  roll: number;
};
export type BendState = {
  bend: number;
  roll: number;
  /** How far the plane of the bend has swung round, in radians. */
  swung: number;
  /** How far the body itself has turned over: what the roll gives, less the swing. */
  turned: number;
};
const BEND_SPEED = 1.6;
const ROLL_SPEED = 2.4;
const toward = (from: number, to: number, most: number) => from + Math.min(most, Math.max(-most, to - from));

/** Bends and rolls as told, and turns over by itself. */
export class BendSolver extends StateSolver<BendParams, BendState> {
  readonly dt = 1 / 240;
  private readonly stout: number;

  constructor(stout: number) {
    super();
    this.stout = stout;
  }

  protected begin(): BendState {
    return { bend: 0, roll: 0, swung: 0, turned: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    const before = s.bend;
    const rolled = s.roll;
    s.bend = toward(s.bend, p.bend, BEND_SPEED * dt);
    s.roll = toward(s.roll, p.roll, ROLL_SPEED * dt);
    s.swung -= (s.roll - rolled) * swingBack((before + s.bend) / 2, this.stout);
    s.turned = s.roll + s.swung;
  }
}

export type CatParams = {
  /** From the feet to the floor, m. */
  height: number;
  /** How far the cat bends, in radians. */
  bend: number;
  /** How fast it can roll its halves, radians per second. */
  speed: number;
};
export type CatState = {
  /** How high the cat still is, m, and how fast it falls, m/s. */
  height: number;
  falling: number;
  bend: number;
  roll: number;
  swung: number;
  turned: number;
  /** 0 while it bends and rolls, 1 once it has seen enough and straightens, 2 on the floor. */
  stage: number;
};
/** A cat's half is about this much harder to tumble than to roll. */
export const CAT_STOUT = 2.4;
/** It bends and straightens this fast, radians per second. */
const FOLD = 20;

/** A cat that is let go upside down. It bends, rolls until its feet are about to point down, and straightens. */
export class CatSolver extends StateSolver<CatParams, CatState> {
  readonly dt = 1 / 2000;

  protected begin({ height }: CatParams): CatState {
    return { height, falling: 0, bend: 0, roll: 0, swung: 0, turned: 0, stage: 0 };
  }

  step(): void {
    const { s, p, dt } = this;
    if (s.stage === 2) return;
    s.falling += G * dt;
    s.height -= (s.falling - (G * dt) / 2) * dt;
    const before = s.bend;
    s.bend = toward(s.bend, s.stage ? 0 : p.bend, FOLD * dt);
    const middle = (before + s.bend) / 2;
    if (!s.stage && s.turned < Math.PI) {
      const roll = p.speed * dt;
      s.roll += roll;
      s.swung -= roll * swingBack(middle, CAT_STOUT);
      s.turned = s.roll + s.swung;
    } else s.stage = 1;
    if (s.height <= 0) {
      s.height = 0;
      s.stage = 2;
    }
  }
}
