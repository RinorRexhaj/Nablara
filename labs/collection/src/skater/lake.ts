import { Land, type LandModel } from '@nablara/scene/land';
import { clouds, scatter } from '@nablara/scene/pieces';
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { SKY } from './rink.ts';

/** How much of the lake one picture shows, m: the whole of it, and the part where the skater turns. */
const [ALL, NEAR] = [48, 9];

type Pen = CanvasRenderingContext2D;
/** A level picture on the ice, `wide` metres across, drawn in metres around the skater. */
function sheet(wide: number, y: number, draw: (pen: Pen) => void): Mesh {
  const size = 1024;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.scale(size / wide, size / wide);
    pen.translate(wide / 2, wide / 2);
    pen.lineCap = pen.lineJoin = 'round';
    draw(pen);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshLambertMaterial({ map, transparent: true, depthWrite: false });
  material.addEventListener('dispose', () => map.dispose());
  const mesh = new Mesh(new PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

/** A line that turns a little at every step, as a crack does. */
function crack(
  pen: Pen,
  n: number,
  x: number,
  z: number,
  turn: number,
  steps: number,
  step: number,
  wide: number,
): void {
  let [px, pz, to] = [x, z, turn];
  for (let k = 0; k < steps; k++) {
    to += 0.9 * (scatter(n * 40 + k, 61) - 0.5);
    const [qx, qz] = [px + step * Math.cos(to), pz + step * Math.sin(to)];
    pen.lineWidth = wide * (1 - (0.8 * k) / steps);
    pen.beginPath();
    pen.moveTo(px, pz);
    pen.lineTo(qx, qz);
    pen.stroke();
    if (wide > 0.02 && scatter(n * 40 + k, 62) > 0.72)
      crack(pen, n * 7 + k, qx, qz, to + (scatter(k, 63) > 0.5 ? 1.1 : -1.1), steps >> 1, step * 0.6, wide * 0.5);
    [px, pz] = [qx, qz];
  }
}

function drawIce(pen: Pen): void {
  pen.fillStyle = '#bfd6e4';
  pen.fillRect(-ALL, -ALL, 2 * ALL, 2 * ALL);
  // Frost and thin snow in pale patches, more of it toward the shore.
  for (let i = 0; i < 260; i++) {
    const [turn, far] = [6.3 * scatter(i, 1), 3 + 20 * Math.sqrt(scatter(i, 2))];
    const [x, z, r] = [far * Math.cos(turn), far * Math.sin(turn), 0.6 + 2.6 * scatter(i, 3)];
    const frost = pen.createRadialGradient(x, z, 0, x, z, r);
    frost.addColorStop(0, `rgba(250,253,255,${0.12 + 0.02 * far})`);
    frost.addColorStop(1, 'rgba(250,253,255,0)');
    pen.fillStyle = frost;
    pen.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  pen.strokeStyle = 'rgba(240,249,255,.6)';
  for (let i = 0; i < 16; i++)
    crack(pen, i, 36 * (scatter(i, 5) - 0.5), 32 * (scatter(i, 6) - 0.5), 6.3 * scatter(i, 7), 14, 0.9, 0.09);
  // It is clear only around the skater, whose mirror image shows there. Farther out it hides the bed of the lake.
  const clear = pen.createRadialGradient(0, 0, 1.8, 0, 0, 3.4);
  clear.addColorStop(0, 'rgba(0,0,0,.22)');
  clear.addColorStop(1, 'rgba(0,0,0,0)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = clear;
  pen.fillRect(-4, -4, 8, 8);
}

function drawMarks(pen: Pen): void {
  // Cracks run through the ice here too.
  pen.strokeStyle = 'rgba(244,251,255,.75)';
  for (let i = 0; i < 5; i++)
    crack(pen, 50 + i, 7 * (scatter(i, 15) - 0.5), 7 * (scatter(i, 16) - 0.5), 6.3 * scatter(i, 17), 12, 0.3, 0.03);
  // Long curves of skaters who were here before. They fade out toward the edge of the picture.
  for (let i = 0; i < 70; i++) {
    const [r, from] = [0.8 + 5 * scatter(i, 21) ** 2, 6.3 * scatter(i, 22)];
    const [turn, far] = [6.3 * scatter(i, 23), 2.4 * Math.sqrt(scatter(i, 24))];
    const [x, z] = [far * Math.cos(turn) - r * Math.cos(from), far * Math.sin(turn) - r * Math.sin(from)];
    pen.strokeStyle = scatter(i, 25) > 0.35 ? 'rgba(255,255,255,.7)' : 'rgba(112,146,170,.35)';
    pen.lineWidth = 0.012 + 0.014 * scatter(i, 26);
    pen.beginPath();
    pen.arc(x, z, r, from - 0.5, from + 0.2 + 0.7 * scatter(i, 27));
    pen.stroke();
  }
  // Where the spin is: small circles, one over the other.
  pen.strokeStyle = 'rgba(255,255,255,.85)';
  pen.lineWidth = 0.011;
  for (let i = 0; i < 26; i++) {
    pen.beginPath();
    pen.arc(0.05 * (scatter(i, 8) - 0.5), 0.05 * (scatter(i, 9) - 0.5), 0.06 + 0.16 * scatter(i, 10), 0, 7);
    pen.stroke();
  }
  const edge = pen.createRadialGradient(0, 0, NEAR * 0.3, 0, 0, NEAR * 0.49);
  edge.addColorStop(0, '#0000');
  edge.addColorStop(1, '#000');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = edge;
  pen.fillRect(-NEAR, -NEAR, 2 * NEAR, 2 * NEAR);
}

/** A frozen lake between snowy mountains. The ice lets everything that stands on it shine through from below. */
export function lake(model: LandModel): Group {
  // Dark water under the ice, deeper than the mirror image of the skater reaches.
  const water = new Mesh(new PlaneGeometry(ALL, ALL).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x7fa3b8 }));
  water.position.y = -2.1;
  return new Group().add(
    new Land(model, { unit: 1 }),
    water,
    sheet(ALL, 0, drawIce),
    sheet(NEAR, 0.002, drawMarks),
    clouds(SKY, { base: '#d3e0ea' }),
  );
}
