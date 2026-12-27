import {
  Color,
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  MeshStandardMaterial,
  RGBAFormat,
  type Texture,
} from 'three';
import type { Ground } from '../stage.ts';

/** Matte plastic: a dull yellow that no arrow and no charge uses. So nobody takes it for metal, or for a force. */
export const PLASTIC = new Color('#e3cf8f');
export const METAL = new Color('#b4bbc0');
export const COPPER = new Color('#c77b4a');

export type Finish = 'metal' | 'plastic' | 'glass';

/** How bright what is around is: straight up, at the horizon, on the ground, and the lamps or windows. */
export type Lights = readonly [top: number, edge: number, floor: number, lamp: number];

/** What shiny things reflect: a bright sky or ceiling, a few lamps or windows, a horizon and a floor. Made by code. */
export function surroundings(place: Ground, light?: Lights): Texture {
  const [wide, high] = [128, 64];
  const data = new Uint16Array(wide * high * 4);
  const usual: Record<Ground, Lights> = {
    bench: [0.42, 0.95, 0.1, 5],
    world: [0.1, 0.55, 0.05, 3.4],
    day: [0.45, 0.95, 0.12, 4],
  };
  const [top, edge, floor, lamp] = light ?? usual[place];
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      // Row 0 looks straight down.
      const up = ((j + 0.5) / high) * 2 - 1;
      const around = i / wide;
      let light = up > 0 ? edge + (top - edge) * Math.min(1, up * 1.6) : floor + (edge * 0.35 - floor) * (1 + up) ** 6;
      for (const [middle, half, from, to] of [
        [0.18, 0.06, 0.3, 0.72],
        [0.34, 0.035, 0.35, 0.66],
        [0.72, 0.09, 0.42, 0.62],
      ] as const)
        if (Math.abs(around - middle) < half && up > from && up < to) light = lamp;
      const k = (j * wide + i) * 4;
      data.fill(DataUtils.toHalfFloat(light), k, k + 3);
      data[k + 3] = DataUtils.toHalfFloat(1);
    }
  const picture = new DataTexture(data, wide, high, RGBAFormat, HalfFloatType);
  picture.mapping = EquirectangularReflectionMapping;
  picture.magFilter = picture.minFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

/** A surface that people know by its shine. `around` is what it reflects. */
export function finish(kind: Finish, around: Texture, color?: Color): MeshStandardMaterial {
  if (kind === 'plastic') return new MeshStandardMaterial({ color: color ?? PLASTIC, roughness: 0.95, metalness: 0 });
  if (kind === 'metal')
    return new MeshStandardMaterial({ color: color ?? METAL, roughness: 0.16, metalness: 1, envMap: around });
  return new MeshStandardMaterial({
    color: color ?? new Color(0xffffff),
    roughness: 0.03,
    metalness: 0,
    envMap: around,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
}
