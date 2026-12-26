import type { Kit } from '@nablara/lab/kit';
import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
} from 'three';

/** A long piece of water, cut open toward you: its surface, its face, and a line where they meet. */
export class CutWater {
  private readonly top: BufferAttribute;
  private readonly face: BufferAttribute;
  private readonly edge;
  private readonly points: number[];
  private readonly back: number;
  private readonly front: number;
  private last: readonly [number, number] = [0, 0];

  constructor(kit: Kit, columns: number, back: number, front: number) {
    this.back = back;
    this.front = front;
    this.points = new Array(columns * 3).fill(0);
    const bench = kit.ground === 'bench';
    const sheet = (color: Color, opacity: number, order: number) => {
      const at = new BufferAttribute(new Float32Array(columns * 6), 3).setUsage(DynamicDrawUsage);
      const faces = Array.from({ length: columns - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => k + i * 2)).flat();
      const shape = new BufferGeometry().setAttribute('position', at).setIndex(faces);
      const mesh = new Mesh(
        shape,
        new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false }),
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      kit.add(mesh);
      return at;
    };
    this.top = sheet(kit.color('field'), bench ? 0.5 : 0.8, 1);
    this.face = sheet(kit.color('field').multiplyScalar(bench ? 1 : 0.55), bench ? 0.34 : 0.6, 2);
    this.edge = kit.curve(columns - 1, 'field', 3);
  }
  /** The water in one column stands from `bottom` up to `top`. */
  put(i: number, x: number, top: number, bottom: number): void {
    this.last = [x, top];
    this.set(i, x, top, bottom);
  }
  /** Nothing is in this column. The water ends at the last one that has some. */
  skip(i: number): void {
    const [x, top] = this.last;
    this.set(i, x, top, top);
  }
  private set(i: number, x: number, top: number, bottom: number): void {
    const { back, front, points } = this;
    this.top.setXYZ(i * 2, x, top, back).setXYZ(i * 2 + 1, x, top, front);
    this.face.setXYZ(i * 2, x, top, front).setXYZ(i * 2 + 1, x, Math.min(top, bottom), front);
    points[i * 3] = x;
    points[i * 3 + 1] = top;
    points[i * 3 + 2] = front;
  }
  show(): void {
    this.top.needsUpdate = this.face.needsUpdate = true;
    this.edge.through(this.points);
  }
}
