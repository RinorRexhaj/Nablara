import { curtainMaterial, token } from '@nablara/scene';
import {
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type ShaderMaterial,
  type Vector3,
} from 'three';
import { lineDirection } from './lines.ts';

/** How wide and high each sheet of light is, in Earth radii. Far taller than the real lights, so that they can be seen. */
const WIDTH = 0.54;
const HEIGHT = 0.34;

/** The northern and southern lights. Every sheet marks one computed landing: none is painted in by hand. */
export class Lights extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  private landings = 0;
  private readonly capacity: number;

  /** `life` is how many seconds each sheet lasts. When there are too many, the oldest goes. */
  constructor(capacity: number, life: number) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, size] of [
      ['at', 3],
      ['along', 3],
      ['birth', 1],
    ] as const)
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(DynamicDrawUsage),
      );
    geometry.instanceCount = 0;
    super(geometry, curtainMaterial(token('--phys-glow'), token('--phys-glow-high'), WIDTH, HEIGHT, life));
    this.frustumCulled = false;
    this.renderOrder = 1;
    this.capacity = capacity;
  }

  set now(seconds: number) {
    if (this.material.uniforms.now) this.material.uniforms.now.value = seconds;
  }

  /** A particle came down here. The light leans along the magnet's line that it followed. */
  addLanding(at: Vector3, birth: number): void {
    const slot = this.landings++ % this.capacity;
    const along = lineDirection(at).multiplyScalar(-Math.sign(at.y)); // up, on both sides
    const { at: places, along: leans, birth: births } = this.geometry.attributes;
    places?.setXYZ(slot, ...at.toArray());
    leans?.setXYZ(slot, ...along.toArray());
    births?.setX(slot, birth);
    for (const attribute of [places, leans, births]) if (attribute) attribute.needsUpdate = true;
    this.geometry.instanceCount = Math.min(this.landings, this.capacity);
  }
}
