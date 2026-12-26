import { CONCRETE, GRASS, GRASS_DARK, limb, PAINT, scatter, trees } from '@nablara/scene/pieces';
import { AROUND, GOAL } from '@nablara/sim/ball-flight';
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  type Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Color as Paint,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PITCH } from './index.ts';

const { goal } = PITCH;

/** Flat pieces of grass and paint in one mesh, all in metres. */
class Flat {
  private readonly at: number[] = [];
  private readonly paint: number[] = [];
  /** A piece with four corners, x and z, against the clock as seen from above. */
  piece(corners: readonly (readonly [number, number])[], color: Color, y = 0): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, z] = corners[i] as readonly [number, number];
      this.at.push(x, y, z);
      this.paint.push(color.r, color.g, color.b);
    }
  }
  box(x0: number, z0: number, x1: number, z1: number, color: Color, y = 0): void {
    this.piece(
      [
        [x0, z0],
        [x0, z1],
        [x1, z1],
        [x1, z0],
      ],
      color,
      y,
    );
  }
  mesh(): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.at, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.paint, 3));
    geometry.setAttribute(
      'normal',
      new Float32BufferAttribute(
        this.at.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** The mown pitch with its lines. All in metres, with the ball's place in the middle. */
export function lawn(): Mesh {
  const flat = new Flat();
  const [side, far] = [34, goal - 105];
  // Mown in bands, first one way and then the other, so every second one looks darker.
  const band = 5.5;
  for (let i = 0; i * band < 105; i++)
    flat.box(Math.max(far, goal - (i + 1) * band), -side, goal - i * band, side, i % 2 ? GRASS_DARK : GRASS);
  const around = GRASS_DARK.clone().lerp(GRASS, 0.45);
  flat.box(goal, -side, goal + 60, side, around);
  flat.box(far - 300, -400, goal + 400, -side, around);
  flat.box(far - 300, side, goal + 400, 400, around);
  flat.box(far - 300, -side, far, side, around);
  flat.box(goal + 60, -side, goal + 400, side, around);

  // The lines are 12 cm wide.
  const y = 0.015;
  const wide = 0.12;
  const line = (x0: number, z0: number, x1: number, z1: number) =>
    flat.box(
      Math.min(x0, x1) - wide / 2,
      Math.min(z0, z1) - wide / 2,
      Math.max(x0, x1) + wide / 2,
      Math.max(z0, z1) + wide / 2,
      PAINT,
      y,
    );
  line(goal, -side, goal, side);
  for (const [deep, half] of [
    [16.5, 20.16],
    [5.5, 9.16],
  ] as const) {
    line(goal - deep, -half, goal - deep, half);
    for (const z of [-half, half]) line(goal - deep, z, goal, z);
  }
  for (const z of [-side, side]) line(far, z, goal, z);
  line(goal - 52.5, -side, goal - 52.5, side);
  const arc = (x: number, radius: number, from: number, to: number, pieces: number) => {
    for (let i = 0; i < pieces; i++) {
      const corner = (k: number, r: number): [number, number] => {
        const angle = from + ((to - from) * k) / pieces;
        return [x - r * Math.cos(angle), r * Math.sin(angle)];
      };
      const [r0, r1] = [radius - wide / 2, radius + wide / 2];
      flat.piece([corner(i, r0), corner(i + 1, r0), corner(i + 1, r1), corner(i, r1)], PAINT, y);
    }
  };
  arc(goal - 11, 9.15, -0.925, 0.925, 28);
  arc(goal - 11, 0.06, 0, 2 * Math.PI, 10);

  return flat.mesh();
}

/** The boards behind the goal, without words on them, and the stand with its people. */
export function stand(): Group {
  const boards: BufferGeometry[] = [];
  const colored = (shape: BufferGeometry, color: Color) => {
    const count = shape.getAttribute('position').count;
    shape.setAttribute(
      'color',
      new Float32BufferAttribute(Array.from({ length: count }, () => color.toArray()).flat(), 3),
    );
    shape.deleteAttribute('uv');
    return shape;
  };
  const tones = ['#eef1f2', '#31465e', '#dfe5e8', '#7f93a6'].map((hex) => new Paint(hex));
  for (let i = 0; i < 12; i++)
    boards.push(
      colored(
        new BoxGeometry(0.12, AROUND.high, 5.9).translate(goal + AROUND.boards + 0.06, AROUND.high / 2, (i - 5.5) * 6),
        tones[i % 4] as Color,
      ),
    );
  const [start, end] = [goal + AROUND.stand, goal + AROUND.end];
  const rows = 15;
  const deep = (end - start) / rows;
  const wideStand = 66;
  for (let i = 0; i < rows; i++) {
    const high = AROUND.high + i * deep * AROUND.climb;
    boards.push(
      colored(
        new BoxGeometry(deep, high, wideStand).translate(start + (i + 0.5) * deep, high / 2, 0),
        i % 2 ? CONCRETE : CONCRETE.clone().multiplyScalar(0.92),
      ),
    );
  }
  const top = AROUND.high + rows * deep * AROUND.climb;
  boards.push(colored(new BoxGeometry(0.4, top + 1, wideStand).translate(end + 0.2, (top + 1) / 2, 0), CONCRETE));
  const built = new Mesh(mergeGeometries(boards), new MeshLambertMaterial({ vertexColors: true }));
  for (const shape of boards) shape.dispose();
  built.receiveShadow = built.castShadow = true;

  return new Group().add(built, crowd(start, deep, rows, wideStand));
}

/** Rows of people, painted once and shown again and again, each row from another place in the painting. */
function crowd(start: number, deep: number, rows: number, wide: number): Mesh {
  const canvas = Object.assign(document.createElement('canvas'), { width: 2048, height: 128 });
  const pen = canvas.getContext('2d');
  // Seen through a little haze, so that nobody looks at them instead of the ball.
  const far = (hex: string) => `#${new Paint(hex).lerp(new Paint('#a7b2ba'), 0.42).getHexString()}`;
  const shirts = [
    '#d8dcde',
    '#53697f',
    '#a9b4bd',
    '#6f5f56',
    '#e9e4d8',
    '#4a5663',
    '#8c97a1',
    '#b59a7c',
    '#7a8794',
  ].map(far);
  const skins = ['#e0ac85', '#8d5a3c', '#c58a62', '#5d3a28', '#d79b73'].map(far);
  if (pen)
    for (let i = 0; i < 34; i++) {
      if (scatter(i, 11) > 0.86) continue; // an empty seat
      const x = (i + 0.5) * 60 + 8 * (scatter(i, 12) - 0.5);
      const tall = 6 * (scatter(i, 13) - 0.5);
      pen.fillStyle = shirts[Math.floor(scatter(i, 14) * shirts.length)] as string;
      pen.beginPath();
      pen.roundRect(x - 23, 52 + tall, 46, 90, 17);
      pen.fill();
      pen.fillStyle = skins[Math.floor(scatter(i, 15) * skins.length)] as string;
      pen.beginPath();
      pen.ellipse(x, 34 + tall, 12, 15, 0, 0, 7);
      pen.fill();
      pen.fillStyle = far(scatter(i, 16) > 0.3 ? '#2a201b' : '#9a7448');
      pen.beginPath();
      pen.ellipse(x, 28 + tall, 13, 11, 0, Math.PI, 0);
      pen.fill();
    }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.anisotropy = 4;
  const [at, uv]: [number[], number[]] = [[], []];
  for (let i = 0; i < rows; i++) {
    const x = start + (i + 0.45) * deep;
    const y = AROUND.high + i * deep * AROUND.climb;
    const from = scatter(i, 17);
    const length = wide / 18.4;
    const corners = [
      [x, y, -wide / 2, from, 0],
      [x, y, wide / 2, from + length, 0],
      [x + 0.15, y + AROUND.sits, wide / 2, from + length, 1],
      [x + 0.15, y + AROUND.sits, -wide / 2, from, 1],
    ] as const;
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [a, b, c, u, v] = corners[k] as (typeof corners)[number];
      at.push(a, b, c);
      uv.push(u, v);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const material = new MeshBasicMaterial({ map, alphaTest: 0.5, side: DoubleSide });
  material.color.setScalar(0.92);
  material.addEventListener('dispose', () => map.dispose());
  return new Mesh(geometry, material);
}

/** The posts, the bar and what holds the net up behind them, in metres. */
export function frame(): Mesh {
  const [half, bar, back] = [GOAL.width / 2 + GOAL.post, GOAL.height + GOAL.post, goal + GOAL.depth];
  const thin = 0.022;
  const shapes = [
    limb([goal, 0, -half], [goal, bar, -half], GOAL.post),
    limb([goal, 0, half], [goal, bar, half], GOAL.post),
    limb([goal, bar, -half], [goal, bar, half], GOAL.post),
    ...[-half, half].flatMap((z) => [
      limb([back, 0, z], [back, bar, z], thin),
      limb([goal, bar, z], [back, bar, z], thin),
      limb([goal, 0.02, z], [back, 0.02, z], thin),
    ]),
    limb([back, 0.02, -half], [back, 0.02, half], thin),
    limb([back, bar, -half], [back, bar, half], thin),
  ];
  const mesh = new Mesh(mergeGeometries(shapes), new MeshLambertMaterial({ color: 0xffffff }));
  for (const shape of shapes) shape.dispose();
  mesh.castShadow = true;
  return mesh;
}

/** Trees round the pitch, but not in front of the stand. */
export function wood(): ReturnType<typeof trees> {
  const places = Array.from({ length: 90 }, (_, i) => {
    const around = (i / 90) * 2 * Math.PI;
    const out = 1 + 0.35 * scatter(i, 21);
    return [goal - 40 + 95 * out * Math.cos(around), 66 * out * Math.sin(around), 8 + 7 * scatter(i, 22)] as const;
  }).filter(([x, z]) => !(x > goal - 5 && Math.abs(z) < 36));
  return trees(places);
}
