import { bumps } from '@nablara/scene/pieces';
import type { Shore } from '@nablara/scene/sea';
import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  DataTexture,
  DataUtils,
  DynamicDrawUsage,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RepeatWrapping,
  RGBAFormat,
} from 'three';
import { sandAt } from './beach.ts';

/** A wave of the swell comes every so many seconds, is so high out where the water is `OPEN` deep, and runs toward +z at `SPEED`. */
export const EVERY = 4.4;
const [HEIGHT, OPEN, SPEED] = [0.3, 1.2, 4];
/** A wave breaks where it is this high against the depth. */
export const BREAKS = 0.78;
const G = 9.81;
/** The map of the shore reaches so far to each side, m, and further out the swell can't be told from the other waves. */
export const REACH = [14, 12] as const;
const [FADES, GONE] = [3.8, 6.2];
/** Points along the edge of the still water. */
const AROUND = 240;

const smooth = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

interface Edge {
  at: readonly [x: number, z: number];
  /** Square to the edge, up the beach. */
  up: readonly [x: number, z: number];
  /** How much of the swell gets here. The side away from it gets less. */
  open: number;
}
/** The edge of the still water, once round. */
export const EDGE: readonly Edge[] = Array.from({ length: AROUND }, (_, i) => {
  const turn = (2 * Math.PI * i) / AROUND;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  let [dry, wet] = [2, 13];
  for (let k = 0; k < 30; k++) {
    const middle = (dry + wet) / 2;
    if (sandAt(middle * c, middle * s) > 0) dry = middle;
    else wet = middle;
  }
  const [x, z] = [dry * c, dry * s];
  const e = 0.4;
  const [gx, gz] = [sandAt(x + e, z) - sandAt(x - e, z), sandAt(x, z + e) - sandAt(x, z - e)];
  const size = Math.hypot(gx, gz);
  return { at: [x, z], up: [gx / size, gz / size], open: 0.72 + (0.28 * gz) / size };
});

/** What the swell does at a place: how high it is, m, how many waves earlier it was there, and how much of it breaks. */
export function swellAt(x: number, z: number): { high: number; early: number; breaks: number; out: number } {
  let [near, edge] = [Number.POSITIVE_INFINITY, EDGE[0] as Edge];
  for (const one of EDGE) {
    const far = (x - one.at[0]) ** 2 + (z - one.at[1]) ** 2;
    if (far < near) [near, edge] = [far, one];
  }
  const depth = Math.max(0, -sandAt(x, z));
  const out = Math.sqrt(near) * (sandAt(x, z) > 0 ? -1 : 1);
  if (out <= 0) return { high: 0, early: -z / SPEED / EVERY, breaks: 1, out };
  // Over a level slope, a wave as fast as the depth lets it be, √(g · depth), needs this long to the edge.
  const way = (2 * out) / Math.sqrt(G * Math.max(depth, 0.04 * out + 1e-4));
  // It gets higher as it gets slower, by Green's law, until it is too high for the depth.
  const free =
    HEIGHT * edge.open * (0.8 + 0.4 * bumps(x * 0.45, z * 0.45, 12)) * (OPEN / Math.max(depth, 0.02)) ** 0.25;
  const most = BREAKS * depth;
  const high = Math.min(free, most) * (1 - smooth(FADES, GONE, out));
  return { high, early: (way - z / SPEED) / EVERY, breaks: smooth(0.6, 1.05, free / Math.max(most, 1e-6)), out };
}

/** The same for the whole shore, in a picture for the sea. */
export function shoreMap(wide = 160, high = 136): Shore {
  const data = new Uint16Array(wide * high * 4);
  for (let j = 0, k = 0; j < high; j++)
    for (let i = 0; i < wide; i++, k += 4) {
      const [x, z] = [(2 * (i + 0.5)) / wide - 1, (2 * (j + 0.5)) / high - 1];
      const { high: up, early, breaks, out } = swellAt(x * REACH[0], z * REACH[1]);
      for (const [n, v] of [up, early, breaks, out].entries()) data[k + n] = DataUtils.toHalfFloat(v);
    }
  const map = new DataTexture(data, wide, high, RGBAFormat, HalfFloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return { map, reach: REACH, every: EVERY };
}

/** How far up the beach the water has run, m, at one point of the edge: fast up, and slower back. Zero when the next wave arrives. */
export function runUp(i: number, time: number): number {
  const { at, open } = EDGE[i % AROUND] as Edge;
  const turn = (time - at[1] / SPEED) / EVERY;
  const wave = Math.floor(turn);
  const since = (turn - wave) / 0.9;
  if (since >= 1) return 0;
  // Every wave is a little different, and so is every piece of the shore.
  const far =
    open * (0.75 + 0.5 * bumps(at[0] * 0.9 + 7.3 * wave, at[1] * 0.9, 31)) * (0.8 + 0.4 * bumps(wave * 0.77, 3, 5));
  return 1.3 * far * (1 - (2 * since ** 0.7 - 1) ** 2);
}

/** The rows of the strip: how far behind its front they lie, m, and how much foam and how much water one sees there. */
const ROWS = [
  [0, 0, 0],
  [0.05, 1.5, 0.12],
  [0.22, 1.1, 0.16],
  [0.6, 0.8, 0.18],
  [1, 0.7, 0.18],
] as const;
/** The last two rows lie on the sea: one at its edge, and one where the strip ends. */
const ENDS = [
  [0.05, 0.75, 0.16],
  [-0.5, 0, 0],
] as const;
const DEEP = ROWS.length + ENDS.length;
/** The heights of the sand up from the edge, once for so many pieces of so many metres. */
const [STEPS, STEP] = [24, 0.08];

/** The thin sheet of water that runs up the beach after a wave, with foam at its front, and slides back. It is only drawn. */
export class Wash extends Group {
  private readonly foam: Mesh<BufferGeometry, MeshLambertMaterial>;
  private readonly water: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly sand: readonly (readonly number[])[];

  constructor() {
    super();
    const count = (AROUND + 1) * DEEP;
    const place = new BufferAttribute(new Float32Array(3 * count), 3).setUsage(DynamicDrawUsage);
    const uv = new BufferAttribute(new Float32Array(2 * count), 2).setUsage(DynamicDrawUsage);
    const level = new BufferAttribute(
      new Float32Array(3 * count).map((_, n) => (n % 3 === 1 ? 1 : 0)),
      3,
    );
    const index: number[] = [];
    for (let i = 0; i < AROUND; i++)
      for (let j = 0; j + 1 < DEEP; j++) {
        const a = i * DEEP + j;
        index.push(a, a + DEEP, a + 1, a + 1, a + DEEP, a + DEEP + 1);
      }
    const shape = () => {
      const paint = new BufferAttribute(new Float32Array(4 * count).fill(1), 4).setUsage(DynamicDrawUsage);
      return new BufferGeometry()
        .setAttribute('position', place)
        .setAttribute('uv', uv)
        .setAttribute('normal', level)
        .setAttribute('color', paint)
        .setIndex(index);
    };
    const looks = { vertexColors: true, transparent: true, depthWrite: false, side: 2 } as const;
    const lace = bubbles();
    const white = new MeshLambertMaterial({ map: lace, ...looks });
    white.addEventListener('dispose', () => lace.dispose());
    this.water = new Mesh(shape(), new MeshBasicMaterial({ ...looks, toneMapped: false }));
    this.foam = new Mesh(shape(), white);
    this.foam.renderOrder = 1;
    this.foam.receiveShadow = true;
    this.water.frustumCulled = this.foam.frustumCulled = false;
    this.add(this.water, this.foam);
    this.sand = EDGE.map(({ at, up }) =>
      Array.from({ length: STEPS + 1 }, (_, k) => sandAt(at[0] + up[0] * k * STEP, at[1] + up[1] * k * STEP)),
    );
  }

  /** The colour of the sky that the wet sheet mirrors. */
  shine(sky: Color): void {
    this.water.material.color.copy(sky);
  }

  flow(time: number): void {
    const { position, uv, color } = this.foam.geometry.attributes as Record<string, BufferAttribute>;
    const water = this.water.geometry.attributes.color as BufferAttribute;
    if (!position || !uv || !color) return;
    for (let i = 0; i <= AROUND; i++) {
      const { at, up } = EDGE[i % AROUND] as Edge;
      const sand = this.sand[i % AROUND] as readonly number[];
      const far = runUp(i % AROUND, time);
      const back = (time - at[1] / SPEED) / EVERY;
      // On the way back the foam thins out, and the water sinks into the sand.
      const left = smooth(0, 0.12, far) * (1 - 0.65 * smooth(0.35, 0.85, back - Math.floor(back)));
      for (let j = 0; j < DEEP; j++) {
        const row = ROWS[j];
        const [end, white, wet] = row ?? (ENDS[j - ROWS.length] as (typeof ENDS)[number]);
        const on = row ? Math.max(end === 0 ? far : ENDS[0][0], far - end) : end;
        const place = Math.min(STEPS - 1e-3, Math.max(0, on / STEP));
        const k = Math.floor(place);
        const high = (sand[k] as number) + ((sand[k + 1] as number) - (sand[k] as number)) * (place - k);
        const n = i * DEEP + j;
        const [x, z] = [at[0] + up[0] * on, at[1] + up[1] * on];
        position.setXYZ(n, x, Math.max(0, high) + 0.014, z);
        // The foam goes along with the water, but less far than its front.
        uv.setXY(n, (x - up[0] * 0.6 * far) / 1.7, (z - up[1] * 0.6 * far) / 1.7);
        color.setW(n, white * left);
        water.setW(n, wet * left);
      }
    }
    for (const list of [position, uv, color, water]) list.needsUpdate = true;
  }
}

/** Foam in a tile: a net of thick threads round holes where bubbles have burst. Only its thickness differs. It goes on at its edges. */
function bubbles(size = 128): DataTexture {
  // Where a sum of whole waves of every direction is close to zero, it draws winding threads.
  const net = (from: number, to: number, salt: number) => {
    const waves = Array.from({ length: 14 }, (_, n) => {
      const [turn, k] = [2 * Math.PI * hash(n, salt), from + (to - from) * hash(n, salt + 1)];
      return [Math.round(k * Math.cos(turn)), Math.round(k * Math.sin(turn)), 2 * Math.PI * hash(n, salt + 2)] as const;
    });
    return (u: number, v: number) => {
      let sum = 0;
      for (const [a, b, c] of waves) sum += Math.cos(2 * Math.PI * (a * u + b * v) + c);
      return 1 - smooth(0.2, 1.6, Math.abs(sum) / Math.sqrt(7));
    };
  };
  const [wide, fine] = [net(3, 6, 1), net(8, 15, 5)];
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let j = 0, k = 3; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const [u, v] = [i / size, j / size];
      pixels[k] = Math.round(255 * Math.min(1, 0.7 * wide(u, v) + 0.45 * fine(u, v)));
    }
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
/** A number from 0 to 1 that looks like chance, and is always the same. */
const hash = (n: number, salt: number) => {
  const v = Math.sin(127.1 * n + 311.7 * salt) * 43758.5453;
  return v - Math.floor(v);
};
