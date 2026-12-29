import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { coneBehind, type JetParams, type JetState } from '@nablara/sim/sound';
import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { jet } from '../shared/jet.ts';
import { rings } from '../shared/rings.ts';

/** One scene unit is 5 km. */
const UNIT = 5000;
const [ROUND, LONG] = [48, 9];

const world: SceneMaker<JetParams, JetState> = (kit) => {
  kit.outdoors(0, 9.5, { share: 0.3, light: [-3, 6, 5] });
  kit.stars(700);
  const plane = kit.solid({ ink: jet() }, { edge: null });
  plane.scale.setScalar(0.75);
  const houses = Array.from({ length: 9 }, (_, i) => ({
    x: ((i % 3) - 1) * 0.27 + scatter(i, 1) * 0.08,
    z: (Math.floor(i / 3) - 1) * 0.27 + scatter(i, 2) * 0.08,
  }));
  kit.solid(
    {
      soft: [
        ...houses.map(({ x, z }) => new BoxGeometry(0.15, 0.1, 0.12).translate(x, 0.05, z)),
        new BoxGeometry(0.08, 0.3, 0.08).translate(0.02, 0.15, -0.02),
      ],
      line: [
        ...houses.map(({ x, z }) => new ConeGeometry(0.11, 0.08, 4).rotateY(Math.PI / 4).translate(x, 0.14, z)),
        new ConeGeometry(0.07, 0.18, 4).rotateY(Math.PI / 4).translate(0.02, 0.39, -0.02),
      ],
      shade: Array.from({ length: 34 }, (_, i) =>
        new ConeGeometry(0.07, 0.24, 8).translate((scatter(i, 3) - 0.5) * 11, 0.12, (scatter(i, 4) - 0.5) * 5.5 - 0.6),
      ),
    },
    { edge: null },
  );
  // The cone behind the jet, cut off by the ground.
  const shape = new BufferGeometry();
  const at = new Float32BufferAttribute(new Float32Array((ROUND + 1) * 2 * 3), 3);
  shape.setAttribute('position', at);
  shape.setIndex(
    Array.from({ length: ROUND }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat(),
  );
  const skin = new Mesh(
    shape,
    new MeshLambertMaterial({
      color: kit.color('field'),
      emissive: kit.color('field').multiplyScalar(0.35),
      transparent: true,
      opacity: 0.2,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  skin.frustumCulled = false;
  kit.add(skin);
  const edge = kit.curve(60, 'push', 4);
  const sound = rings(kit, 3, true);
  const word = kit.label('Boom!', [0, -99, 0]);
  return {
    draw(s, p) {
      const [x, high] = [s.x / UNIT, p.high / UNIT];
      plane.position.set(x - 0.35, high, 0);
      const fast = p.mach > 1.01;
      skin.visible = edge.visible = fast;
      if (fast) {
        const slope = 1 / Math.sqrt(p.mach ** 2 - 1);
        for (let i = 0; i <= ROUND; i++) {
          const turn = (i * 2 * Math.PI) / ROUND;
          const [up, side] = [Math.cos(turn), Math.sin(turn)];
          // Along this line of the cone, down to the ground or as far as it is drawn.
          const back = Math.min(LONG, up < 0 ? high / (-up * slope) : Infinity);
          at.setXYZ(i * 2, x, high, 0);
          at.setXYZ(i * 2 + 1, x - back, high + up * slope * back, side * slope * back);
        }
        at.needsUpdate = true;
        shape.computeVertexNormals();
        const behind = coneBehind(p) / UNIT;
        const way: number[] = [];
        for (let i = 0; i <= 60; i++) {
          const z = (i / 30 - 1) * 4.4;
          const gone = x - behind * Math.hypot(1, z / high);
          if (Math.hypot(gone, z) < 8.6) way.push(gone, 0.02, z);
        }
        edge.visible = way.length > 5;
        if (edge.visible) edge.through(way);
      }
      sound.wipe();
      if (s.boom >= 0 && s.boom < 18)
        for (let i = 0; i < 3; i++) sound.ring(0, 0.03, 0, 0.3 + ((s.boom * 0.07 + i * 0.3) % 0.9), kit.color('push'));
      sound.show();
      word.set(0, s.boom >= 0 ? 0.8 : -99, 0);
    },
  };
};
export default world;
