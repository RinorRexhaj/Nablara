import { CylinderGeometry, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry } from 'three';
import { painted } from '../shared/shapes.ts';

/** A mark as in boat races: full of air, orange, with a pale band. It is drawn many times too large. */
export function mark(): Mesh {
  const [orange, band, dark] = ['#ea5a17', '#f4f1e8', '#3a3f44'];
  const made = new Mesh(
    painted([
      [
        orange,
        [
          new CylinderGeometry(0.075, 0.085, 0.12, 32).translate(0, 0.05, 0),
          new CylinderGeometry(0.06, 0.068, 0.08, 32).translate(0, 0.21, 0),
          new SphereGeometry(0.06, 32, 12, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.25, 0),
        ],
      ],
      [band, [new CylinderGeometry(0.068, 0.075, 0.06, 32).translate(0, 0.14, 0)]],
      [dark, [new TorusGeometry(0.011, 0.004, 8, 16).translate(0, 0.288, 0)]],
    ]),
    new MeshLambertMaterial({ vertexColors: true }),
  );
  made.castShadow = true;
  return made;
}
