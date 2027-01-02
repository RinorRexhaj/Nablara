import { scatter } from '@nablara/scene/pieces';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/**
 * Pictures for the houses of the street, all drawn here: what one sees in a window at night, in a shop and in a door, and the bricks,
 * the plaster and the tiles. Nobody stands in any of the rooms.
 */

type Pen = CanvasRenderingContext2D;
/** One window, in dots. The picture has six side by side. A shop is two windows wide. */
const [WIDE, HIGH, ACROSS, DOWN] = [170, 256, 6, 5];
/** Where each kind of window is in the picture, in cells. */
export const DARK = [0, 1, 2, 3, 4, 5];
export const LIT = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
/** A dark room with only a television on. */
export const TELEVISION = 17;
/** Each of them goes over two cells. */
export const SHOPS = [18, 20, 24, 26, 28];
export const DOORS = [22, 23];

/** The corners of a cell in the picture, as left, bottom, right and top. `cells` is how many it goes over. */
export function cell(n: number, cells = 1): [number, number, number, number] {
  const [i, j] = [n % ACROSS, Math.floor(n / ACROSS)];
  // Half a dot is left out all round, so that no neighbour shows.
  const [x, y] = [0.5 / (WIDE * ACROSS), 0.5 / (HIGH * DOWN)];
  return [i / ACROSS + x, 1 - (j + 1) / DOWN + y, (i + cells) / ACROSS - x, 1 - j / DOWN - y];
}

function canvas(wide: number, high: number): [HTMLCanvasElement, Pen | null] {
  const made = Object.assign(document.createElement('canvas'), { width: wide, height: high });
  return [made, made.getContext('2d')];
}

const box = (pen: Pen, color: string, x: number, y: number, w: number, h: number) => {
  pen.fillStyle = color;
  pen.fillRect(x, y, w, h);
};
const round = (pen: Pen, color: string, x: number, y: number, rx: number, ry = rx, turn = 0) => {
  pen.fillStyle = color;
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, turn, 0, 7);
  pen.fill();
};
const pick = <T>(list: readonly T[], n: number, salt: number) => list[Math.floor(scatter(n, salt) * list.length)] as T;

/** The light of a lamp, which fades out around it. */
function glow(pen: Pen, x: number, y: number, r: number, color: string) {
  const light = pen.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, 'rgba(255, 220, 150, 0)');
  pen.fillStyle = light;
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** Cloth that hangs in folds from `x` to `x + w`. */
function curtain(pen: Pen, color: string, x: number, w: number, strong: number) {
  pen.globalAlpha = strong;
  box(pen, color, x, 0, w, HIGH);
  const folds = Math.max(3, Math.round(w / 11));
  for (let i = 0; i < folds; i++) {
    const at = x + (i * w) / folds;
    const shade = pen.createLinearGradient(at, 0, at + w / folds, 0);
    shade.addColorStop(0, 'rgba(30, 16, 8, 0.5)');
    shade.addColorStop(0.45, 'rgba(255, 240, 210, 0.2)');
    shade.addColorStop(1, 'rgba(30, 16, 8, 0.3)');
    pen.fillStyle = shade;
    pen.fillRect(at, 0, w / folds, HIGH);
  }
  pen.globalAlpha = 1;
}

/** The leaves of a plant in a pot on the sill. */
function plant(pen: Pen, x: number, size: number, n: number, dark: string) {
  for (let i = 0; i < 11; i++) {
    const turn = -Math.PI / 2 + (i / 10 - 0.5) * 2.5;
    const long = size * (0.7 + 0.5 * scatter(n * 20 + i, 5));
    round(
      pen,
      dark,
      x + Math.cos(turn) * long * 0.6,
      HIGH - 30 + Math.sin(turn) * long * 0.6,
      long * 0.5,
      size * 0.13,
      turn,
    );
  }
  box(pen, '#5b3524', x - size * 0.24, HIGH - 32, size * 0.48, 26);
}

/** The frame of a window, with its bars, and the shadow of the wall around it. */
function frame(pen: Pen, wood: string, bars: 'cross' | 'two' | 'many', w = WIDE) {
  const [edge, bar] = [11, 7];
  box(pen, wood, 0, 0, w, edge);
  box(pen, wood, 0, HIGH - edge - 3, w, edge + 3);
  box(pen, wood, 0, 0, edge, HIGH);
  box(pen, wood, w - edge, 0, edge, HIGH);
  box(pen, wood, w / 2 - bar / 2 - 1, 0, bar + 2, HIGH);
  if (bars !== 'two') box(pen, wood, 0, HIGH * 0.3, w, bar);
  if (bars === 'many') box(pen, wood, 0, HIGH * 0.64, w, bar - 3);
  // The wall stands out over it, and the wood has a light and a dark edge.
  box(pen, 'rgba(0, 0, 0, 0.45)', 0, 0, w, 5);
  box(pen, 'rgba(0, 0, 0, 0.3)', 0, 0, 3, HIGH);
  box(pen, 'rgba(0, 0, 0, 0.35)', w / 2 + bar / 2 - 1, edge, 2, HIGH - 2 * edge);
  box(pen, 'rgba(0, 0, 0, 0.35)', edge, HIGH - edge - 5, w - 2 * edge, 2);
}

/** Books in a shelf from `x`, `y`: so many boards, each with its backs of books. */
function books(pen: Pen, x: number, y: number, w: number, h: number, boards: number, n: number, dim: number) {
  box(pen, '#3a2415', x, y, w, h);
  const step = h / boards;
  for (let b = 0; b < boards; b++) {
    box(pen, '#241408', x + 4, y + b * step + 4, w - 8, step - 7);
    for (let at = x + 5, i = 0; at < x + w - 10; i++) {
      const thick = 4 + 5 * scatter(n * 90 + b * 31 + i, 21);
      const tall = (step - 9) * (0.62 + 0.36 * scatter(n * 90 + b * 31 + i, 22));
      pen.globalAlpha = dim;
      if (scatter(n * 90 + b * 31 + i, 24) > 0.12)
        box(
          pen,
          pick(['#a8553a', '#c99a55', '#5d7c74', '#86415a', '#d9c69a', '#47597a', '#7b6a4a'], n * 90 + b * 31 + i, 23),
          at,
          y + (b + 1) * step - 3 - tall,
          thick - 1,
          tall,
        );
      pen.globalAlpha = 1;
      at += thick;
    }
  }
}

function darkRoom(pen: Pen, n: number) {
  const sky = pen.createLinearGradient(0, 0, WIDE * 0.6, HIGH);
  sky.addColorStop(0, '#1d2940');
  sky.addColorStop(0.5, '#0e1522');
  sky.addColorStop(1, '#171f2e');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, WIDE, HIGH);
  if (n % 3 === 0) {
    curtain(pen, '#3a4152', 8, 34, 0.55);
    curtain(pen, '#3a4152', WIDE - 42, 34, 0.55);
  }
  if (n % 3 === 1) curtain(pen, '#424a5c', 8, WIDE - 16, 0.5);
  if (n === 4)
    for (let y = 12; y < HIGH * 0.72; y += 9) {
      box(pen, '#39414f', 10, y, WIDE - 20, 6);
      box(pen, '#1b212c', 10, y + 6, WIDE - 20, 2);
    }
  if (n === 2) plant(pen, 52, 46, n, '#101a17');
  // The sky and the houses across the street lie in the glass.
  pen.fillStyle = 'rgba(130, 155, 200, 0.1)';
  pen.beginPath();
  pen.moveTo(20 + n * 9, 0);
  pen.lineTo(70 + n * 9, 0);
  pen.lineTo(20 + n * 4, HIGH);
  pen.lineTo(-30 + n * 4, HIGH);
  pen.fill();
  frame(pen, '#626a76', n % 2 ? 'cross' : 'two');
}

function litRoom(pen: Pen, n: number) {
  const [top, low] = pick(
    [
      ['#f3c77e', '#b87a3a'],
      ['#f7d596', '#c78f4c'],
      ['#e9b56c', '#9c5f2c'],
      ['#efd9ae', '#bd9a66'],
      ['#dfe5df', '#a7b3ae'],
    ],
    n,
    31,
  );
  const wall = pen.createLinearGradient(0, 0, 0, HIGH);
  wall.addColorStop(0, top as string);
  wall.addColorStop(1, low as string);
  pen.fillStyle = wall;
  pen.fillRect(0, 0, WIDE, HIGH);
  const kind = n % 6;
  if (kind === 0) books(pen, 78, 74, 84, 190, 5, n, 0.9);
  if (kind === 1) {
    // Pictures on the wall, and the back of a chair.
    for (const [x, y, w, h, color] of [
      [30, 98, 34, 44, '#7d8f86'],
      [74, 88, 48, 36, '#a7623f'],
      [74, 132, 30, 26, '#c9b184'],
    ] as const) {
      box(pen, '#4a2f1b', x - 4, y - 4, w + 8, h + 8);
      box(pen, '#efe2c4', x, y, w, h);
      box(pen, color, x + 6, y + 6, w - 12, h - 12);
    }
    round(pen, '#6b3b25', 116, HIGH + 6, 42, 66);
  }
  if (kind === 2) {
    // A kitchen: cupboards, a shelf with jars, and pans.
    box(pen, '#8a6a48', 14, 40, WIDE - 28, 52);
    for (const x of [14, 62, 110]) box(pen, '#a37f58', x + 3, 44, 42, 44);
    box(pen, '#5b422b', 14, 132, WIDE - 28, 5);
    for (let i = 0; i < 7; i++)
      box(pen, pick(['#b5482f', '#e3d3a8', '#5f7d5f', '#3f5b73'], n * 9 + i, 32), 22 + i * 18, 112, 12, 20);
    box(pen, '#4f3a28', 14, 196, WIDE - 28, 60);
  }
  if (kind === 3) {
    // A lamp that stands on the floor, and the edge of a sofa.
    glow(pen, 54, 108, 100, 'rgba(255, 246, 214, 0.95)');
    pen.fillStyle = '#fff3cf';
    pen.beginPath();
    pen.moveTo(40, 84);
    pen.lineTo(68, 84);
    pen.lineTo(80, 124);
    pen.lineTo(28, 124);
    pen.fill();
    box(pen, '#4a3322', 52, 124, 4, 130);
    round(pen, '#5b6b72', 136, HIGH - 4, 56, 48);
  }
  if (kind === 4) books(pen, 12, 124, 66, 140, 4, n, 0.85);
  // A lamp that hangs from the ceiling.
  if (kind !== 3) {
    const [x, y] = [56 + 62 * scatter(n, 33), 58 + 16 * scatter(n, 34)];
    glow(pen, x, y + 8, 96, 'rgba(255, 250, 226, 0.95)');
    box(pen, '#3c2a1c', x - 1, 0, 2, y - 8);
    pen.fillStyle = '#5a3a26';
    pen.beginPath();
    pen.moveTo(x - 7, y - 8);
    pen.lineTo(x + 7, y - 8);
    pen.lineTo(x + 21, y + 7);
    pen.lineTo(x - 21, y + 7);
    pen.fill();
    round(pen, '#fffbe6', x, y + 9, 9, 6);
  }
  const cloth = pick(['#d8b988', '#b5694a', '#8d9aa0', '#e6d6b4', '#a9876a'], n, 35);
  const hangs = n % 4;
  if (hangs === 0) for (const x of [8, WIDE - 44]) curtain(pen, cloth, x, 36, 0.88);
  if (hangs === 1) curtain(pen, cloth, 8, 58, 0.9);
  if (hangs === 2) curtain(pen, '#f0dcb4', 8, WIDE - 16, 0.62);
  if (hangs === 3) {
    // A blind, pulled down a part of the way.
    const down = HIGH * (0.24 + 0.3 * scatter(n, 36));
    box(pen, '#e2cfa4', 8, 0, WIDE - 16, down);
    box(pen, 'rgba(90, 60, 30, 0.35)', 8, down - 5, WIDE - 16, 5);
  }
  if (n % 3 !== 1) plant(pen, n % 2 ? 46 : 122, 34 + 20 * scatter(n, 37), n, '#2f4a2a');
  // It is darker toward the corners.
  const corner = pen.createRadialGradient(WIDE / 2, HIGH * 0.42, 50, WIDE / 2, HIGH * 0.45, 170);
  corner.addColorStop(0, 'rgba(40, 18, 4, 0)');
  corner.addColorStop(1, 'rgba(40, 18, 4, 0.62)');
  pen.fillStyle = corner;
  pen.fillRect(0, 0, WIDE, HIGH);
  frame(pen, pick(['#8d8371', '#6e5138', '#9a917f'], n, 38), pick(['cross', 'two', 'many'] as const, n, 39));
}

/** A dark room in the light of a television that one doesn't see. */
function television(pen: Pen) {
  box(pen, '#10192b', 0, 0, WIDE, HIGH);
  glow(pen, 120, 190, 190, 'rgba(120, 165, 255, 0.95)');
  round(pen, '#0c1220', 40, HIGH, 52, 62);
  curtain(pen, '#5b6f9a', 8, 40, 0.7);
  curtain(pen, '#5b6f9a', WIDE - 48, 40, 0.7);
  frame(pen, '#656d79', 'cross');
}

function shop(pen: Pen, n: number) {
  const w = 2 * WIDE;
  const wall = pen.createLinearGradient(0, 0, 0, HIGH);
  const [top, low] = (
    [
      ['#ffe7b4', '#c98e4a'],
      ['#f6dcae', '#9a683a'],
      ['#fff0c8', '#b98f54'],
      ['#eef3f4', '#a9b9bf'],
      ['#ffe2bd', '#b87c5a'],
    ] as const
  )[n] as readonly [string, string];
  wall.addColorStop(0, top);
  wall.addColorStop(1, low);
  pen.fillStyle = wall;
  pen.fillRect(0, 0, w, HIGH);
  const boards = [96, 136, 176];
  const shelf = (y: number) => box(pen, '#5d3b22', 20, y, w - 40, 6);
  if (n === 0) {
    // A bakery: loaves on shelves, and cakes in the front.
    for (const [b, y] of boards.entries()) {
      shelf(y);
      for (let i = 0; i < 12; i++)
        round(
          pen,
          pick(['#a5622a', '#c07f3c', '#8a4b1e'], b * 12 + i, 41),
          36 + i * 24,
          y - 9,
          11,
          8 + 3 * scatter(b * 12 + i, 42),
        );
    }
    box(pen, '#f3e3c2', 12, 212, w - 24, 44);
    for (let i = 0; i < 9; i++) {
      box(pen, pick(['#7a3c2a', '#e8b7b0', '#f5e9d2'], i, 43), 26 + i * 34, 194, 24, 18);
      box(pen, '#fbf3e0', 26 + i * 34, 191, 24, 5);
    }
  }
  if (n === 1) {
    books(pen, 14, 52, 98, 150, 5, 50, 1);
    books(pen, 122, 52, 98, 150, 5, 51, 1);
    books(pen, 230, 52, 98, 150, 5, 52, 1);
    box(pen, '#6b4528', 12, 214, w - 24, 42);
    for (let i = 0; i < 8; i++)
      box(pen, pick(['#a8553a', '#47697a', '#d2a64e', '#6d8a5e', '#f0e6cf'], i, 44), 26 + i * 38, 184, 24, 32);
  }
  if (n === 2) {
    // Fruit and vegetables in boxes, and plants behind.
    for (let i = 0; i < 10; i++)
      for (let k = 0; k < 7; k++)
        round(
          pen,
          pick(['#4e7a3e', '#6b9650', '#3c6334'], i * 7 + k, 45),
          30 + i * 31 + 20 * (scatter(i * 7 + k, 46) - 0.5),
          120 - k * 9,
          13,
          5,
          k,
        );
    for (const y of [158, 206])
      for (let i = 0; i < 6; i++) {
        box(pen, '#8a6238', 16 + i * 52, y, 48, 30);
        const fruit = pick(['#c8402c', '#e39a2e', '#8fae3c', '#e5c845', '#7a3a5c'], i + y, 47);
        for (let k = 0; k < 12; k++) round(pen, fruit, 22 + i * 52 + (k % 6) * 7.4, y - 3 - 6 * Math.floor(k / 6), 5);
      }
  }
  if (n === 3) {
    // A chemist: white shelves with small boxes.
    for (const y of [84, 118, 152, 186]) {
      box(pen, '#ffffff', 16, y, w - 32, 5);
      for (let i = 0; i < 22; i++)
        box(
          pen,
          pick(['#7fa6b8', '#e7eef0', '#c86a5a', '#6f9f86', '#d9c27a'], i + y, 48),
          22 + i * 14,
          y - 20 + 8 * scatter(i + y, 49),
          11,
          20 - 8 * scatter(i + y, 49),
        );
    }
    box(pen, '#d5dfe2', 12, 206, w - 24, 50);
  }
  if (n === 4) {
    // Clothes on a rail, and folded ones on a table.
    box(pen, '#4b3a30', 20, 74, w - 40, 4);
    for (let i = 0; i < 13; i++) {
      const color = pick(['#39506b', '#a24a3c', '#c9b489', '#56705a', '#7d5a78', '#2f3038'], i, 50);
      pen.fillStyle = color;
      pen.beginPath();
      const x = 34 + i * 22;
      pen.moveTo(x, 78);
      pen.lineTo(x + 12, 90);
      pen.lineTo(x + 9, 150 + 18 * scatter(i, 51));
      pen.lineTo(x - 9, 150 + 18 * scatter(i, 51));
      pen.lineTo(x - 12, 90);
      pen.fill();
    }
    box(pen, '#7a5436', 30, 200, w - 60, 10);
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < 3; k++)
        box(pen, pick(['#39506b', '#a24a3c', '#e3d3ae', '#56705a'], i * 3 + k, 52), 42 + i * 38, 190 - k * 9, 28, 8);
  }
  for (const x of [60, 170, 280]) {
    glow(pen, x, 30, 70, 'rgba(255, 252, 232, 0.95)');
    box(pen, '#33261c', x - 1, 0, 2, 18);
    round(pen, '#4a3626', x, 20, 15, 8);
    round(pen, '#fffdf0', x, 27, 8, 5);
  }
  const wood = ['#2e2018', '#1f3a33', '#26352a', '#3c444b', '#3a2230'][n] as string;
  box(pen, wood, 0, 0, w, 10);
  box(pen, wood, 0, HIGH - 20, w, 20);
  for (const x of [0, w / 3 - 4, (2 * w) / 3 - 4, w - 9]) box(pen, wood, x, 0, 9, HIGH);
  box(pen, wood, 0, 50, w, 6);
}

function door(pen: Pen, n: number) {
  const wood = n ? '#39514d' : '#5b3326';
  box(pen, '#4e5058', 0, 0, WIDE, HIGH);
  box(pen, wood, 12, 54, WIDE - 24, HIGH - 54);
  // The light in the hall, seen over the door.
  const hall = pen.createLinearGradient(0, 12, 0, 48);
  hall.addColorStop(0, '#f8d490');
  hall.addColorStop(1, '#d09a50');
  pen.fillStyle = hall;
  pen.fillRect(16, 12, WIDE - 32, 34);
  for (const x of [60, 106]) box(pen, '#4e5058', x, 10, 5, 38);
  for (const x of [28, 92]) {
    for (const [y, h] of [
      [70, 66],
      [148, 78],
    ] as const) {
      box(pen, 'rgba(0, 0, 0, 0.4)', x, y, 50, h);
      box(pen, wood, x + 4, y + 5, 44, h - 6);
      box(pen, 'rgba(255, 240, 220, 0.13)', x + 4, y + 5, 44, 2);
    }
  }
  box(pen, 'rgba(0, 0, 0, 0.5)', WIDE / 2 - 1, 54, 2, HIGH);
  round(pen, '#c9a765', WIDE / 2 + 9, 150, 4);
  box(pen, '#2a2c33', 0, HIGH - 8, WIDE, 8);
}

/** All windows, shops and doors, in one picture. */
export function rooms(): CanvasTexture {
  const [made, pen] = canvas(WIDE * ACROSS, HIGH * DOWN);
  const draw = (n: number, cells: number, paint: (pen: Pen) => void) => {
    if (!pen) return;
    pen.save();
    pen.translate((n % ACROSS) * WIDE, Math.floor(n / ACROSS) * HIGH);
    pen.beginPath();
    pen.rect(0, 0, cells * WIDE, HIGH);
    pen.clip();
    paint(pen);
    pen.restore();
  };
  for (const [i, n] of DARK.entries()) draw(n, 1, (to) => darkRoom(to, i));
  for (const [i, n] of LIT.entries()) draw(n, 1, (to) => litRoom(to, i));
  draw(TELEVISION, 1, television);
  for (const [i, n] of SHOPS.entries()) draw(n, 2, (to) => shop(to, i));
  for (const [i, n] of DOORS.entries()) draw(n, 1, (to) => door(to, i));
  const map = new CanvasTexture(made);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A picture of a wall or a roof that goes on at all edges. It is pale, and takes the colour of what it lies on. */
export function stuff(kind: 'bricks' | 'plaster' | 'tiles' | 'paving' | 'asphalt', size = 256): CanvasTexture {
  const [made, pen] = canvas(size, size);
  if (pen) {
    box(pen, kind === 'bricks' ? '#b9b2a8' : '#dedede', 0, 0, size, size);
    const grey = (v: number) => `rgb(${v}, ${v}, ${v})`;
    if (kind === 'bricks')
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 6; i++) {
          const n = j * 6 + i;
          const [w, h] = [size / 6, size / 16];
          const x = (i + (j % 2) / 2) * w;
          const color = grey(150 + 90 * scatter(n, 61));
          for (const at of [x, x - size]) box(pen, color, at + 1.5, j * h + 1.5, w - 3, h - 3);
          for (const at of [x, x - size]) box(pen, 'rgba(0, 0, 0, 0.3)', at + 1.5, (j + 1) * h - 3, w - 3, 1.5);
        }
    if (kind === 'tiles')
      for (let j = 0; j < 10; j++)
        for (let i = 0; i < 12; i++) {
          const n = j * 12 + i;
          const [w, h] = [size / 12, size / 10];
          const x = (i + (j % 2) / 2) * w;
          for (const at of [x, x - size]) {
            box(pen, grey(140 + 80 * scatter(n, 62)), at, j * h, w - 1, h);
            box(pen, 'rgba(0, 0, 0, 0.55)', at + w - 2, j * h, 2, h);
            box(pen, 'rgba(0, 0, 0, 0.6)', at, (j + 1) * h - 4, w, 4);
          }
        }
    if (kind === 'asphalt') {
      // Small stones, light and dark, close together.
      box(pen, '#a6a6a6', 0, 0, size, size);
      for (let i = 0; i < 9000; i++) {
        const light = Math.round(90 + 150 * scatter(i, 71));
        box(pen, `rgba(${light}, ${light}, ${light}, 0.55)`, scatter(i, 72) * size, scatter(i, 73) * size, 1.6, 1.6);
      }
    }
    if (kind === 'paving') {
      // Slabs of stone in rows, one row half a slab further, and the grain of the stone.
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 3; i++) {
          const [w, h] = [size / 3, size / 4];
          const x = (i + (j % 2) / 2) * w;
          for (const at of [x, x - size]) {
            box(pen, '#4c4c4c', at, j * h, w, h);
            box(pen, grey(176 + 60 * scatter(j * 3 + i, 67)), at + 1.5, j * h + 1.5, w - 3, h - 3);
          }
        }
      for (let i = 0; i < 2600; i++)
        box(
          pen,
          scatter(i, 68) > 0.5 ? 'rgba(255, 255, 255, 0.13)' : 'rgba(0, 0, 0, 0.16)',
          scatter(i, 69) * size,
          scatter(i, 70) * size,
          2,
          2,
        );
    }
    if (kind === 'plaster')
      for (let i = 0; i < 260; i++) {
        const [x, y, r] = [scatter(i, 63) * size, scatter(i, 64) * size, 6 + 26 * scatter(i, 65)];
        const color = scatter(i, 66) > 0.5 ? 'rgba(255, 255, 255, 0.03)' : 'rgba(40, 40, 50, 0.03)';
        for (const dx of [-size, 0, size])
          for (const dy of [-size, 0, size]) round(pen, color, x + dx, y + dy, r, r * 1.5);
      }
  }
  const map = new CanvasTexture(made);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}
