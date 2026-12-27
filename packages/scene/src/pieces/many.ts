import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  DynamicDrawUsage,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  MeshLambertMaterial,
  type PerspectiveCamera,
  Points,
  PointsMaterial,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { Ribbon } from '../ribbon.ts';
import { softRound } from './places.ts';

const moving = (numbers: number) => new BufferAttribute(new Float32Array(numbers * 3), 3).setUsage(DynamicDrawUsage);

/**
 * Many round dots in one draw. `size` is in pixels with `flat`. Otherwise it grows with nearness, but only with `exact` is it really
 * in scene units, in every view: without it, dots are a few times smaller, and tiny in a view that is flat.
 */
export class Dots extends Points<BufferGeometry, PointsMaterial> {
  readonly at: BufferAttribute;
  readonly paint: BufferAttribute;

  constructor(
    count: number,
    size: number,
    color: Color,
    { flat = false, opacity = 1, soft = false, exact = false } = {},
  ) {
    const geometry = new BufferGeometry();
    const at = moving(count);
    const paint = moving(count);
    for (let i = 0; i < count; i++) color.toArray(paint.array, i * 3);
    geometry.setAttribute('position', at).setAttribute('color', paint);
    const map = softRound(soft ? 0 : 0.8);
    const material = new PointsMaterial({
      size,
      map,
      opacity,
      sizeAttenuation: !flat,
      vertexColors: true,
      transparent: true,
      alphaTest: soft ? 0 : 0.5,
      depthWrite: !soft && opacity === 1,
    });
    material.addEventListener('dispose', () => map.dispose());
    super(geometry, material);
    this.at = at;
    this.paint = paint;
    this.frustumCulled = false;
    if (!exact) return;
    const screen = new Vector2();
    this.onBeforeRender = (renderer, _, camera) => {
      const zoom = camera.projectionMatrix.elements[5] ?? 1;
      const deep = (camera as PerspectiveCamera).isPerspectiveCamera;
      material.size = size * zoom * (deep ? 1 : renderer.getSize(screen).y / 2);
    };
  }

  put(i: number, x: number, y: number, z: number): void {
    this.at.setXYZ(i, x, y, z);
  }
  color(i: number, color: Color): void {
    this.paint.setXYZ(i, color.r, color.g, color.b);
  }
  /** Shows what was put. Only the first `count` dots are drawn. */
  show(count = this.at.count): void {
    this.geometry.setDrawRange(0, count);
    this.at.needsUpdate = true;
    this.paint.needsUpdate = true;
  }
}

/** Many shaded balls in one draw. */
export class Balls extends InstancedMesh<SphereGeometry, MeshLambertMaterial> {
  private readonly matrix4 = new Matrix4();
  private readonly place = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();

  constructor(count: number, color: Color, detail = 16) {
    super(new SphereGeometry(1, detail, Math.round(detail * 0.7)), new MeshLambertMaterial(), count);
    for (let i = 0; i < count; i++) this.setColorAt(i, color);
    this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.frustumCulled = false;
  }

  put(i: number, x: number, y: number, z: number, radius: number): void {
    this.setMatrixAt(i, this.matrix4.compose(this.place.set(x, y, z), this.turn, this.size.setScalar(radius)));
  }
  /** Puts the first `count` balls where `at` says: x, y, z, x, y, z. */
  putAll(at: ArrayLike<number>, count: number, scale: number, radius: number): void {
    const p = (i: number) => (at[i] as number) * scale;
    for (let i = 0; i < count; i++) this.put(i, p(i * 3), p(i * 3 + 1), p(i * 3 + 2), radius);
  }
  show(count = this.instanceMatrix.count): void {
    this.count = count;
    this.instanceMatrix.needsUpdate = true;
    if (this.instanceColor) this.instanceColor.needsUpdate = true;
  }
}

/** Many thin lines in one draw, drawn anew as often as needed: `wipe`, then `line` for each one, then `show`. */
export class Lines extends LineSegments<BufferGeometry, LineBasicMaterial> {
  private readonly at: BufferAttribute;
  private readonly paint: BufferAttribute;
  private readonly plain: Color;
  private used = 0;

  constructor(most: number, color: Color, opacity = 1) {
    const geometry = new BufferGeometry();
    const at = moving(most * 2);
    const paint = moving(most * 2);
    geometry.setAttribute('position', at).setAttribute('color', paint);
    super(geometry, new LineBasicMaterial({ vertexColors: true, opacity, transparent: opacity < 1 }));
    this.at = at;
    this.paint = paint;
    this.plain = color;
    this.frustumCulled = false;
  }

  wipe(): void {
    this.used = 0;
  }
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color = this.plain): void {
    if (this.used + 2 > this.at.count) return;
    this.at.setXYZ(this.used, ax, ay, az).setXYZ(this.used + 1, bx, by, bz);
    this.paint.setXYZ(this.used, color.r, color.g, color.b).setXYZ(this.used + 1, color.r, color.g, color.b);
    this.used += 2;
  }
  /** A line through points given as x, y, z, x, y, z. */
  through(points: ArrayLike<number>, color = this.plain, close = false): void {
    const n = Math.floor(points.length / 3);
    const p = (i: number) => points[i] as number;
    for (let i = 0; i + 1 < n + (close ? 1 : 0); i++) {
      const [a, b] = [i * 3, ((i + 1) % n) * 3];
      this.line(p(a), p(a + 1), p(a + 2), p(b), p(b + 1), p(b + 2), color);
    }
  }
  show(): void {
    this.geometry.setDrawRange(0, this.used);
    this.at.needsUpdate = true;
    this.paint.needsUpdate = true;
  }
}

/** Many lines that are as thick as a pencil's, drawn anew as often as needed: `wipe`, then `line` for each, then `done`. */
export class Strokes extends Ribbon {
  private readonly most: number;
  private used = 0;

  /** With `soft`, each line has a strength of its own. */
  constructor(most: number, color: Color, width: number, soft = false) {
    super(most, color, width, soft ? { life: 1, opacity: 1 } : null);
    this.most = most;
  }

  wipe(): void {
    this.used = 0;
  }
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, strength = 1): void {
    if (this.used <= this.most) this.put(this.used++, ax, ay, az, bx, by, bz, strength);
  }
  done(): void {
    this.show(this.used);
  }
}

/** A thick line that is drawn anew as often as needed. For a path that only grows, use a Ribbon. */
export class Curve extends Ribbon {
  private readonly from = new Vector3();
  private readonly to = new Vector3();

  /** Goes through points given as x, y, z, x, y, z. */
  through(points: ArrayLike<number>, close = false): void {
    this.empty();
    const n = Math.floor(points.length / 3);
    for (let i = 0; i + 1 < n + (close ? 1 : 0); i++)
      this.addPiece(this.from.fromArray(points, i * 3), this.to.fromArray(points, ((i + 1) % n) * 3));
    // Slot 0 is the live end of a path. Here it repeats the first piece, or it would show an old one.
    if (n > 1) this.setLiveEnd(this.from.fromArray(points, 0), this.to.fromArray(points, 3));
  }
}
