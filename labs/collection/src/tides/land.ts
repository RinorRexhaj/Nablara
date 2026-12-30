import { bumps, pines, relief, scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Group,
  type InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  Vector2,
} from 'three';
import { BACK, BASE, END, FRONT, ground, inland, LAST, MUD, mouthOf, OUTER, ROCKS, waist } from './layout.ts';

const [RED, PALE, DARK] = ['#9c5b43', '#b87a5c', '#6d3f31'].map((hex) => new Color(hex)) as [Color, Color, Color];
const [MUDDY, GRASS, DRY] = ['#7a5a48', '#56633c', '#6f6d45'].map((hex) => new Color(hex)) as [Color, Color, Color];
const WEED = new Color('#33301f');
/** So far the land goes on, until the haze hides it. */
const FAR = 62;

/** Places in a row: close together where cliffs are. Each stretch goes to `to` in steps of `step`. */
function row(from: number, stretches: readonly (readonly [to: number, step: number])[], end: number): number[] {
  const all = [from];
  for (const [to, step] of stretches) {
    const start = all.at(-1) as number;
    const many = Math.max(1, Math.round(Math.abs(to - start) / step));
    for (let i = 1; i <= many; i++) all.push(start + ((to - start) * i) / many);
  }
  let step = 0.16 * Math.sign(end - from);
  while (Math.abs((all.at(-1) as number) - from) < Math.abs(end - from)) {
    all.push((all.at(-1) as number) + step);
    step *= 1.45;
  }
  return all;
}
/** Red sandstone in layers. */
const stone = (x: number, y: number, z: number, out: Color): Color => {
  const layer = bumps(y * 9 + 0.5 * bumps(x * 2, z * 2, 41), 3, 42);
  return out
    .copy(RED)
    .lerp(PALE, 0.8 * layer)
    .lerp(DARK, 0.55 * bumps(x * 5, y * 4 + z * 5, 43));
};

/**
 * The land around the bay. Its length is a setting, so code draws all of it. `wet` colours it anew where the last tides have been: dark weed grows
 * there, and mud shines.
 */
export class Land extends Group {
  private readonly stuff: MeshLambertMaterial;
  private readonly parts: { mesh: Mesh<BufferGeometry, MeshLambertMaterial>; dry: Float32Array; floods: boolean }[] =
    [];
  private firs: InstancedMesh | null = null;

  constructor() {
    super();
    const rough = relief(256, undefined, 3);
    const layers = strata();
    this.stuff = new MeshLambertMaterial({
      vertexColors: true,
      map: layers,
      normalMap: rough,
      normalScale: new Vector2(0.4, 0.4),
    });
    this.stuff.addEventListener('dispose', () => {
      rough.dispose();
      layers.dispose();
    });
  }

  /** Builds it for a bay of this length, m. */
  build(long: number): void {
    this.clear();
    for (const { mesh } of this.parts.splice(0)) mesh.geometry.dispose();
    this.firs?.dispose();
    this.firs?.geometry.dispose();
    (this.firs?.material as MeshLambertMaterial | undefined)?.dispose();
    const mouth = mouthOf(long);
    const xs = row(
      mouth - 0.12,
      [
        [mouth + 0.5, 0.05],
        [LAST - 0.25, 0.066],
        [LAST + 0.45, 0.045],
      ],
      FAR,
    );
    const zs = row(
      FRONT,
      [
        [BACK + 0.25, 0.1],
        [BACK - 0.35, 0.042],
        [OUTER + 0.3, 0.1],
        [OUTER - 0.2, 0.05],
      ],
      -FAR,
    );
    const color = new Color();
    const field: number[] = [];
    const paint: number[] = [];
    const uv: number[] = [];
    const bands: number[] = [];
    const highs = Float32Array.from(zs.flatMap((z) => xs.map((x) => ground(x, z, long))));
    /** How steeply the ground rises between two neighbours in the list. */
    const slope = (a: number, b: number, apart: number) => ((highs[b] as number) - (highs[a] as number)) / apart;
    for (const [j, z] of zs.entries())
      for (const [i, x] of xs.entries()) {
        const at = j * xs.length + i;
        const [y, deep] = [highs[at] as number, inland(x, z, long)];
        field.push(x, y, z);
        // Along the cliff and up, so that its roughness isn't pulled long.
        if (deep > 0 && deep < 0.3) uv.push((x + z) / 0.9, y / 0.9);
        else uv.push(x / 0.9, z / 0.9);
        const [a, b] = [i ? 1 : 0, j ? xs.length : 0];
        const steep = Math.hypot(
          a ? slope(at - a, at, x - (xs[i - 1] as number)) : 0,
          b ? slope(at - b, at, z - (zs[j - 1] as number)) : 0,
        );
        const top = deep > 0.12 ? 1 - Math.min(1, Math.max(0, (steep - 0.9) / 1.4)) : 0;
        // Only a cliff shows its layers. Level ground has the colour of none.
        bands.push((x + z) / 2.4, deep > 0 && deep < 0.32 ? y / 1.3 : PLAIN);
        stone(x, y, z, color);
        if (deep < 0.02) color.lerp(MUDDY, 0.85).multiplyScalar(0.85 + 0.3 * bumps(x * 3, z * 5, 45));
        color.lerp(bumps(x * 2, z * 2, 46) > 0.5 ? GRASS : DRY, top * 0.95);
        paint.push(color.r, color.g, color.b);
      }
    this.take(field, uv, bands, paint, sheet(xs.length, zs.length, true));

    // The cut in front: rock and the ground of the sea in layers.
    const line = [-FAR, -8, ...xs.filter((x) => x > mouth), FAR].sort((a, b) => a - b);
    const rows = 8;
    const [face, faceUv, faceBands, facePaint]: [number[], number[], number[], number[]] = [[], [], [], []];
    for (let j = 0; j < rows; j++)
      for (const x of line) {
        const top = ground(x, FRONT, long);
        // The last row goes on under the plain, for the view from the side.
        const y = j === rows - 1 ? BASE - 5 : top + ((BASE - top) * j) / (rows - 2);
        face.push(x, y, FRONT);
        faceUv.push(x / 0.9, y / 0.9);
        faceBands.push(x / 2.4, (y + 0.1 * x) / 1.3);
        stone(x * 0.4, y + 0.1 * x, 0, color).multiplyScalar(0.8);
        if (j === 0) color.lerp(x > LAST ? GRASS : MUDDY, 0.8);
        facePaint.push(color.r, color.g, color.b);
      }
    this.take(face, faceUv, faceBands, facePaint, sheet(line.length, rows, false), false);
    this.rocks();
    this.plain();

    const places: [number, number, number][] = [];
    for (let i = 0; i < 260 && places.length < 24; i++) {
      const x = mouth + 0.45 + (LAST + 3 - mouth) * scatter(i, 51) ** 0.8;
      const z = x > LAST + 0.3 ? 0.5 - 4 * scatter(i, 52) : BACK - 0.3 - (BACK - OUTER - 0.6) * scatter(i, 52);
      if (inland(x, z, long) < 0.27 || Math.abs(z - 0.05) < 0.4) continue;
      if (places.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.24)) continue;
      places.push([x, z, 0.42 + 0.34 * scatter(i, 53)]);
    }
    for (const [x, z] of ROCKS.slice(0, 2)) places.push([x, z, 0.3]);
    const high = (x: number, z: number) =>
      (ROCKS.find((rock) => rock[0] === x && rock[1] === z)?.[2] ?? ground(x, z, long)) - 0.03;
    this.firs = pines(places, high, '#7d9a72');
    this.add(this.firs);
  }

  /** The dry ground in front of the cut. */
  private plain(): void {
    const xs = [-FAR, -34, -18, -10, -6, -4, -3, -2, -1, 0, 1, 2, 3, 4, 6, 10, 18, 34, FAR];
    const zs = row(FRONT, [[FRONT + 3, 0.5]], FAR);
    const [at, uv, bands, paint]: [number[], number[], number[], number[]] = [[], [], [], []];
    const color = new Color();
    for (const z of zs)
      for (const x of xs) {
        at.push(x, BASE, z);
        uv.push(x / 1.4, z / 1.4);
        bands.push(0, PLAIN);
        color
          .copy(MUDDY)
          .lerp(RED, 0.7 * bumps(x * 0.9, z * 0.9, 47))
          .multiplyScalar(0.8 + 0.3 * bumps(x * 0.5, z * 0.5, 48));
        paint.push(color.r, color.g, color.b);
      }
    this.take(at, uv, bands, paint, sheet(xs.length, zs.length, false), false);
  }

  private rocks(): void {
    const [rings, around] = [13, 16];
    const color = new Color();
    for (const [n, [rx, rz, top, wide]] of ROCKS.entries()) {
      const [at, uv, bands, paint]: [number[], number[], number[], number[]] = [[], [], [], []];
      for (let j = 0; j <= rings; j++)
        for (let i = 0; i <= around; i++) {
          const [turn, share] = [(2 * Math.PI * (i % around)) / around, j / rings];
          const low = MUD - 0.12;
          const r =
            wide *
            (j === rings ? 0 : waist(share)) *
            (0.78 + 0.44 * bumps(3 * Math.cos(turn) + 9 * n, 3 * Math.sin(turn) + 2 * share, 61));
          const [x, y, z] = [rx + r * Math.cos(turn), low + (top - low) * share, rz + r * Math.sin(turn)];
          at.push(x, y, z);
          uv.push((turn * wide) / 0.9, y / 0.9);
          bands.push(turn / 7 + n / 3, y / 1.3);
          stone(x, y, z, color)
            .lerp(PALE, 0.45)
            .lerp(GRASS, smooth01((share - 0.93) / 0.05));
          paint.push(color.r, color.g, color.b);
        }
      this.take(at, uv, bands, paint, sheet(around + 1, rings + 1, true));
    }
  }

  private take(at: number[], uv: number[], bands: number[], paint: number[], index: number[], floods = true): void {
    const shape = new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(at, 3))
      .setAttribute('uv', new Float32BufferAttribute(uv, 2))
      .setAttribute('uv1', new Float32BufferAttribute(bands, 2))
      .setAttribute('color', new Float32BufferAttribute(paint, 3))
      .setIndex(index);
    shape.computeVertexNormals();
    const mesh = new Mesh(shape, this.stuff);
    this.parts.push({ mesh, floods, dry: Float32Array.from(paint) });
    this.add(mesh);
  }

  /** `mark` says how high the water has stood lately at each x. Up to there everything is dark and wet. */
  wet(mark: (x: number) => number): void {
    for (const { mesh, dry, floods } of this.parts) {
      if (!floods) continue;
      const { position, color } = mesh.geometry.attributes;
      if (!position || !color) continue;
      for (let i = 0; i < position.count; i++) {
        const [x, y] = [position.getX(i), position.getY(i)];
        // Only the bay is seen from close by. The outer coast has the same mark as the sea.
        const wet = x < LAST + 0.6 ? smooth01((mark(x) - y) / 0.05 + 0.5) : 0;
        // The lower a rock, the longer it lies under water, and the more grows there.
        const low = 1 - smooth01((y - MUD) / Math.max(0.1, mark(x) - MUD));
        const weed = wet * (y > MUD + 0.09 ? 0.22 + 0.5 * low : 0.2);
        const [r, g, b] = [dry[3 * i] as number, dry[3 * i + 1] as number, dry[3 * i + 2] as number];
        const less = 1 - 0.28 * wet;
        color.setXYZ(
          i,
          (r + (WEED.r - r) * weed) * less,
          (g + (WEED.g - g) * weed) * less,
          (b + (WEED.b - b) * weed) * less,
        );
      }
      color.needsUpdate = true;
    }
  }
}
const smooth01 = (t: number) => Math.min(1, Math.max(0, t));

/** This row of the picture is as bright as the mean of all. */
const PLAIN = 0.5 / 128;
/** Layers of sandstone, lighter and darker, as a picture that goes on at its edges. */
function strata(size = 128): DataTexture {
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let j = 1; j < size; j++)
    for (let i = 0; i < size; i++) {
      const wave = 2 * Math.sin((2 * Math.PI * i) / size) + 1.2 * Math.sin((6 * Math.PI * i) / size + 1);
      const y = (j + wave + size) % size;
      const layer =
        scatter(Math.floor(y / 5), 71) * 0.6 + scatter(Math.floor(y / 2), 72) * 0.25 + scatter(j * size + i, 73) * 0.15;
      pixels.fill(Math.round(150 + 105 * layer), (j * size + i) * 4, (j * size + i) * 4 + 3);
    }
  pixels.fill(215, 0, size * 4);
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 2;
  map.channel = 1;
  map.needsUpdate = true;
  return map;
}

/** The triangles of a sheet of `across` × `deep` points. `up` turns their outer side round. */
function sheet(across: number, deep: number, up: boolean): number[] {
  const index: number[] = [];
  for (let j = 0; j + 1 < deep; j++)
    for (let i = 0; i + 1 < across; i++) {
      const a = j * across + i;
      const [b, c, d] = [a + 1, a + across, a + across + 1];
      if (up) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  return index;
}

/** Where the water meets the land for each height: along the cliff at the back, and across the end. */
export class Waterline {
  private readonly heights = 28;
  private readonly lines: { fixed: number; along: 'x' | 'z'; at: Float32Array }[] = [];

  constructor(long: number) {
    const mouth = mouthOf(long);
    const find = (from: number, to: number, high: (v: number) => number) => {
      const at = new Float32Array(this.heights);
      const steps = 70;
      let k = 0;
      for (let i = 0; i <= steps && k < this.heights; i++) {
        const v = from + ((to - from) * i) / steps;
        while (k < this.heights && high(v) >= this.height(k)) at[k++] = v;
      }
      // Higher than the land is here. No water meets it.
      while (k < this.heights) at[k++] = Number.NaN;
      return at;
    };
    for (let x = mouth + 0.1; x < END + 0.7; x += 0.07)
      this.lines.push({ fixed: x, along: 'z', at: find(BACK + 0.45, BACK - 0.35, (z) => ground(x, z, long)) });
    for (let z = BACK; z <= FRONT + 1e-6; z += 0.075)
      this.lines.push({
        fixed: z,
        along: 'x',
        at: find(Math.max(mouth + 0.1, END - 1.2), LAST + 0.3, (x) => ground(x, z, long)),
      });
  }
  private height(k: number): number {
    return -1.35 + (2.45 * k) / (this.heights - 1);
  }
  /** For each line: where it is, and which way leads into the water. */
  each(
    level: (x: number) => number,
    tell: (x: number, y: number, z: number, wx: number, wz: number, i: number, there: boolean) => void,
  ): number {
    let i = 0;
    for (const { fixed, along, at } of this.lines) {
      const y = level(along === 'z' ? fixed : LAST);
      const k = Math.min(this.heights - 1.001, Math.max(0, ((y + 1.35) / 2.45) * (this.heights - 1)));
      const n = Math.floor(k);
      const v = (at[n] as number) + ((at[n + 1] as number) - (at[n] as number)) * (k - n);
      const there = !Number.isNaN(v);
      if (along === 'z') tell(fixed, y, there ? v : BACK - 0.2, 0, 1, i, there);
      else tell(there ? v : LAST, y, fixed, -1, 0, i, there);
      i++;
    }
    return i;
  }
  get count(): number {
    return this.lines.length;
  }
  /** The first line that goes across the end. Between it and the one before, there is no foam. */
  get corner(): number {
    return this.lines.findIndex(({ along }) => along === 'x');
  }
}
