import type { SceneMaker } from '@nablara/lab/kit';
import { person, scatter } from '@nablara/scene/pieces';
import { rowHeight, SKY, type SkyParams, type SkyState } from '@nablara/sim/sky';
import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
} from 'three';

const R = 3.5;
/** The sun moves on the far side of the dome, to the right. */
const TOWARD = -1.05;

const world: SceneMaker<SkyParams, SkyState> = (kit) => {
  /** Twice as fine as the sky was worked out, so the dome looks round. */
  const [rows, columns] = [2 * SKY.rows - 1, 2 * SKY.columns];
  const around = columns + 1;
  const [at, paint, faces] = [new Float32Array(rows * around * 3), new Float32Array(rows * around * 3), [] as number[]];
  const place = (up: number, turn: number, r = R): [number, number, number] => [
    r * Math.cos(up) * Math.cos(turn),
    r * Math.sin(up),
    r * Math.cos(up) * Math.sin(turn),
  ];
  for (let row = 0; row < rows; row++)
    for (let i = 0; i < around; i++) {
      at.set(place(rowHeight(row / 2), TOWARD + (2 * Math.PI * i) / columns), (row * around + i) * 3);
      if (row + 1 < rows && i < columns) {
        const k = row * around + i;
        faces.push(k, k + around, k + 1, k + 1, k + around, k + around + 1);
      }
    }
  const colours = new BufferAttribute(paint, 3);
  const sphere = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(at, 3))
    .setAttribute('color', colours);
  sphere.setIndex(faces);
  kit.stars(1400);
  kit.add(new Mesh(sphere, new MeshBasicMaterial({ vertexColors: true, side: BackSide, transparent: true })));
  kit.outdoors(0, R, { share: 0.42, light: [2, 3, -2] });
  const figure = kit.solid({ ink: person() }, { edge: null });
  figure.scale.setScalar(0.42);
  figure.rotation.y = -TOWARD;
  kit.solid(
    {
      shade: Array.from({ length: 24 }, (_, i) => {
        const turn = Math.PI + scatter(i, 1) * Math.PI;
        const far = 2.3 + scatter(i, 2) * 0.8;
        return new ConeGeometry(0.11, 0.4 + 0.25 * scatter(i, 3), 9).translate(
          far * Math.cos(turn),
          0.25,
          far * Math.sin(turn),
        );
      }),
      soft: [new BoxGeometry(0.42, 0.26, 0.34).translate(-1.7, 0.13, -0.9)],
      line: [new ConeGeometry(0.36, 0.2, 4).rotateY(Math.PI / 4).translate(-1.7, 0.36, -0.9)],
    },
    { edge: null },
  );
  const sun = kit.add(new Mesh(new SphereGeometry(0.17, 32, 20), new MeshBasicMaterial()));
  const shine = kit.shine(1.7, new Color(1, 1, 1), 0.7);
  const ray = kit.moving(8, 'ink', 0.8);
  const tint = new Color();
  let shown = '';
  return {
    draw(s, p) {
      if (shown === `${p.sun} ${p.air}`) return;
      shown = `${p.sun} ${p.air}`;
      // Eyes and cameras open up as it gets dark.
      let most = 0;
      for (const v of s.colour) most = Math.max(most, v);
      const open = most > 0 ? 2.6 / Math.max(0.12, most) ** 0.62 : 0;
      /** The colour halfway between the places where it was worked out. */
      const shade = (row: number, column: number, n: number) => {
        const at = (r: number, c: number) => s.colour[(r * SKY.columns + (c % SKY.columns)) * 3 + n] ?? 0;
        const [r, c] = [row >> 1, column >> 1];
        const [up, on] = [r + (row & 1), c + (column & 1)];
        return 1 - Math.exp((-open * (at(r, c) + at(up, c) + at(r, on) + at(up, on))) / 4);
      };
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < around; i++)
          colours.setXYZ(row * around + i, shade(row, i, 0), shade(row, i, 1), shade(row, i, 2));
      colours.needsUpdate = true;
      const [x, y, z] = place(p.sun, TOWARD, R * 0.97);
      sun.position.set(x, Math.max(0.02, y), z);
      const [r = 1, g = 1, b = 1] = s.sun;
      const top = Math.max(r, g, b, 1e-6);
      tint.setRGB(r / top, g / top, b / top);
      sun.material.color.copy(tint);
      shine.position.copy(sun.position).multiplyScalar(0.985);
      shine.material.color.copy(tint);
      ray.wipe();
      // Sunlight on its way to the eye.
      const eye = 0.68;
      for (let i = 0; i < 8; i++) {
        const [from, to] = [0.12 + i * 0.1, 0.17 + i * 0.1];
        ray.line(x * from, eye + (y - eye) * from, z * from, x * to, eye + (y - eye) * to, z * to);
      }
      ray.show();
    },
  };
};
export default world;
