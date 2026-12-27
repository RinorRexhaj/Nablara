import { along, dot, hitBall, refract, unit } from '../optics.ts';
import type { Vec3 } from '../solver.ts';
import { StateSolver } from '../state.ts';

/** How many times slower light is in glass, and in the water-like inside of an eye. */
export const GLASS = 1.5;
export const EYE = 4 / 3;

/** Rays come in rings around the middle: 1, 6 and 12 of them. */
export const RAYS = 19;
/** Points on each ray: where it starts, both sides of the glass, the eye, and where it ends. */
export const STOPS = 5;

/** Where the rays of a bundle go through a round opening, from its middle, as shares of its radius. */
export const BUNDLE: readonly (readonly [number, number])[] = [
  [0, 0],
  ...Array.from({ length: 6 }, (_, i) => ring(i / 6, 0.5)),
  ...Array.from({ length: 12 }, (_, i) => ring(i / 12, 1)),
];
function ring(turn: number, radius: number): [number, number] {
  return [radius * Math.cos(2 * Math.PI * turn), radius * Math.sin(2 * Math.PI * turn)];
}

/** A glass lens around the origin. Both sides are parts of balls, equally curved. Light goes toward +x. */
export function throughLens(from: Vec3, way: Vec3, strength: number, radius: number): { hits: Vec3[]; way: Vec3 } {
  const curve = strength / (2 * (GLASS - 1)); // one over the radius of each ball
  const middle = 2e-3; // half the thickness in the middle, or at the edge when it is hollow
  const edge = Math.abs(curve) * (radius ** 2 / 2);
  const half = curve > 0 ? Math.max(middle / 2, edge) : middle / 2;
  const hits: Vec3[] = [];
  let [at, going] = [from, way];
  for (const side of [-1, 1] as const) {
    const top: Vec3 = [side * half, 0, 0];
    let hit: Vec3;
    let normal: Vec3 = [1, 0, 0];
    if (Math.abs(curve) < 1e-6) hit = along(at, going, (top[0] - at[0]) / going[0]);
    else {
      const ball: Vec3 = [side * (half - 1 / curve), 0, 0];
      const [near, far] = hitBall(at, going, ball, Math.abs(1 / curve)) ?? [0, 0];
      hit = along(at, going, side * curve < 0 ? near : far);
      normal = unit([hit[0] - ball[0], hit[1], hit[2]]);
    }
    going = refract(going, normal, side < 0 ? GLASS : 1 / GLASS) ?? going;
    hits.push(hit);
    at = hit;
  }
  return { hits, way: going };
}

export type LensParams = {
  /** How strongly the lens bends light, in dioptres: one over the distance to the focus in metres. Hollow is negative. */
  strength: number;
  /** Where the screen stands behind the lens, m. */
  screen: number;
  /** How far away the lamp is, m. 0 stands for so far that its rays arrive side by side. */
  lamp: number;
};
export type LensState = {
  /** x, y, z of every stop of every ray, m. The last stop is on the screen. */
  rays: Float64Array;
  /** Size of the spot on the screen, m. */
  spot: number;
};
/** Radius of the lens, m. */
export const LENS_RADIUS = 0.05;
/** The rays pass this far from its middle at most, m. */
const OPENING = 0.03;

/** Light through one glass lens onto a screen. It bends at each side by Snell's law, with no shortcut for thin lenses. */
export class LensSolver extends StateSolver<LensParams, LensState> {
  readonly dt = 1;

  protected begin({ strength, screen, lamp }: LensParams): LensState {
    const rays = new Float64Array(RAYS * STOPS * 3);
    let spot = 0;
    for (const [i, [y, z]] of BUNDLE.entries()) {
      const at: Vec3 = [0, y * OPENING, z * OPENING];
      const from: Vec3 = lamp ? [-lamp, 0, 0] : [-0.3, at[1], at[2]];
      const { hits, way } = throughLens(
        from,
        unit([-from[0], at[1] - from[1], at[2] - from[2]]),
        strength,
        LENS_RADIUS,
      );
      const last = hits[1] as Vec3;
      const end = along(last, way, (screen - last[0]) / way[0]);
      spot = Math.max(spot, 2 * Math.hypot(end[1], end[2]));
      for (const [n, stop] of [from, ...hits, end, end].entries()) rays.set(stop, (i * STOPS + n) * 3);
    }
    return { rays, spot };
  }

  step(): void {}
}

export type GlassesParams = {
  /** How much longer than a normal eye this one is, m. */
  longer: number;
  /** Strength of the glasses, in dioptres. */
  glasses: number;
  /** How far away the thing is that the eye looks at, m. */
  distance: number;
  /** How much the lens inside the eye can still add, in dioptres. It gets less with age. */
  reserve: number;
};
export type GlassesState = {
  rays: Float64Array;
  /** Where the rays meet, behind the front of the eye, m. */
  focus: number;
  /** Length of this eye, m. */
  length: number;
  /** What the lens inside the eye adds, in dioptres. */
  effort: number;
  /** How wide a point looks, in radians. */
  blur: number;
};

/** The simplest eye that sees like a real one: one curved front with 60 dioptres and water behind it. */
export const EYE_STRENGTH = 60;
export const EYE_LENGTH = EYE / EYE_STRENGTH;
/** From the glasses to the eye, m, and the radius of the pupil, m. */
export const GLASSES_GAP = 0.014;
export const PUPIL = 0.002;

/**
 * Where a ray meets the front of the eye, and which way the front faces there. Its curve gets flatter toward the edge, as
 * in a real eye. With a part of a ball, rays through the edge would meet too early, and nothing would ever be sharp.
 */
function hitFront(from: Vec3, way: Vec3, radius: number): { at: Vec3; normal: Vec3 } {
  const flatter = 1 - 1 / EYE ** 2; // y² + z² = 2 × radius × x − flatter × x², measured from the tip
  const start: Vec3 = [from[0] - GLASSES_GAP, from[1], from[2]];
  const a = flatter * way[0] ** 2 + way[1] ** 2 + way[2] ** 2;
  const half = dot([flatter * start[0], start[1], start[2]], way) - radius * way[0];
  const c = flatter * start[0] ** 2 + start[1] ** 2 + start[2] ** 2 - 2 * radius * start[0];
  const at = along(start, way, (-half - Math.sqrt(Math.max(0, half ** 2 - a * c))) / a);
  return { at: [at[0] + GLASSES_GAP, at[1], at[2]], normal: unit([flatter * at[0] - radius, at[1], at[2]]) };
}

/** An eye with glasses in front of it. Rays bend at both sides of the glass and at the front of the eye. */
export class GlassesSolver extends StateSolver<GlassesParams, GlassesState> {
  readonly dt = 1;

  protected begin(p: GlassesParams): GlassesState {
    // The lens inside the eye works by itself: it adds just as much as makes the picture sharpest.
    let [least, most] = [0, p.reserve];
    for (let i = 0; i < 40; i++) {
      const third = (most - least) / 3;
      if (this.look(p, least + third).blur < this.look(p, most - third).blur) most -= third;
      else least += third;
    }
    const effort = (least + most) / 2 < 0.02 ? 0 : (least + most) / 2;
    return { ...this.look(p, effort), length: EYE_LENGTH + p.longer, effort };
  }

  step(): void {}

  private look(p: GlassesParams, effort: number): Pick<GlassesState, 'rays' | 'focus' | 'blur'> {
    const length = EYE_LENGTH + p.longer;
    const radius = (EYE - 1) / (EYE_STRENGTH + effort); // of the curved front
    const rays = new Float64Array(RAYS * STOPS * 3);
    const far = p.distance > 100;
    let [spot, crossing, counted] = [0, 0, 0];
    for (const [i, [y, z]] of BUNDLE.entries()) {
      const target: Vec3 = [GLASSES_GAP, y * PUPIL, z * PUPIL];
      const from: Vec3 = far ? [-0.03, target[1], target[2]] : [-p.distance, 0, 0];
      const lens = throughLens(from, unit([-from[0], target[1] - from[1], target[2] - from[2]]), p.glasses, 0.02);
      const { at: front, normal } = hitFront(lens.hits[1] as Vec3, lens.way, radius);
      const way = refract(lens.way, normal, EYE) ?? lens.way;
      const end = along(front, way, (GLASSES_GAP + length - front[0]) / way[0]);
      spot = Math.max(spot, 2 * Math.hypot(end[1], end[2]));
      const off = Math.hypot(front[1], front[2]);
      if (off > 0) {
        crossing += front[0] + (way[0] * off) / -((way[1] * front[1] + way[2] * front[2]) / off) - GLASSES_GAP;
        counted++;
      }
      for (const [n, stop] of [from, ...lens.hits, front, end].entries()) rays.set(stop, (i * STOPS + n) * 3);
    }
    return { rays, focus: crossing / counted, blur: (spot * EYE) / length };
  }
}
