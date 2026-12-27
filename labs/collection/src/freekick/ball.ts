import type { Kit } from '@nablara/lab/kit';
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  type MeshStandardMaterial,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
} from 'three';
import { type Look, look } from './panels.ts';

const [WIDE, HIGH] = [512, 256];
const [WHITE, DARK, GREY] = ['#dfdfda', '#1b2740', '#8e9aa8'].map((hex) => new Color(hex)) as [Color, Color, Color];

/** A match ball: panels with sunk seams and a soft shine. */
export function matchBall(kit: Kit, radius: number): Mesh<SphereGeometry, MeshStandardMaterial> {
  const { map, relief } = pictures();
  // It reflects what other shiny things do, but only as much as coated leather.
  const material = kit.finish('metal', new Color(0xffffff));
  Object.assign(material, {
    map,
    bumpMap: relief,
    bumpScale: 2.5,
    roughness: 0.42,
    metalness: 0,
    envMapIntensity: 0.3,
  });
  material.addEventListener('dispose', () => {
    map.dispose();
    relief.dispose();
  });
  return kit.add(new Mesh(new SphereGeometry(radius, 40, 28), material));
}

/** Its colours, and how high each spot is. Both are unrolled as SphereGeometry expects. */
function pictures(): { map: DataTexture; relief: DataTexture } {
  const paint = new Uint8Array(WIDE * HIGH * 4).fill(255);
  const high = new Uint8Array(WIDE * HIGH * 4).fill(255);
  const here: Look = { groove: 0, dark: 0, grey: 0 };
  const color = new Color();
  const tones = [WHITE, GREY, DARK].map((tone) => tone.clone().convertLinearToSRGB());
  for (let j = 0, k = 0; j < HIGH; j++) {
    const polar = Math.PI * (1 - (j + 0.5) / HIGH);
    const [ring, y] = [Math.sin(polar), Math.cos(polar)];
    for (let i = 0; i < WIDE; i++, k += 4) {
      const turn = (2 * Math.PI * (i + 0.5)) / WIDE;
      look(-Math.cos(turn) * ring, y, Math.sin(turn) * ring, here);
      color
        .copy(tones[0] as Color)
        .lerp(tones[1] as Color, here.grey)
        .lerp(tones[2] as Color, here.dark)
        .multiplyScalar(1 - 0.45 * here.groove);
      paint[k] = 255 * color.r;
      paint[k + 1] = 255 * color.g;
      paint[k + 2] = 255 * color.b;
      high[k] = high[k + 1] = high[k + 2] = 255 * (1 - here.groove);
    }
  }
  const [map, relief] = [paint, high].map((data) => {
    const picture = new DataTexture(data, WIDE, HIGH);
    picture.wrapS = RepeatWrapping;
    picture.magFilter = LinearFilter;
    picture.minFilter = LinearMipmapLinearFilter;
    picture.generateMipmaps = true;
    picture.anisotropy = 4;
    picture.needsUpdate = true;
    return picture;
  }) as [DataTexture, DataTexture];
  map.colorSpace = SRGBColorSpace;
  return { map, relief };
}
