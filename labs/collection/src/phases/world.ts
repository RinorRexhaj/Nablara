import type { SceneMaker } from '@nablara/lab/kit';
import { between, island, person, scatter } from '@nablara/scene/pieces';
import { type MoonSkyParams, type MoonSkyState, onSky } from '@nablara/sim/moon';
import { BoxGeometry, Color, ConeGeometry, type MeshBasicMaterial, Vector3 } from 'three';
import { MoonFace } from '../shared/moon-face.ts';
import { plate } from '../shared/shapes.ts';

const SKY = 2.4;
const PIECES = 60;

const world: SceneMaker<MoonSkyParams, MoonSkyState> = (kit) => {
  kit.stars(900);
  const dark = kit.color('ground');
  const field = kit.add(island(0, 3.3, between(dark, kit.color('land'), 0.55), dark));
  const lamp = kit.light([0, 1, 0], 1);
  kit.solid(
    {
      line: [new BoxGeometry(0.66, 0.38, 0.45).translate(-1.35, 0.19, -0.9)],
      shade: [
        plate(
          [
            [-0.41, 0.38],
            [0.41, 0.38],
            [0, 0.68],
          ],
          0.5,
        ).translate(-1.35, 0, -0.9),
      ],
      body: Array.from({ length: 11 }, (_, i) =>
        new ConeGeometry(0.15 + 0.06 * scatter(i, 1), 0.5 + 0.28 * scatter(i, 2), 9).translate(
          0.75 + 1.15 * scatter(i, 3),
          0.27,
          -1.5 + 0.8 * scatter(i, 4),
        ),
      ),
      soft: person({ left: [0.05, 0.85, -0.26], right: [0.35, 1.55, 0.2] }).map((shape) =>
        shape
          .scale(0.24, 0.24, 0.24)
          .rotateY(Math.PI / 2)
          .translate(0, 0, 0.45),
      ),
    },
    { edge: null },
  );
  const windows = kit.solid(
    {
      ink: [
        new BoxGeometry(0.12, 0.12, 0.01).translate(-1.48, 0.2, -0.67),
        new BoxGeometry(0.12, 0.12, 0.01).translate(-1.22, 0.2, -0.67),
      ],
    },
    { edge: null },
  );
  windows.material.emissive.set('#ffb75e');
  const west = kit.label('West', [SKY * 1.06, 0.02, 0]);
  const east = kit.label('East', [-SKY * 1.06, 0.02, 0]);
  const middle = kit.label('South', [0, 0.02, -SKY * 1.02]);
  const north = kit.label('North', [0, 0.02, -SKY * 1.02]);
  const way = kit.moving(PIECES, 'line');
  const gold = new Color('#ffd27a');
  const sun = kit.ball(0.2, gold, { lit: false });
  const glow = kit.shine(1.9, gold, 0.8);
  const face = new MoonFace(kit, 0.24);
  const halo = kit.shine(1.1, new Color('#cfe0f5'), 0.3);
  const [night, day] = [new Color(0.3, 0.36, 0.5), new Color(1.5, 1.45, 1.3)];
  const [toMoon, toSun, right, above] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  /** You always look toward the equator: south in Europe, and north in Australia. */
  const side = (place: number) => (place < 0 ? -1 : 1);
  const put = (v: readonly number[], place: number, out: Vector3) =>
    out.set(-(v[0] ?? 0) * side(place), v[1] ?? 0, (v[2] ?? 0) * side(place));
  return {
    draw(s, p) {
      const k = side(p.place);
      west.x = SKY * 1.06 * k;
      east.x = -SKY * 1.06 * k;
      middle.y = p.place > 0 ? 0.02 : -99;
      north.y = p.place < 0 ? 0.02 : -99;
      way.wipe();
      for (let i = 0; i < PIECES; i += 2) {
        const turn = (n: number) => -Math.PI / 2 + (Math.PI * n) / PIECES;
        put(onSky(p.place, turn(i)), p.place, toMoon).multiplyScalar(SKY);
        put(onSky(p.place, turn(i + 1)), p.place, toSun).multiplyScalar(SKY);
        way.line(...toMoon.toArray(), ...toSun.toArray());
      }
      way.show();
      put(s.sun, p.place, toSun).normalize();
      put(s.moon, p.place, toMoon).normalize();
      sun.position.copy(toSun).multiplyScalar(SKY);
      glow.position.copy(sun.position);
      sun.visible = glow.visible = toSun.y > -0.07;
      face.position.copy(toMoon).multiplyScalar(SKY * 0.985);
      halo.position.copy(face.position);
      face.visible = halo.visible = toMoon.y > -0.08;
      // The face always looks at you. Its lit side points along the sky toward the Sun.
      face.quaternion.copy(kit.camera.quaternion);
      const along = toSun.addScaledVector(toMoon, -toSun.dot(toMoon));
      right.set(1, 0, 0).applyQuaternion(kit.camera.quaternion);
      above.set(0, 1, 0).applyQuaternion(kit.camera.quaternion);
      const turn = Math.atan2(along.dot(above), along.dot(right));
      // The lit half of the face is drawn on its right before full moon and on its left after it.
      const growing = Math.sin(s.angle) >= 0;
      face.show(s.angle);
      face.rotateZ(growing ? turn : turn - Math.PI);
      const light = (1 - Math.cos(s.angle)) / 2;
      const bright = Math.min(1, Math.max(0, ((s.sun[1] ?? 0) + 0.1) / 0.4));
      halo.material.opacity = 0.35 * light * (1 - bright);
      (field.material as MeshBasicMaterial).color.lerpColors(night, day, bright);
      lamp.position
        .copy(bright > 0.05 ? sun.position : face.position)
        .setY(Math.max(0.4, bright > 0.05 ? sun.position.y : face.position.y));
      lamp.intensity = 0.25 + 3 * bright + (face.visible ? 0.7 * light * (1 - bright) : 0);
      windows.material.emissiveIntensity = 1 - bright;
    },
  };
};
export default world;
