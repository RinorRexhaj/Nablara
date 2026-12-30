import { StateSolver } from '../state.ts';

const DEG = Math.PI / 180;
/** Days until the Moon stands at the same stars again. */
export const MONTH = 27.321661;
const YEAR = 365.25636;
/** Days from one new moon to the next. Earth moves on around the Sun, so this takes longer than one circle. */
export const NEW_TO_NEW = 1 / (1 / MONTH - 1 / YEAR);

export const SUN_RADIUS = 6.957e8;
export const SUN_FAR = 1.495979e11;
export const MOON_RADIUS = 1.7374e6;
export const MOON_FAR = 3.844e8;
export const EARTH_RADIUS = 6.371e6;
/** Pull of Earth and Moon together, m³/s². */
const PULL = 4.0350324e14;

/** The angle between Sun and Moon, as seen from Earth, some days after new moon. */
export const fromSun = (age: number): number => (2 * Math.PI * age) / NEW_TO_NEW;
/** The share of the Moon's round face that is lit. */
export const lit = (angle: number): number => (1 - Math.cos(angle)) / 2;

export type PhaseParams = {
  /** Days since new moon. */
  age: number;
  /** 1 to show Earth's shadow. It only changes the picture. */
  shadow: number;
};
export type PhaseState = { angle: number; lit: number };

/** The Moon on one place of its way. Nothing moves by itself here. */
export class PhaseSolver extends StateSolver<PhaseParams, PhaseState> {
  readonly dt = 1;
  protected begin(): PhaseState {
    return { angle: 0, lit: 0 };
  }
  protected override changed(): void {
    const angle = fromSun(this.p.age);
    Object.assign(this.s, { angle, lit: lit(angle) });
  }
  step(): void {}
}

export type MoonSkyParams = {
  age: number;
  /** How far north the place is, in radians. */
  place: number;
};
export type MoonSkyState = {
  /** Hours since noon. */
  time: number;
  /** Directions: east, up, north. */
  sun: number[];
  moon: number[];
  /** The angle between them. */
  angle: number;
  /** Which way the lit side points: 0 is to the right, a quarter turn is up. As seen by someone who looks at the Moon. */
  toward: number;
};

/** A direction in the sky of a place, for something on the sky's equator that stood in the south `turn` ago. */
export const onSky = (place: number, turn: number): [number, number, number] => [
  -Math.sin(turn),
  Math.cos(place) * Math.cos(turn),
  -Math.sin(place) * Math.cos(turn),
];

/** The way across the sky from one direction to another, as seen by someone who looks at the first: to the right, and up. */
export function across(from: readonly number[], to: readonly number[]): [number, number] {
  const [e = 0, u = 0, n = 0] = from;
  const flat = Math.hypot(e, n) || 1e-9;
  // Someone who looks north has the east on the right.
  const right = [n / flat, 0, -e / flat];
  const up = [(-e * u) / flat, flat, (-n * u) / flat];
  const dot = (a: readonly number[]) => a.reduce((sum, v, i) => sum + v * (to[i] ?? 0), 0);
  return [dot(right), dot(up)];
}

/** It begins half an hour after sunset, in hours since noon. */
export const EVENING = 6.5;

/** The Moon and the Sun in the sky of a place, on the day when spring or autumn begins. */
export class MoonSkySolver extends StateSolver<MoonSkyParams, MoonSkyState> {
  readonly dt = 1 / 60;
  protected begin(): MoonSkyState {
    return { time: EVENING, sun: [0, 0, 0], moon: [0, 0, 0], angle: 0, toward: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    const turn = (s.time * 2 * Math.PI) / 24;
    const angle = fromSun(p.age + s.time / 24);
    const [sun, moon] = [onSky(p.place, turn), onSky(p.place, turn - angle)];
    const [right, up] = across(moon, sun);
    // Keep the turn going the same way round, so that nothing jumps between two steps.
    let toward = Math.atan2(up, right);
    toward += 2 * Math.PI * Math.round((s.toward - toward) / (2 * Math.PI));
    Object.assign(s, { sun, moon, angle, toward });
  }
  step(): void {
    this.s.time += this.dt;
    this.changed();
  }
}

/** Days until the points where the Moon's way crosses Earth's plane have gone around once. They move backward. */
const NODES = 18.61 * YEAR;

export type NodeParams = {
  /** How far the Moon's way leans, in radians. */
  lean: number;
};
export type NodeState = {
  /** Days. */
  time: number;
  /** The Moon, as an angle from the Sun. A full turn is a new moon. */
  moon: number;
  /** Where the Moon's way crosses upward, as an angle from the Sun. */
  node: number;
  /** New moons so far, and how many of them put the Moon's shadow on Earth. */
  passed: number;
  hits: number;
  /** How many of the latest ones did, one after the other. */
  row: number;
  /** How far above Earth's middle the shadow went by at the last new moon, in Earth's radii. */
  miss: number;
};
/** How high the Moon stands above Earth's plane, in Earth's radii. */
export const above = (moon: number, node: number, lean: number): number =>
  (MOON_FAR / EARTH_RADIUS) * Math.sin(lean) * Math.sin(moon - node);

/** Month after month, the Moon passes between Earth and the Sun, and mostly a little above or below. */
export class NodeSolver extends StateSolver<NodeParams, NodeState> {
  readonly dt = 0.02;
  protected begin(): NodeState {
    // Just after a new moon, two months before the shadow can reach Earth.
    return { time: 0, moon: 0.1, node: 60 * DEG, passed: 0, hits: 0, row: 0, miss: 0 };
  }
  step(): void {
    const { s, p, dt } = this;
    const before = Math.floor(s.moon / (2 * Math.PI));
    s.time += dt;
    s.moon += (2 * Math.PI * dt) / NEW_TO_NEW;
    s.node -= 2 * Math.PI * dt * (1 / YEAR + 1 / NODES);
    if (Math.floor(s.moon / (2 * Math.PI)) === before) return;
    s.passed++;
    s.miss = above(0, s.node, p.lean);
    const hit = Math.abs(s.miss) < 1;
    s.hits += hit ? 1 : 0;
    s.row = hit ? s.row + 1 : 0;
  }
}

/** The radius of the Moon's full shadow at some distance behind it, m. Below zero, the Moon no longer covers the Sun. */
export const fullShadow = (behind: number): number =>
  MOON_RADIUS - (behind * (SUN_RADIUS - MOON_RADIUS)) / (SUN_FAR - MOON_FAR);
/** The radius of the half shadow around it, m. From there the Moon hides a part of the Sun. */
export const halfShadow = (behind: number): number =>
  MOON_RADIUS + (behind * (SUN_RADIUS + MOON_RADIUS)) / (SUN_FAR - MOON_FAR);

/** The share of a disc of radius 1 that another disc covers. */
export function covered(radius: number, apart: number): number {
  if (apart >= 1 + radius) return 0;
  if (apart <= Math.abs(1 - radius)) return radius >= 1 ? 1 : radius ** 2;
  const a = Math.acos((apart ** 2 + 1 - radius ** 2) / (2 * apart));
  const b = Math.acos((apart ** 2 + radius ** 2 - 1) / (2 * apart * radius));
  return (a - Math.sin(2 * a) / 2 + radius ** 2 * (b - Math.sin(2 * b) / 2)) / Math.PI;
}

/**
 * The Moon in front of the Sun, from a place this far beside the middle of the shadow and this far behind the Moon, m: how
 * far their middles are apart, and how large the Moon looks. Both in radii of the Sun.
 */
export function look(beside: number, behind: number): { apart: number; large: number } {
  const sun = SUN_FAR - MOON_FAR + behind;
  const share = 1 - behind / sun;
  return { apart: ((beside / behind) * share * sun) / SUN_RADIUS, large: (MOON_RADIUS / behind) * (sun / SUN_RADIUS) };
}

export type ShadowParams = {
  /** From the middle of Earth to the middle of the Moon, m. */
  far: number;
  /** How far north the shadow's middle passes, in Earth's radii. */
  aside: number;
};
export type ShadowState = {
  /** Seconds. */
  time: number;
  /** Where the middle of the shadow is, east of Earth's middle, m. */
  along: number;
  /** The place on Earth from which you watch: east of the middle, m. It moves along as Earth turns. */
  here: number;
  /** As seen from there: how far the Moon's middle is from the Sun's, and how large the Moon is, in radii of the Sun. */
  apart: number;
  large: number;
  /** The share of the Sun that is hidden now, and the most so far. */
  hidden: number;
  most: number;
  /** For how long the Sun has been covered fully, s. */
  dark: number;
};
/** The run begins and ends when the shadow is this far from Earth's middle. */
const EDGE = 1.65 * EARTH_RADIUS;
const TURNING = (2 * Math.PI) / 86_164;

/** The Moon's shadow crosses Earth, and one place watches the Sun meanwhile. The Sun stands still in the sky. */
export class ShadowSolver extends StateSolver<ShadowParams, ShadowState> {
  readonly dt = 4;
  /** Speed of the shadow, m/s. */
  private speed = 0;
  /** The place: how far north, and how far toward the Moon from Earth's middle, m. */
  private north = 0;
  private front = 0;

  protected override prepare(): void {
    const { far, aside } = this.p;
    this.speed = Math.sqrt(PULL * (2 / far - 1 / MOON_FAR));
    // Watch from where the eclipse gets deepest: right under the shadow, or at the edge of Earth if it misses.
    this.north = Math.max(-0.999, Math.min(0.999, aside)) * EARTH_RADIUS;
    this.front = Math.sqrt(EARTH_RADIUS ** 2 - this.north ** 2);
  }
  protected begin(): ShadowState {
    return { time: 0, along: -EDGE, here: 0, apart: 0, large: 0, hidden: 0, most: 0, dark: 0 };
  }
  protected override changed(): void {
    const { s, p } = this;
    // The place turns with Earth. At the moment when the shadow is in the middle, it is in the middle too.
    const turn = TURNING * (s.time - EDGE / this.speed);
    s.here = this.front * Math.sin(turn);
    const behind = p.far - this.front * Math.cos(turn);
    Object.assign(s, look(Math.hypot(s.along - s.here, p.aside * EARTH_RADIUS - this.north), behind));
    s.hidden = covered(s.large, s.apart);
    s.most = Math.max(s.most, s.hidden);
  }
  step(): void {
    const { s, dt } = this;
    s.time += dt;
    s.along = -EDGE + this.speed * s.time;
    this.changed();
    if (s.hidden === 1) s.dark += dt;
  }
  /** The shadow has left Earth. */
  static over = (s: ShadowState): boolean => s.along > EDGE;
}
