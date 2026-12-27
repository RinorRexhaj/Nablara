import { airMaterial, token } from '@nablara/scene';
import { globe } from '@nablara/scene/earth';
import { DirectionalLight, Mesh, MeshLambertMaterial, type Object3D, SphereGeometry, Vector3 } from 'three';

/** The longitude toward +z, which is in the middle of the picture when nobody has turned it. */
export const FACING = 15;
/** Behind Earth on the right. The opening page hands its Earth over to the lab's card, so every scene has the same sun. */
const SUN = new Vector3(7, 2.2, -3.2);

/** Earth as it is: day and night, and a thin bright edge of air. */
export function realEarth(): Object3D[] {
  const sky = token('--world-lit');
  const earth = globe({
    facing: FACING,
    sea: sky,
    land: token('--world-land'),
    coast: token('--world-coast'),
    grid: sky,
    gridOpacity: 0.38,
    real: { sun: SUN },
    // The night side keeps a little light of its own, so that the coasts can still be followed.
    surface: (map) => new MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07 }),
  });
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.copy(SUN);
  return [earth, sun, new Mesh(new SphereGeometry(1.07, 64, 40), airMaterial(sky, SUN))];
}
