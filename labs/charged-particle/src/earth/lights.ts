import { type CurtainSize, curtainMaterial, token } from '@nablara/scene';
import {
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type ShaderMaterial,
  type Vector3,
} from 'three';

/**
 * How big each piece of curtain is. The height is in Earth radii: 0.15 is about 950 km. The real lights reach from about 100
 * to 500 km above the ground, so a true curtain would be less than half as tall, and hard to see at this size.
 */
const SIZE: CurtainSize = { reach: 0.42, height: 0.15, glow: 0.1 };
/** Pieces along a curtain and along the glow under it: enough for the smallest folds to look round. */
const PIECES = { curtain: 32, glow: 12 };

/**
 * The northern and southern lights. Every piece of curtain hangs where one computed particle landed. The folds and the rays
 * in it are drawn, not computed.
 */
export class Lights extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  private landings = 0;
  private readonly capacity: number;

  /** `life` is how many seconds each piece lasts. Without it they stay. When there are too many, the oldest goes. */
  constructor(capacity: number, life = 0) {
    const geometry = curtain();
    for (const [name, size] of [
      ['at', 3],
      ['birth', 1],
      ['own', 1],
    ] as const)
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(DynamicDrawUsage),
      );
    geometry.instanceCount = 0;
    super(geometry, curtainMaterial(token('--phys-glow'), token('--phys-glow-high'), SIZE, life));
    this.frustumCulled = false;
    this.renderOrder = 1;
    this.capacity = capacity;
  }

  empty(): void {
    this.landings = 0;
    this.geometry.instanceCount = 0;
  }

  set now(seconds: number) {
    if (this.material.uniforms.now) this.material.uniforms.now.value = seconds;
  }

  /** A particle came down here. The learner's `own` stands alone at first, so it is brighter. */
  addLanding(at: Vector3, birth: number, own = false): void {
    const slot = this.landings++ % this.capacity;
    const { at: places, birth: births, own: owns } = this.geometry.attributes;
    places?.setXYZ(slot, ...at.toArray());
    births?.setX(slot, birth);
    owns?.setX(slot, own ? 1 : 0);
    for (const attribute of [places, births, owns]) if (attribute) attribute.needsUpdate = true;
    this.geometry.instanceCount = Math.min(this.landings, this.capacity);
  }
}

/** A strip that stands up, and one that lies under it for the glow. curtainMaterial() gives both their place and shape. */
function curtain(): InstancedBufferGeometry {
  const corners: number[] = [];
  const index: number[] = [];
  for (const [lying, pieces] of [PIECES.curtain, PIECES.glow].entries())
    for (let i = 0; i <= pieces; i++) {
      const first = corners.length / 3;
      const x = (2 * i) / pieces - 1;
      corners.push(x, 0, lying, x, 1, lying);
      if (i < pieces) index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.setIndex(index);
  return geometry;
}
