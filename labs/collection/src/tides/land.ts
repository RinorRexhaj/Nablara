import { type Plants, plants } from '@nablara/scene/land';
import { bumps, relief, scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  Vector2,
} from 'three';
import {
  BACK,
  BASE,
  BUSH,
  END,
  FRONT,
  footOf,
  ground,
  inland,
  LAST,
  MUD,
  mouthOf,
  OUTER,
  ROCKS,
  reach,
  smooth,
  type Tree,
  valley,
  WOODS,
} from './layout.ts';

const [RED, PALE, DARK] = ['#9c5b43', '#b87a5c', '#6d3f31'].map((hex) => new Color(hex)) as [Color, Color, Color];
const [MUDDY, GRASS, DRY] = ['#7a5a48', '#56633c', '#6f6d45'].map((hex) => new Color(hex)) as [Color, Color, Color];
const FIELDS = ['#5c6b3c', '#6b7342', '#857a48', '#4f6138', '#77804d'].map((hex) => new Color(hex));
/** The leaves get so much of their usual light at dusk. */
const DUSK = 0.5;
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
  private readonly plants: Plants | null;
  /** The valley in front of the cut. */
  readonly front: Group;
  private readonly woods = new Group();
  /** Each row of trees: where its trees are when their feet are at 0, and which of `WOODS` they are. */
  private readonly trees: { mesh: InstancedMesh; first: Float32Array; trees: number[] }[] = [];

  constructor(some: Plants | null = null) {
    super();
    this.plants = some;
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
    this.front = this.plain();
    if (!some) return;
    this.woods.add(plants(some, WOODS, () => 0, BUSH, DUSK));
    const at = new Matrix4();
    this.woods.traverse((mesh) => {
      if (!(mesh instanceof InstancedMesh)) return;
      const trees = Array.from({ length: mesh.count }, (_, i) => {
        mesh.getMatrixAt(i, at);
        const [x, z] = [at.elements[12] as number, at.elements[14] as number];
        const far = WOODS.map(([tx, tz]) => Math.hypot(tx - x, tz - z));
        return far.indexOf(Math.min(...far));
      });
      this.trees.push({ mesh, first: Float32Array.from(mesh.instanceMatrix.array), trees });
    });
  }

  /** Builds it for a bay of this length, m. */
  build(long: number): void {
    this.clear();
    for (const { mesh } of this.parts.splice(0)) mesh.geometry.dispose();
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
    this.add(this.front, this.woods);

    this.plant(long);
  }

  /** Trees stand where there is land, at its height. They are planted once, and later only moved. */
  private plant(long: number): void {
    const [all, shift] = [new Matrix4(), new Matrix4()];
    for (const { mesh, first, trees } of this.trees) {
      for (const [i, n] of trees.entries()) {
        const foot = footOf(WOODS[n] as Tree, n, long);
        all.fromArray(first, i * 16);
        if (foot === null) all.makeScale(0, 0, 0);
        else all.premultiply(shift.makeTranslation(0, foot, 0));
        mesh.setMatrixAt(i, all);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  /** The green valley in front of the cut, with its fields, hedges and woods. It never changes. */
  private plain(): Group {
    const line = (to: number) => {
      const out = [0];
      for (let step = 0.5; (out.at(-1) as number) < to; ) {
        out.push((out.at(-1) as number) + step);
        if ((out.at(-1) as number) > 9) step *= 1.16;
      }
      return out;
    };
    const right = line(FAR);
    const xs = [
      ...right
        .slice(1)
        .map((x) => -x)
        .reverse(),
      ...right,
    ];
    const zs = line(FAR).map((z) => FRONT + z);
    const [at, uv, bands, paint]: [number[], number[], number[], number[]] = [[], [], [], []];
    const color = new Color();
    for (const z of zs)
      for (const x of xs) {
        const y = valley(x, z);
        at.push(x, y, z);
        uv.push(x / 1.4, z / 1.4);
        bands.push(0, PLAIN);
        const [i, j] = fieldOf(x, z);
        const wild = smooth(-0.9, 0.7, y) * 0.8;
        color
          .copy(FIELDS[Math.floor(scatter(i * 31 + j * 17, 91) * FIELDS.length)] as Color)
          .lerp(GRASS, wild)
          .multiplyScalar(0.84 + 0.3 * bumps(x * 0.9, z * 0.9, 48));
        // Close to the cut the grass is short and stony.
        color.lerp(MUDDY, 0.5 * (1 - smooth(0.1, 0.9, z - FRONT)));
        paint.push(color.r, color.g, color.b);
      }
    const group = new Group();
    const mesh = new Mesh(shapeOf(at, uv, bands, paint, sheet(xs.length, zs.length, false)), this.stuff);
    group.add(mesh);
    if (!this.plants) return group;
    const places: Tree[] = [];
    for (let i = 0; i < 900 && places.length < 110; i++) {
      const far = 2.2 + 30 * scatter(i, 92) ** 1.3;
      const turn = Math.PI * scatter(i, 93);
      const [x, z] = [far * Math.cos(turn), FRONT + far * Math.sin(turn)];
      // Hedges go along the edges of the fields, and woods cover the hills.
      const [, , edge] = fieldOf(x, z);
      const wood = valley(x, z) > -0.9 && bumps(x * 0.3, z * 0.3, 94) > 0.4;
      if (z < FRONT + 1.2 || (!wood && edge > 0.07)) continue;
      const tree = scatter(i, 95) < (wood ? 0.6 : 0.25);
      places.push([x, z, tree ? 0.42 + 0.34 * scatter(i, 96) : 0.15 + 0.1 * scatter(i, 96)]);
    }
    group.add(plants(this.plants, places, valley, BUSH, DUSK));
    return group;
  }

  private rocks(): void {
    const [rings, around] = [24, 22];
    const color = new Color();
    for (const [n, [rx, rz, top, wide]] of ROCKS.entries()) {
      const [at, uv, bands, paint]: [number[], number[], number[], number[]] = [[], [], [], []];
      for (let j = 0; j <= rings; j++)
        for (let i = 0; i <= around; i++) {
          const [turn, share] = [(2 * Math.PI * (i % around)) / around, j / rings];
          const low = MUD - 0.12;
          const r = j === rings ? 0 : reach(n, share, turn);
          const [x, y, z] = [rx + r * Math.cos(turn), low + (top - low) * share, rz + r * Math.sin(turn)];
          at.push(x, y, z);
          // The top is seen from above.
          if (share > 0.86) uv.push(x / 0.9, z / 0.9);
          else uv.push((turn * wide) / 0.9, y / 0.9);
          bands.push(turn / 7 + n / 3, y / 1.3);
          stone(x, y, z, color)
            .lerp(PALE, 0.3 + 0.45 * scatter(Math.floor(y * 11), 97))
            .multiplyScalar(1.12)
            .lerp(GRASS, smooth01((share - 0.93) / 0.05));
          paint.push(color.r, color.g, color.b);
        }
      this.take(at, uv, bands, paint, sheet(around + 1, rings + 1, false));
    }
  }

  private take(at: number[], uv: number[], bands: number[], paint: number[], index: number[], floods = true): void {
    const mesh = new Mesh(shapeOf(at, uv, bands, paint, index), this.stuff);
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
function shapeOf(at: number[], uv: number[], bands: number[], paint: number[], index: number[]): BufferGeometry {
  const shape = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(at, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setAttribute('uv1', new Float32BufferAttribute(bands, 2))
    .setAttribute('color', new Float32BufferAttribute(paint, 3))
    .setIndex(index);
  shape.computeVertexNormals();
  return shape;
}
/** Which field a place belongs to, and how far it is from the edge of it. The fields lie a little askew. */
function fieldOf(x: number, z: number): [i: number, j: number, edge: number] {
  const [u, v] = [(x * 0.95 + z * 0.3) / 3.4, (z * 0.95 - x * 0.3) / 2.5];
  const from = (t: number, wide: number) => wide * Math.min(t - Math.floor(t), 1 - (t - Math.floor(t)));
  return [Math.floor(u), Math.floor(v), Math.min(from(u, 3.4), from(v, 2.5))];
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

type Line = {
  /** From here it goes toward the land, or for a rock out from its middle. */
  from: readonly [number, number];
  way: readonly [number, number];
  /** How far along the land stands as high as each of the heights. Nothing where the land is lower than that. */
  far: Float32Array;
  /** The water there is that of the open sea, not of the bay. */
  open: boolean;
  /** Toward the water, 1 or −1 along the way. */
  out: 1 | -1;
  /** Below this it is dry mud. */
  dry: number;
};
/** Foam runs along the land where these heights are, in scene units. */
const [LOWEST, HIGHEST, HEIGHTS] = [-1.35, 1.45, 57];

/** Where the water meets the land for each height: in the bay, round the tip of the narrow land, along the open sea, and round the rocks. */
export class Waterline {
  private readonly lines: Line[] = [];
  /** The lines that stand next to each other. Between them is foam. */
  readonly pairs: [number, number][] = [];

  constructor(long: number) {
    const mouth = mouthOf(long);
    const height = (k: number) => LOWEST + ((HIGHEST - LOWEST) * k) / (HEIGHTS - 1);
    const line = (from: Line['from'], way: Line['way'], length: number, open: boolean, joined: boolean) => {
      const far = new Float32Array(HEIGHTS).fill(Number.NaN);
      const steps = 60;
      for (let i = 0, k = 0; i <= steps && k < HEIGHTS; i++) {
        const v = (length * i) / steps;
        const high = ground(from[0] + way[0] * v, from[1] + way[1] * v, long);
        // What is already dry at its beginning has no water at all.
        while (k < HEIGHTS && high >= height(k)) far[k++] = i ? v : Number.NaN;
      }
      if (joined) this.pairs.push([this.lines.length - 1, this.lines.length]);
      this.lines.push({ from, way, far, open, out: -1, dry: -9 });
    };
    const many = (from: number, to: number, step: number) =>
      Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
    // The cliff at the back of the bay, and the one across its end.
    for (const [i, x] of many(mouth + 0.1, END + 0.7, 0.07).entries())
      line([x, BACK + 0.45], [0, -1], 0.8, false, i > 0);
    const start = Math.max(mouth + 0.1, END - 1.2);
    for (const [i, z] of many(BACK, FRONT, 0.082).entries()) line([start, z], [1, 0], LAST + 0.3 - start, false, i > 0);
    // The tip, then the coast of the open sea.
    for (const [i, z] of many(OUTER + 0.1, BACK - 0.05, 0.09).entries())
      line([mouth - 0.2, z], [1, 0], 0.9, true, i > 0);
    for (const [i, x] of many(mouth + 0.15, LAST - 0.3, 0.09).entries())
      line([x, OUTER - 0.4], [0, 1], 0.9, true, i > 0);
    for (let i = 0; i < 24; i++) line([LAST - 0.7, OUTER - 0.05 - 0.12 * i * 1.09 ** i], [1, 0], 1.5, true, i > 0);
    const around = 14;
    for (const [n, [x, z, top]] of ROCKS.entries()) {
      const first = this.lines.length;
      const low = MUD - 0.12;
      for (let i = 0; i < around; i++) {
        const turn = (2 * Math.PI * i) / around;
        const far = Float32Array.from({ length: HEIGHTS }, (_, k) => {
          const share = (height(k) - low) / (top - low);
          return share > 0.97 ? Number.NaN : reach(n, Math.max(0, share), turn);
        });
        this.pairs.push([first + i, first + ((i + 1) % around)]);
        const way = [Math.cos(turn), Math.sin(turn)] as const;
        this.lines.push({ from: [x, z], way, far, open: false, out: 1, dry: ground(x, z, long) });
      }
    }
  }
  /** For each line: where it is, and which way leads into the water. */
  each(
    level: (x: number) => number,
    tell: (x: number, y: number, z: number, wx: number, wz: number, i: number, there: boolean) => void,
  ): void {
    const sea = level(-99);
    for (const [i, { from, way, far, open, out, dry }] of this.lines.entries()) {
      const y = open ? sea : level(out === 1 || way[0] === 0 ? from[0] : LAST);
      const k = Math.min(HEIGHTS - 1.001, Math.max(0, ((y - LOWEST) / (HIGHEST - LOWEST)) * (HEIGHTS - 1)));
      const n = Math.floor(k);
      const v = (far[n] as number) + ((far[n + 1] as number) - (far[n] as number)) * (k - n);
      const there = !Number.isNaN(v) && y > dry;
      const at = there ? v : out === 1 ? 0 : 0.5;
      tell(from[0] + way[0] * at, y, from[1] + way[1] * at, out * way[0], out * way[1], i, there);
    }
  }
  get count(): number {
    return this.lines.length;
  }
}
