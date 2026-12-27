import { relief, scatter } from '@nablara/scene/pieces';
import { CanvasTexture, Color, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { FAR, MIDDLE, NEAR } from './street.ts';

/** One picture is so many metres of the road, with both its edges. It goes on at its ends. */
export const PICTURE = 24;
/** How far the picture reaches beyond the edge of the asphalt: stones, dust and grass. */
export const SHOULDER = 0.55;
const [WIDE, HIGH] = [2048, 768];
const [FROM, TO] = [FAR - SHOULDER, NEAR + SHOULDER];
/** Pixels in one metre, along and across. */
const [LONG, ACROSS] = [WIDE / PICTURE, HIGH / (TO - FROM)];
/** How light the asphalt is in the picture. The rest is room for lighter stones and for white paint, which the light brings back. */
const BASE = 178;
const LIFT = 2.4;

/** Where a place across the road is in the picture. */
export const across = (z: number): number => (z - FROM) / (TO - FROM);

type Pen = CanvasRenderingContext2D;
/** Draws something that may reach over an end of the picture, so that it goes on at the other. */
const round = (pen: Pen, x: number, reach: number, draw: () => void) => {
  for (const by of [-WIDE, 0, WIDE]) {
    if (x + by + reach < 0 || x + by - reach > WIDE) continue;
    pen.save();
    pen.translate(by, 0);
    draw();
    pen.restore();
  }
};
/** Soft patches where the road is a little darker or lighter. */
function patches(pen: Pen): void {
  for (let i = 0; i < 90; i++) {
    const [x, y] = [WIDE * scatter(i, 201), HIGH * scatter(i, 202)];
    const size = LONG * (0.35 + 1.5 * scatter(i, 203) ** 2);
    const dark = scatter(i, 204) < 0.55;
    round(pen, x, size, () => {
      const soft = pen.createRadialGradient(x, y, 0, x, y, size);
      soft.addColorStop(0, dark ? 'rgba(96,96,100,.2)' : 'rgba(222,220,212,.17)');
      soft.addColorStop(1, dark ? 'rgba(96,96,100,0)' : 'rgba(222,220,212,0)');
      pen.fillStyle = soft;
      pen.fillRect(x - size, y - size, 2 * size, 2 * size);
    });
  }
}
/** Two tracks in each lane, polished by tyres, with a darker strip of old drops of oil between them. */
function tracks(pen: Pen): void {
  for (const lane of [(NEAR + MIDDLE) / 2, (MIDDLE + FAR) / 2])
    for (const [off, half, color] of [
      [-0.78, 0.34, '214,214,212'],
      [0.78, 0.34, '214,214,212'],
      [0, 0.42, '84,84,88'],
    ] as const) {
      const [middle, reach] = [across(lane + off) * HIGH, half * ACROSS];
      const soft = pen.createLinearGradient(0, middle - reach, 0, middle + reach);
      soft.addColorStop(0, `rgba(${color},0)`);
      soft.addColorStop(0.5, `rgba(${color},.22)`);
      soft.addColorStop(1, `rgba(${color},0)`);
      pen.fillStyle = soft;
      pen.fillRect(0, middle - reach, WIDE, 2 * reach);
    }
}
/** A line that wanders, from one place in the picture on. */
function wander(pen: Pen, n: number, x: number, y: number, turn: number, steps: number, step: number, bend: number) {
  pen.beginPath();
  pen.moveTo(x, y);
  for (let [i, px, py, way] = [0, x, y, turn]; i < steps; i++) {
    way = turn + bend * (scatter(n * 40 + i, 211) - 0.5);
    px += step * Math.cos(way);
    py += step * Math.sin(way);
    pen.lineTo(px, py);
  }
}
/** Cracks. The sun stands on the near side, so the far lip of each one catches its light. */
function cracks(pen: Pen): void {
  pen.lineJoin = 'round';
  for (let i = 0; i < 20; i++) {
    const [x, y] = [WIDE * scatter(i, 221), HIGH * (0.09 + 0.82 * scatter(i, 222))];
    // Most run along the road or square to it.
    const turn = (scatter(i, 223) < 0.5 ? 0 : Math.PI / 2) + 0.7 * (scatter(i, 224) - 0.5);
    const steps = 8 + Math.floor(22 * scatter(i, 225));
    round(pen, x, 30 * 9, () => {
      for (const [off, wide, color] of [
        [-1.3, 1, 'rgba(240,238,230,.5)'],
        [0, 1.5, 'rgba(38,38,42,.75)'],
      ] as const) {
        wander(pen, i, x, y + off, turn, steps, 9, 1.9);
        pen.lineWidth = wide;
        pen.strokeStyle = color;
        pen.stroke();
      }
    });
  }
  // Two old cracks were filled with tar, and one hole was patched.
  for (const [i, x] of [WIDE * 0.21, WIDE * 0.7].entries())
    round(pen, x, 150, () => {
      wander(pen, 60 + i, x, HIGH * (i ? 0.46 : 0.1), Math.PI / 2, i ? 34 : 29, 10, 0.8);
      pen.lineCap = 'round';
      pen.lineWidth = 5;
      pen.strokeStyle = 'rgba(52,52,56,.8)';
      pen.stroke();
    });
  const [x, y, wide, high] = [WIDE * 0.42, HIGH * 0.17, 1.7 * LONG, 1.15 * ACROSS];
  pen.fillStyle = 'rgba(92,92,97,.55)';
  pen.fillRect(x, y, wide, high);
  pen.strokeStyle = 'rgba(48,48,52,.7)';
  pen.lineWidth = 3;
  pen.strokeRect(x, y, wide, high);
}
/** Dust and small stones beside the asphalt, whose edge has crumbled. */
function shoulders(pen: Pen): void {
  const deep = SHOULDER * ACROSS;
  for (const far of [true, false]) {
    pen.beginPath();
    const [out, edge] = far ? [0, deep] : [HIGH, HIGH - deep];
    pen.moveTo(0, out);
    for (let x = 0; x <= WIDE; x += 8) {
      const n = (x % WIDE) / 8 + (far ? 0 : 400);
      const slow = Math.sin((x / WIDE) * 2 * Math.PI * 7) + Math.sin((x / WIDE) * 2 * Math.PI * 17 + 1);
      pen.lineTo(x, edge + (far ? 1 : -1) * (3 * slow + 7 * (scatter(n, 231) - 0.5)));
    }
    pen.lineTo(WIDE, out);
    pen.fillStyle = 'rgb(240,228,203)';
    pen.fill();
    for (let i = 0; i < 2600; i++) {
      const y = edge + (far ? -1 : 1) * (deep * scatter(i, far ? 232 : 233) - 0.16 * deep * scatter(i, 234));
      const light = 150 + 105 * scatter(i, 235);
      pen.fillStyle = `rgba(${light},${light * 0.95},${light * 0.85},.6)`;
      const size = 1 + 2.6 * scatter(i, 236) ** 2;
      pen.fillRect(WIDE * scatter(i, far ? 237 : 238), y, size * 1.2, size);
    }
  }
}
/** Light and dark grains all over, and small chips out of the white paint. */
function grains(pen: Pen): void {
  const size = 256;
  const tile = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const small = tile.getContext('2d');
  if (!small) return;
  const pixels = small.createImageData(size, size);
  for (let k = 0; k < size * size; k++) {
    const light = scatter(k, 241);
    pixels.data.fill(light > 0.5 ? 255 : 0, 4 * k, 4 * k + 3);
    pixels.data[4 * k + 3] = 70 * Math.abs(light - 0.5) ** 1.5;
  }
  small.putImageData(pixels, 0, 0);
  pen.fillStyle = pen.createPattern(tile, 'repeat') ?? 'transparent';
  pen.fillRect(0, 0, WIDE, HIGH);
  for (const z of [NEAR - 0.25, FAR + 0.25, MIDDLE])
    for (let i = 0; i < 420; i++) {
      const y = (across(z) + ((scatter(i, 243) - 0.5) * 0.13) / (TO - FROM)) * HIGH;
      pen.fillStyle = `rgba(70,70,74,${0.25 + 0.4 * scatter(i, 244)})`;
      const long = 1 + 5 * scatter(i, 245) ** 3;
      pen.fillRect(WIDE * scatter(i, z + 242), y, long, 1 + scatter(i, 246));
    }
}

/** Old asphalt: patches, tracks, cracks and crumbled edges in one picture, and fine stones that the sun shines on. */
export class Asphalt extends MeshLambertMaterial {
  constructor() {
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
    const pen = canvas.getContext('2d');
    if (pen) {
      pen.fillStyle = `rgb(${BASE},${BASE},${BASE})`;
      pen.fillRect(0, 0, WIDE, HIGH);
      patches(pen);
      tracks(pen);
      cracks(pen);
      shoulders(pen);
      grains(pen);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.wrapS = RepeatWrapping;
    map.flipY = false;
    map.anisotropy = 2;
    const stones = relief(
      512,
      [
        [79, 0.35],
        [151, 0.8],
        [251, 1],
      ],
      0.85,
    );
    stones.anisotropy = 1;
    // One picture of stones is 2 m wide.
    stones.repeat.set(PICTURE / 2, Math.round((TO - FROM) / 2));
    super({ map, normalMap: stones, vertexColors: true, color: new Color().setScalar(LIFT) });
    this.addEventListener('dispose', () => {
      map.dispose();
      stones.dispose();
    });
  }
}
