import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { Netting } from './netting.ts';

/** From one side of a mesh to the other, m. */
const MESH = 0.12;
/** The picture repeats after one mesh across and two rows of them down. */
const TILE = [MESH, MESH * Math.sqrt(3)] as const;
/** Seen along itself, the net is at most so many times as dense as seen from the front. */
const DENSEST = 3.2;
/** From so far away, m, single strings can't be seen any more. The veil that is left is drawn this much denser. */
const [FAR, VEIL] = [16, 1.5];

/** The net of the goal, in metres. Netting works out where it hangs, and a picture of strings lies on it. */
export class Net extends Mesh<BufferGeometry, MeshLambertMaterial> {
  private readonly netting: Netting;
  private drawn = false;
  /** Where the viewer was when the net was last drawn. */
  private readonly seen = new Vector3();

  constructor() {
    const uv: number[] = [];
    const index: number[] = [];
    let count = 0;
    const netting = new Netting();
    for (const { across, down, size } of netting.sides) {
      const row = across + 1;
      for (let j = 0; j <= down; j++)
        for (let k = 0; k <= across; k++) {
          uv.push(((k / across) * size[0]) / TILE[0], ((j / down) * size[1]) / TILE[1]);
          if (j === down || k === across) continue;
          const i = count + j * row + k;
          index.push(i, i + 1, i + row, i + 1, i + row + 1, i + row);
        }
      count += row * (down + 1);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage));
    // White everywhere. Only how dense it is changes.
    const shade = new Float32Array(count * 4).fill(1);
    geometry.setAttribute('color', new BufferAttribute(shade, 4).setUsage(DynamicDrawUsage));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(index);
    const map = strings();
    // A round string shows a lit side however the net hangs. So most of its light doesn't depend on that, and the rest shows the folds.
    const material = new MeshLambertMaterial({
      color: 0x8c8c8c,
      emissive: 0xc4c4c4,
      map,
      // Several layers of it cover the picture in the close-up, and white needs no film.
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexColors: true,
    });
    material.addEventListener('dispose', () => map.dispose());
    super(geometry, material);
    this.netting = netting;
    this.frustumCulled = false;
    this.show(this.seen);
  }

  calm(): void {
    this.netting.calm();
    this.drawn = false;
  }

  /** Moves on by one STEP of the netting. */
  step(ball: readonly number[], radius: number, inside: boolean): void {
    const before = this.netting.swings;
    this.netting.step(ball, radius, inside);
    if (before || this.netting.swings) this.drawn = false;
  }

  /** Puts every point where the net is now, as seen from `eye`, in the net's own metres. */
  show(eye: Vector3): void {
    if (this.drawn && eye.distanceToSquared(this.seen) < 1e-6) return;
    const at = this.geometry.getAttribute('position') as BufferAttribute;
    if (!this.drawn) {
      this.netting.place(at.array as Float32Array);
      at.needsUpdate = true;
      this.geometry.computeVertexNormals(); // so that folds and dents catch the sun
    }
    this.drawn = true;
    this.seen.copy(eye);
    // Seen at a slant, strings lie closer together, and the net looks denser. That is how one sees a dent from straight ahead.
    const normal = this.geometry.getAttribute('normal') as BufferAttribute;
    const shade = this.geometry.getAttribute('color') as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [eye.x - at.getX(i), eye.y - at.getY(i), eye.z - at.getZ(i)];
      const far = Math.hypot(x, y, z);
      const facing = Math.abs(x * normal.getX(i) + y * normal.getY(i) + z * normal.getZ(i)) / far;
      shade.setW(i, (1 + (VEIL - 1) * Math.min(1, far / FAR)) / Math.max(facing, 1 / DENSEST));
    }
    shade.needsUpdate = true;
  }
}

/** Six-sided meshes of white string. From far away they melt into a thin veil, as those of a real net do. */
function strings(): CanvasTexture {
  const wide = 128;
  const high = Math.round(wide * Math.sqrt(3));
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.strokeStyle = '#fff';
    pen.lineWidth = 13;
    pen.lineJoin = 'round';
    const side = wide / Math.sqrt(3);
    // Around the middle of each mesh, and over the edges of the picture, so that it repeats.
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [0.5, 0.5],
      [0, 1],
      [1, 1],
    ] as const) {
      pen.beginPath();
      for (let k = 0; k < 6; k++) {
        const turn = ((k + 0.5) * Math.PI) / 3;
        pen.lineTo(x * wide + side * Math.cos(turn), y * high + side * Math.sin(turn));
      }
      pen.closePath();
      pen.stroke();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 2;
  return map;
}
