import { Land, type LandModel, lawn, plants } from '@nablara/scene/land';
import { bumps, clouds, GRASS, GroundMesh, PAINT, type Point, relief, scatter } from '@nablara/scene/pieces';
import {
  BoxGeometry,
  BufferAttribute,
  type Camera,
  CanvasTexture,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { painted } from '../shared/shapes.ts';
import { Asphalt, across, PICTURE, SHOULDER } from './asphalt.ts';
import { FAR, MIDDLE, NEAR, SKY, thrice } from './street.ts';

/** What stands beside the road comes again after this many metres. */
const ROUND = 96;
/**
 * The land behind the walls is drawn this many times smaller and nearer than it is, and passes as many times slower. From the
 * car's height that looks the same, and it needs far less land.
 */
const SMALLER = 6;
/** How far from the edge of the road the wall is, and where the land from Blender begins, m. */
const [WALL, LAND] = [9.5, 9.75];

/** The corners of the picture. */
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

const ASPHALT = new Color('#6c6e6f');
const DRY = new Color('#a9a75c');
const SHADY = new Color('#3f7029');
/** A place `out` metres beside the road. The driver's lane is on side 1. */
const beside = (side: number, out: number) => (side > 0 ? NEAR + out : FAR - out);
const outOf = (z: number) => Math.max(z - NEAR, FAR - z);
/** A shallow ditch, and a meadow that rises a little toward the wall. */
const level = (z: number) => {
  const out = outOf(z);
  if (out < 0.5) return 0;
  if (out < 2.6) return -0.16 * Math.sin((Math.PI * (out - 0.5)) / 2.1);
  return 0.05 * (out - 2.6);
};
const height = (_: number, z: number) => level(z);

/** A road between low walls, with fields, a lake, woods and hills behind them. All of it passes by while the car drives. */
export class Country extends Group {
  private readonly near = new Group();
  private readonly land: Land;
  private readonly behind: Group;
  private readonly edge = new Vector3();

  /** `sun` points to the sun. */
  constructor(model: LandModel, sun: Point) {
    super();
    const trees = [1, -1].flatMap((side) =>
      Array.from({ length: 7 }, (_, i) => {
        const n = i + (side > 0 ? 20 : 0);
        const x = ((i + 0.7 * scatter(n, 51)) / 7 - 0.5) * ROUND;
        return [x, beside(side, 5.6 + 3 * scatter(n, 52)), 5 + 3.5 * scatter(n, 53)] as const;
      }),
    );
    const bushes = [1, -1].flatMap((side) =>
      Array.from({ length: 16 }, (_, i) => {
        const n = i + (side > 0 ? 100 : 0);
        const x = ((i + 0.9 * scatter(n, 54)) / 16 - 0.5) * ROUND;
        return [x, beside(side, WALL - 0.5 - 0.8 * scatter(n, 55)), 0.8 + 0.8 * scatter(n, 56)] as const;
      }),
    );
    const parts = [
      road(),
      field(),
      posts(),
      walls(),
      shade(trees, sun),
      ...plants(model, [...trees, ...bushes], height, 3).children,
    ];
    for (const part of parts) this.near.add(thrice(part as Mesh, ROUND));
    this.land = new Land(model, { unit: SMALLER });
    // No shadow of the car gets that far, so nothing has to be worked out for it.
    this.land.traverse((part) => {
      part.receiveShadow = false;
    });
    // The same land lies on the other side of the road, turned round.
    this.behind = new Group().add(...this.land.children.map((round) => round.clone()));
    this.behind.rotation.y = Math.PI;
    this.behind.position.z = 2 * MIDDLE;
    this.add(this.near, this.land, this.behind, clouds(SKY));
  }

  /** Moves it all back by so many metres. */
  pass(metres: number): void {
    this.near.position.x = -((((metres + ROUND / 2) % ROUND) + ROUND) % ROUND) + ROUND / 2;
    this.land.pass(metres / SMALLER);
    this.behind.position.x = this.land.position.x;
  }

  /** Leaves out the land on the side that the camera looks away from. */
  look(camera: Camera): void {
    let [most, least] = [-1, 1];
    for (const [x, y] of CORNERS) {
      const across = this.edge.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize().z;
      [most, least] = [Math.max(most, across), Math.min(least, across)];
    }
    this.land.visible = least < 0;
    this.behind.visible = most > 0;
  }
}

/** The road as one sheet with its picture, and white paint on it. */
function road(): Mesh {
  const ground = new GroundMesh();
  const half = ROUND / 2;
  const along = 25;
  const rows = [FAR - SHOULDER, MIDDLE, NEAR + SHOULDER];
  ground.sheet(
    along,
    rows.length,
    (i, j) => [(i / (along - 1) - 0.5) * ROUND, 0, rows[j] as number],
    () => ASPHALT,
  );
  // Dashes in the middle, and one line along each edge.
  for (let x = -half; x < half; x += 6) ground.box(x + 1.5, MIDDLE - 0.06, x + 4.5, MIDDLE + 0.06, PAINT, 0.006);
  for (const z of [NEAR - 0.25, FAR + 0.25]) ground.box(-half, z - 0.05, half, z + 0.05, PAINT, 0.006);
  const mesh = ground.mesh();
  const at = mesh.geometry.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let k = 0; k < at.count; k++) uv.set([at.getX(k) / PICTURE, across(at.getZ(k))], 2 * k);
  mesh.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  mesh.material.dispose();
  mesh.material = new Asphalt();
  return mesh;
}

function field(): Mesh {
  const ground = new GroundMesh();
  const across = 45;
  const outs = [0.45, 0.9, 1.5, 2.1, 2.7, 4, 5.5, 7, 8.6, LAND + 0.4];
  for (const side of [1, -1]) {
    const rows = side > 0 ? outs : [...outs].reverse();
    ground.sheet(
      across,
      rows.length,
      (i, j) => {
        const z = beside(side, rows[j] as number);
        return [(i / (across - 1) - 0.5) * ROUND, level(z), z];
      },
      (i, j) => {
        const [x, out] = [(i % (across - 1)) * (ROUND / (across - 1)), rows[j] as number];
        const color = SHADY.clone().lerp(GRASS, 1.25 * bumps(x / 2.6, out / 2.1 + 9 * side, 8));
        color.multiplyScalar(0.8 + 0.45 * bumps(x / 7, out / 5 + 5 * side, 4));
        // The edge is mown and dusty, and taller dry grass stands by the ditch.
        return color.lerp(DRY, out < 0.6 ? 0.6 : 0.8 * bumps(x / 1.9, out / 1.4 + 9 * side, 12) ** 1.4);
      },
    );
  }
  const mesh = lawn(ground.mesh(), 26 / ROUND);
  mesh.receiveShadow = false; // the car’s shadow ends on the road
  // Clumps, whose sunny side is lighter. They lie farther apart than the blades start again, so no pattern shows.
  const clumps = relief();
  clumps.repeat.setScalar(0.54);
  const look = mesh.material as MeshLambertMaterial;
  look.normalMap = clumps;
  look.normalScale.setScalar(0.9);
  look.addEventListener('dispose', () => clumps.dispose());
  return mesh;
}

/** White posts with a black band by the road. */
function posts(): Mesh {
  const [white, black] = [[], []] as [BoxGeometry[], BoxGeometry[]];
  for (const side of [1, -1])
    for (let x = -ROUND / 2 + 12; x < ROUND / 2; x += 24) {
      const z = beside(side, 0.75);
      white.push(new BoxGeometry(0.07, 0.9, 0.11).translate(x, 0.42, z));
      black.push(new BoxGeometry(0.074, 0.16, 0.114).translate(x, 0.7, z));
    }
  return new Mesh(
    painted([
      ['#f3f3ee', white],
      ['#2b2f33', black],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
}

/** Low walls of loose stones. They also hide where the land behind begins, which passes more slowly. */
function walls(): Mesh {
  const [wide, high] = [1024, 128];
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = '#4b4a43';
    pen.fillRect(0, 0, wide, high);
    const rows = 6;
    for (let j = 0; j < rows; j++)
      for (let [i, x] = [0, 0]; x < wide; i++) {
        const n = i + j * 90;
        const long = Math.min(wide - x, 24 + 40 * scatter(n, 61));
        const tall = high / rows;
        const light = 0.8 + 0.35 * scatter(n, 62);
        const warm = 10 * scatter(n, 63);
        pen.fillStyle = `rgb(${(146 + warm) * light},${142 * light},${(128 - warm) * light})`;
        pen.beginPath();
        pen.roundRect(x + 1.5, j * tall + 1.5 + 2 * scatter(n, 64), long - 3, tall - 3, 7);
        pen.fill();
        // Light from above on each stone, and moss on some.
        pen.fillStyle = scatter(n, 65) > 0.8 ? 'rgba(112,134,64,.45)' : 'rgba(255,255,245,.16)';
        pen.fillRect(x + 5, j * tall + 4, long - 10, tall * 0.3);
        x += long;
      }
  }
  if (pen) {
    // Little light gets down between the stones and the grass.
    const low = pen.createLinearGradient(0, high * 0.35, 0, high);
    low.addColorStop(0, 'rgba(28,32,18,0)');
    low.addColorStop(1, 'rgba(28,32,18,.72)');
    pen.fillStyle = low;
    pen.fillRect(0, 0, wide, high);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.anisotropy = 4;
  const wall = new BoxGeometry(ROUND, 1, 0.42).toNonIndexed();
  // One picture is 8 m long. The top shows only its upper row of stones.
  const [at, up, uv] = [wall.getAttribute('position'), wall.getAttribute('normal'), wall.getAttribute('uv')];
  for (let k = 0; k < at.count; k++)
    uv.setXY(k, at.getX(k) / 8, up.getY(k) > 0.5 ? 0.86 + 0.3 * at.getZ(k) : 0.5 + at.getY(k));
  const material = new MeshLambertMaterial({ map });
  material.addEventListener('dispose', () => map.dispose());
  const both = new InstancedMesh(wall, material, 2);
  for (const [k, side] of [1, -1].entries())
    both.setMatrixAt(k, new Matrix4().makeTranslation(3 * k, level(beside(side, WALL)) + 0.36, beside(side, WALL)));
  return both;
}

/** Soft shade of each tree, as long as the sun is low. The sun of the lab throws shadows only near the car. */
function shade(trees: readonly (readonly [x: number, z: number, tall: number])[], sun: Point): InstancedMesh {
  const size = 64;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    const soft = pen.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, dark] of [
      [0, 0.62],
      [0.62, 0.5],
      [1, 0],
    ] as const)
      soft.addColorStop(at, `rgba(18,32,14,${dark})`);
    pen.fillStyle = soft;
    pen.fillRect(0, 0, size, size);
  }
  const map = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const discs = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, trees.length);
  const at = new Matrix4();
  // From the top of the crown the shade reaches this far for each metre of height, and from its lower edge a third as far.
  const [away, turn] = [Math.hypot(sun[0], sun[2]) / sun[1], Math.atan2(sun[2], -sun[0])];
  for (const [k, [x, z, tall]] of trees.entries()) {
    const [near, far] = [0.3 * away * tall - 0.45 * tall, 0.95 * away * tall];
    const middle = (near + far) / 2;
    const [px, pz] = [x + middle * Math.cos(turn), z - middle * Math.sin(turn)];
    const flat = new Matrix4().makeScale(far - near, 1, tall);
    // The meadow rises toward the wall, and a wall stops the shade.
    discs.setMatrixAt(
      k,
      at
        .makeRotationY(turn)
        .multiply(flat)
        .setPosition(px, Math.max(level(z), level(pz)) + 0.06, pz),
    );
  }
  return discs;
}
