import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  RedFormat,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';

/** Earth's ball, and the shell of lights around it. Both are cut into the same pieces, so that they never cross. */
export const PIECES = [96, 64] as const;
const DEGREE = Math.PI / 180;
/**
 * How far below the horizon the sun is when the first lights show, and when all do. The first number is larger than any piece
 * of the ball. So a piece with a light in it lies in the dark with all of its corners, and by day there is never one.
 */
export const DUSK = 5;
const DARK = 12;
/** The sun has to move this far over Earth before the lights are worked out again. */
const STILL = Math.cos(0.4 * DEGREE);

/** How much of the city lights shows, from 0 to 1. `sun` is the sine of the sun's height above the horizon. */
export function dark(sun: number): number {
  const share = (-Math.asin(Math.max(-1, Math.min(1, sun))) / DEGREE - DUSK) / (DARK - DUSK);
  const t = Math.max(0, Math.min(1, share));
  return t * t * (3 - 2 * t);
}

/** The size of the picture of the lights, in dots. Read smaller, it would lose single towns. */
const [WIDE, HIGH] = [2048, 1024];

export interface Cities {
  /** How bright each light is, in one byte. A coloured picture would take four times the memory. */
  map: DataTexture;
  /** Which pieces of the ball have a city in them, row after row from the north. Most of Earth is open sea. */
  lit: Uint8Array;
}

/** What the shell of lights needs, from their grey picture. */
export function citiesFrom(lights: CanvasImageSource): Cities | null {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return null;
  pen.drawImage(lights, 0, 0, WIDE, HIGH);
  const { data } = pen.getImageData(0, 0, WIDE, HIGH);
  const step = Array.from({ length: 256 }, (_, i) => {
    const grey = i / 255;
    return Math.round(255 * new Color().setRGB(grey, grey, grey, SRGBColorSpace).r);
  });
  const bright = new Uint8Array(WIDE * HIGH);
  for (let y = 0; y < HIGH; y++) {
    const row = (HIGH - 1 - y) * WIDE; // the graphics chip counts the rows from the south
    for (let x = 0; x < WIDE; x++) bright[row + x] = step[data[4 * (y * WIDE + x)] ?? 0] ?? 0;
  }
  const map = new DataTexture(bright, WIDE, HIGH, RedFormat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return { map, lit: litPieces(data, WIDE, HIGH) };
}

/** The same from the dots themselves, four numbers each. A light at the edge of a piece shines into the next one too. */
export function litPieces(data: ArrayLike<number>, wide: number, high: number): Uint8Array {
  const [across, down] = PIECES;
  const found = new Uint8Array(across * down);
  for (let i = 0; i < wide * high; i++) {
    if ((data[4 * i] ?? 0) <= 4) continue;
    const [x, y] = [i % wide, Math.floor(i / wide)];
    for (const dy of [-1, 1])
      for (const dx of [-1, 1]) {
        const row = Math.floor((Math.min(high - 1, Math.max(0, y + dy)) / high) * down);
        found[row * across + Math.floor((((x + dx + wide) % wide) / wide) * across)] = 1;
      }
  }
  return found;
}

/** The lights of cities, only where it is night. They follow by themselves when Earth turns under its sun. */
export class CityLights extends Mesh<SphereGeometry, MeshBasicMaterial> {
  private readonly toSun: Vector3;
  /** The corners of all pieces that can have a light, three for each. */
  private readonly pieces: number[];
  private readonly now = new Vector3();
  private readonly drawn = new Vector3();

  /** `sun` is the way to the sun in the scene, however Earth is turned. Pieces without a light are left out. */
  constructor({ map, lit }: Cities, sun: Vector3) {
    super(
      new SphereGeometry(1.0012, ...PIECES),
      new MeshBasicMaterial({
        // The place for soft shade is the only one that reads a single byte. Here it says how much light there is.
        aoMap: map,
        // Warm white: orange is for pushes, yellow for energy.
        color: 0xfff0d8,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.material.addEventListener('dispose', () => map.dispose());
    this.toSun = sun.clone().normalize();
    const { geometry } = this;
    const uv = geometry.getAttribute('uv');
    const all = Array.from((geometry.index as BufferAttribute).array);
    const [across, down] = PIECES;
    this.pieces = all.filter((_, i) => {
      const corners = all.slice(i - (i % 3), i - (i % 3) + 3);
      const [east, north] = [0, 1].map((k) => corners.reduce((sum, corner) => sum + uv.getComponent(corner, k), 0) / 3);
      const cell = Math.floor((1 - (north ?? 0)) * down) * across + Math.floor((east ?? 0) * across);
      return lit[cell];
    });
    geometry.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3),
    );
  }

  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    // Back from the scene to Earth's own directions. Earth is only turned, moved and scaled evenly.
    const { now, drawn } = this;
    now.copy(this.toSun).transformDirection(this.matrixWorld.clone().invert());
    if (now.dot(drawn) < STILL) this.follow(drawn.copy(now));
  }

  private follow(sun: Vector3): void {
    const { geometry, pieces } = this;
    const lean = geometry.getAttribute('normal');
    const paint = geometry.getAttribute('color') as BufferAttribute;
    for (let i = 0; i < lean.count; i++) {
      const light = dark(lean.getX(i) * sun.x + lean.getY(i) * sun.y + lean.getZ(i) * sun.z);
      paint.setXYZ(i, light, light, light);
    }
    paint.needsUpdate = true;
    // Only the pieces in the dark are drawn.
    const index = geometry.index as BufferAttribute;
    let count = 0;
    for (let i = 0; i < pieces.length; i += 3) {
      const corners = [pieces[i], pieces[i + 1], pieces[i + 2]] as [number, number, number];
      if (corners.every((corner) => paint.getX(corner) === 0)) continue;
      index.setXYZ(count, ...corners);
      count += 3;
    }
    index.needsUpdate = true;
    geometry.setDrawRange(0, count);
  }
}
