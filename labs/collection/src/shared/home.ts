import { scatter } from '@nablara/scene/pieces';
import { type BufferGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { loadPieces } from './pieces.ts';

/** Made in Blender: assets/home/build_home.py. */
const FILES = {
  flat: new URL('../../../../assets/home/flat.glb', import.meta.url).href,
};
/**
 * The pieces in the order that the files count in. None of them is blue, red or orange: in both labs at home these colours mean
 * something.
 */
const PIECES = {
  white: '#e9e8e2',
  cream: '#d8d1c0',
  linen: '#b9b2a4',
  sage: '#8d9c84',
  sand: '#c2ab84',
  oak: '#b08f66',
  walnut: '#6d4f3a',
  steel: '#a5a9ac',
  dark: '#2b2d30',
  leaf: '#4f7a3c',
  moss: '#5f6b46',
  plum: '#6a4f66',
  stone: '#8f8b84',
  glass: '#15181a',
  foam: '#d9cf9f',
  straw: '#c9b26a',
  milk: '#f6f4ec',
  lemon: '#dfc93c',
  soil: '#3b2f26',
};

/** Furniture in metres, or nothing if the file is lost. */
export const loadHome = <Part extends string>(
  file: keyof typeof FILES,
  parts: readonly Part[],
): Promise<Record<Part, BufferGeometry> | null> =>
  loadPieces(FILES[file], parts, PIECES, { snap: 0 }).catch((error) => {
    console.warn('The furniture did not load, so the rooms are empty.', error);
    return null;
  });

/** A floor that goes on at all edges, pale, so that it takes the colour of its material: boards, or square tiles. */
export function flooring(kind: 'boards' | 'tiles', size = 512): CanvasTexture {
  const made = document.createElement('canvas');
  made.width = made.height = size;
  const pen = made.getContext('2d');
  if (pen) {
    const grey = (v: number) => `rgb(${v}, ${v}, ${v})`;
    const box = (color: string, x: number, y: number, w: number, h: number) => {
      pen.fillStyle = color;
      for (const at of [x, x - size]) pen.fillRect(at, y, w, h);
    };
    const [rows, often] = kind === 'boards' ? [8, 2] : [4, 4];
    const [w, h] = [size / often, size / rows];
    for (let j = 0; j < rows; j++) {
      const shift = kind === 'boards' ? scatter(j, 31) * w : 0;
      for (let i = 0; i < often; i++) {
        const n = j * often + i;
        const light = kind === 'boards' ? 186 + 52 * scatter(n, 32) : 222 + 22 * scatter(n, 33);
        const x = shift + i * w;
        box(grey(Math.round(light * 0.55)), x, j * h, w, h);
        box(grey(Math.round(light)), x + 1, j * h + 1, w - 2, h - 2);
        // The grain of the wood, or the clouds in the tile.
        for (let k = 0; k < (kind === 'boards' ? 26 : 9); k++) {
          const [a, b] = [scatter(n * 40 + k, 34), scatter(n * 40 + k, 35)];
          const shade = `rgba(${k % 2 ? '255, 255, 255' : '60, 50, 40'}, ${0.05 + 0.1 * scatter(k, 36)})`;
          if (kind === 'boards') box(shade, x + 2 + a * w * 0.6, j * h + 2 + b * (h - 5), w * (0.15 + 0.25 * b), 1.3);
          else box(shade, x + 3 + a * (w - 30), j * h + 3 + b * (h - 30), 6 + 20 * b, 4 + 16 * a);
        }
      }
    }
  }
  const map = new CanvasTexture(made);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}
