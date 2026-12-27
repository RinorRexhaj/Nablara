import { bumps, GRASS, GRASS_DARK, type GroundMesh, PAINT, scatter } from '@nablara/scene/pieces';
import {
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  Color,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

/** One picture of the short grass is so many metres wide and deep. */
const PATCH = 1.9;
/** Brings back what the drawn blades take away. In a warm sun, grass is less green than on a grey day. */
const LIGHT = new Color(1.72, 1.38, 1.8);
/** The paint of the lines, which stays white in that light. */
export const CHALK = PAINT.clone().multiply(new Color(1.6 / LIGHT.r, 1.6 / LIGHT.g, 1.6 / LIGHT.b));
/** Where feet have worn the grass thin, one sees dry blades and earth. */
const DRY = new Color('#76884a');

/**
 * How light a mown band is. First the mower goes one way and then the other. Grass that leans away from you looks lighter, and
 * the change is about a hand wide.
 */
const band = (from: number, wide: number, x: number) => {
  const along = (from - x) / wide;
  const to = Math.min(along - Math.floor(along), Math.ceil(along) - along) * wide;
  const sharp = Math.min(1, to / 0.12);
  return Math.floor(along) % 2 ? 0.5 - 0.5 * sharp : 0.5 + 0.5 * sharp;
};

export interface Field {
  /** The goal line and the other end, and how far it is to the sides, m. */
  goal: number;
  far: number;
  side: number;
  /** How wide the mown bands are, m. */
  wide: number;
}

/** How light each place of the mown pitch is, and how worn it is. No two places are quite alike. */
export function mown({ goal, wide }: Field, x: number, z: number): Color {
  const color = GRASS_DARK.clone().lerp(GRASS, band(goal, wide, x));
  color.multiplyScalar(0.93 + 0.16 * bumps(x / 9 + 60, z / 7 + 60, 61) - 0.05 * bumps(x / 2.3 + 60, z / 2.3 + 60, 62));
  // In front of the goal, and at the spot for penalties.
  const uneven = 0.1 + 1.7 * bumps(x / 1.6 + 60, z / 1.6 + 60, 63);
  const mouth = Math.max(0, 1 - Math.hypot((goal - 0.9 - x) / 2.8, z / 4.4));
  const spot = Math.max(0, 1 - Math.hypot(goal - 11 - x, z) / 1.5);
  return color.lerp(DRY, Math.min(0.55, uneven * (0.8 * mouth + 0.25 * spot)));
}

/** Lays the pitch as a sheet that is finer where it is worn and where one band meets the next. */
export function lay(ground: GroundMesh, field: Field): void {
  const { goal, far, side, wide } = field;
  const xs = new Set([goal, far]);
  for (let edge = goal; edge > far; edge -= wide)
    for (const off of [0.12, -0.12]) if (edge + off < goal && edge + off > far) xs.add(edge + off);
  for (let x = goal - 1.4; x > goal - 13; x -= 1.4) xs.add(x);
  const zs = new Set<number>();
  for (let z = 0; z < side; z += z < 6 ? 1.5 : 7) zs.add(z).add(-z);
  zs.add(side).add(-side);
  const [across, deep] = [xs, zs].map((some) => [...some].sort((a, b) => a - b)) as [number[], number[]];
  ground.sheet(
    across.length,
    deep.length,
    (i, j) => [across[i] ?? 0, 0, deep[j] ?? 0],
    (i, j) => mown(field, across[i] ?? 0, deep[j] ?? 0),
  );
}

/** Short grass from above: fine blades that mostly lean one way, with darker gaps between them. */
function blades(size = 512): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = '#b4b4ac';
    pen.fillRect(0, 0, size, size);
    pen.lineCap = 'round';
    for (let i = 0; i < 15000; i++) {
      const light = 130 + 125 * scatter(i, 3);
      pen.strokeStyle = `rgba(${light},${light},${light * 0.88},.55)`;
      pen.lineWidth = 0.8 + 0.9 * scatter(i, 4);
      const [x, y, turn] = [scatter(i, 1) * size, scatter(i, 2) * size, 2.6 * (scatter(i, 5) - 0.5)];
      const long = 4 + 8 * scatter(i, 6);
      const [dx, dy] = [long * Math.cos(turn), long * Math.sin(turn)];
      for (const [a, b] of [
        [0, 0],
        [-size, 0],
        [0, -size],
        [0, size],
      ] as const) {
        if (x + a + long < 0 || y + b + long < 0 || y + b - long > size) continue;
        pen.beginPath();
        pen.moveTo(x + a, y + b);
        pen.lineTo(x + a + dx, y + b + dy);
        pen.stroke();
      }
    }
  }
  const picture = new CanvasTexture(canvas);
  picture.wrapS = picture.wrapT = RepeatWrapping;
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 1;
  return picture;
}

/** Puts the drawn blades on ground that has its colour in its points. */
export function grown(ground: Mesh<BufferGeometry, MeshLambertMaterial>): Mesh {
  const at = ground.geometry.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let k = 0; k < at.count; k++) uv.set([at.getX(k) / PATCH, at.getZ(k) / PATCH], k * 2);
  ground.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  ground.material.dispose();
  const map = blades();
  const look = new MeshLambertMaterial({ map, color: LIGHT, vertexColors: true });
  look.addEventListener('dispose', () => map.dispose());
  const grass = new Mesh(ground.geometry, look);
  grass.receiveShadow = true;
  return grass;
}
