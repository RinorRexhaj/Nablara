import {
  type Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new Vector3(0, 1, 0);

/**
 * Many small solid arrows in one draw, for a field that fills the space around a thing. Light falls on them, so it shows which
 * ones come toward the viewer. Each lies with its middle on its place.
 */
export class Arrows extends InstancedMesh<ReturnType<typeof mergeGeometries>, MeshLambertMaterial> {
  private readonly most: number;
  private readonly at = new Vector3();
  private readonly way = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly place = new Matrix4();

  constructor(most: number, color: Color, thick = 1) {
    const shaft = new CylinderGeometry(0.038 * thick, 0.038 * thick, 0.7, 6, 1, true).translate(0, -0.15, 0);
    const head = new ConeGeometry(0.125 * thick, 0.34, 8).translate(0, 0.33, 0);
    super(mergeGeometries([shaft, head]), new MeshLambertMaterial({ color }), most);
    shaft.dispose();
    head.dispose();
    this.most = most;
    this.count = 0;
    this.frustumCulled = false;
    this.instanceMatrix.setUsage(DynamicDrawUsage);
  }

  wipe(): void {
    this.count = 0;
  }
  /** An arrow at a place, along `u, v, w`, as long as `long` says. */
  put(x: number, y: number, z: number, u: number, v: number, w: number, long: number): void {
    if (this.count >= this.most || !(long > 1e-4)) return;
    this.turn.setFromUnitVectors(UP, this.way.set(u, v, w).normalize());
    this.setMatrixAt(this.count++, this.place.compose(this.at.set(x, y, z), this.turn, this.size.setScalar(long)));
  }
  done(): void {
    this.instanceMatrix.needsUpdate = true;
  }
}
