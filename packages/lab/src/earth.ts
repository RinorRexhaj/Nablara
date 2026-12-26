import { airMaterial, token } from '@nablara/scene';
import { globe } from '@nablara/scene/earth';
import type { Point } from '@nablara/scene/pieces';
import { DirectionalLight, Group, Mesh, MeshLambertMaterial, SphereGeometry, type Texture } from 'three';
import type { Kit } from './kit.ts';

export interface EarthLook {
  /** The longitude that faces +z, in degrees. */
  facing?: number;
  /** What points up: the pole that Earth turns around, or the one that compasses point to. */
  up?: 'pole' | 'magnet';
  /** Where the light comes from in the real world. `null` when the scene brings its own. */
  sun?: Point | null;
}

/**
 * Earth, one unit in radius. In the real world it comes with its sun and its air. It is not part of the kit, because its
 * coastlines are 100 KB that most labs don't need.
 */
export function earth(kit: Kit, { facing = 0, up = 'pole', sun = [-3, 2, 4] }: EarthLook = {}): Group {
  const real = kit.ground === 'world';
  const sky = kit.color('lit');
  const surface = (map: Texture) =>
    new MeshLambertMaterial(real ? { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 } : { map });
  const ball = globe({
    facing,
    up,
    surface,
    grid: real ? sky : kit.color('shade'),
    gridOpacity: 0.38,
    sea: real ? sky : kit.color('body'),
    land: kit.color('land'),
    coast: real ? token('--world-coast') : kit.color('soft'),
  });
  const earth = kit.add(new Group().add(ball));
  if (real && sun) {
    const lamp = new DirectionalLight(0xffffff, 2.2);
    lamp.position.set(...sun);
    kit.add(lamp);
    earth.add(new Mesh(new SphereGeometry(1.07, 64, 40), airMaterial(sky, lamp.position)));
  }
  return earth;
}
