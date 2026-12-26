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
} from 'three';
import { Netting } from './netting.ts';

/** From one side of a mesh to the other, m. */
const MESH = 0.12;
/** The picture repeats after one mesh across and two rows of them down. */
const TILE = [MESH, MESH * Math.sqrt(3)] as const;

/** The net of the goal, in metres. Netting works out where it hangs, and a picture of strings lies on it. */
export class Net extends Mesh<BufferGeometry, MeshLambertMaterial> {
  private readonly netting: Netting;
  private drawn = false;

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
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(index);
    const map = strings();
    const material = new MeshLambertMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide });
    material.addEventListener('dispose', () => map.dispose());
    super(geometry, material);
    this.netting = netting;
    this.frustumCulled = false;
    this.show();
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

  /** Puts every point where the net is now. */
  show(): void {
    if (this.drawn) return;
    this.drawn = true;
    const at = this.geometry.getAttribute('position') as BufferAttribute;
    let start = 0;
    for (const { flat, hangs, moved, axis, out } of this.netting.sides) {
      const array = at.array as Float32Array;
      array.set(flat, start);
      for (let i = 0; i < hangs.length; i++) {
        const c = start + 3 * i + axis;
        array[c] = (array[c] as number) + out * ((hangs[i] as number) + (moved[i] as number));
      }
      start += flat.length;
    }
    at.needsUpdate = true;
    this.geometry.computeVertexNormals(); // so that folds and dents catch the sun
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
