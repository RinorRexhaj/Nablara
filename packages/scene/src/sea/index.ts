import {
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  type OrthographicCamera,
  type PerspectiveCamera,
  RedFormat,
  RepeatWrapping,
  type ShaderMaterial,
  Vector3,
  type Vector4,
} from 'three';
import { SEA_RIPPLES, SEA_THINGS, SEA_WAVES, seaMaterial } from '../materials.ts';
import type { Heaven } from '../pieces/index.ts';

/** One large wave, in metres: which way it runs with its crests how close, half its height, and how it moves in time. */
export interface SeaWave {
  /** Radians per metre. The scene's x is to the right and its z toward the viewer. */
  kx: number;
  kz: number;
  size: number;
  /** Radians per second. */
  omega: number;
  phase: number;
}
/** A beach in the middle of the scene, for the swell that breaks on it. What `map` holds stands at `shore` in `SeaLooks`. */
export interface Shore {
  map: DataTexture;
  /** How far the map reaches from the middle to the right and to the viewer, in metres. */
  reach: readonly [number, number];
  /** Seconds from one wave to the next. */
  every: number;
}
export interface SeaOptions {
  /** Metres in a scene unit. */
  unit: number;
  /** How high the still water stands in the scene. */
  level?: number;
  /** At most `SEA_WAVES`. Those of a solver, or drawn ones. */
  waves: readonly SeaWave[];
  /** The mean square of the slope of the whole sea, with all its ripples, and how much of that the large waves have not. */
  roughness: number;
  /** Which way the wind blows, as an angle from +z toward +x. */
  wind?: number;
  /** Toward the sun, and the colours of the sky in every direction. */
  sun: readonly [number, number, number];
  heaven: Heaven;
  /** What the air far away looks like. */
  haze: Color;
  /** How far the haze lets one see, in scene units: there about a third of it all is haze. */
  clear?: number;
  /** Light from deep water, and through a crest. */
  deep?: Color;
  through?: Color;
  sunlight?: Color;
  /** How much stronger the wind is at a place, as a share: x and z in metres. It has to repeat after `again` metres both ways. */
  gusts?: { at: (x: number, z: number) => number; again: number };
  /**
   * A long wave whose height comes from a solver, for `swell`: radians per metre. It runs under the others, goes only up and down, and is
   * exactly as high as the solver says.
   */
  swell?: readonly [kx: number, kz: number];
  /** Where waves break. The map belongs to the sea from then on. */
  shore?: Shore;
  /** A bay with a tide of its own, cut open toward the viewer at `cut` and as deep as `back`, both z in the scene. Its water comes with `fill`. */
  bay?: { cut: number; back: number };
  /** How far beside its middle the mirror image of what stands there can lie, as a share of the `reach` in `mirror`. */
  slim?: number;
  /** Corners of the grid across and up the screen. */
  grid?: readonly [number, number];
}

/** How many crests of the shortest and the longest ripples fit in their picture. */
const [LONG, SHORT] = [4, 26];
const G = 9.81;
/** The height of the water in a bay is given at so many places. */
const TIDE = 128;

/** The open sea on every side, as far as the horizon. Draw it with `flow` for each picture. */
export class Sea extends Mesh<BufferGeometry, ShaderMaterial> {
  private readonly unit: number;
  private level: number;
  private readonly waves: readonly SeaWave[];
  private readonly cells: readonly [number, number];
  private readonly wind: number;
  private readonly every: number;
  private readonly bay: { cut: number; back: number } | null;
  /** Where the bay begins and ends, and how much higher than outside its water is in between. */
  private filled: { from: number; to: number; more: Float32Array } | null = null;
  private readonly long: readonly [kx: number, kz: number];
  /** The solver's wave now: half its height, m, and where it is, in radians. */
  private rise: readonly [size: number, turn: number] = [0, 0];

  constructor(options: SeaOptions) {
    const { unit, level = 0, waves, roughness, wind = 0, sun, heaven, haze, grid = [90, 140], gusts } = options;
    const ripples = rippled();
    const material = seaMaterial({
      ripples: ripples.picture,
      steepest: ripples.steepest,
      square: ripples.square,
      sky: overhead(heaven),
      gusts: blowing(gusts),
      gustsAgain: (gusts?.again ?? 1) / unit,
      metre: 1 / unit,
      wind,
      ...(options.swell && { swell: true }),
      ...(options.bay && { tide: rowOf(TIDE) }),
      ...(options.slim && { slim: options.slim }),
      ...(options.shore && {
        shore: { map: options.shore.map, around: [options.shore.reach[0] / unit, options.shore.reach[1] / unit] },
      }),
    });
    super(gridOf(...grid), material);
    this.unit = unit;
    this.level = level;
    this.waves = waves.slice(0, SEA_WAVES);
    this.cells = grid;
    this.wind = wind;
    this.long = options.swell ?? [0, 0];
    this.every = options.shore?.every ?? 0;
    this.bay = options.bay ?? null;
    this.frustumCulled = false;
    this.renderOrder = -5;
    const u = material.uniforms as Record<string, { value: unknown }>;
    const set = (name: string, value: unknown) => {
      (u[name] as { value: unknown }).value = value;
    };
    set('level', level);
    set('sun', new Vector3(...sun).normalize());
    const plain = (color: Color) => new Vector3(color.r, color.g, color.b);
    set('sunlight', plain(options.sunlight ?? new Color(3.2, 3.1, 2.9)));
    set('deep', plain(options.deep ?? new Color('#07355f')));
    set('through', plain(options.through ?? new Color('#0b5f70')));
    set('haze', plain(haze));
    if (options.clear) set('hazeFar', options.clear);
    // The large waves have their own share of the slopes. The rest is spread evenly over all sizes below them, as at sea.
    const large = this.waves.reduce((sum, { size, kx, kz }) => sum + (size * Math.hypot(kx, kz)) ** 2 / 2, 0);
    const rest = Math.max(0.004, roughness - large);
    const each = Math.sqrt((rest * 0.27) / ripples.square);
    (u.share as { value: Vector4 }).value.set(each * 0.6, each * 0.9, each, rest * 0.4);
    material.addEventListener('dispose', () => {
      for (const name of ['ripples', 'sky', 'gusts']) (u[name] as { value: DataTexture }).value.dispose();
      options.shore?.map.dispose();
      (u.tide as { value: DataTexture } | undefined)?.value.dispose();
    });
    this.onBeforeRender = (_, __, camera) => this.lay(camera as PerspectiveCamera | OrthographicCamera);
  }

  /** Where the waves are after so many seconds of theirs. `gone` is how far the wind has carried the gusts, m: to the right, and to the viewer. */
  flow(time: number, gone: readonly [number, number] = [0, 0]): void {
    const { waves, drift, gustsAt, shoreTime } = this.material.uniforms as Record<string, { value: never }>;
    if (shoreTime) (shoreTime as { value: number }).value = (time / this.every) % 1;
    for (const [i, { kx, kz, size, omega, phase }] of this.waves.entries())
      (waves as { value: Vector4[] }).value[i]?.set(
        kx * this.unit,
        kz * this.unit,
        size / this.unit,
        (phase - omega * time) % (2 * Math.PI),
      );
    for (const [i, [wide, turn]] of SEA_RIPPLES.entries()) {
      // They run as fast as waves of their middle size do.
      const speed = Math.sqrt((G * wide) / Math.sqrt(LONG * SHORT) / (2 * Math.PI));
      const way = this.wind + turn;
      const [x, z] = [Math.sin(way), Math.cos(way)];
      const [c, s] = [z, x];
      const gone = (speed * time) / wide;
      (drift as { value: { set(x: number, y: number): void }[] }).value[i]?.set(
        -((c * x - s * z) * gone) % 1,
        -((s * x + c * z) * gone) % 1,
      );
    }
    (gustsAt as { value: { set(x: number, y: number): void } }).value.set(-gone[0] / this.unit, -gone[1] / this.unit);
  }

  /** Where the solver's wave is now: the water there stands `size` · cos(kx · x + kz · z + turn) higher, in metres. */
  swell(size: number, turn: number): void {
    this.rise = [size, turn];
    const [kx, kz] = this.long;
    const { swell } = this.material.uniforms as { swell?: { value: Vector4 } };
    swell?.value.set(kx * this.unit, kz * this.unit, size / this.unit, turn % (2 * Math.PI));
  }

  /** The tide: how high the sea outside stands, and the water of the bay from `from` to `to`, all in the scene. */
  fill(sea: number, from: number, to: number, high: (x: number) => number): void {
    const u = this.material.uniforms as Record<string, { value: unknown }>;
    if (!this.bay || !u.tide) return;
    this.level = sea;
    (u.level as { value: number }).value = sea;
    const { value: row } = u.tide as { value: DataTexture };
    const more = row.image.data as Float32Array;
    for (let i = 0; i < TIDE; i++) more[i] = high(from + ((to - from) * i) / (TIDE - 1)) - sea;
    row.needsUpdate = true;
    this.filled = { from, to, more };
    (u.bay as { value: Vector4 }).value.set(from, to, this.bay.cut, this.bay.back);
  }

  /**
   * What stands on the water shows in it, broken by the ripples, and throws a shadow on it: at most `SEA_THINGS` triangles, three corners each
   * in the scene, and how bright each is. Below 0, it is a whole
   * sheet: its fourth corner lies across from the first. Only within `reach` of `at`, so that the rest of the sea costs nothing more.
   */
  mirror(corners: readonly Vector3[], bright: readonly number[], at: Vector3, reach: number): void {
    const u = this.material.uniforms as Record<string, { value: unknown }>;
    const list = (u.things as { value: Vector3[] }).value;
    for (let i = 0; i < 3 * SEA_THINGS; i++) list[i]?.copy(corners[i] ?? at);
    (u.bright as { value: Vector4 }).value.fromArray([0, 1, 2, 3].map((i) => bright[i] ?? 0));
    (u.near4 as { value: Vector4 }).value.set(at.x, at.y, at.z, reach);
  }

  /** The colour of the haze in the direction in which one looks, where the sky low down isn't the same all round. */
  mist(color: Color): void {
    const { haze } = this.material.uniforms as { haze: { value: Vector3 } };
    haze.value.set(color.r, color.g, color.b);
  }

  /** Another light: toward the sun, the colours of the sky that the water mirrors, and what comes back from the sun and out of the water. */
  shine({
    sun,
    heaven,
    sunlight,
    deep,
    through,
    foam,
    froth,
    ground,
  }: Pick<SeaOptions, 'sun' | 'heaven'> & {
    sunlight: Color;
    deep: Color;
    through: Color;
    foam: number;
    /** At a shore: white foam in this light, and sand under shallow water. */
    froth?: Color;
    ground?: Color;
  }): void {
    const u = this.material.uniforms as Record<string, { value: unknown }>;
    (u.sun as { value: Vector3 }).value.set(...sun).normalize();
    for (const [name, { r, g, b }] of Object.entries({
      sunlight,
      deep,
      through,
      ...(froth && { froth }),
      ...(ground && { ground }),
    }))
      (u[name] as { value: Vector3 }).value.set(r, g, b);
    (u.foam as { value: number }).value = foam;
    const { value: picture } = u.sky as { value: DataTexture };
    skyward(picture.image.data as Uint8Array, heaven);
    picture.needsUpdate = true;
  }

  /** How high the water stands at a place of the scene, and how it slopes there toward +x and +z. Large waves only. */
  at(x: number, z: number, time: number): [up: number, x: number, z: number] {
    let [up, sx, sz] = [0, 0, 0];
    let [px, pz] = [x * this.unit, z * this.unit];
    // Water moves to and fro as well. So first find what stands at this place now.
    for (let round = 0; round < 3; round++) {
      let [dx, dz] = [0, 0];
      up = sx = sz = 0;
      for (const { kx, kz, size, omega, phase } of this.waves) {
        const turn = kx * px + kz * pz + phase - omega * time;
        const [s, c, k] = [Math.sin(turn), Math.cos(turn), Math.hypot(kx, kz)];
        up += size * c;
        sx -= size * s * kx;
        sz -= size * s * kz;
        dx -= ((size * kx) / k) * s;
        dz -= ((size * kz) / k) * s;
      }
      [px, pz] = [x * this.unit - dx, z * this.unit - dz];
    }
    const [[kx, kz], [size, turn]] = [this.long, this.rise];
    const swell = kx * x * this.unit + kz * z * this.unit + turn;
    up += size * Math.cos(swell);
    sx -= size * Math.sin(swell) * kx;
    sz -= size * Math.sin(swell) * kz;
    return [this.level + this.tide(x, z) + up / this.unit, sx, sz];
  }

  /** How much higher the water of the bay is here than the sea outside. */
  private tide(x: number, z: number): number {
    if (!this.filled || !this.bay || z <= this.bay.back) return 0;
    const { from, to, more } = this.filled;
    const at = Math.min(1, Math.max(0, (x - from) / (to - from))) * (TIDE - 1);
    const i = Math.min(TIDE - 2, Math.floor(at));
    return (more[i] as number) + ((more[i + 1] as number) - (more[i] as number)) * (at - i);
  }

  /** Lays the grid over the part of the screen that shows water. */
  private lay(camera: PerspectiveCamera | OrthographicCamera): void {
    const { near, far, apart, flatView } = this.material.uniforms as Record<string, { value: never }>;
    const deep = (camera as PerspectiveCamera).isPerspectiveCamera;
    const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld);
    const ahead = new Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    let top = 1.12;
    if (deep) {
      // The horizon is a level line, because the camera never rolls. The last row lies just under it.
      const level = new Vector3(ahead.x, 0, ahead.z).normalize();
      if (level.lengthSq() > 0.5 && Math.abs(ahead.y) < 0.98) {
        const point = eye.clone().addScaledVector(level, 1000);
        point.y -= 0.02;
        const { y, z } = point.project(camera);
        if (z < 1 || z > 1) top = Math.min(top, y);
      }
    }
    // A high swell lifts the nearest water, so there the grid has to begin further below the picture.
    const [wide, low] = [1.12, this.long[0] || this.long[1] || this.bay ? -1.7 : -1.18];
    // Who looks nearly straight up sees no water, so nothing may be laid over the sky.
    if (deep && ahead.y >= 0.98) top = low;
    const corner = (x: number, y: number, z: number) => new Vector3(x, y, z).unproject(camera);
    for (const [list, z] of [
      [(near as { value: Vector3[] }).value, -1],
      [(far as { value: Vector3[] }).value, 1],
    ] as const) {
      const start = corner(-wide, low, z);
      (list[0] as Vector3).copy(start);
      (list[1] as Vector3).copy(corner(wide, low, z)).sub(start);
      (list[2] as Vector3).copy(corner(-wide, top, z)).sub(start);
    }
    const [across, up] = this.cells;
    const { elements } = camera.projectionMatrix;
    (apart as { value: { set(x: number, y: number): void } }).value.set(
      (2 * wide) / (elements[0] ?? 1) / across,
      (top - low) / (elements[5] ?? 1) / up,
    );
    (flatView as { value: Vector3 }).value.copy(deep ? new Vector3() : ahead.negate());
  }
}

/** Numbers in a row, for the water of a bay. */
function rowOf(many: number): DataTexture {
  const row = new DataTexture(new Float32Array(many), many, 1, RedFormat, FloatType);
  row.needsUpdate = true;
  return row;
}

/** Corners from 0 to 1 both ways, the upper rows closer together. */
function gridOf(across: number, up: number): BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      at.push(i / across, j / up, 0);
      if (i === across || j === up) continue;
      const a = j * (across + 1) + i;
      index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
  return geometry;
}

const picture = (pixels: Uint8Array, size: number, repeats: boolean): DataTexture => {
  const made = new DataTexture(pixels, size, size);
  if (repeats) made.wrapS = made.wrapT = RepeatWrapping;
  made.minFilter = LinearMipmapLinearFilter;
  made.magFilter = LinearFilter;
  made.generateMipmaps = true;
  made.needsUpdate = true;
  return made;
};

/**
 * Ripples that go on at the edges of their picture, with the wind along +y. All sizes are equally steep, as at sea, and each is a sum of
 * whole waves. Crests are sharper than troughs.
 */
function rippled(size = 256, many = 110): { picture: DataTexture; steepest: number; square: number } {
  let state = 7;
  const next = () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return (state >>> 8) / 2 ** 24;
  };
  const table = Float32Array.from({ length: size }, (_, i) => Math.sin((2 * Math.PI * i) / size));
  const heights = new Float32Array(size * size);
  const last = size - 1;
  for (let n = 0; n < many; n++) {
    const k = LONG * (SHORT / LONG) ** ((n + next()) / many);
    const off = (next() + next() + next() - 1.5) * 1.5;
    const [kx, ky] = [Math.round(k * Math.sin(off)), Math.max(1, Math.round(k * Math.cos(off)))];
    const [strong, start] = [1 / Math.hypot(kx, ky), Math.floor(next() * size)];
    for (let j = 0, at = 0; j < size; j++)
      for (let i = 0; i < size; i++, at++)
        heights[at] = (heights[at] as number) + strong * (table[(kx * i + ky * j + start) & last] as number);
  }
  const root = Math.sqrt(heights.reduce((sum, h) => sum + h * h, 0) / heights.length);
  for (let at = 0; at < heights.length; at++) {
    const h = (heights[at] as number) / root;
    heights[at] = h + 0.22 * h * h;
  }
  const slopes = new Float32Array(size * size * 2);
  let [square, steepest] = [0, 0];
  for (let j = 0, at = 0; j < size; j++)
    for (let i = 0; i < size; i++, at++) {
      const h = (x: number, y: number) => heights[(y & last) * size + (x & last)] as number;
      const [sx, sy] = [(h(i + 1, j) - h(i - 1, j)) / 2, (h(i, j + 1) - h(i, j - 1)) / 2];
      slopes[2 * at] = sx;
      slopes[2 * at + 1] = sy;
      square += (sx * sx + sy * sy) / heights.length;
      steepest = Math.max(steepest, Math.abs(sx), Math.abs(sy));
    }
  const pixels = new Uint8Array(size * size * 4);
  for (let at = 0; at < heights.length; at++) {
    const [sx, sy] = [(slopes[2 * at] as number) / steepest, (slopes[2 * at + 1] as number) / steepest];
    pixels[4 * at] = Math.round(127.5 + 127.5 * sx);
    pixels[4 * at + 1] = Math.round(127.5 + 127.5 * sy);
    pixels[4 * at + 2] = Math.round((255 * (sx * sx + sy * sy)) / 2);
    pixels[4 * at + 3] = Math.min(255, Math.max(0, Math.round(127.5 + 34 * (heights[at] as number))));
  }
  return { picture: picture(pixels, size, true), steepest, square };
}

/** The whole sky in one round picture, straight up in its middle. It holds the roots of the colours: decoding the usual kind of picture took
 * half of the sea's time without a graphics chip. */
function overhead(heaven: Heaven, size = 64): DataTexture {
  const made = picture(skyward(new Uint8Array(size * size * 4).fill(255), heaven, size), size, false);
  made.minFilter = LinearFilter;
  made.generateMipmaps = false;
  return made;
}
/** The roots of the colours of the sky, written into its picture. */
function skyward(pixels: Uint8Array, heaven: Heaven, size = 64): Uint8Array {
  const color = new Color();
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const [x, z] = [((i + 0.5) / size) * 2 - 1, ((j + 0.5) / size) * 2 - 1];
      const high = Math.PI / 2 - 2 * Math.atan(Math.min(1, Math.hypot(x, z)));
      color.copy(heaven(Math.max(high, 0.002), Math.atan2(z, x)));
      for (const [n, v] of [color.r, color.g, color.b].entries())
        pixels[k + n] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, v))));
    }
  return pixels;
}

/** Where the wind is stronger, from the same function that the solver uses, so that the two can't disagree. */
function blowing(gusts: SeaOptions['gusts'], size = gusts ? 128 : 1): DataTexture {
  const pixels = new Uint8Array(size * size * 4).fill(128);
  if (gusts)
    for (let j = 0, k = 0; j < size; j++)
      for (let i = 0; i < size; i++, k += 4) {
        const more = gusts.at(((i + 0.5) / size) * gusts.again, ((j + 0.5) / size) * gusts.again);
        pixels[k] = Math.round(127.5 + 127.5 * Math.min(1, Math.max(-1, more)));
      }
  return picture(pixels, size, true);
}
