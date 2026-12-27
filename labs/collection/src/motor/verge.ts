import { bumps, GroundMesh, scatter } from '@nablara/scene/pieces';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  type Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';

/** The grass comes again after this many metres. */
export const PATCH = 48;
/** The picture of the turf is this wide, m. */
const TURF = 3.2;
/** Where the grass begins, and where the wall stands, in metres from the edge of the road. */
const [EDGE, WALL] = [0.5, 9.5];
/** How light the grass is in the sun, for blades that no light is worked out for. */
const SUNNY = 0.98;
const GREEN = new Color('#5f7d34');

type Pen = CanvasRenderingContext2D;
type Level = (side: number, out: number) => readonly [y: number, z: number];

/**
 * How the grass differs from place to place, as a share of its usual colour: lush in the ditch, dry and yellow in patches, and
 * dusty by the road.
 */
function mood(x: number, out: number, side: number): Color {
  const at = ((x % PATCH) + PATCH) % PATCH;
  // Both ends of a patch have to match, so it goes round in a circle.
  const turn = (at / PATCH) * 2 * Math.PI;
  const [a, b] = [7.6 * Math.cos(turn) + 20, 7.6 * Math.sin(turn) + 20 + 40 * side];
  const [wide, fine] = [bumps(a / 4.6, b / 4.6 + out / 4.2, 6), bumps(a * 1.3, b * 1.3 + out / 1.1, 9)];
  const dry = Math.min(1, Math.max(0, 1.7 * wide - 0.55 + 0.35 * fine + (out < 1.1 ? 0.35 * (1.1 - out) : 0)));
  const wet = Math.max(0, 1 - Math.abs(out - 1.7) / 1.1);
  const light = 0.78 + 0.36 * fine;
  return new Color(
    light * (0.9 + 0.75 * dry - 0.16 * wet),
    light * (0.98 + 0.22 * dry - 0.04 * wet),
    light * (0.9 + 0.35 * dry),
  );
}

/** One blade, from its foot to its tip, darker below. */
function blade(pen: Pen, x: number, y: number, long: number, lean: number, wide: number, low: string, high: string) {
  const [tx, ty] = [x + long * Math.sin(lean), y - long * Math.cos(lean)];
  const [mx, my] = [x + long * 0.5 * Math.sin(lean * 0.35), y - long * 0.62];
  const paint = pen.createLinearGradient(0, y, 0, y - long);
  paint.addColorStop(0, low);
  paint.addColorStop(0.75, high);
  pen.fillStyle = paint;
  pen.beginPath();
  pen.moveTo(x - wide / 2, y);
  pen.quadraticCurveTo(mx - wide / 2, my, tx, ty);
  pen.quadraticCurveTo(mx + wide / 2, my, x + wide / 2, y);
  pen.fill();
}

const picture = (wide: number, high: number, draw: (pen: Pen) => void): CanvasTexture => {
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d');
  if (pen) draw(pen);
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  return made;
};

/** Turf as one sees it from above: many short blades over a dark ground. It goes on at its edges, and has no colour of its own. */
function turf(): CanvasTexture {
  const size = 512;
  const made = picture(size, size, (pen) => {
    pen.fillStyle = '#b3b4a4';
    pen.fillRect(0, 0, size, size);
    for (let i = 0; i < 9500; i++) {
      const light = Math.round(158 + 96 * scatter(i, 303) * (0.35 + 0.65 * (i / 9500)));
      const [x, y] = [scatter(i, 301) * size, scatter(i, 302) * size];
      const turn = -Math.PI / 2 + 2.6 * (scatter(i, 304) - 0.5);
      const long = 7 + 13 * scatter(i, 305);
      pen.strokeStyle = `rgb(${light + 6 * scatter(i, 306)},${light},${light * 0.9})`;
      pen.lineWidth = 1 + 1.1 * scatter(i, 307);
      for (const [dx, dy] of [
        [0, 0],
        [x < 24 ? size : -size, 0],
        [0, y < 24 ? size : -size],
      ] as const) {
        pen.beginPath();
        pen.moveTo(x + dx, y + dy);
        pen.lineTo(x + dx + long * Math.cos(turn), y + dy + long * Math.sin(turn));
        pen.stroke();
      }
    }
  });
  made.wrapS = made.wrapT = RepeatWrapping;
  made.anisotropy = 2;
  return made;
}

/** The ground on both sides of the road, `round` metres long, in rows that follow the ditch. */
export function ground(round: number, outs: readonly number[], level: Level): Mesh {
  const sheet = new GroundMesh();
  const across = 45;
  for (const side of [1, -1]) {
    const rows = side > 0 ? outs : [...outs].reverse();
    const at = (i: number) => (i / (across - 1) - 0.5) * round;
    sheet.sheet(
      across,
      rows.length,
      (i, j) => [at(i), ...level(side, rows[j] as number)],
      (i, j) => GREEN.clone().multiply(mood(at(i), rows[j] as number, side)),
    );
  }
  const mesh = sheet.mesh();
  const place = mesh.geometry.getAttribute('position');
  const uv = new Float32Array(place.count * 2);
  for (let k = 0; k < place.count; k++) uv.set([place.getX(k) / TURF, place.getZ(k) / TURF], 2 * k);
  mesh.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  mesh.material.dispose();
  const map = turf();
  const look = new MeshLambertMaterial({ map, color: new Color().setScalar(1.5), vertexColors: true });
  look.addEventListener('dispose', () => map.dispose());
  mesh.material = look;
  mesh.receiveShadow = false; // the car’s shadow ends on the road
  return mesh;
}

/** The kinds of tufts, side by side in one picture: short grass, long grass with seeds, daisies, and grass with clover. */
const KINDS = 4;
function drawTufts(pen: Pen): void {
  const size = 256;
  const greens = [
    ['#2b4218', '#7d9c44'],
    ['#30481b', '#8fae50'],
    ['#263c18', '#6a8c3c'],
    ['#4a4c25', '#b9ae6c'],
  ] as const;
  const stem = (n: number, x: number, long: number, lean: number, color: string): [number, number] => {
    pen.strokeStyle = color;
    pen.lineWidth = 2.4;
    pen.beginPath();
    pen.moveTo(x, size);
    const [tx, ty] = [x + long * Math.sin(lean), size - long * Math.cos(lean)];
    pen.quadraticCurveTo(x + 8 * (scatter(n, 320) - 0.5), size - long * 0.6, tx, ty);
    pen.stroke();
    return [tx, ty];
  };
  for (let kind = 0; kind < KINDS; kind++) {
    pen.save();
    pen.beginPath();
    pen.rect(kind * size, 0, size, size);
    pen.clip();
    pen.translate(kind * size, 0);
    const n = (i: number) => i + 400 * kind;
    const [count, least, most] = ([
      [95, 60, 190],
      [70, 90, 215],
      [80, 45, 135],
      [90, 45, 150],
    ][kind] ?? [80, 50, 150]) as [number, number, number];
    if (kind === 1)
      for (let i = 0; i < 13; i++) {
        // Dry stems with seeds.
        const [x, lean] = [size * (0.22 + 0.56 * scatter(n(i), 311)), 0.7 * (scatter(n(i), 312) - 0.5)];
        const long = 170 + 74 * scatter(n(i), 313);
        const [tx, ty] = stem(n(i), x, long, lean, '#a59a5e');
        for (let k = 0; k < 9; k++) {
          pen.fillStyle = k % 2 ? '#cdbd84' : '#a8965c';
          pen.beginPath();
          const [sx, sy] = [tx - k * 5 * Math.sin(lean), ty + k * 5 * Math.cos(lean)];
          pen.ellipse(sx + (k % 2 ? 3.4 : -3.4), sy, 2.6, 6, lean + (k % 2 ? 0.5 : -0.5), 0, 7);
          pen.fill();
        }
      }
    for (let i = 0; i < count; i++) {
      const spread = scatter(n(i), 321) - 0.5;
      const x = size * (0.5 + 0.72 * spread);
      const lean = 1.15 * spread + 0.75 * (scatter(n(i), 322) - 0.5);
      // Long blades stand in the middle and behind.
      const long =
        (least + (most - least) * scatter(n(i), 323)) *
        (1.1 - 0.75 * Math.abs(spread) * 2 * 0.6) *
        (1.1 - 0.4 * (i / count));
      const [low, high] = greens[scatter(n(i), 324) > 0.86 ? 3 : i % 3] as readonly [string, string];
      blade(pen, x, size + 2, long, lean, 6 + 5 * scatter(n(i), 325), low, high);
    }
    if (kind === 2)
      for (let i = 0; i < 9; i++) {
        // Daisies.
        const [x, lean] = [size * (0.16 + 0.68 * scatter(n(i), 331)), 0.6 * (scatter(n(i), 332) - 0.5)];
        const [tx, ty] = stem(n(i), x, 90 + 110 * scatter(n(i), 333), lean, '#6f8a40');
        const flat = 0.45 + 0.4 * scatter(n(i), 334);
        pen.save();
        pen.translate(tx, ty);
        pen.scale(1, flat);
        for (let k = 0; k < 13; k++) {
          pen.rotate((2 * Math.PI) / 13);
          pen.fillStyle = k % 3 ? '#f4f3ea' : '#dcdccf';
          pen.beginPath();
          pen.ellipse(0, -9, 2.9, 7.5, 0, 0, 7);
          pen.fill();
        }
        pen.fillStyle = '#d9ad2b';
        pen.beginPath();
        pen.arc(0, 0, 5, 0, 7);
        pen.fill();
        pen.restore();
      }
    if (kind === 3)
      for (let i = 0; i < 46; i++) {
        // Clover: three round leaves, and a few pale flowers.
        const [x, y] = [size * (0.08 + 0.84 * scatter(n(i), 341)), size - 14 - 78 * scatter(n(i), 342)];
        if (i > 38) {
          pen.fillStyle = i % 2 ? '#d9c3d6' : '#e9dfe4';
          pen.beginPath();
          pen.arc(x, y - 34, 7.5, 0, 7);
          pen.fill();
          continue;
        }
        pen.fillStyle = ['#4f7a35', '#5f8c3f', '#3f672c'][i % 3] as string;
        for (let k = 0; k < 3; k++) {
          const turn = (k / 3) * 2 * Math.PI + scatter(n(i), 343);
          pen.beginPath();
          pen.ellipse(x + 6.5 * Math.cos(turn), y + 4.6 * Math.sin(turn), 6.4, 4.8, turn, 0, 7);
          pen.fill();
        }
      }
    pen.restore();
  }
}

/** How much of its picture a kind fills from below. The rest is clear, and would only cost time. */
const TOPS = [0.84, 1, 0.86, 0.68];

/** Two cards through each other that lean apart a little so they also hold from above. `kind` is their picture. */
function tuft(kind: number): BufferGeometry {
  const [places, uv, index] = [[], [], []] as [number[], number[], number[]];
  for (const [n, turn] of [0.3, 1.85].entries()) {
    const [x, z] = [Math.cos(turn) / 2, Math.sin(turn) / 2];
    const top = TOPS[kind] ?? 1;
    const lean = (n ? 0.4 : -0.4) * top;
    places.push(-x, 0, -z, x, 0, z, x - lean * z, top, z + lean * x, -x - lean * z, top, -z + lean * x);
    const [left, right] = [(kind + 0.01) / KINDS, (kind + 0.99) / KINDS];
    uv.push(left, 0, right, 0, right, top, left, top);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + 4 * n));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
}

/** Tufts of grass and flowers for one patch of road, one mesh for each kind. */
export function tufts(level: Level): InstancedMesh[] {
  const map = picture(256 * KINDS, 256, drawTufts);
  const look = new MeshBasicMaterial({ map, side: DoubleSide, alphaTest: 0.42 });
  look.addEventListener('dispose', () => map.dispose());
  const kinds = Array.from({ length: KINDS }, () => [] as [Matrix4, Color][]);
  const up = new Vector3(0, 1, 0);
  const put = (n: number, side: number, x: number, out: number, tall: number, kind: number) => {
    const [y, z] = level(side, out);
    const high = tall * (0.75 + 0.5 * scatter(n, 351));
    const wide = high * (kind === 1 ? 0.95 : 1.25) * (0.85 + 0.3 * scatter(n, 352));
    const at = new Matrix4().compose(
      new Vector3(x, y - 0.02, z),
      new Quaternion().setFromAxisAngle(up, 6.3 * scatter(n, 353)),
      new Vector3(wide, high, wide),
    );
    kinds[kind]?.push([at, mood(x, out, side).multiplyScalar(SUNNY)]);
  };
  for (const side of [1, -1]) {
    let n = side > 0 ? 0 : 5000;
    const along = () => (scatter(n, 361) - 0.5) * PATCH;
    // The ragged edge of the grass by the road, and what has grown long in the ditch.
    for (let i = 0; i < 280; i++, n++)
      put(n, side, along(), EDGE + 0.12 + 0.55 * scatter(n, 362) ** 1.6, 0.2, scatter(n, 363) > 0.8 ? 3 : 0);
    for (let i = 0; i < 280; i++, n++) {
      const pick = scatter(n, 363);
      put(n, side, along(), 1.1 + 1.9 * scatter(n, 362), 0.36, pick > 0.72 ? 1 : pick > 0.58 ? 2 : pick > 0.45 ? 3 : 0);
    }
    for (let i = 0; i < 310; i++, n++) {
      const pick = scatter(n, 363);
      put(n, side, along(), 2.8 + 6 * scatter(n, 362), 0.34, pick > 0.8 ? 1 : pick > 0.66 ? 2 : pick > 0.5 ? 3 : 0);
    }
    // Nobody mows at the foot of the wall.
    for (let i = 0; i < 130; i++, n++)
      put(n, side, along(), WALL - 0.3 - 0.35 * scatter(n, 362), 0.52, scatter(n, 363) > 0.45 ? 1 : 0);
  }
  return kinds.map((list, kind) => {
    const many = new InstancedMesh(tuft(kind), look, list.length);
    for (const [k, [at, color]] of list.entries()) {
      many.setMatrixAt(k, at);
      many.setColorAt(k, color);
    }
    return many;
  });
}
