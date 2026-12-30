import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { billows } from './billows.ts';
import { GRASS, GRASS_DARK } from './daylight.ts';
import { scatter } from './places.ts';

/** Smooth hills of size 1 between 0 and 1, always the same for the same place. */
export function bumps(x: number, z: number, salt = 0): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [a, b] = [ease(x - i), ease(z - j)];
  const at = (p: number, q: number) => scatter(p * 57 + q * 131, salt);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

/** Points with a colour and a direction for the light, joined into one mesh: all the ground of a scene in one draw. */
export class Ground {
  private readonly at: number[] = [];
  private readonly paint: number[] = [];
  private readonly faces: number[] = [];

  /** A sheet of `across` × `deep` points. `point` gives the place of each, and `color` its colour. */
  sheet(
    across: number,
    deep: number,
    point: (i: number, j: number) => readonly [number, number, number],
    color: (i: number, j: number) => Color,
  ): void {
    const first = this.at.length / 3;
    for (let j = 0; j < deep; j++)
      for (let i = 0; i < across; i++) {
        this.at.push(...point(i, j));
        color(i, j).toArray(this.paint, this.paint.length);
        if (i + 1 === across || j + 1 === deep) continue;
        const k = first + j * across + i;
        this.faces.push(k, k + across, k + 1, k + 1, k + across, k + across + 1);
      }
  }

  /** A flat piece with four corners, x and z, against the clock as seen from above. */
  piece(corners: readonly (readonly [number, number])[], color: Color, y = 0): void {
    const first = this.at.length / 3;
    for (const [x, z] of corners) {
      this.at.push(x, y, z);
      color.toArray(this.paint, this.paint.length);
    }
    this.faces.push(first, first + 1, first + 2, first, first + 2, first + 3);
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

  mesh(): Mesh<BufferGeometry, MeshLambertMaterial> {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.at, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.paint, 3));
    geometry.setIndex(this.faces);
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    return mesh;
  }
}

/**
 * Land all around, out to `radius`: fine near the middle, where people look, and coarser far away. Things that stand on it
 * read the same `height`.
 */
export function terrain(
  height: (x: number, z: number) => number,
  { radius = 45, rings = 46, around = 88, color = meadow } = {},
): Mesh<BufferGeometry, MeshLambertMaterial> {
  const ground = new Ground();
  const place = (i: number, j: number): [number, number] => {
    const out = radius * (j / (rings - 1)) ** 2.1;
    const turn = (-2 * Math.PI * i) / around;
    return [out * Math.cos(turn), out * Math.sin(turn)];
  };
  ground.sheet(
    around + 1,
    rings,
    (i, j) => {
      const [x, z] = place(i % around, j);
      return [x, height(x, z), z];
    },
    (i, j) => color(...place(i % around, j)),
  );
  return ground.mesh();
}

/** Grass that is a little lighter here and darker there. */
export function meadow(x: number, z: number, size = 1): Color {
  const share = 0.65 * bumps(x / size, z / size, 3) + 0.35 * bumps((x / size) * 3.7, (z / size) * 3.7, 4);
  return GRASS_DARK.clone().lerp(GRASS, share * 1.35 - 0.1);
}

export interface Ridge {
  /** How far away it stands, and how high it is. */
  out: number;
  high: number;
  color: Color;
}
/**
 * Rows of hills on the horizon, one behind the other. In a flat view, which has no perspective, they would tower over the
 * scene, so there they are drawn as low as they look from afar.
 */
export function ridges(rows: readonly Ridge[], y = 0, waves = 9): Group {
  const group = new Group();
  for (const [n, { out, high, color }] of rows.entries()) {
    const pieces = 120;
    const at: number[] = [];
    const faces: number[] = [];
    for (let i = 0; i <= pieces; i++) {
      const turn = (2 * Math.PI * i) / pieces;
      const share = (i % pieces) / pieces;
      // Two sizes of waves that close after one turn.
      const wave = (many: number, salt: number) => {
        const x = share * many;
        const [a, b] = [scatter(Math.floor(x) % many, salt), scatter((Math.floor(x) + 1) % many, salt)];
        const t = x - Math.floor(x);
        return a + (b - a) * t * t * (3 - 2 * t);
      };
      const top = high * (0.25 + 0.6 * wave(waves + n * 4, 31 + n) + 0.15 * wave(waves * 4 + 3, 41 + n));
      at.push(
        out * Math.cos(turn),
        -0.12 * high,
        out * Math.sin(turn),
        out * Math.cos(turn),
        top,
        out * Math.sin(turn),
      );
      if (i < pieces) faces.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    geometry.setIndex(faces);
    const hill = new Mesh(geometry, new MeshBasicMaterial({ color, side: DoubleSide, fog: false }));
    hill.position.y = y;
    hill.renderOrder = -9 + n * 0.1;
    hill.frustumCulled = false;
    hill.onBeforeRender = (_, __, camera) => {
      const low = (camera as OrthographicCamera).isOrthographicCamera ? 8 / (8 + out) : 1;
      hill.matrixWorld.compose(hill.position, hill.quaternion, new Vector3(1, low, 1));
    };
    group.add(hill);
  }
  return group;
}

/** What a flat view from the side sees under the ground: the land, cut through at `z`. */
export function soil(y: number, z: number, wide = 120, color = 0x8b7a5a): Mesh {
  const cut = new Mesh(new PlaneGeometry(wide, 24), new MeshLambertMaterial({ color }));
  cut.position.set(0, y - 12.01, z);
  return cut;
}

/** The pictures of clouds: each is so many dots wide and high, and so many of them stand on top of each other. */
const [WIDE, HIGH, KINDS] = [512, 256, 3];
/** Billows on a cloud: how many side by side, and how high. */
const BILLOWS = [
  [9, 0.5],
  [19, 0.35],
  [41, 0.2],
  [83, 0.12],
] as const;

/** Three clouds with round heads and level floors, in the sun from the upper left. */
function cloudPictures(top: string, base: string): DataTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH * KINDS });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  const share = (value: number) => Math.min(1, Math.max(0, value));
  // First how far each place bulges toward the viewer: heaps of balls, of which the nearest one counts.
  if (pen) pen.globalCompositeOperation = 'lighten';
  for (let i = 0; pen && i < 60 * KINDS; i++) {
    const [kind, n] = [i % KINDS, Math.floor(i / KINDS)];
    const along = scatter(n, 51 + kind);
    const heap = Math.sin(Math.PI * along) ** 0.7 * (0.5 + 0.5 * Math.sin(8 * along + 2.2 * kind) ** 2);
    const r = 20 + 44 * heap * (0.4 + 0.6 * scatter(n, 61 + kind));
    const x = 76 + along * (WIDE - 152);
    const y = HIGH * (kind + 0.72) - r * 0.55 - 92 * heap * scatter(n, 71 + kind);
    const ball = pen.createRadialGradient(x, y, 0, x, y, r);
    for (const out of [0, 0.3, 0.5, 0.7, 0.85, 0.95, 1]) {
      const light = Math.round(Math.sqrt(1 - out * out) * (90 + 2.4 * r));
      ball.addColorStop(out, `rgb(${light},${light},${light})`);
    }
    pen.fillStyle = ball;
    pen.beginPath();
    pen.arc(x, y, r, 0, 7);
    pen.fill();
  }
  const pixels = new Uint8Array(WIDE * HIGH * KINDS * 4);
  if (pen) pixels.set(pen.getImageData(0, 0, WIDE, HIGH * KINDS).data);
  // Then smaller billows, which also push the outline in and out.
  const small = billows(256, BILLOWS);
  const bulge = new Float32Array(WIDE * HIGH * KINDS);
  for (let y = 0, k = 0; y < HIGH * KINDS; y++)
    for (let x = 0; x < WIDE; x++, k++) {
      // Turned by an angle, so that their rows don't show.
      const bump = small[((y * 0.8 - x * 0.6) & 255) * 256 + ((x * 0.8 + y * 0.6) & 255)] as number;
      const ball = pixels[(k + Math.trunc((bump - 0.45) * 26) * (WIDE + 1)) * 4] ?? 0;
      if (ball > 0) bulge[k] = ball / 255 - 0.3 * bump;
    }
  const [dark, bright] = [base, top].map((hex) => new Color(hex).convertLinearToSRGB().multiplyScalar(255)) as [
    Color,
    Color,
  ];
  const [r, g, b] = [bright.r - dark.r, bright.g - dark.g, bright.b - dark.b];
  for (let y = 0, k = 0; y < HIGH * KINDS; y++) {
    const up = 1 - (y % HIGH) / HIGH;
    const floor = share((up - 0.25) * 9);
    for (let x = 0; x < WIDE; x++, k++) {
      const here = bulge[k] as number;
      // Where nothing is seen there is still a colour, or the edges would be dark.
      const lit = share(0.25 + (here - (bulge[k - WIDE * 4 - 4] ?? 0)) * 2.2 + (up - 0.32) * 1.7);
      pixels[k * 4] = dark.r + r * lit;
      pixels[k * 4 + 1] = dark.g + g * lit;
      pixels[k * 4 + 2] = dark.b + b * lit;
      pixels[k * 4 + 3] = 255 * share((here - 0.06) * 4) * floor;
    }
  }
  const picture = new DataTexture(pixels, WIDE, HIGH * KINDS);
  picture.colorSpace = SRGBColorSpace;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

/** Clouds far away: pictures that face the middle. Each place is x, y, z and how wide. */
export function clouds(
  places: readonly (readonly [x: number, y: number, z: number, wide: number])[],
  { top = '#ffffff', base = '#c9d8e4', opacity = 0.95 } = {},
): Mesh {
  const map = cloudPictures(top, base);
  const [at, uv, faces]: [number[], number[], number[]] = [[], [], []];
  for (const [i, [x, y, z, size]] of places.entries()) {
    const far = Math.hypot(x, z) || 1;
    const [rx, rz] = [(-z / far) * (size / 2), (x / far) * (size / 2)];
    const up = size / 4;
    const kind = i % KINDS;
    const [v0, v1] = [(kind + 1) / KINDS, kind / KINDS];
    const k = i * 4;
    at.push(x - rx, y - up, z - rz, x + rx, y - up, z + rz, x + rx, y + up, z + rz, x - rx, y + up, z - rz);
    uv.push(0, v0, 1, v0, 1, v1, 0, v1);
    faces.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  const material = new MeshBasicMaterial({
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
    toneMapped: false, // like the sky behind them
  });
  material.addEventListener('dispose', () => map.dispose());
  const all = new Mesh(geometry, material);
  all.renderOrder = -9.5;
  all.frustumCulled = false;
  return all;
}

/** Pines with snow on their branches, or with other light tips. Each place is x, z and how tall. */
export function pines(
  places: readonly (readonly [x: number, z: number, tall: number])[],
  height: (x: number, z: number) => number,
  tips = '#f4f8fb',
): InstancedMesh {
  const [needles, snow, bark] = ['#3d5c4b', tips, '#6b5341'].map((hex) => new Color(hex)) as [Color, Color, Color];
  const parts = [
    [0.27, 0.42, 0.3],
    [0.21, 0.38, 0.52],
    [0.14, 0.34, 0.74],
  ].map(([wide, high, y], i) => {
    const cone = new ConeGeometry(wide, high, 9, 3, true).rotateY(i).translate(0, y as number, 0);
    const at = cone.getAttribute('position');
    const paint: number[] = [];
    for (let k = 0; k < at.count; k++) {
      // Snow lies on the upper side of every branch, and more on some sides than on others.
      const up = (at.getY(k) - (y as number)) / (high as number) + 0.5;
      const side = 0.25 * scatter(k % 10, 90 + i);
      needles
        .clone()
        .lerp(snow, Math.min(1, Math.max(0, up * 2.8 - 1.25 + side * 2.6)))
        .toArray(paint, k * 3);
    }
    return cone.setAttribute('color', new Float32BufferAttribute(paint, 3));
  });
  const stem = new CylinderGeometry(0.03, 0.04, 0.16, 6).translate(0, 0.06, 0);
  const count = stem.getAttribute('position').count;
  stem.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => bark.toArray()).flat(), 3));
  const all = [...parts, stem];
  const trees = new InstancedMesh(mergeGeometries(all), new MeshLambertMaterial({ vertexColors: true }), places.length);
  for (const part of all) part.dispose();
  const place = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  for (const [i, [x, z, tall]] of places.entries()) {
    const wide = tall * (0.8 + 0.4 * scatter(i, 5));
    turn.setFromAxisAngle(up, scatter(i, 6) * 6.3);
    trees.setMatrixAt(i, place.compose(new Vector3(x, height(x, z), z), turn, new Vector3(wide, tall, wide)));
  }
  return trees;
}

export interface House {
  x: number;
  z: number;
  /** The height of the ground, and which way the front looks: 0 is toward +z. */
  y?: number;
  turn?: number;
  /** 1 is 9 m wide and 8 m deep. */
  size?: number;
  floors?: 1 | 2;
}
const WALLS = ['#f3efe6', '#e9e2d3', '#f6f4ef', '#dfe3e2', '#efe6d8'].map((hex) => new Color(hex));
const ROOFS = ['#6e5a50', '#5a5f66', '#7d6656', '#4f565e'].map((hex) => new Color(hex));
const PANE = new Color('#4b5b69');
const LAMP = new Color('#ffd257');

/** Plain houses, in metres. `light` turns lamps on behind this many of their windows, spread over all houses. */
export class Houses extends Group {
  readonly windows: number;
  private readonly panes: InstancedMesh;
  private readonly order: number[];
  private lit = -1;

  constructor(houses: readonly House[]) {
    super();
    const shapes: BufferGeometry[] = [];
    const panes: Matrix4[] = [];
    const paint = (shape: BufferGeometry, color: Color) => {
      const plain = shape.index ? shape.toNonIndexed() : shape;
      const count = plain.getAttribute('position').count;
      plain.setAttribute(
        'color',
        new Float32BufferAttribute(Array.from({ length: count }, () => color.toArray()).flat(), 3),
      );
      plain.deleteAttribute('uv');
      plain.computeVertexNormals();
      return plain;
    };
    const place = new Matrix4();
    const up = new Vector3(0, 1, 0);
    for (const [i, { x, z, y = 0, turn = 0, size = 1, floors = i % 3 ? 2 : 1 }] of houses.entries()) {
      place.compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(up, turn), new Vector3(size, size, size));
      const high = floors * 2.8 + 0.4;
      const wall = WALLS[i % WALLS.length] as Color;
      const roof = ROOFS[(i * 3) % ROOFS.length] as Color;
      const [w, d, top] = [4.5, 4, high + 3];
      const gable = (x0: number) => [x0, high, -d, x0, high, d, x0, top, 0];
      const side = new BufferGeometry();
      const [left, right] = [gable(-w), gable(w)];
      side.setAttribute(
        'position',
        new Float32BufferAttribute([...left, ...right.slice(3, 6), ...right.slice(0, 3), ...right.slice(6)], 3),
      );
      const cover = new BufferGeometry();
      const [e, o] = [0.5, 0.55]; // how far the roof stands out
      const [low, ridge] = [high - o * 0.75, top + 0.12];
      const slope = (s: number) => [
        [-w - e, low, s * (d + o)],
        [w + e, low, s * (d + o)],
        [w + e, ridge, 0],
        [-w - e, ridge, 0],
      ];
      const corners = [slope(1), slope(-1).reverse()].flatMap((c) =>
        [0, 1, 2, 0, 2, 3].flatMap((k) => c[k] as number[]),
      );
      cover.setAttribute('position', new Float32BufferAttribute(corners, 3));
      for (const [shape, color] of [
        [new BoxGeometry(w * 2, high + 1.5, d * 2).translate(0, (high - 1.5) / 2, 0), wall],
        [side, wall],
        [cover, roof],
        [new BoxGeometry(0.8, 2, 0.8).translate(w * 0.5, top - 0.2, -d * 0.35), roof],
        [new BoxGeometry(1.1, 2.1, 0.12).translate(-0.4, 1.05, d), roof],
      ] as const)
        shapes.push(paint(shape, color).applyMatrix4(place));
      const pane = (px: number, py: number, pz: number, around: number) =>
        panes.push(place.clone().multiply(new Matrix4().makeRotationY(around).setPosition(px, py, pz)));
      for (let floor = 0; floor < floors; floor++) {
        const py = 1.75 + floor * 2.8;
        for (const px of floor ? [-3, -0.4, 2.4] : [-2.9, 2.4]) {
          pane(px, py, d + 0.05, 0);
          pane(-px, py, -d - 0.05, Math.PI);
        }
        for (const s of [-1, 1]) pane(s * (w + 0.05), py, 0.8, (s * Math.PI) / 2);
      }
    }
    const walls = new Mesh(mergeGeometries(shapes), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
    for (const shape of shapes) shape.dispose();
    walls.castShadow = walls.receiveShadow = true;
    // A lit window means something, so film may not bleach its yellow.
    const glass = new MeshBasicMaterial({ toneMapped: false });
    this.panes = new InstancedMesh(new PlaneGeometry(1.25, 1.35), glass, panes.length);
    for (const [i, at] of panes.entries()) this.panes.setMatrixAt(i, at);
    this.windows = panes.length;
    this.order = panes.map((_, i) => i).sort((a, b) => scatter(a, 81) - scatter(b, 81));
    this.add(walls, this.panes);
    this.light(0);
  }

  light(count: number): void {
    const now = Math.round(Math.min(this.windows, Math.max(0, count)));
    if (now === this.lit) return;
    this.lit = now;
    for (const [n, i] of this.order.entries()) this.panes.setColorAt(i, n < now ? LAMP : PANE);
    if (this.panes.instanceColor) this.panes.instanceColor.needsUpdate = true;
  }
}
