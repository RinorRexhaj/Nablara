import {
  AdditiveBlending,
  BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type Texture,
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

/** Which pieces of the ball have a city in them, row after row from the north. Most of Earth is open sea. */
export function withCities(lights: CanvasImageSource): Uint8Array {
  const [across, down] = PIECES;
  const each = 5; // dots of the smaller picture for one piece
  const [width, height] = [across * each, down * each];
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return new Uint8Array(across * down).fill(1);
  pen.drawImage(lights, 0, 0, width, height);
  const { data } = pen.getImageData(0, 0, width, height);
  const found = new Uint8Array(across * down);
  for (let i = 0; i < width * height; i++)
    if ((data[4 * i] ?? 0) > 1) found[Math.floor(i / width / each) * across + Math.floor((i % width) / each)] = 1;
  return found;
}

/** The lights of cities, only where it is night. They follow by themselves when Earth turns under its sun. */
export class CityLights extends Mesh<SphereGeometry, MeshBasicMaterial> {
  private readonly toSun: Vector3;
  /** The corners of all pieces that can have a light, three for each. */
  private readonly pieces: number[];
  private readonly now = new Vector3();
  private readonly drawn = new Vector3();

  /** `sun` is the way to the sun in the scene, however Earth is turned. `cities` leaves out the pieces without a light. */
  constructor(map: Texture, sun: Vector3, cities?: Uint8Array) {
    super(
      new SphereGeometry(1.0012, ...PIECES),
      new MeshBasicMaterial({
        map,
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
      return !cities || cities[cell];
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
