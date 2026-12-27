import {
  CanvasTexture,
  type Color,
  Group,
  type Material,
  Mesh,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  type Vector3,
} from 'three';
import { segments } from '../parts.ts';
import { lakes, mapTurn, outlines, place } from './map.ts';
import { CityLights, PIECES, withCities } from './night.ts';
import { earthPicture } from './pictures.ts';

export interface GlobeLook {
  /** The longitude that faces +z. */
  facing: number;
  /** Which axis stands straight up: that of Earth's magnet, or the one it turns around. */
  up?: 'magnet' | 'pole';
  sea: Color;
  land: Color;
  coast: Color;
  grid: Color;
  gridOpacity: number;
  /** Makes the surface from the picture of land and sea. */
  surface: (map: Texture) => Material;
  /** The real Earth has terrain on its land. With a way to the sun, its cities shine where it is night. */
  real?: { sun: Vector3 | null };
}

/** Earth, one unit in radius, with real coastlines. Its ball comes first in the group. */
export function globe({ facing, up = 'magnet', sea, land, coast, grid, gridOpacity, surface, real }: GlobeLook): Group {
  const map = landPicture(sea, land, real ? earthPicture('relief') : null);
  const lights = real?.sun ? earthPicture('lights') : null;
  const material = surface(map);
  material.addEventListener('dispose', () => map.dispose());
  const earth = new Group();
  earth.quaternion.copy(mapTurn(facing, up));
  earth.add(
    new Mesh(new SphereGeometry(1, ...PIECES), material),
    segments(gridLines(1.002), grid, gridOpacity),
    segments(coastLines(1.004, !!real), coast, 0.75),
  );
  if (lights && real?.sun) {
    const picture = new Texture(lights);
    picture.colorSpace = SRGBColorSpace;
    picture.anisotropy = 4;
    picture.needsUpdate = true;
    earth.add(new CityLights(picture, real.sun, withCities(lights)));
  }
  return earth;
}

/** Land and sea as two flat colours, drawn from the outlines. The picture of the terrain makes the land lighter and darker. */
function landPicture(sea: Color, land: Color, relief: HTMLImageElement | null): Texture {
  const width = 2048;
  const height = 1024;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = `#${sea.getHexString()}`;
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = `#${land.getHexString()}`;
    pen.beginPath();
    for (const outline of relief ? [...outlines(), ...lakes()] : outlines()) {
      for (const [i, [longitude, latitude]] of outline.entries())
        pen[i ? 'lineTo' : 'moveTo'](((longitude + 180) / 360) * width, ((90 - latitude) / 180) * height);
      pen.closePath();
    }
    pen.fill('evenodd');
    if (relief) {
      pen.clip('evenodd');
      pen.globalCompositeOperation = 'hard-light'; // the middle grey leaves the land as it is
      pen.drawImage(relief, 0, 0, width, height);
    }
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

function coastLines(radius: number, withLakes: boolean): Vector3[] {
  const ends: Vector3[] = [];
  for (const outline of withLakes ? [...outlines(), ...lakes()] : outlines())
    for (const [i, to] of outline.entries()) {
      const from = outline[i - 1] ?? outline.at(-1);
      if (!from) continue;
      // A flat map is cut along the 180° line and along the bottom. Those cuts are not coast.
      const cut = (Math.abs(from[0]) > 179.8 && Math.abs(to[0]) > 179.8) || from[1] < -89 || to[1] < -89;
      if (!cut) ends.push(place(from, radius), place(to, radius));
    }
  return ends;
}

/** The map's own grid, every 30 degrees. */
function gridLines(radius: number): Vector3[] {
  const ends: Vector3[] = [];
  for (let latitude = -60; latitude <= 60; latitude += 30)
    for (let i = 0; i < 360; i += 4) ends.push(place([i, latitude], radius), place([i + 4, latitude], radius));
  for (let longitude = 0; longitude < 360; longitude += 30)
    for (let i = -80; i < 80; i += 4) ends.push(place([longitude, i], radius), place([longitude, i + 4], radius));
  return ends;
}
