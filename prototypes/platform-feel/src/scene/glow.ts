import * as THREE from 'three';
import { EARTH_R, fieldAt } from '../../../charged-particle/solver.ts';
import { glowMaterial } from './materials.ts';

/** Light where computed particles meet the air. Every mark is one landing; none is painted in by hand. */
export class Glow {
  readonly geo = new THREE.InstancedBufferGeometry(); n = 0;
  private at: THREE.InstancedBufferAttribute; private along: THREE.InstancedBufferAttribute; private birth: THREE.InstancedBufferAttribute;
  constructor(readonly cap: number) {
    const make = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.at = make(3); this.along = make(3); this.birth = make(1);
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('at', this.at); this.geo.setAttribute('along', this.along); this.geo.setAttribute('birth', this.birth); this.geo.instanceCount = 0;
  }
  add(p: number[], now: number) {
    const i = this.n % this.cap, b = fieldAt({ place: 'earth' } as Parameters<typeof fieldAt>[0], p[0] * EARTH_R, p[1] * EARTH_R, p[2] * EARTH_R, [0, 0, 0]), k = -Math.sign(p[1]) / Math.hypot(b[0], b[1], b[2]);
    this.at.setXYZ(i, p[0], p[1], p[2]); this.along.setXYZ(i, b[0] * k, b[1] * k, b[2] * k); this.birth.setX(i, now);
    this.at.needsUpdate = this.along.needsUpdate = this.birth.needsUpdate = true; this.n++; this.geo.instanceCount = Math.min(this.n, this.cap);
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
  mesh(low: THREE.Color, high: THREE.Color, o: { ink?: boolean; life?: number } = {}) {
    const mat = glowMaterial({ low, high, ink: o.ink }); mat.uniforms.life.value = o.life ?? 0;
    const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; m.renderOrder = 3; return m;
  }
}
