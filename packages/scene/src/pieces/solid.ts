import {
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = readonly [number, number, number];
export type Shapes = readonly (readonly [Color, readonly BufferGeometry[]])[];

const UP = new Vector3(0, 1, 0);
/** Edges are drawn where two faces meet at more than this many degrees, so round things get none. */
const EDGE_ANGLE = 35;

/**
 * Several shapes as one object: one draw for all faces, and one for all edges. The thin edges are what makes a thing look
 * drawn. It uses the shapes up, so make new ones for each call.
 */
export function solid(shapes: Shapes, edge: Color | null, edgeOpacity = 1): Mesh<BufferGeometry, MeshLambertMaterial> {
  const faces: BufferGeometry[] = [];
  for (const [color, geometries] of shapes)
    for (const geometry of geometries) {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      for (const name of Object.keys(flat.attributes))
        if (!/^(position|normal)$/.test(name)) flat.deleteAttribute(name);
      const paint = new Float32Array(flat.attributes.position?.array.length ?? 0);
      for (let i = 0; i < paint.length; i += 3) color.toArray(paint, i);
      flat.setAttribute('color', new Float32BufferAttribute(paint, 3));
      faces.push(flat);
    }
  const all = mergeGeometries(faces);
  for (const [, geometries] of shapes) for (const geometry of geometries) geometry.dispose();
  const mesh = new Mesh(all, new MeshLambertMaterial({ vertexColors: true }));
  if (edge) {
    const lines = new LineBasicMaterial({ color: edge, opacity: edgeOpacity, transparent: edgeOpacity < 1 });
    mesh.add(new LineSegments(new EdgesGeometry(all, EDGE_ANGLE), lines));
  }
  return mesh;
}

/** A rounded rod from one point to another. */
export function limb(from: Point, to: Point, radius: number): BufferGeometry {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const along = b.clone().sub(a);
  const length = along.length();
  return new CapsuleGeometry(radius, length, 4, 10)
    .applyQuaternion(new Quaternion().setFromUnitVectors(UP, along.divideScalar(length || 1)))
    .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

const from = new Vector3();
const to = new Vector3();
/** A round rod between two points that can move, such as an arm, a wire or a piston rod. */
export class Rod extends Mesh<CylinderGeometry, MeshLambertMaterial> {
  constructor(radius: number, color: Color) {
    super(new CylinderGeometry(radius, radius, 1, 12), new MeshLambertMaterial({ color }));
  }
  between(a: Point, b: Point): void {
    from.set(...a);
    to.set(...b);
    this.position.lerpVectors(from, to, 0.5);
    to.sub(from);
    this.scale.set(1, Math.max(to.length(), 1e-6), 1);
    this.quaternion.setFromUnitVectors(UP, to.normalize());
  }
}

/** A thing of one colour whose shape changes. It uses each shape up, so make a new one every time. */
export class Mold extends Mesh<BufferGeometry, MeshLambertMaterial> {
  constructor(color: Color) {
    super(new BufferGeometry(), new MeshLambertMaterial({ color: color.clone() }));
    this.frustumCulled = false;
  }
  take(shape: BufferGeometry): void {
    this.geometry.dispose();
    this.geometry = shape;
  }
}

/** Where a person's hands and feet are, in metres. They stand at the middle, look toward +x, and their right is +z. */
export interface Pose {
  left?: Point;
  right?: Point;
  leftFoot?: Point;
  rightFoot?: Point;
  /** How far the upper body leans forward, in metres at the shoulders. */
  lean?: number;
  /** How far the hips are above the ground. */
  hips?: number;
}

/** A plain figure, 1.75 m tall. It shows how big things are, and what a person does. */
export function person(pose: Pose = {}): BufferGeometry[] {
  const { left = [0.05, 0.85, -0.26], right = [0.05, 0.85, 0.26], lean = 0, hips = 0.94 } = pose;
  const { leftFoot = [0, 0.05, -0.1], rightFoot = [0, 0.05, 0.1] } = pose;
  const shoulder = hips + 0.47;
  const chest: Point = [lean, shoulder, 0];
  /** Bends a joint a little toward `bend`, by as much as the limb is shorter than when it is straight. */
  const joint = (a: Point, b: Point, whole: number, bend: Point): Point => {
    const length = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const out = Math.sqrt(Math.max(0, whole ** 2 - length ** 2)) / 2;
    return [(a[0] + b[0]) / 2 + bend[0] * out, (a[1] + b[1]) / 2 + bend[1] * out, (a[2] + b[2]) / 2 + bend[2] * out];
  };
  const parts: BufferGeometry[] = [
    limb([0, hips, 0], [lean * 0.9, shoulder - 0.08, 0], 0.135),
    new SphereGeometry(0.115, 16, 12).translate(lean * 1.25, shoulder + 0.27, 0),
  ];
  for (const [side, hand, foot] of [
    [-1, left, leftFoot],
    [1, right, rightFoot],
  ] as const) {
    const top: Point = [chest[0], shoulder - 0.03, side * 0.19];
    const elbow = joint(top, hand, 0.58, [-0.5, -0.6, side * 0.6]);
    parts.push(limb(top, elbow, 0.05), limb(elbow, hand, 0.042));
    const hip: Point = [0, hips - 0.03, side * 0.085];
    const knee = joint(hip, foot, 0.9, [1, 0, 0]);
    parts.push(limb(hip, knee, 0.075), limb(knee, foot, 0.055));
    parts.push(limb([foot[0], foot[1], foot[2]], [foot[0] + 0.14, foot[1] - 0.01, foot[2]], 0.045));
  }
  return parts;
}

/** A colour between two others. */
export const between = (from: Color, to: Color, share: number): Color => new Color().lerpColors(from, to, share);
