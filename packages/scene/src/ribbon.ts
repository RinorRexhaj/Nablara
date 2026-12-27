import {
  type Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  type ShaderMaterial,
  type Vector3,
} from 'three';
import { type Fade, ribbonMaterial } from './materials.ts';

/** Numbers per segment: both ends, and when it was added. */
const SIZE = 7;

/** A path that grows. When it is full, the oldest part goes. Slot 0 is the live end, which moves every frame. */
export class Ribbon extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  /** Segments added since the path was last emptied. */
  pieces = 0;
  private readonly capacity: number;
  private readonly data: Float32Array;
  private readonly buffer: InstancedInterleavedBuffer;

  constructor(capacity: number, color: Color, width: number, fade: Fade | null = null) {
    const data = new Float32Array((capacity + 1) * SIZE);
    const buffer = new InstancedInterleavedBuffer(data, SIZE);
    buffer.setUsage(DynamicDrawUsage);
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('a', new InterleavedBufferAttribute(buffer, 3, 0));
    geometry.setAttribute('b', new InterleavedBufferAttribute(buffer, 3, 3));
    geometry.setAttribute('birth', new InterleavedBufferAttribute(buffer, 1, 6));
    geometry.instanceCount = 0;
    super(geometry, ribbonMaterial(color, width, fade));
    this.frustumCulled = false;
    this.capacity = capacity;
    this.data = data;
    this.buffer = buffer;
  }

  /** The same path again, for another scene. What is added to this one shows in both. */
  twin(color: Color, width: number, fade: Fade | null = null): Mesh<InstancedBufferGeometry, ShaderMaterial> {
    const material = ribbonMaterial(color, width, fade);
    const { halfScreen, now } = this.material.uniforms;
    Object.assign(material.uniforms, { halfScreen, now });
    const twin = new Mesh(this.geometry, material);
    twin.frustumCulled = false;
    return twin;
  }

  /** A wider line under this one, so that it stands out from grass, sky and everything else. */
  outline(color: Color, width: number): Mesh<InstancedBufferGeometry, ShaderMaterial> {
    const under = this.twin(color, width);
    // Both come after everything else that is solid, and the edge comes first, so it never covers the path itself.
    under.material.depthWrite = false;
    under.renderOrder = 1;
    this.renderOrder = 2;
    return under;
  }

  /** `birth` only matters to a path that fades: when this piece was added, on the clock that `now` is set to. */
  addPiece(from: Vector3, to: Vector3, birth = 0): void {
    this.write(1 + (this.pieces % this.capacity), from, to, birth);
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

  /**
   * Puts a piece at a place of its own, for many short lines that all move. Call `show` after the last one. In a path that fades,
   * `strength` says how solid the piece is, from 0 to 1.
   */
  put(slot: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, strength = 1): void {
    const { data } = this;
    const at = slot * SIZE;
    data[at] = ax;
    data[at + 1] = ay;
    data[at + 2] = az;
    data[at + 3] = bx;
    data[at + 4] = by;
    data[at + 5] = bz;
    data[at + 6] = strength - 1; // as old as that, with a life of 1
  }
  show(count: number): void {
    this.geometry.instanceCount = count;
    this.buffer.clearUpdateRanges();
    if (count) this.buffer.addUpdateRange(0, count * SIZE);
    this.buffer.needsUpdate = true;
  }

  set now(seconds: number) {
    if (this.material.uniforms.now) this.material.uniforms.now.value = seconds;
  }

  resize(width: number, height: number): void {
    this.material.uniforms.halfScreen?.value.set(width / 2, height / 2);
  }

  setColor(color: Color): void {
    this.material.uniforms.color?.value.copy(color);
  }

  private write(slot: number, from: Vector3, to: Vector3, birth = 0): void {
    from.toArray(this.data, slot * SIZE);
    to.toArray(this.data, slot * SIZE + 3);
    this.data[slot * SIZE + 6] = birth;
    this.buffer.addUpdateRange(slot * SIZE, SIZE);
    this.buffer.needsUpdate = true;
  }
}
