import { type SkyLight, skyLightMaterial, token } from '@nablara/scene';
import { scatter } from '@nablara/scene/pieces';
import { FLOOR, type Glow } from '@nablara/sim/aurora';
import {
  type Color,
  DataTexture,
  DataUtils,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  type ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { NITROGEN } from './model.ts';

/** The picture of the colours goes up to here, km. Above it hardly anything glows. */
const TOP = 460;
const CELLS = TOP - FLOOR;
/** The green light in one kilometre, in the units of the physics, that is as bright as the picture gets. */
const FULL = 0.083;
/** Dim light is drawn brighter than it is, and a photo does the same: ten times less light is a quarter as bright. */
const CURVE = 0.6;
/** With this much light in the whole sky, in the units of the physics, the snow is as bright as it gets. */
const PLENTY = 1.2;
const RADIUS = 6371;
const DEGREE = Math.PI / 180;

/** Points on the ground, in km: to the right, and ahead. */
type Way = readonly (readonly [number, number])[];
/** Where the curtain that hangs over the horizon comes down. */
export const FIRST: Way = [
  [1150, 1250],
  [700, 860],
  [420, 600],
  [250, 450],
  [120, 380],
  [20, 400],
  [-60, 480],
  [-150, 500],
  [-205, 420],
  [-170, 330],
  [-190, 250],
  [-300, 180],
  [-450, 100],
  [-600, 0],
];
/** A fainter one behind it. */
const SECOND: Way = [
  [1100, 1650],
  [650, 1120],
  [330, 800],
  [80, 640],
  [-160, 560],
  [-400, 440],
  [-600, 250],
  [-700, 0],
];
/** The haze around both. It turns away to the right where it fades: seen along its line it would end with an edge. */
const SOFT: Way = [
  [1050, 380],
  [900, 560],
  [680, 650],
  [430, 580],
  [200, 455],
  [0, 415],
  [-150, 370],
  [-270, 260],
  [-430, 120],
  [-600, 0],
];
/** All around the viewer, for what the ice throws back. */
const CIRCLE: Way = Array.from({ length: 91 }, (_, i) => {
  const turn = (i * 4 - 180) * DEGREE;
  return [400 * Math.sin(turn), 400 * Math.cos(turn)] as const;
});
/** The sky's brightness around the viewer is kept for each so many degrees. Rough ice blurs it over more than that. */
const [SLICE, BLUR] = [2, 3.2];
const SLICES = 360 / SLICE;

const smooth = (v: number) => v * v * (3 - 2 * v);
/** A smooth line through random heights from 0 to 1. */
const uneven = (at: number, n: number) => {
  const i = Math.floor(at);
  const [a, b] = [scatter(i + 500, n), scatter(i + 501, n)];
  return a + (b - a) * smooth(at - i);
};
/** The slice of the horizon that a place lies in. */
const sliceOf = (x: number, z: number) => Math.round(((Math.atan2(x, z) / DEGREE + 360) % 360) / SLICE) % SLICES;

interface Sheet {
  way: Way;
  columns: number;
  seed: number;
  /** How far the wide wave swings it, and the small one. 1 is as in the first curtain. */
  wide: number;
  small: number;
  /** Over how many km it fades out at both ends. */
  fade: number;
  /** How far to one side each layer is, km, and how bright. */
  layers: readonly (readonly [number, number])[];
}

/** The line through all points, without corners. */
function through(way: Way, at: number): [number, number] {
  const place = Math.min(way.length - 1.0001, at * (way.length - 1));
  const i = Math.floor(place);
  const u = place - i;
  const point = (k: number) => way[Math.min(way.length - 1, Math.max(0, k))] as readonly [number, number];
  const [a, b, c, d] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
  const along = (k: 0 | 1) =>
    0.5 *
    (2 * b[k] +
      (c[k] - a[k]) * u +
      (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u +
      (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
  return [along(0), along(1)];
}

/**
 * The northern lights over the horizon. How they glow at each height comes from the physics. Where they hang, their folds and
 * their rays are drawn.
 */
export class Curtains extends Group {
  /** All the light together, for the snow and the ice: its colour, and darker while there is little of it. */
  readonly tint: Color = token('--phys-glow');
  private readonly colors = new DataTexture(new Uint16Array(CELLS * 8), CELLS, 2, RGBAFormat, HalfFloatType);
  private readonly chance = new DataTexture(
    Uint8Array.from({ length: 1024 }, (_, i) => 255 * scatter(i, 77)),
    1024,
    1,
    RedFormat,
  );
  private readonly materials: ShaderMaterial[] = [];
  /** From the lowest light to the highest that can be seen, km. Nothing is drawn where there is none. */
  private readonly reach = new Vector2(FLOOR, TOP);
  private readonly green = token('--phys-glow');
  private readonly red = token('--phys-glow-high');
  private readonly purple = token('--phys-glow-low');
  private readonly ahead: Vector3;
  private readonly right: Vector3;

  /** `heading` is where the viewer looks at first, in degrees from +x toward +z. */
  constructor(heading: number) {
    super();
    this.ahead = new Vector3(Math.cos(heading * DEGREE), 0, Math.sin(heading * DEGREE));
    this.right = new Vector3(-this.ahead.z, 0, this.ahead.x);
    Object.assign(this.colors, { magFilter: LinearFilter, minFilter: LinearFilter });
    Object.assign(this.chance, {
      wrapS: RepeatWrapping,
      magFilter: LinearFilter,
      minFilter: LinearMipmapLinearFilter,
      generateMipmaps: true,
      needsUpdate: true,
    });
    const first: Sheet = {
      way: FIRST,
      columns: 640,
      seed: 1,
      wide: 1,
      small: 0.6,
      fade: 120,
      layers: [
        [-5, 0.8],
        [0, 1.6],
        [5, 0.8],
      ],
    };
    const second: Sheet = { way: SECOND, columns: 320, seed: 7, wide: 0.8, small: 0.5, fade: 120, layers: [[0, 0.32]] };
    const soft: Sheet = { way: SOFT, columns: 120, seed: 3, wide: 0, small: 0, fade: 600, layers: [[0, 3]] };
    const circle: Sheet = { way: CIRCLE, columns: 180, seed: 0, wide: 0, small: 0, fade: 0, layers: [[0, 1]] };
    this.add(
      this.hang('haze', soft),
      this.hang('curtain', second),
      this.hang('curtain', first),
      this.hang('ice', circle, onTheIce([first, second])),
    );
  }

  /** Seconds in the sky itself. */
  set time(seconds: number) {
    for (const { uniforms } of this.materials) (uniforms.time as { value: number }).value = seconds;
  }

  /** Takes its colours from the physics. */
  shine({ nitrogen, green, red }: Glow): void {
    const data = this.colors.image.data as Uint16Array;
    const color = this.tint; // set to what it has to be at the end
    let [low, high] = [CELLS, 0];
    /** Writes one height in one row of the picture, and says how bright it is. */
    const write = (cell: number): number => {
      const most = Math.max(color.r, color.g, color.b) / FULL;
      if (most > 0) color.multiplyScalar(most ** (CURVE - 1) / FULL);
      for (const [k, part] of [color.r, color.g, color.b, 1].entries())
        data[4 * cell + k] = DataUtils.toHalfFloat(part);
      return most ** CURVE;
    };
    const all = [0, 0, 0] as [number, number, number];
    for (let i = 0; i < CELLS; i++) {
      const [n, g, r] = [NITROGEN * (nitrogen[i] ?? 0), green[i] ?? 0, red[i] ?? 0];
      all[0] += g;
      all[1] += r;
      all[2] += n;
      color.setRGB(0, 0, 0);
      add(color, this.green, g);
      add(color, this.purple, n);
      const atOnce = write(i);
      color.copy(this.red).multiplyScalar(r);
      const later = write(CELLS + i);
      if (Math.max(atOnce, later) < 0.02) continue;
      low = Math.min(low, i);
      high = i;
    }
    this.colors.needsUpdate = true;
    if (high >= low) this.reach.set(FLOOR + low - 2, FLOOR + high + 40);
    // Red is spread over more of the sky, so less of it falls on one place.
    color.setRGB(0, 0, 0);
    add(color, this.green, all[0]);
    add(color, this.red, 0.4 * all[1]);
    add(color, this.purple, all[2]);
    const most = Math.max(color.r, color.g, color.b);
    if (most > 0) color.multiplyScalar(Math.min(1, (all[0] + all[1] + all[2]) / PLENTY) ** CURVE / most);
  }

  /** Which way to look from 0 to see a height, in km, over a place on the ground. */
  toward([x, z]: readonly [number, number], height: number): Vector3 {
    const ahead = z - (height - 100) * 0.2126;
    const up = height - (x * x + ahead * ahead) / (2 * RADIUS);
    return new Vector3().addScaledVector(this.right, x).addScaledVector(this.ahead, ahead).setY(up).normalize();
  }

  /** Its two pictures. The sheets themselves go with the scene. */
  forget(): void {
    this.colors.dispose();
    this.chance.dispose();
  }

  private hang(kind: SkyLight, sheet: Sheet, bright?: readonly number[]): Mesh {
    const { layers } = sheet;
    const geometry = new InstancedBufferGeometry();
    for (const [name, [size, values]] of Object.entries(columnsOf(sheet, bright)))
      geometry.setAttribute(name, new Float32BufferAttribute(values, size));
    geometry.setAttribute('layer', new InstancedBufferAttribute(new Float32Array(layers.flat()), 2));
    const index: number[] = [];
    for (let j = 0; j < sheet.columns; j++) index.push(2 * j, 2 * j + 2, 2 * j + 1, 2 * j + 1, 2 * j + 2, 2 * j + 3);
    geometry.setIndex(index);
    geometry.instanceCount = layers.length;
    const { colors, chance, ahead, right } = this;
    const material = skyLightMaterial({ kind, colors, heights: [FLOOR, TOP], chance, ahead, right });
    Object.assign(material.uniforms, { tint: { value: this.tint } });
    // The ice throws back all of the light, whatever its height.
    if (kind !== 'ice') Object.assign(material.uniforms, { reach: { value: this.reach } });
    else material.uniforms.reach?.value.set(20, 300);
    this.materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = kind === 'ice' ? 6 : 5;
    return mesh;
  }
}

function add(color: Color, other: Color, times: number): void {
  color.r += other.r * times;
  color.g += other.g * times;
  color.b += other.b * times;
}

/** Everything the shader needs to know about each column of a sheet. `bright` is for each slice of the horizon. */
function columnsOf({ way, columns, seed, wide, small, fade }: Sheet, bright?: readonly number[]) {
  const fine = Array.from({ length: 2001 }, (_, i) => through(way, i / 2000));
  const long = [0];
  for (const [i, [x, z]] of fine.entries()) {
    const before = fine[i - 1];
    if (before) long.push((long[i - 1] as number) + Math.hypot(x - before[0], z - before[1]));
  }
  const all = long.at(-1) as number;
  const phase = (s: number) => s + 40 * uneven(s / 90, seed + 31);
  const parts = { position: [], way: [], swing: [], wave: [], own: [] } as Record<string, number[]>;
  let k = 0;
  for (let j = 0; j <= columns; j++) {
    const s = (all * j) / columns;
    while (k < fine.length - 2 && (long[k + 1] as number) < s) k++;
    const [a, b] = [fine[k], fine[k + 1]] as [[number, number], [number, number]];
    const part = (s - (long[k] as number)) / ((long[k + 1] as number) - (long[k] as number));
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / size, (b[1] - a[1]) / size];
    // It wanders off its line a little, and stays there.
    const off = wide * 30 * (uneven(s / 120, seed + 42) - 0.5);
    const [x, z] = [a[0] + (b[0] - a[0]) * part - uz * off, a[1] + (b[1] - a[1]) * part + ux * off];
    const [strong, little] = [0.35 + 1.1 * uneven(s / 130, seed + 40), 0.3 + uneven(s / 45, seed + 41)];
    const ends = fade ? smooth(Math.min(1, s / fade)) * smooth(Math.min(1, (all - s) / fade)) : 1;
    const broad = uneven(s / 38, seed + 50);
    for (const y of [0, 1]) {
      parts.position?.push(x, y, z);
      parts.way?.push(ux, uz, s);
      parts.swing?.push(22 * wide * strong, 4.2 * small * little, 14 * wide * strong, 2.4 * small);
      parts.wave?.push(phase(s) + 27 * seed, (phase(s + 1) - phase(s - 1)) / 2);
      parts.own?.push(
        bright ? (bright[sliceOf(x, z)] as number) : broad,
        3 * (uneven(s / 22, seed + 51) - 0.5),
        bright ? 1 : ends,
      );
    }
  }
  const { position = [], way: ways = [], swing = [], wave = [], own = [] } = parts;
  return { position: [3, position], way: [3, ways], swing: [4, swing], wave: [2, wave], own: [3, own] } as const;
}

/** How bright the sky is in each slice of the horizon, blurred as rough ice does it. */
function onTheIce(sheets: readonly Sheet[]): number[] {
  const around = new Array<number>(SLICES).fill(0);
  for (const sheet of sheets) {
    const { position, own } = columnsOf(sheet);
    const share = sheet.layers.reduce((sum, [, bright]) => sum + bright, 0);
    for (let j = 1; j <= sheet.columns; j++) {
      const at = (column: number) =>
        [position[1][6 * column] as number, position[1][6 * column + 2] as number] as const;
      const [[x, z], [px, pz]] = [at(j), at(j - 1)];
      const slice = sliceOf(x, z);
      const light = share * (0.22 + 1.1 * (own[1][6 * j] as number) ** 2);
      around[slice] =
        (around[slice] as number) + (light * Math.hypot(x - px, z - pz)) / (Math.hypot(x, z) * SLICE * DEGREE);
    }
  }
  return around.map((_, i) => {
    let [sum, weights] = [0, 0];
    for (let k = -16; k <= 16; k++) {
      const weight = Math.exp(-((SLICE * k) ** 2) / (2 * BLUR ** 2));
      weights += weight;
      sum += weight * (around[(i + k + SLICES) % SLICES] as number);
    }
    return sum / weights;
  });
}
