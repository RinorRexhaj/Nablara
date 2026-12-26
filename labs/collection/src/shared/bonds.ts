import { type Color, CylinderGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';

const UP = new Vector3(0, 1, 0);
/** Many thin rods between points, all in one draw: the bonds between atoms. */
export class Bonds extends InstancedMesh<CylinderGeometry, MeshLambertMaterial> {
  private readonly from = new Vector3();
  private readonly way = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly matrix4 = new Matrix4();

  constructor(count: number, radius: number, color: Color) {
    super(new CylinderGeometry(radius, radius, 1, 7, 1, true), new MeshLambertMaterial({ color }), count);
    this.frustumCulled = false;
  }
  put(i: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    this.way.set(bx - ax, by - ay, bz - az);
    const long = this.way.length();
    this.turn.setFromUnitVectors(UP, this.way.multiplyScalar(1 / Math.max(long, 1e-9)));
    this.from.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    this.setMatrixAt(i, this.matrix4.compose(this.from, this.turn, this.size.set(1, long, 1)));
  }
  show(count: number): void {
    this.count = count;
    this.instanceMatrix.needsUpdate = true;
  }
}
