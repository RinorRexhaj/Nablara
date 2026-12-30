import {
  AdditiveBlending,
  BufferAttribute,
  type Camera,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshMatcapMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
} from 'three';
import { GROUND, moonlight, STEEPEST } from './light.ts';
import { moonPicture } from './pictures.ts';

export { faceEarth, moonlight, onMoon } from './light.ts';

/** The light on the Moon is worked out for so many directions of its ground across and up. */
const FINE = 64;
/** The roots of light from 0 to 1, as a picture holds them. */
const ROOTS = Uint8Array.from({ length: 1025 }, (_, i) =>
  Math.round(255 * new Color(i / 1024, 0, 0).convertLinearToSRGB().r),
);
const root = (light: number) => ROOTS[Math.round(1024 * Math.min(1, Math.max(0, light)))] as number;

export interface MoonLooks {
  /**
   * `real` as it looks from Earth. `drawn` is the same Moon in pale colours, for "The idea". `sky` is the real one far away behind air: it
   * only adds its light to the sky, so by day its dark part is as blue as the sky around it.
   */
  look?: 'real' | 'drawn' | 'sky';
  /** How many times too steep the ground is drawn, so that the craters show in a small picture. */
  steep?: number;
  /** Corners round the ball. */
  detail?: number;
  /** The colour of the drawn Moon's dark part. */
  night?: Color;
}

/**
 * The real Moon. Its middle faces +x, and its north pole is up: `faceEarth` turns it. Tell it with `shine` where the Sun is, whenever the
 * Moon, the Sun or the camera has moved. No lamp of the scene shines on it.
 */
export class Moon extends Mesh<SphereGeometry, MeshMatcapMaterial> {
  /** What its colour is multiplied with, so that the full moon is as bright as a screen can show it well. */
  readonly bright: number;
  private readonly lit: DataTexture;
  private readonly night: Color;
  private readonly drawn: boolean;
  private last = '';
  private front = false;

  constructor(radius: number, { look = 'real', steep = 2.4, detail = 64, night = new Color(0) }: MoonLooks = {}) {
    const [drawn, sky] = [look === 'drawn', look === 'sky'];
    const lit = new DataTexture(new Uint8Array(FINE * FINE * 4).fill(255), FINE, FINE);
    lit.colorSpace = SRGBColorSpace;
    lit.minFilter = lit.magFilter = LinearFilter;
    const [map, relief] = [ground(drawn), slopes()];
    const material = new MeshMatcapMaterial({
      matcap: lit,
      ...(map && { map }),
      ...(relief && { normalMap: relief, normalScale: new Vector2(STEEPEST * steep, STEEPEST * steep) }),
      toneMapped: false,
      ...(sky && { blending: AdditiveBlending, depthTest: false, depthWrite: false }),
    });
    super(tangents(new SphereGeometry(radius, detail, Math.round(detail * 0.66))), material);
    material.addEventListener('dispose', () => {
      for (const one of [lit, map, relief]) one?.dispose();
    });
    this.bright = drawn ? 1 : map ? 0.42 / GROUND : 0.42;
    material.color.setScalar(this.bright);
    this.lit = lit;
    this.night = night;
    this.drawn = drawn;
  }

  /** `sun` leads toward the Sun, in the scene. `camera` has to be where it will be in the next picture. */
  shine(sun: Vector3, camera: Camera): void {
    this.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    // The picture of the light counts from the eye: to the right, up, and toward it.
    toEye.setFromMatrixPosition(this.matrixWorld).applyMatrix4(camera.matrixWorldInverse).negate().normalize();
    right.set(toEye.z, 0, -toEye.x).normalize();
    above.crossVectors(toEye, right);
    way.copy(sun).transformDirection(camera.matrixWorldInverse);
    const [x, y, z] = [way.dot(right), way.dot(above), way.dot(toEye)];
    const now = `${x.toFixed(3)} ${y.toFixed(3)}`;
    if (now === this.last && z > 0 === this.front) return;
    [this.last, this.front] = [now, z > 0];
    const pixels = this.lit.image.data as Uint8Array;
    const { r, g, b } = this.night;
    for (let j = 0, k = 0; j < FINE; j++)
      for (let i = 0; i < FINE; i++, k += 4) {
        let [u, v] = [((i + 0.5) / FINE - 0.5) / 0.495, ((j + 0.5) / FINE - 0.5) / 0.495];
        const far = Math.hypot(u, v);
        if (far > 1) [u, v] = [u / far, v / far];
        const eye = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        const light = moonlight(u * x + v * y + eye * z, eye, z);
        // A drawing says no more than lit or not, with a soft step between them.
        const share = this.drawn ? Math.min(1, 1.5 * light) ** 0.6 : light;
        pixels[k] = root(r + (1 - r) * share);
        pixels[k + 1] = root(g + (1 - g) * share);
        pixels[k + 2] = root(b + (1 - b) * share);
      }
    this.lit.needsUpdate = true;
  }
}
const [toEye, right, above, way] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** Which way is east on every place of the ball. Worked out from the picture alone, the relief would be steeper one way than the other. */
function tangents(ball: SphereGeometry): SphereGeometry {
  const normal = ball.attributes.normal as BufferAttribute;
  const uv = ball.attributes.uv as BufferAttribute;
  const east = new Float32Array(normal.count * 4);
  for (let i = 0; i < normal.count; i++) {
    const turn = 2 * Math.PI * uv.getX(i);
    east.set([Math.sin(turn), 0, Math.cos(turn), 1], i * 4);
  }
  ball.setAttribute('tangent', new BufferAttribute(east, 4));
  return ball;
}

/** The numbers in a picture, once, so that several Moons can use them. */
function read(image: HTMLImageElement, wide: number, high: number): Uint8ClampedArray | null {
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen?.drawImage(image, 0, 0, wide, high);
  return pen?.getImageData(0, 0, wide, high).data ?? null;
}

/** The colours of the ground. The drawn Moon has the same seas and craters, only paler, and is small enough for half the picture. */
function ground(drawn: boolean): Texture | null {
  const image = moonPicture('moon');
  if (!image) return null;
  const map = drawn ? pale(image) : new Texture(image);
  if (!map) return null;
  map.needsUpdate = true;
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.anisotropy = 2;
  return map;
}
function pale(image: HTMLImageElement): DataTexture | null {
  const [wide, high] = [1024, 512];
  const seen = read(image, wide, high);
  if (!seen) return null;
  const pixels = new Uint8Array(seen.length).fill(255);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      // The first row of a picture is its upper one, and that of a texture its lower one.
      const [from, to] = [((high - 1 - j) * wide + i) * 4, (j * wide + i) * 4];
      const light = ((seen[from] as number) + (seen[from + 1] as number) + (seen[from + 2] as number)) / 3;
      const share = Math.min(1, Math.max(0, (light - 55) / 125));
      for (const [n, [dark, bright]] of DRAWN.entries()) pixels[to + n] = dark + (bright - dark) * share;
    }
  return smooth(new DataTexture(pixels, wide, high));
}
/** The drawn Moon's seas and highlands, as red, green and blue. */
const DRAWN = [
  [168, 246],
  [178, 247],
  [188, 242],
] as const;

/** The slopes, as the shader reads them: how far a place leans away from the east and the north, against 1 upward. */
function slopes(): DataTexture | null {
  const image = moonPicture('relief');
  if (!image) return null;
  const [wide, high] = [image.naturalWidth, image.naturalHeight / 2];
  const seen = read(image, wide, 2 * high);
  if (!seen) return null;
  const pixels = new Uint8Array(wide * high * 4).fill(255);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      const [from, to] = [((high - 1 - j) * wide + i) * 4, (j * wide + i) * 4];
      pixels[to] = 255 - (seen[from] as number);
      pixels[to + 1] = 255 - (seen[from + high * wide * 4] as number);
    }
  const map = smooth(new DataTexture(pixels, wide, high));
  map.wrapS = RepeatWrapping;
  return map;
}
function smooth(map: DataTexture): DataTexture {
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
