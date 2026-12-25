import {
  type Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type ShaderMaterial,
  type Vector3,
} from 'three';
import { ribbonMaterial } from './materials.ts';

/** Numbers per segment: both ends. */
const SIZE = 6;

/** A path that grows. When it is full, the oldest part goes. Slot 0 is the live end, which moves every frame. */
export class Ribbon extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  /** Segments added since the path was last emptied. */
  pieces = 0;
  private readonly capacity: number;
  private readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;

  constructor(capacity: number, color: Color, width: number) {
    const data = new Float32Array((capacity + 1) * SIZE);
    const buffer = new InstancedInterleavedBuffer(data, SIZE);
    buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('a', new InterleavedBufferAttribute(buffer, 3, 0));
    geometry.setAttribute('b', new InterleavedBufferAttribute(buffer, 3, 3));
    geometry.instanceCount = 0;
    super(geometry, ribbonMaterial(color, width));
    this.material.side = DoubleSide;
    this.frustumCulled = false;
    this.capacity = capacity;
    this.data = data;
    this.buffer = buffer;
  }

  addPiece(from: Vector3, to: Vector3): void {
    this.write(1 + (this.pieces % this.capacity), from, to);
    this.pieces++;
    this.geometry.instanceCount = 1 + Math.min(this.pieces, this.capacity);
  }

  /** Joins the last fixed point to where the thing is drawn right now, which is usually between two steps. */
  setLiveEnd(from: Vector3, to: Vector3): void {
    this.write(0, from, to);
    this.geometry.instanceCount = Math.max(this.geometry.instanceCount, 1);
  }

  empty(): void {
    this.pieces = 0;
    this.geometry.instanceCount = 0;
  }

  /** Takes over another path of the same capacity. */
  copyPath(other: Ribbon): void {
    this.data.set(other.data);
    this.pieces = other.pieces;
    this.geometry.instanceCount = other.geometry.instanceCount;
    this.buffer.clearUpdateRanges();
    this.buffer.needsUpdate = true;
  }

  resize(width: number, height: number): void {
    this.material.uniforms.halfScreen?.value.set(width / 2, height / 2);
  }

  setColor(color: Color): void {
    this.material.uniforms.color?.value.copy(color);
  }

  private write(slot: number, from: Vector3, to: Vector3): void {
    from.toArray(this.data, slot * SIZE);
    to.toArray(this.data, slot * SIZE + 3);
    this.buffer.addUpdateRange(slot * SIZE, SIZE);
    this.buffer.needsUpdate = true;
  }
}
