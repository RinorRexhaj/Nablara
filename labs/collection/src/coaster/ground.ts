import { bumps, scatter } from '@nablara/scene/pieces';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

type Pen = CanvasRenderingContext2D;
/** How far the drawn grass reaches around the ride, in scene units. */
export const MEADOW = 15;
/** How wide the path is with its ragged edges, and how long its picture is before it starts again. */
const [WIDE, LONG] = [0.62, 4.6];

function picture(wide: number, high: number, draw: (pen: Pen) => void): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  const pen = canvas.getContext('2d');
  if (pen) draw(pen);
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  return made;
}

/** The middle of the way around the ride, from 0 to 1: two long sides and two half rounds, and a little to and fro. */
function way(share: number): [x: number, z: number] {
  const [left, right, back, front] = [-17, 12, -3.75, 2.9];
  const turn = 2 * Math.PI * share;
  const [x, z] = [Math.cos(turn), Math.sin(turn)];
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5;
  const sway = 0.5 * (bumps(5 + 4 * x, 5 + 2.5 * z, 2) - 0.5);
  return [
    (left + right) / 2 + ((right - left) / 2) * round(x),
    (front + back) / 2 + ((front - back) / 2 + sway) * round(z),
  ];
}

/**
 * Where the meadow is dry, and where people have walked it short. It works like more light on the grass, mostly yellow: the grass
 * itself keeps its colour. It covers the drawn grass once.
 */
export function worn(): CanvasTexture {
  const size = 512;
  return picture(size, size, (pen) => {
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, size, size);
    // Broad patches, 5 to 30 m wide. They are smooth, so few dots are enough.
    const few = 128;
    const small = picture(few, few, (broad) => {
      const dots = broad.createImageData(few, few);
      for (let i = 0; i < few * few; i++) {
        const [x, z] = [
          (((i % few) + 0.5) / few - 0.5) * 2 * MEADOW,
          ((Math.floor(i / few) + 0.5) / few - 0.5) * 2 * MEADOW,
        ];
        const wide = bumps(x / 3.1 + 40, z / 2.4 + 40, 71);
        const middling = bumps(x / 1.1 + 40, z / 0.9 + 40, 72);
        const fine = bumps(x / 0.42 + 90, z / 0.42 + 90, 73);
        const dry = Math.min(1, Math.max(0, 1.9 * (0.55 * wide + 0.3 * middling + 0.15 * fine) - 0.72));
        const light = 0.35 + 0.4 * middling + 0.35 * fine;
        dots.data.set([62 * light + 165 * dry, 58 * light + 112 * dry, 20 * light + 58 * dry, 255], 4 * i);
      }
      broad.putImageData(dots, 0, 0);
    });
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(small.image as HTMLCanvasElement, 0, 0, size, size);
    small.dispose();
    const at = (v: number) => ((v / MEADOW + 1) / 2) * size;
    // Short grass beside the path, and a dusty strip where people step off it.
    pen.lineJoin = 'round';
    for (const [wide, strong] of [
      [1.9, 0.1],
      [1.45, 0.14],
      [1.05, 0.2],
    ] as const) {
      pen.strokeStyle = `rgba(205,160,96,${strong})`;
      pen.lineWidth = (wide / 2 / MEADOW) * size;
      pen.beginPath();
      for (let i = 0; i <= 160; i++) pen.lineTo(...(way(i / 160).map(at) as [number, number]));
      pen.stroke();
    }
    // Clumps of taller and of drier grass.
    for (let i = 0; i < 2600; i++) {
      const dry = scatter(i, 82) > 0.6;
      pen.fillStyle = dry ? 'rgba(176,138,74,.2)' : 'rgba(6,14,2,.24)';
      pen.beginPath();
      const r = 0.7 + 2.3 * scatter(i, 83) ** 2;
      pen.ellipse(scatter(i, 80) * size, scatter(i, 81) * size, r * 1.5, r, 6.3 * scatter(i, 84), 0, 7);
      pen.fill();
    }
  });
}

/** Fine gravel, trodden pale in the middle, with grass that grows in from both sides. */
function gravel(): CanvasTexture {
  const [wide, high] = [1024, 128];
  const made = picture(wide, high, (pen) => {
    const middle = high / 2;
    // The edge comes and goes, and matches at both ends.
    const edge = (x: number, side: number) => {
      const turn = (2 * Math.PI * x) / wide;
      const wave =
        3 * Math.sin(3 * turn + side) + 2.5 * Math.sin(8 * turn + 2 * side) + 2 * Math.sin(19 * turn + 5 * side);
      return middle + side * (0.33 * high + wave + 4 * (scatter(Math.floor(x / 3), 90 + side) - 0.5));
    };
    pen.fillStyle = '#b9a782';
    for (let x = 0; x < wide; x++) pen.fillRect(x, edge(x, -1), 1, edge(x, 1) - edge(x, -1));
    pen.globalCompositeOperation = 'source-atop';
    const pale = pen.createLinearGradient(0, 0, 0, high);
    for (const [at, strong] of [
      [0.15, 0],
      [0.36, 0.5],
      [0.5, 0.28],
      [0.64, 0.5],
      [0.85, 0],
    ] as const)
      pale.addColorStop(at, `rgba(232,219,186,${strong})`);
    pen.fillStyle = pale;
    pen.fillRect(0, 0, wide, high);
    for (let i = 0; i < 9000; i++) {
      const light = Math.round(110 + 135 * scatter(i, 93));
      pen.fillStyle = `rgba(${light},${light * 0.93},${light * 0.8},.42)`;
      const size = 1 + 1.6 * scatter(i, 94);
      pen.fillRect(scatter(i, 91) * wide, scatter(i, 92) * high, size, size);
    }
    // Loose stones and tufts beyond the edge.
    pen.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 1500; i++) {
      const x = scatter(i, 95) * wide;
      const side = i % 2 ? 1 : -1;
      const out = edge(x, side) + side * (9 * scatter(i, 96) - 5);
      const grass = scatter(i, 97) > 0.45;
      const light = 0.7 + 0.5 * scatter(i, 98);
      pen.fillStyle = grass
        ? `rgba(${84 * light},${112 * light},${46 * light},.8)`
        : `rgba(${190 * light},${174 * light},${138 * light},.7)`;
      pen.fillRect(x, out, grass ? 2 + 3 * scatter(i, 99) : 1.6, grass ? 1.4 : 1.6);
    }
  });
  made.wrapS = RepeatWrapping;
  made.anisotropy = 4;
  return made;
}

/** The path all around the ride, at height `y`. */
export function path(y: number): Mesh {
  const pieces = 170;
  const at = Array.from({ length: pieces + 1 }, (_, i) => way(i / pieces));
  const [places, uv, faces] = [[], [], []] as [number[], number[], number[]];
  const lengths = at.map((here, i) => {
    const before = at[Math.max(0, i - 1)] as [number, number];
    return Math.hypot(here[0] - before[0], here[1] - before[1]);
  });
  const all = lengths.reduce((sum, length) => sum + length, 0);
  const rounds = Math.round(all / LONG);
  let gone = 0;
  for (const [i, [x, z]] of at.entries()) {
    gone += lengths[i] ?? 0;
    const [a, b] = [at[(i + pieces - 1) % pieces], at[(i + 1) % pieces]] as [[number, number], [number, number]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [sx, sz] = [((b[1] - a[1]) / long) * (WIDE / 2), (-(b[0] - a[0]) / long) * (WIDE / 2)];
    places.push(x + sx, y, z + sz, x - sx, y, z - sz);
    uv.push((gone / all) * rounds, 0, (gone / all) * rounds, 1);
    const k = 2 * i;
    if (i < pieces) faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(places.map((_, k) => (k % 3 === 1 ? 1 : 0))), 3),
  );
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(faces);
  const map = gravel();
  const look = new MeshLambertMaterial({ map, transparent: true, depthWrite: false });
  look.addEventListener('dispose', () => map.dispose());
  const mesh = new Mesh(geometry, look);
  mesh.receiveShadow = true;
  return mesh;
}
