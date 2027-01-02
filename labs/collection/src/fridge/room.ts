import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from 'three';
import { flooring } from '../shared/home.ts';
import { painted } from '../shared/shapes.ts';

/** The kitchen in metres. It fits around the furniture from assets/home/build_home.py. */
export const SIZE = { left: -4, right: 4, far: -2.9, near: 4.75 } as const;
/** The wall behind the fridge: its side toward the kitchen, its other side, and where it ends. */
export const BEHIND = { from: -0.74, to: -0.62, end: 0.36 } as const;
export const HIGH = 2.5;
/** One over the sink, and one over the sofa. */
const WINDOWS = [
  { from: 0.66, to: 1.78, low: 1.12, high: 2.16 },
  { from: -3.1, to: -1.75, low: 0.95, high: 2.16 },
] as const;

/** What one sees through the window: a bright sky and a garden, both out of focus. */
function garden(): CanvasTexture {
  const made = document.createElement('canvas');
  made.width = made.height = 128;
  const pen = made.getContext('2d');
  if (pen) {
    const sky = pen.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, '#f6f4ec');
    sky.addColorStop(0.5, '#fbfaf3');
    sky.addColorStop(0.62, '#c8d2ac');
    sky.addColorStop(1, '#8fa871');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 128, 128);
    pen.filter = 'blur(3px)';
    for (let i = 0; i < 26; i++) {
      pen.fillStyle = ['#7f9c62', '#93ad74', '#a7bb88', '#6f8c56'][i % 4] as string;
      pen.beginPath();
      pen.arc((i * 47) % 128, 78 + ((i * 29) % 46) - (i % 5 === 0 ? 20 : 0), 8 + ((i * 7) % 9), 0, 7);
      pen.fill();
    }
  }
  const map = new CanvasTexture(made);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/**
 * The room around the furniture. Nobody looks at it from outside, because the camera stays in it. Only the wall behind the fridge can be
 * looked through from its other side, so that one sees the pipes there. `far` belongs to the wall with the windows, and `behind` to that one.
 */
export function room(): { group: Group; far: Mesh[]; behind: Mesh[] } {
  const group = new Group();
  const { left, right, far, near } = SIZE;
  const [wide, deep] = [right - left, near - far];
  const paint = new MeshLambertMaterial({ color: '#e6e1d6' });
  const plane = (w: number, h: number) => new PlaneGeometry(w, h);
  // Tiles in the kitchen, and boards where one sits.
  const edge = (BEHIND.from + BEHIND.to) / 2;
  const floors = (
    [
      ['tiles', edge, right, '#c3b8a6', 1.6],
      ['boards', left, edge, '#c4a67e', 1.9],
    ] as const
  ).map(([kind, from, to, color, size]) => {
    const shape = plane(to - from, deep).rotateX(-Math.PI / 2);
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (to - from)) / size, (uv.getY(i) * deep) / size);
    const mesh = new Mesh(shape, new MeshLambertMaterial({ map: flooring(kind), color }));
    mesh.position.set((from + to) / 2, 0, (near + far) / 2);
    return mesh;
  });

  const back = new Shape();
  back.moveTo(left, 0).lineTo(right, 0).lineTo(right, HIGH).lineTo(left, HIGH).closePath();
  for (const { from, to, low, high } of WINDOWS) {
    const hole = new Shape();
    hole.moveTo(from, low).lineTo(from, high).lineTo(to, high).lineTo(to, low).closePath();
    back.holes.push(hole);
  }
  const middle = (near + far) / 2;
  const walls = [
    new ShapeGeometry(back).translate(0, 0, far),
    plane(deep, HIGH)
      .rotateY(Math.PI / 2)
      .translate(left, HIGH / 2, middle),
    plane(deep, HIGH)
      .rotateY(-Math.PI / 2)
      .translate(right, HIGH / 2, middle),
    plane(wide, HIGH)
      .rotateY(Math.PI)
      .translate((left + right) / 2, HIGH / 2, near),
    plane(wide, deep)
      .rotateX(Math.PI / 2)
      .translate((left + right) / 2, HIGH, middle),
  ].map((shape) => new Mesh(shape, paint));

  const { from: outer, to: inner, end } = BEHIND;
  const behind: Mesh[] = [
    plane(end - far, HIGH)
      .rotateY(Math.PI / 2)
      .translate(inner, HIGH / 2, (end + far) / 2),
    plane(inner - outer, HIGH).translate(edge, HIGH / 2, end),
  ].map((shape) => new Mesh(shape, paint));

  // Small tiles between the worktop and the cupboards.
  const [{ from, to, low }] = WINDOWS;
  const band = new Shape();
  band.moveTo(inner, 0.9).lineTo(2.44, 0.9).lineTo(2.44, 1.45).lineTo(to, 1.45).lineTo(to, low).lineTo(from, low);
  band.lineTo(from, 1.45).lineTo(inner, 1.45).closePath();
  const splash = new MeshLambertMaterial({ map: flooring('tiles', 256), color: '#f4f1e8' });
  const tiled = [
    new ShapeGeometry(band).translate(0, 0, far + 0.006),
    plane(2.56, 0.6)
      .rotateY(Math.PI / 2)
      .translate(inner + 0.006, 1.2, (far - 0.34) / 2),
  ].map((shape, i) => {
    const [at, uv] = [shape.getAttribute('position'), shape.getAttribute('uv')];
    for (let k = 0; k < at.count; k++) uv.setXY(k, (i ? at.getZ(k) : at.getX(k)) / 0.6, at.getY(k) / 0.6);
    return new Mesh(shape, splash);
  });
  behind.push(tiled[1] as Mesh);

  const outside = new MeshBasicMaterial({ map: garden(), fog: false });
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const windows = WINDOWS.flatMap(({ from, to, low, high }) => {
    const m = (from + to) / 2;
    const view = plane(to - from + 1.4, high - low + 1).translate(m, (low + high) / 2, far - 0.5);
    const frame = painted([
      [
        '#f1eee6',
        [
          box(from, low, far - 0.1, to, low + 0.05, far - 0.03),
          box(from, high - 0.05, far - 0.1, to, high, far - 0.03),
          box(from, low, far - 0.1, from + 0.05, high, far - 0.03),
          box(to - 0.05, low, far - 0.1, to, high, far - 0.03),
          box(m - 0.035, low, far - 0.1, m + 0.035, high, far - 0.03),
          // The sides of the hole in the wall, and the sill.
          box(from - 0.01, low, far - 0.2, from, high, far),
          box(to, low, far - 0.2, to + 0.01, high, far),
          box(from, high, far - 0.2, to, high + 0.01, far),
          box(from - 0.04, low - 0.03, far - 0.2, to + 0.04, low, far + 0.05),
        ],
      ],
      ['#a5a9ac', [box(m + 0.045, 1.55, far - 0.03, m + 0.06, 1.68, far - 0.005)]],
    ]);
    return [new Mesh(view, outside), new Mesh(frame, new MeshLambertMaterial({ vertexColors: true }))];
  });
  for (const mesh of [...floors, ...walls, ...behind, ...tiled]) mesh.receiveShadow = true;
  group.add(...floors, ...walls, ...behind, ...tiled, ...windows);
  // Drawn after the furniture, so nothing is painted that stands behind it.
  for (const mesh of group.children) mesh.renderOrder = 1;
  return { group, far: windows, behind };
}
