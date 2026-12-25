import { airMaterial, token } from '@nablara/scene';
import { DirectionalLight, Mesh, MeshLambertMaterial, type Object3D, SphereGeometry, type Vector3 } from 'three';
import { globe } from './globe.ts';

/** Earth as it is: day and night, and a thin bright edge of air. The longitude `facing` is toward +z. */
export function realEarth(facing: number, sunlight: Vector3): Object3D[] {
  const sky = token('--world-lit');
  const earth = globe({
    facing,
    sea: sky,
    land: token('--world-land'),
    coast: token('--world-coast'),
    grid: sky,
    gridOpacity: 0.38,
    // The night side keeps a little light of its own, so that the coasts can still be followed.
    surface: (map) => new MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 }),
  });
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.copy(sunlight);
  return [earth, sun, new Mesh(new SphereGeometry(1.07, 64, 40), airMaterial(sky, sunlight))];
}
