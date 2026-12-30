import { scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  CustomBlending,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
} from 'three';
import { half } from './sloop.ts';

/** How many places of the way are kept, and how far apart they are, in scene units. */
const [PLACES, APART] = [56, 0.034];
/** The waves behind a boat stay inside this angle, whatever its size. Kelvin worked it out: its sine is a third. */
const SPREAD = Math.tan(Math.asin(1 / 3));
/** Five bands, each with this many corners across: the churned water behind the boat, the wave on either side, and foam along both sides of
 * the bow. */
const ACROSS = 4;
const BANDS = [0, 1, -1] as const;
const BOW = [1, -1] as const;

/** Foam in torn patches. It repeats along the way. */
function foam(size = 128): DataTexture {
  const pixels = new Uint8Array(size * size * 4).fill(255);
  const values = new Float32Array(size * size);
  for (const [cells, strong] of [
    [8, 0.4],
    [16, 0.32],
    [32, 0.28],
  ] as const) {
    const corner = (x: number, y: number) => scatter((y % cells) * cells + (x % cells), cells);
    for (let j = 0, n = 0; j < size; j++)
      for (let i = 0; i < size; i++, n++) {
        const [x, y] = [(i / size) * cells, (j / size) * cells];
        const [a, b] = [Math.floor(x), Math.floor(y)];
        const [u, v] = [x - a, y - b].map((t) => t * t * (3 - 2 * t)) as [number, number];
        const low = corner(a, b) * (1 - u) + corner(a + 1, b) * u;
        const high = corner(a, b + 1) * (1 - u) + corner(a + 1, b + 1) * u;
        values[n] = (values[n] as number) + strong * (low * (1 - v) + high * v);
      }
  }
  for (const [n, value] of values.entries()) pixels[4 * n + 3] = 255 * Math.min(1, Math.max(0, (value - 0.3) * 3));
  const made = new DataTexture(pixels, size, size);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.magFilter = LinearFilter;
  made.minFilter = LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.needsUpdate = true;
  return made;
}

/** What a boat leaves on the water. It is only drawn. */
export class Wake extends Mesh<BufferGeometry, MeshBasicMaterial> {
  /** Where the middle of the boat was, the newest first: x, z, how fast it went from 0 to 1, and how far it had come. */
  private readonly way: [x: number, z: number, fast: number, gone: number][] = [];

  constructor() {
    const shape = new BufferGeometry();
    const corners = (PLACES + 1) * ACROSS * (BANDS.length + BOW.length);
    for (const [name, size] of [
      ['position', 3],
      ['uv', 2],
      ['color', 4],
    ] as const) {
      const numbers = new Float32BufferAttribute(new Float32Array(corners * size), size);
      shape.setAttribute(name, numbers.setUsage(DynamicDrawUsage));
    }
    const index: number[] = [];
    for (let band = 0; band < BANDS.length + BOW.length; band++)
      for (let i = 0; i < PLACES; i++)
        for (let j = 0; j + 1 < ACROSS; j++) {
          const a = (band * (PLACES + 1) + i) * ACROSS + j;
          index.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
        }
    shape.setIndex(index);
    super(
      shape,
      new MeshBasicMaterial({
        map: foam(),
        color: new Color(0.86, 0.91, 0.94),
        vertexColors: true,
        // It is painted on the sea right after that, before anything else. Far away the drawn water is flatter than the real one, so by depth
        // alone parts of this would be under it.
        blending: CustomBlending,
        depthWrite: false,
        depthTest: false,
        side: 2,
      }),
    );
    this.renderOrder = -4;
    this.frustumCulled = false;
  }

  restart(): void {
    this.way.length = 0;
  }
  /** Call this after each step of the physics. */
  leave(x: number, z: number, fast: number): void {
    const last = this.way[0];
    const step = last ? Math.hypot(x - last[0], z - last[1]) : 1;
    if (step < APART) return;
    this.way.unshift([x, z, fast, (last?.[3] ?? 0) + (last ? step : 0)]);
    if (this.way.length > PLACES) this.way.pop();
  }

  /** The boat is at `x`, `z`, with its bow turned to `heading`, and is `long` from its middle to an end. `up` says how high the water stands. */
  draw(x: number, z: number, heading: number, fast: number, long: number, up: (x: number, z: number) => number): void {
    const { way, geometry } = this;
    const [at, uv, color] = ['position', 'uv', 'color'].map((name) => geometry.getAttribute(name)) as [
      Float32BufferAttribute,
      Float32BufferAttribute,
      Float32BufferAttribute,
    ];
    const first = way[0];
    const come = first ? first[3] + Math.hypot(x - first[0], z - first[1]) : 0;
    const place = (i: number) =>
      i === 0 ? ([x, z, fast, come] as const) : (way[Math.min(i, way.length) - 1] ?? [x, z, 0, come]);
    let [dx, dz] = [0, 1];
    for (let i = 0; i <= PLACES; i++) {
      const [px, pz, speed, gone] = place(i);
      const [ax, az] = place(Math.max(0, i - 1));
      const [bx, bz] = place(Math.min(PLACES, i + 1));
      const step = Math.hypot(ax - bx, az - bz);
      if (step > 1e-6) [dx, dz] = [(ax - bx) / step, (az - bz) / step];
      // One height for the whole row. It takes a sum over all waves, and nobody sees the difference.
      const level = up(px, pz) + 0.0035;
      const behind = come - gone;
      const old = i > way.length ? 1 : Math.min(1, behind / (PLACES * APART * 0.96));
      for (const [band, side] of BANDS.entries())
        for (let j = 0; j < ACROSS; j++) {
          const across = (2 * j) / (ACROSS - 1) - 1;
          const n = (band * (PLACES + 1) + i) * ACROSS + j;
          // The middle band starts at the stern, and the waves to the side at the bow.
          const wide = side ? 0.014 + 0.05 * old : 0.036 + 0.06 * old;
          const off = side * (behind + long) * SPREAD * 0.92 + across * wide;
          const [qx, qz] = [px - dz * off, pz + dx * off];
          at.setXYZ(n, qx, level, qz);
          uv.setXY(n, 0.5 + across * (side ? 0.12 : 0.22) + side * 0.3, gone * (side ? 5 : 3));
          const begins = side ? Math.min(1, behind / 0.05) : Math.min(1, Math.max(0, (behind - 0.8 * long) / 0.05));
          const fades = side ? 0.75 * (1 - old) ** 2 : (1 - old) ** 1.2;
          color.setXYZW(n, 1, 1, 1, Math.abs(across) === 1 ? 0 : begins * fades * speed);
        }
    }
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const high = up(x, z);
    for (const [n, side] of BOW.entries())
      for (let i = 0; i <= PLACES; i++) {
        const t = (0.7 * i) / PLACES;
        const [ahead, beside] = [long * (0.93 - 2 * t), long * half(t) * 0.82];
        for (let j = 0; j < ACROSS; j++) {
          const k = ((BANDS.length + n) * (PLACES + 1) + i) * ACROSS + j;
          const off = side * (beside + (long * (0.05 + 0.26 * t) * j) / (ACROSS - 1));
          at.setXYZ(k, x + ahead * sin + off * cos, high, z - ahead * cos + off * sin);
          uv.setXY(k, j * 0.09 + n * 0.5, come * 2 + t * 1.6);
          color.setXYZW(k, 1, 1, 1, j === ACROSS - 1 ? 0 : 1.6 * fast ** 1.5 * (1 - t / 0.7) * Math.min(1, t * 14));
        }
      }
    for (const list of [at, uv, color]) list.needsUpdate = true;
  }
}
