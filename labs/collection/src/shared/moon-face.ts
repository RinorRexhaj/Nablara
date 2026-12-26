import type { Kit } from '@nablara/lab/kit';
import { BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial } from 'three';

const ROWS = 40;
/** The Moon as someone on Earth sees it: a flat round face, with its lit part to the right until you turn it. */
export class MoonFace extends Group {
  private readonly at: BufferAttribute;
  private readonly radius: number;

  constructor(kit: Kit, radius: number) {
    super();
    this.radius = radius;
    const geometry = new BufferGeometry();
    this.at = new BufferAttribute(new Float32Array((ROWS + 1) * 6), 3);
    geometry.setAttribute('position', this.at);
    geometry.setIndex(Array.from({ length: ROWS }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => k + i * 2)).flat());
    const dark = new MeshBasicMaterial({ color: 0x2c3642 });
    const light = new Mesh(geometry, new MeshBasicMaterial({ color: 0xf6f7f2, side: DoubleSide }));
    light.position.z = 0.004;
    light.frustumCulled = false;
    this.add(new Mesh(new CircleGeometry(radius * 0.995, 56), dark), light);
    kit.add(this);
  }

  /** `angle` is the one between Moon and Sun: 0 is new, a half turn is full, and beyond that the left side is lit. */
  show(angle: number): void {
    const [wax, side] = [Math.cos(angle), Math.sin(angle) >= 0 ? 1 : -1];
    for (let i = 0; i <= ROWS; i++) {
      const up = Math.PI * (i / ROWS - 0.5);
      const [out, y] = [this.radius * Math.cos(up), this.radius * Math.sin(up)];
      // From the edge of the face to the line between day and night on the Moon.
      this.at.setXYZ(i * 2, side * out, y, 0).setXYZ(i * 2 + 1, side * wax * out, y, 0);
    }
    this.at.needsUpdate = true;
  }
}
