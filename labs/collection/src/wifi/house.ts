import { FLAT } from '@nablara/sim/radio';
import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Side,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from '../shared/shapes.ts';
import { stuff } from '../siren/rooms.ts';
import { HIGH, OPEN, THICK } from './flat.ts';

/** Everything here is in metres. The house reaches from the stairs to the kitchen, and the ceiling lies this high. */
const [LEFT, RIGHT, DEEP] = [-FLAT.x - THICK - 3, FLAT.x + THICK, FLAT.z + THICK];
const TOP = 2.6;
/** How high the windows reach, where the ridge is, and how far the roof stands out. */
const [HEAD, RIDGE, OVER] = [2.25, 5, 0.45];
type Spot = readonly [number, number, number];

/** Flat pieces with four corners each, seen from the side where they go round against the clock. The picture on them covers 3 m. */
function pieces(all: readonly (readonly [Spot, Spot, Spot, Spot])[]): BufferGeometry {
  const [at, uv]: [number[], number[]] = [[], []];
  for (const corners of all) {
    const [a, b] = [new Vector3(...corners[0]), new Vector3(...corners[1])];
    const along = b.sub(a).normalize();
    for (const k of [0, 1, 2, 0, 2, 3] as const) {
      at.push(...corners[k]);
      const off = new Vector3(...corners[k]).sub(a);
      const u = off.dot(along);
      uv.push(u / 3, Math.sqrt(Math.max(0, off.lengthSq() - u * u)) / 3);
    }
  }
  const shape = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(at, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2));
  shape.computeVertexNormals();
  return shape;
}

/**
 * What the house has above the cut: the rest of its walls and the roof, like glass, so that one looks in from every side. What is on the
 * viewer's side is hardly there, and what is behind the flat can be seen better. So the flat lies inside a house, and nothing hides it.
 */
export class House extends Group {
  private readonly near: MeshBasicMaterial[] = [];
  private readonly frame = new MeshLambertMaterial({ vertexColors: true, transparent: true });

  constructor() {
    super();
    const walls: [Spot, Spot, Spot, Spot][] = [];
    const bars: BufferGeometry[] = [];
    const bar = (a: Spot, b: Spot, t: number) => {
      const [from, to] = [new Vector3(...a), new Vector3(...b)];
      const shape = new BoxGeometry(t, t, from.distanceTo(to));
      const turned = new Group();
      turned.position.copy(from).add(to).multiplyScalar(0.5);
      turned.lookAt(to);
      turned.updateMatrix();
      bars.push(shape.applyMatrix4(turned.matrix));
    };
    /** One side of the house: `spot` says where a place along it is, and its windows are left open. */
    const side = (
      from: number,
      to: number,
      gaps: readonly (readonly [number, number])[],
      spot: (v: number) => readonly [number, number],
    ) => {
      const wall = (a: number, b: number, low: number, high: number) => {
        const [[ax, az], [bx, bz]] = [spot(a), spot(b)];
        walls.push([
          [ax, low, az],
          [bx, low, bz],
          [bx, high, bz],
          [ax, high, az],
        ]);
      };
      const up = from < to ? gaps : [...gaps].reverse().map(([a, b]) => [b, a] as const);
      let at = from;
      for (const [a, b] of up) {
        wall(at, a, HIGH, TOP);
        wall(a, b, HEAD, TOP);
        const [[ax, az], [bx, bz]] = [spot(a), spot(b)];
        bar([ax, HIGH, az], [ax, HEAD, az], 0.05);
        bar([bx, HIGH, bz], [bx, HEAD, bz], 0.05);
        bar([ax, HEAD, az], [bx, HEAD, bz], 0.05);
        at = b;
      }
      wall(at, to, HIGH, TOP);
    };
    side(LEFT, RIGHT, OPEN.front, (x) => [x, DEEP]);
    side(RIGHT, LEFT, OPEN.behind, (x) => [x, -DEEP]);
    side(DEEP, -DEEP, OPEN.right, (z) => [RIGHT, z]);
    side(-DEEP, DEEP, [], (z) => [LEFT, z]);
    for (const x of [LEFT, RIGHT]) {
      const s = x === LEFT ? 1 : -1;
      // The gable. Its fourth corner is the same as its third.
      walls.push([
        [x, TOP, -DEEP * s],
        [x, TOP, DEEP * s],
        [x, RIDGE, 0],
        [x, RIDGE, 0],
      ]);
      for (const z of [-DEEP, DEEP]) bar([x, HIGH, z], [x, TOP, z], 0.04);
    }
    const [x0, x1, z, low] = [LEFT - OVER, RIGHT + OVER, DEEP + OVER, TOP - (OVER * (RIDGE - TOP)) / DEEP];
    const roof = pieces([
      [
        [x0, low, z],
        [x1, low, z],
        [x1, RIDGE, 0],
        [x0, RIDGE, 0],
      ],
      [
        [x1, low, -z],
        [x0, low, -z],
        [x0, RIDGE, 0],
        [x1, RIDGE, 0],
      ],
    ]);
    bar([x0, RIDGE, 0], [x1, RIDGE, 0], 0.09);
    for (const s of [-z, z]) {
      bar([x0, low, s], [x1, low, s], 0.07);
      for (const x of [x0, x1]) bar([x, low, s], [x, RIDGE, 0], 0.07);
    }
    const tiles = stuff('tiles');
    const plain = pieces(walls);
    const sheet = (shape: BufferGeometry, color: string, opacity: number, face: Side, map = false) => {
      const material = new MeshBasicMaterial({
        color,
        opacity,
        side: face,
        transparent: true,
        depthWrite: false,
        ...(map && { map: tiles }),
      });
      const mesh = new Mesh(shape, material);
      // After all that is solid: first what is behind the flat, then what is before it.
      mesh.renderOrder = face === BackSide ? 2 : 6;
      this.add(mesh);
      return material;
    };
    sheet(plain, '#b9b3a8', 0.5, BackSide);
    sheet(roof, '#a98d80', 0.5, BackSide, true);
    this.near.push(sheet(plain, '#d8d3c8', 0.1, FrontSide), sheet(roof, '#c9a596', 0.1, FrontSide, true));
    const frame = new Mesh(painted([['#8d8a86', [mergeGeometries(bars)]]]), this.frame);
    frame.renderOrder = 5;
    this.add(frame);
  }

  /** `high` is how steeply one looks down, from 0 to 1. Seen from the street it is a house, and from above one looks in. */
  look(high: number): void {
    // The edges of the roof would cross the rooms like lines on a plan.
    this.frame.opacity = 1 - 0.75 * Math.min(1, high / 0.6);
    for (const material of this.near) material.opacity = 0.05 + 0.3 * (1 - Math.min(1, high / 0.6)) ** 1.5;
  }
}
