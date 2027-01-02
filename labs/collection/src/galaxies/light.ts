import { softRound } from '@nablara/scene/pieces';
import { armOf, discOf, type Galaxy, STARS } from '@nablara/sim/galaxies';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  DynamicDrawUsage,
  Group,
  NormalBlending,
  type PerspectiveCamera,
  Points,
  PointsMaterial,
  Vector2,
  type WebGLRenderer,
} from 'three';

/*
 * The light of a galaxy, drawn round the solver's stars. The solver has 800 of them for each galaxy, which only follow gravity. Every
 * point here belongs to one of them and lies close to its way, so whatever pulls at the stars pulls the light along.
 *
 * The arms are a wave. If the same stars stayed in an arm, it would be wound up within a few hundred million years, because the inner ones
 * need less time for a round. So the wave goes round slowly, and lights up whatever passes through it: young blue stars in the arm,
 * dust along its inner edge. Where the two galaxies tear each other apart, the wave fades, and each star keeps a light of its own.
 */

/** How long the wave needs for a round, in billions of years. Slower than in reality, or it would flicker. */
const ROUND = 2.4;
/** Places across the plan of a disc, and how far it reaches, as a multiple of the disc. */
const [ACROSS, REACH] = [160, 1.25];
const OLD = new Color('#ffc98a');
const MIDDLE = new Color('#ffe2b8');
const YOUNG = new Color('#6f9aff');

const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Dice that always fall the same way. */
const chance = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
/** Uneven from place to place, between about −1 and 1, and the same after a round. */
const uneven = (x: number, y: number) =>
  (Math.sin(7 * x + 3 * Math.sin(5 * y)) + Math.sin(9 * y + 4 * Math.sin(6 * x + 1)) + Math.sin(17 * x - 13 * y)) / 3;

/** How many of the solver's stars lie at a distance from the middle, as a share of all of them. Lengths count in discs. */
const crowd = (r: number) => (0.236 * Math.cbrt(Math.min(1, Math.max(0.05, (r - 0.1) / 0.9)))) / Math.max(r, 0.12);
/** How bright the old stars are there. */
const mellow = (r: number) => Math.exp(-3.1 * r) + 0.05;

/**
 * What a place in a disc shines with: the light of old stars, that of young ones, and how much dust is in it. Light is divided by how many
 * stars pass there, so that all of them together are as bright as the place should be.
 */
function plan(): Float32Array {
  const out = new Float32Array(ACROSS * ACROSS * 3);
  for (let j = 0; j < ACROSS; j++)
    for (let i = 0; i < ACROSS; i++) {
      const [x, y] = [i, j].map((n) => ((n + 0.5) / ACROSS - 0.5) * 2 * REACH) as [number, number];
      const r = Math.hypot(x, y);
      const wave = Math.atan2(y, x) - armOf(r);
      const rough = uneven(x * 2.4, y * 2.4);
      const arm = Math.max(0, Math.cos(2 * wave - 0.25 * rough)) ** 2;
      // Dust lies where stars and gas run into the arm from behind.
      const edge = Math.max(0, Math.cos(2 * wave + 1.05 - 0.3 * rough)) ** 5;
      const out1 = step(REACH, 0.75, r);
      const disc = step(0.1, 0.34, r) * out1;
      const each = 1 / crowd(r);
      out[(j * ACROSS + i) * 3] = mellow(r) * (0.72 + 0.45 * arm) * out1 * each;
      out[(j * ACROSS + i) * 3 + 1] =
        each * disc * arm * (0.62 + 0.5 * rough) * (0.55 + 0.6 * Math.exp(-(((r - 0.55) / 0.35) ** 2)));
      out[(j * ACROSS + i) * 3 + 2] = disc * edge * (0.8 + 0.5 * uneven(x * 5, y * 5 + 2));
    }
  return out;
}

interface Layer {
  /** Points for each star of the solver. */
  each: number;
  /** How far they lie along its way, and beside and above it, as a share of the disc. */
  along: number;
  beside: number;
  above: number;
  /** How wide one is: as a share of the disc, or in pixels of the page. */
  size: number;
  pixels?: boolean;
  dust?: boolean;
  /** How much of the light it gives. */
  light: number;
  /** How many layers of them may lie on the whole picture. Close by they shrink to that, because big soft points take long to draw. */
  most?: number;
  order: number;
}
/** How much of its square a soft round point covers, and one with a firmer middle. */
const [SOFT, FIRM] = [0.156, 0.364];
/** The faintest that a star is on average. Below that the screen has no steps left, so fewer are drawn, and each a bit brighter. */
const FAINT = 0.16;
const LAYERS = {
  glow: { each: 1, along: 0.2, beside: 0.1, above: 0.015, size: 0.34, light: 0.34, most: 4.5, order: 1 },
  dust: { each: 2, along: 0.12, beside: 0.06, above: 0.006, size: 0.15, light: 0, most: 3, dust: true, order: 2 },
  stars: { each: 22, along: 0.26, beside: 0.08, above: 0.02, size: 1.8, light: 0.42, pixels: true, order: 3 },
} as const satisfies Record<string, Layer>;

/** Points that are all drawn at once. Their colours change with every picture, so they are kept small. */
class Cloud extends Points<BufferGeometry, PointsMaterial> {
  readonly layer: Layer;
  readonly at: Float32Array;
  readonly paint: Uint8Array;
  /** How wide one is now, as a share of the disc. */
  size = 0;
  /** Where each point lies beside its star, from −1 to 1. */
  readonly off: Float32Array;

  constructor(layer: Layer, seed: number) {
    const count = STARS * layer.each;
    const geometry = new BufferGeometry();
    const at = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    const paint = new BufferAttribute(new Uint8Array(count * 4), 4, true).setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', at).setAttribute('color', paint);
    const map = softRound(layer.pixels ? 0.3 : 0);
    super(
      geometry,
      new PointsMaterial({
        size: layer.size,
        sizeAttenuation: !layer.pixels,
        map,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: layer.dust ? NormalBlending : AdditiveBlending,
      }),
    );
    this.material.addEventListener('dispose', () => map.dispose());
    this.layer = layer;
    this.at = at.array as Float32Array;
    this.paint = paint.array as Uint8Array;
    this.frustumCulled = false;
    this.renderOrder = layer.order;
    this.off = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const bell = (k: number) => chance(i, seed + k) + chance(i, seed + k + 1) + chance(i, seed + k + 2) - 1.5;
      this.off.set([2 * chance(i, seed) - 1, bell(3), bell(6)], 3 * i);
    }
  }
  sent(count: number): void {
    this.geometry.setDrawRange(0, count);
    for (const name of ['position', 'color'] as const) {
      const attribute = this.geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}

/** One galaxy's light. It counts in the solver's units: x, y, z as the solver has them, from the middle of the galaxy. */
export class GalaxyLight extends Group {
  private readonly clouds: Cloud[];
  private readonly galaxy: Galaxy;
  private readonly n: number;
  private readonly axes: ReturnType<typeof discOf>;
  private readonly plan: Float32Array;
  /** For each star, what it shines with once the wave is gone: old and young light. */
  private readonly own = new Float32Array(STARS * 2);

  constructor(galaxy: Galaxy, axis: readonly number[], n: number) {
    super();
    this.galaxy = galaxy;
    this.n = n;
    this.axes = discOf(axis);
    this.plan = plan();
    this.clouds = Object.values(LAYERS).map((layer, k) => new Cloud(layer, 1 + 20 * k + 100 * n));
    this.add(...this.clouds);
    // The solver has z up, and the scene has y up.
    this.rotation.x = -Math.PI / 2;
    const screen = new Vector2();
    for (const cloud of this.clouds)
      if (!cloud.layer.pixels)
        cloud.onBeforeRender = (renderer: WebGLRenderer, _, camera: Camera) => {
          // True to size at any zoom, in a view with depth and in a flat one.
          const zoom = (camera.projectionMatrix.elements[5] ?? 1) * this.scale.x;
          const deep = (camera as PerspectiveCamera).isPerspectiveCamera;
          cloud.material.size = cloud.size * galaxy.disc * zoom * (deep ? 1 : renderer.getSize(screen).y / 2);
        };
  }

  /** Every star has just started. What it shines with later depends on how far out that was. */
  begin(stars: Float64Array, cores: Float64Array): void {
    for (let i = 0; i < STARS; i++) {
      const at = (this.n * STARS + i) * 6;
      const r =
        Math.hypot(...[0, 1, 2].map((k) => (stars[at + k] ?? 0) - (cores[this.n * 6 + k] ?? 0))) / this.galaxy.disc;
      this.own[2 * i] = (0.9 * mellow(r)) / crowd(r);
      this.own[2 * i + 1] = (step(0.2, 0.6, r) * (0.08 + 0.7 * chance(i, 5) ** 2)) / crowd(r);
    }
  }

  /**
   * `torn` says how far the two have pulled each other apart, from 0 to 1, and `aged` how far the young blue stars have died out since.
   * `dots` is how many pixels a kiloparsec has on the screen: seen from far away, more stars share one of them. `screen` is how
   * many the whole picture has. `facing` is 1 when one looks straight down on the disc, and 0 from its edge, where its light is crowded
   * together. There the eye closes a little, so that the colours stay and it doesn't just turn white.
   */
  draw(
    stars: Float64Array,
    cores: Float64Array,
    time: number,
    torn: number,
    aged: number,
    dots: number,
    screen: number,
    facing = 1,
  ): void {
    const { n, own, plan, galaxy } = this;
    const { a, b, up } = this.axes;
    const turn = (2 * Math.PI * time) / ROUND;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // The directions of the wave, which goes round with the disc.
    const e = [0, 1, 2].map((k) => (a[k] ?? 0) * c + (b[k] ?? 0) * s) as [number, number, number];
    const f = [0, 1, 2].map((k) => (b[k] ?? 0) * c - (a[k] ?? 0) * s) as [number, number, number];
    const [ux, uy, uz] = up as [number, number, number];
    const [mx, my, mz, vx, vy, vz] = [0, 1, 2, 3, 4, 5].map((k) => cores[n * 6 + k] ?? 0) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const cell = ACROSS / (2 * REACH * galaxy.disc);
    const young1 = 1 - 0.85 * aged;
    const open = 1 - 0.74 * (1 - Math.min(1, facing / 0.6)) ** 1.3 * (1 - torn);
    for (const cloud of this.clouds) {
      const { at, paint, off, layer } = cloud;
      // How much of the disc one point covers, for all stars together.
      const room = Math.sqrt(((layer.most ?? 0) * screen) / (STARS * layer.each));
      const wide = layer.pixels ? layer.size / dots / galaxy.disc : Math.min(layer.size, room / dots / galaxy.disc);
      const thicker = Math.min(1.4, layer.size / wide);
      cloud.size = wide;
      // Shrunk, the soft light of torn out stars would fall apart into spots. So it gets fainter, and the small points carry it.
      const spotty = layer.pixels ? 0 : 1 - Math.min(1, (1.3 * wide) / layer.size) ** 2;
      const covers = STARS * wide * wide * (layer.pixels ? FIRM : SOFT);
      const enough = layer.pixels ? Math.min(layer.each, layer.light / covers / FAINT) : layer.each;
      const each = Math.max(1, Math.round(enough));
      const light = (layer.light * open * (1 - 0.3 * aged)) / (covers * each);
      // Once they are one, there is no way that most stars go, and the light lies round each star on all sides.
      const far = layer.along * galaxy.disc * (1 - 0.6 * aged);
      const broad = layer.beside * galaxy.disc * (1 + 2 * aged);
      const high = layer.above * galaxy.disc * (1 + 11 * aged);
      let q = 0;
      for (let i = 0; i < STARS; i++) {
        const j = (n * STARS + i) * 6;
        const x = (stars[j] as number) - mx;
        const y = (stars[j + 1] as number) - my;
        const z = (stars[j + 2] as number) - mz;
        let tx = (stars[j + 3] as number) - vx;
        let ty = (stars[j + 4] as number) - vy;
        let tz = (stars[j + 5] as number) - vz;
        const speed = Math.sqrt(tx * tx + ty * ty + tz * tz) + 1e-9;
        const r = Math.sqrt(x * x + y * y + z * z) + 1e-9;
        const long = Math.min(far, 0.55 * r) / speed;
        tx *= long;
        ty *= long;
        tz *= long;
        // The way bends toward the middle.
        const bend = -Math.min(0.5, (long * speed) ** 2 / (2 * r * r));
        const side = Math.min(broad, 0.5 * r) / r;
        const flatter = Math.min(high, 0.5 * r);
        // Pulled out of its disc, a star has no part in the wave any more.
        const lifted = Math.min(1, Math.abs(x * ux + y * uy + z * uz) / (0.35 * galaxy.disc)) ** 2;
        const loose = Math.max(torn, lifted, step(1.02, 1.25, r / galaxy.disc));
        // Many of them fall through the middle later on. The eye gets used to so much light, so it doesn't just turn white.
        const calm = 0.06 + 0.94 * Math.min(1, r / (0.9 * galaxy.disc));
        const [oldOwn, youngOwn] = [calm * (own[2 * i] as number), calm * (own[2 * i + 1] as number)];
        const first = i * layer.each * 3;
        for (let k = 0; k < each; k++) {
          const o = first + 3 * k;
          const [u, g, h] = [off[o] as number, off[o + 1] as number, off[o + 2] as number];
          const w = bend * u * u + side * g;
          const lift = flatter * h;
          const px = x + tx * u + x * w + ux * lift;
          const py = y + ty * u + y * w + uy * lift;
          const pz = z + tz * u + z * w + uz * lift;
          at[3 * q] = px;
          at[3 * q + 1] = py;
          at[3 * q + 2] = pz;
          const col = ((px * e[0] + py * e[1] + pz * e[2]) * cell + ACROSS / 2) | 0;
          const row = ((px * f[0] + py * f[1] + pz * f[2]) * cell + ACROSS / 2) | 0;
          const inside = col >= 0 && row >= 0 && col < ACROSS && row < ACROSS;
          const place = inside ? (row * ACROSS + col) * 3 : -1;
          const stay = 1 - loose;
          const p = 4 * q;
          if (layer.dust) {
            const thick = place < 0 ? 0 : (plan[place + 2] as number);
            paint[p] = 20;
            paint[p + 1] = 11;
            paint[p + 2] = 7;
            paint[p + 3] = 255 * Math.min(1, 0.62 * thicker * thick * stay);
          } else {
            const old = (place < 0 ? 0 : (plan[place] as number)) * stay + oldOwn * loose;
            const young = Math.max(0, (place < 0 ? 0 : (plan[place + 1] as number)) * stay + youngOwn * loose * young1);
            // A few stars are much brighter than the rest.
            const bright = layer.pixels ? 1.37 * (0.35 + 1.6 * Math.abs(g * h) + (k % 7 === 0 ? 0.9 : 0)) : 1;
            const all = old + young + 1e-9;
            const blue = young / all;
            paint[p] = 255 * (OLD.r + (YOUNG.r - OLD.r) * blue);
            paint[p + 1] = 255 * (OLD.g + (YOUNG.g - OLD.g) * blue);
            paint[p + 2] = 255 * (OLD.b + (YOUNG.b - OLD.b) * blue);
            paint[p + 3] = 255 * Math.min(1, light * bright * all * (1 - spotty * loose));
          }
          // What nobody can see is left out: its place goes to the next one.
          if ((paint[p + 3] as number) > 1) q++;
        }
      }
      cloud.sent(q);
    }
  }
}
export { MIDDLE };
