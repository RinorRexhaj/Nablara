import {
  type Camera,
  Color,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedMesh,
  Line3,
  MathUtils,
  type Matrix4,
  Matrix4 as Place,
  Sphere,
  Vector3,
} from 'three';

/** They are drawn after the car and before the ground, so the ground is only painted where it is seen. */
const BEFORE_GROUND = 0.2;

/** Something beside the road that comes again after a round. */
interface Thing {
  at: Matrix4;
  color: Color;
  middle: Vector3;
  reach: number;
}

/** The middle of the car, which stays where it is while the road passes. */
const CAR = new Vector3(0, 0.7, 0);
/** What reaches farther than this from its middle is a tree, m. */
const TREE = 2.4;
/** Tufts are upright cards, so from above they would look like crosses. They get smaller while the camera rises from here to there, m. */
const [WHOLE, GONE] = [3.5, 8];

const seen = new Frustum();
/** From the camera to the car. */
const sight = new Line3(new Vector3(), CAR);
const [all, at, ball] = [new Place(), new Place(), new Sphere()];
const [crown, near, shrunk] = [new Vector3(), new Vector3(), new Vector3()];

/** Whether a tree has its crown around the camera, or between it and the car. */
function hides({ center, radius }: Sphere): boolean {
  if (radius < TREE) return false;
  crown.copy(center).y += 0.2 * radius;
  return sight.closestPointToPoint(crown, true, near).distanceTo(crown) < 0.62 * radius;
}

/**
 * Many things of one kind beside the road, in one draw. They come again after a round, and only those that the camera sees are
 * drawn, so the road can have far more of them.
 */
class Row extends InstancedMesh {
  private readonly things: Thing[];
  private readonly round: number;
  private readonly far: number;
  private readonly times: number;
  private readonly grass: boolean;
  /** What the camera sees: how far away it is, and which one. */
  private readonly order: Float64Array;
  private readonly places: Float32Array;

  /** They are drawn up to `far` metres before and behind the car. `grass`: they aren't drawn from high above. */
  constructor(one: InstancedMesh, round: number, far: number, grass: boolean) {
    const times = Math.ceil((2 * far) / round) + 1;
    super(one.geometry, one.material, one.count * times);
    [this.round, this.far, this.times, this.grass] = [round, far, times, grass];
    this.order = new Float64Array(this.count);
    this.places = new Float32Array(this.count);
    one.geometry.computeBoundingSphere();
    const { center, radius } = one.geometry.boundingSphere as Sphere;
    this.things = Array.from({ length: one.count }, (_, i) => {
      const [place, color] = [new Place(), new Color(1, 1, 1)];
      one.getMatrixAt(i, place);
      if (one.instanceColor) one.getColorAt(i, color);
      return {
        at: place,
        color,
        middle: center.clone().applyMatrix4(place),
        reach: radius * place.getMaxScaleOnAxis(),
      };
    });
    this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.setColorAt(0, new Color());
    this.instanceColor?.setUsage(DynamicDrawUsage);
    this.frustumCulled = false; // it does that itself, one by one
    one.dispose();
  }

  /**
   * The road has moved back by so many metres. `seen` and `sight` have to be up to date. The nearest come first, so what they hide isn't
   * painted.
   */
  show(metres: number): void {
    const { round, far, times, things, order, places } = this;
    const size = this.grass ? MathUtils.clamp((GONE - sight.start.y) / (GONE - WHOLE), 0, 1) : 1;
    this.visible = size > 0;
    if (!this.visible) return;
    let n = 0;
    for (const [i, { middle, reach }] of things.entries()) {
      const first = middle.x - metres;
      const from = first - round * Math.floor((first + far) / round);
      for (let k = 0; k < times; k++) {
        const x = from + k * round;
        if (x > far) break;
        ball.center.set(x, middle.y, middle.z);
        ball.radius = reach;
        if (!seen.intersectsSphere(ball) || hides(ball)) continue;
        const slot = i * times + k;
        places[slot] = x;
        order[n++] = Math.round(ball.center.distanceTo(sight.start) * 50) * order.length + slot;
      }
    }
    for (const [j, key] of order.subarray(0, n).sort().entries()) {
      const slot = key % order.length;
      const { at: place, color, middle } = things[Math.floor(slot / times)] as Thing;
      at.copy(place).elements[12] = (place.elements[12] as number) + (places[slot] as number) - middle.x;
      if (size < 1) at.scale(shrunk.setScalar(size));
      this.setMatrixAt(j, at);
      this.setColorAt(j, color);
    }
    this.count = n;
    this.visible = n > 0;
    this.instanceMatrix.needsUpdate = true;
    if (this.instanceColor) this.instanceColor.needsUpdate = true;
  }
}

/** All that passes by beside the road, one thing at a time. */
export class Passing extends Group {
  private readonly rows: Row[] = [];

  plant(many: InstancedMesh, round: number, far: number, grass = false): void {
    const row = new Row(many, round, far, grass);
    row.renderOrder = BEFORE_GROUND;
    this.rows.push(row);
    this.add(row);
  }

  show(metres: number, camera: Camera): void {
    camera.updateMatrixWorld();
    sight.start.copy(camera.position);
    seen.setFromProjectionMatrix(all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const row of this.rows) row.show(metres);
  }
}
