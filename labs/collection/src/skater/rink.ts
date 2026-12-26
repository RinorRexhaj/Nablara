import { bumps, clouds, GroundMesh, PAINT, pines, scatter } from '@nablara/scene/pieces';
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** An ice rink in the open air, in metres. The skater turns on 0, 0. */
const RINK = { left: -13, right: 13, back: -5.6, front: 16, corner: 4.5 };
const SNOW = new Color('#eef4f9');
const ROCK = new Color('#66727f');

const [HALF_X, HALF_Z] = [(RINK.right - RINK.left) / 2, (RINK.front - RINK.back) / 2];
const [MID_X, MID_Z] = [(RINK.right + RINK.left) / 2, (RINK.front + RINK.back) / 2];
/** Points along the edge of the ice, against the clock as seen from above, and which way is out. */
const EDGE = (() => {
  const { corner } = RINK;
  const points: { x: number; z: number; out: [number, number] }[] = [];
  const add = (x: number, z: number, a: number) => points.push({ x, z, out: [Math.cos(a), Math.sin(a)] });
  const [cx, cz] = [HALF_X - corner, HALF_Z - corner];
  for (const [i, [sx, sz]] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].entries()) {
    const from = (i * Math.PI) / 2;
    for (let k = 0; k <= 10; k++) {
      const a = from + (k / 10) * (Math.PI / 2);
      add(MID_X + (sx as number) * cx + corner * Math.cos(a), MID_Z + (sz as number) * cz + corner * Math.sin(a), a);
    }
    // The straight side after this corner.
    const last = points.at(-1) as (typeof points)[number];
    const long = i % 2 ? 2 * cz : 2 * cx;
    const count = Math.round(long / 1.6);
    const end = from + Math.PI / 2;
    for (let k = 1; k < count; k++)
      add(last.x - Math.sin(end) * ((k * long) / count), last.z + Math.cos(end) * ((k * long) / count), end);
  }
  return points;
})();

/** Snow: level round the rink, then a wood on low hills, then mountains. */
const height = (x: number, z: number) => {
  const far = Math.max(0, Math.hypot((x - MID_X) / 1.15, z - MID_Z) - 14);
  const hills = Math.min(1, far / 22) ** 1.6 * 4.2 * bumps(x / 13, z / 13, 5);
  const high = Math.max(0, far - 24);
  // They fall away again at the back, so that nobody sees where the land ends.
  const peaks =
    Math.min(1, high / 26, Math.max(0, (46 - high) / 12)) ** 1.3 *
    (2 + 19 * bumps(x / 15, z / 15, 8) ** 1.4 + 6 * bumps(x / 5.5, z / 5.5, 9));
  return hills + peaks;
};

function snow(): Mesh {
  const ground = new GroundMesh();
  const rings = 34;
  const place = (i: number, j: number): [number, number, number] => {
    const { x, z, out } = EDGE[i % EDGE.length] as (typeof EDGE)[number];
    const share = j / (rings - 1);
    const far = 0.18 + 62 * share ** 1.9;
    const [px, pz] = [x + out[0] * far, z + out[1] * far];
    return [px, j ? height(px, pz) + 0.12 * (1 - share) : 0.02, pz];
  };
  // The points go against the clock, so the sheet is laid from the last to the first.
  const n = EDGE.length;
  ground.sheet(
    n + 1,
    rings,
    (i, j) => place(n - i, j),
    (i, j) => {
      const [x, y, z] = place(n - i, j);
      const steep = Math.hypot(height(x + 0.8, z) - y, height(x, z + 0.8) - y) / 0.8;
      const bare = y > 6 ? Math.min(1, Math.max(0, steep * 1.5 - 0.7 + 0.7 * (bumps(x / 3, z / 3, 6) - 0.5))) : 0;
      return SNOW.clone().lerp(ROCK, bare);
    },
  );
  return ground.mesh();
}

/** Boards all round, a rail on them, and glass behind the skater. */
function boards(): { solid: Mesh; glass: Mesh } {
  const shapes: BufferGeometry[] = [];
  const panes: BufferGeometry[] = [];
  const paint = (shape: BufferGeometry, color: Color) => {
    const count = shape.getAttribute('position').count;
    return shape.setAttribute(
      'color',
      new Float32BufferAttribute(Array.from({ length: count }, () => color.toArray()).flat(), 3),
    );
  };
  const [white, kick, rail, post] = [PAINT, new Color('#d9b64e'), new Color('#33424f'), new Color('#9fb0bd')];
  const n = EDGE.length;
  for (const [i, a] of EDGE.entries()) {
    const b = EDGE[(i + 1) % n] as typeof a;
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const long = Math.hypot(dx, dz) + 0.02;
    if (long < 0.05) continue;
    const turn = Math.atan2(-dz, dx);
    const put = (shape: BufferGeometry, y: number) =>
      shape.rotateY(turn).translate((a.x + b.x) / 2, y, (a.z + b.z) / 2);
    shapes.push(
      paint(put(new BoxGeometry(long, 0.98, 0.09), 0.66), white),
      paint(put(new BoxGeometry(long, 0.18, 0.1), 0.09), kick),
      paint(put(new BoxGeometry(long, 0.07, 0.15), 1.17), rail),
    );
    if (i % 2 === 0) shapes.push(paint(new CylinderGeometry(0.03, 0.03, 1.1, 6).translate(a.x, 1.75, a.z), post));
    panes.push(put(new BoxGeometry(long, 1.05, 0.02), 1.74));
  }
  const solid = new Mesh(mergeGeometries(shapes), new MeshLambertMaterial({ vertexColors: true }));
  const glass = new Mesh(
    mergeGeometries(panes),
    new MeshBasicMaterial({ color: 0xe6f3fb, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  for (const shape of [...shapes, ...panes]) shape.dispose();
  solid.receiveShadow = true;
  return { solid, glass };
}

/** The ice lets the picture of everything that stands on it shine through from below. It has the marks of many blades. */
function ice(): Mesh {
  const outline = new Shape();
  for (const [i, { x, z }] of EDGE.entries()) i ? outline.lineTo(x, -z) : outline.moveTo(x, -z);
  const geometry = new ShapeGeometry(outline).rotateX(-Math.PI / 2);
  const at = geometry.getAttribute('position');
  const size = 34;
  const uv = Array.from({ length: at.count }, (_, i) => [at.getX(i) / size + 0.5, 0.5 - at.getZ(i) / size]).flat();
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const canvas = Object.assign(document.createElement('canvas'), { width: 2048, height: 2048 });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = '#e6f1f8';
    pen.fillRect(0, 0, 2048, 2048);
    pen.scale(2048 / size, 2048 / size);
    pen.translate(size / 2, size / 2);
    // A circle and a line, painted under the ice in a pale tone.
    pen.strokeStyle = '#b3c8d8';
    pen.lineWidth = 0.08;
    pen.beginPath();
    pen.arc(0, 0, 3.6, 0, 7);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(-20, 0);
    pen.lineTo(20, 0);
    pen.stroke();
    // Long curves of skaters who were here before.
    pen.lineCap = 'round';
    for (let i = 0; i < 240; i++) {
      const r = 1 + 9 * scatter(i, 1) ** 2;
      const from = scatter(i, 2) * 7;
      pen.strokeStyle = scatter(i, 3) > 0.4 ? 'rgba(255,255,255,.75)' : 'rgba(150,176,196,.4)';
      pen.lineWidth = 0.018 + 0.02 * scatter(i, 4);
      pen.beginPath();
      pen.arc(26 * (scatter(i, 5) - 0.5), 30 * (scatter(i, 6) - 0.4), r, from, from + 0.4 + 1.6 * scatter(i, 7));
      pen.stroke();
    }
    // Where the spin is: small circles, one over the other.
    for (let i = 0; i < 26; i++) {
      pen.strokeStyle = 'rgba(255,255,255,.8)';
      pen.lineWidth = 0.014;
      pen.beginPath();
      pen.arc(0.05 * (scatter(i, 8) - 0.5), 0.05 * (scatter(i, 9) - 0.5), 0.06 + 0.16 * scatter(i, 10), 0, 7);
      pen.stroke();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshLambertMaterial({ map, transparent: true, opacity: 0.8 });
  material.addEventListener('dispose', () => map.dispose());
  const sheet = new Mesh(geometry, material);
  sheet.receiveShadow = true;
  return sheet;
}

/** Clouds on all sides. */
export const SKY = [
  [-34, 25, -52, 26],
  [18, 29, -56, 30],
  [52, 22, -28, 24],
  [-58, 24, 4, 26],
  [36, 26, 46, 28],
  [-30, 27, 50, 26],
] as const;

/** A simple rink with pines around it, all by code. `mirrored` belongs under the ice, upside down. */
export function rink(): { all: Group; mirrored: Group } {
  const { solid, glass } = boards();
  const places = Array.from({ length: 230 }, (_, i) => {
    const turn = scatter(i, 21) * 2 * Math.PI;
    const far = 17 + 26 * scatter(i, 22) ** 1.3;
    return [MID_X + far * 1.15 * Math.cos(turn), MID_Z + far * Math.sin(turn), 3.4 + 3 * scatter(i, 23)] as const;
  });
  const wood = pines(places, height);
  const sky = clouds(SKY, { base: '#d3e0ea' });
  const mirrored = new Group();
  mirrored.scale.y = -1;
  mirrored.add(new Mesh(solid.geometry, solid.material));
  return { all: new Group().add(snow(), solid, glass, wood, ice(), sky), mirrored };
}
