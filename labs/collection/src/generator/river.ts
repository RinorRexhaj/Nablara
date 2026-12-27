import { billows, relief, scatter } from '@nablara/scene/pieces';
import {
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshPhongMaterial,
  RepeatWrapping,
  Vector2,
  type Vector3,
} from 'three';

/** A place in the river, downstream one after the other: `y` is the level of the water. */
export interface Place {
  at: Vector3;
  /** Half its width, m. */
  wide: number;
}

/** Points from one bank to the other: how far across they are, and how deep it looks there. */
const ACROSS = [-1, -0.7, 0, 0.7, 1];
const [DEEP, SHALLOW, FOAM] = ['#3c6f80', '#7f9f8c', '#d5e4e4'].map((hex) => new Color(hex)) as [Color, Color, Color];
/** The pictures start again after so many seconds on the water, and after so many metres across. */
const AGAIN = 14;
const LANE = 11;
/** The speed where the river is 4 m wide to each side, m/s. */
const SPEED = 1.3;

/** Water that runs fast where the river is narrow and slowly where it is wide. Its waves are drawn, not computed. */
export class River extends Mesh<BufferGeometry, MeshPhongMaterial> {
  constructor(places: readonly Place[]) {
    const [at, paint, uv, faces]: [number[], number[], number[], number[]] = [[], [], [], []];
    let seconds = 0;
    const n = ACROSS.length;
    for (const [i, { at: p, wide }] of places.entries()) {
      const near = (many: number) => places[Math.min(places.length - 1, Math.max(0, i + many))] as Place;
      const [before, next] = [near(-1), near(1)];
      const way = next.at.clone().sub(before.at).setY(0).normalize();
      // How steep it is around here, so that quick water turns into still water bit by bit.
      const [above, below] = [near(-7).at, near(7).at];
      const fall = (above.y - below.y) / Math.max(1, above.distanceTo(below));
      // As much water passes every place in a second. So the pictures lie along it by the time that it needs.
      if (i) seconds += p.distanceTo(before.at) / (SPEED * Math.max(0.55, 4 / Math.max(2, wide)));
      for (const [k, share] of ACROSS.entries()) {
        const side = share * wide;
        at.push(p.x - way.z * side, p.y, p.z + way.x * side);
        // Shallow and paler at the banks, and white where it falls steeply.
        const color = DEEP.clone().lerp(SHALLOW, Math.abs(share) ** 3 * 0.8);
        color.lerp(FOAM, Math.min(0.25, fall * 1.6) * (0.7 + 0.5 * scatter(i * 7 + k, 31)));
        paint.push(color.r, color.g, color.b);
        uv.push(side / LANE, seconds / AGAIN);
        if (i && k) {
          const c = i * n + k;
          faces.push(c - n - 1, c - n, c, c - n - 1, c, c - 1);
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    geometry.setAttribute(
      'normal',
      new Float32BufferAttribute(
        at.map((_, k) => (k % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    geometry.setAttribute('color', new Float32BufferAttribute(paint, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geometry.setIndex(faces);
    const waves = relief(256);
    waves.repeat.set(1.7, 2.3);
    super(
      geometry,
      new MeshPhongMaterial({
        vertexColors: true,
        map: streaks(),
        normalMap: waves,
        normalScale: new Vector2(0.7, 0.7),
        color: new Color().setScalar(1.75), // the picture is dark, so that its threads can be bright
        specular: 0x4a5a62,
        shininess: 70,
      }),
    );
    this.material.addEventListener('dispose', () => {
      this.material.map?.dispose();
      waves.dispose();
    });
  }

  /** Where the water is after so many seconds. The waves run a little slower than what floats on it, or it looks like a belt. */
  flow(time: number): void {
    const { map, normalMap } = this.material;
    if (map) map.offset.y = -(time / AGAIN) % 1;
    if (normalMap) normalMap.offset.set(0.13 * Math.sin(time / 9), -((time * 0.72 * 2.3) / AGAIN) % 1);
  }
}

/** Threads of light that the current draws out along the water. They go on at all edges. */
function streaks(size = 256): DataTexture {
  // The creases between billows are thin winding lines, which is what the edges of a current look like.
  const net = billows(size, [[6, 1]]);
  const small = billows(size, [[14, 1]]);
  const pixels = new Uint8Array(size * size * 4);
  const last = size - 1;
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const thread = (1 - (net[j * size + ((i * 2) & last)] as number)) ** 7;
      const thin = (1 - (small[j * size + ((i * 2) & last)] as number)) ** 9;
      const light = 0.5 + 0.34 * thread + 0.22 * thin;
      pixels.fill(Math.min(255, 255 * light), k, k + 3);
      pixels[k + 3] = 255;
    }
  const picture = new DataTexture(pixels, size, size);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 4;
  picture.needsUpdate = true;
  return picture;
}
