import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { ROOM, type SqueezeParams, type SqueezeState } from '@nablara/sim/heat-engines';
import { CylinderGeometry, Mesh, MeshLambertMaterial, TorusGeometry } from 'three';
import { plate, warmth } from '../shared/shapes.ts';

/** One scene unit is 10 cm wide, but the cylinder is drawn taller than a real litre, so that the piston has a long way. */
const R = 0.72;
const HIGH = 1.5;
const DOTS = 260;

const idea: SceneMaker<SqueezeParams, SqueezeState> = (kit) => {
  kit.bench(0, 2, 1.25, 0.5);
  // The back half of the cylinder's wall, so that you can look in.
  const ring = (inner: number, outer: number): [number, number][] => {
    const arc = (r: number, i: number): [number, number] => [
      r * Math.cos((i * Math.PI) / 32),
      r * Math.sin((i * Math.PI) / 32),
    ];
    const half = Array.from({ length: 33 }, (_, i) => i);
    return [...half.map((i) => arc(outer, i)), ...half.toReversed().map((i) => arc(inner, i))];
  };
  const wall = kit.solid({
    body: [
      plate(ring(R + 0.02, R + 0.12), HIGH + 0.35)
        .rotateX(-Math.PI / 2)
        .translate(0, (HIGH + 0.35) / 2 + 0.1, 0),
    ],
  });
  kit.solid({ shade: [new CylinderGeometry(R + 0.12, R + 0.12, 0.1, 56).translate(0, 0.05, 0)] });
  // A thick coat that keeps the heat in.
  const coat = kit.solid({
    land: [
      plate(ring(R + 0.13, R + 0.36), HIGH + 0.3)
        .rotateX(-Math.PI / 2)
        .translate(0, (HIGH + 0.3) / 2 + 0.1, 0),
    ],
  });
  const piston = kit.solid({
    soft: [new CylinderGeometry(R, R, 0.14, 56).translate(0, 0.07, 0)],
    shade: [
      new CylinderGeometry(0.06, 0.06, 0.62, 18).translate(0, 0.42, 0),
      new TorusGeometry(0.16, 0.045, 12, 30).translate(0, 0.86, 0),
    ],
  });
  const air = new Mesh(
    new CylinderGeometry(R, R, 1, 48),
    new MeshLambertMaterial({ transparent: true, opacity: 0.3, depthWrite: false }),
  );
  air.renderOrder = 2;
  kit.add(air);
  const dots = kit.dots(DOTS, 0.055, 'shade');
  const color = warmth(kit, 180, ROOM, 560, 'shade');
  // Heat that passes the walls: little marks that go out of a hot cylinder, and into a cold one.
  const heat = kit.moving(200, 'hot');
  const [hot, cold] = [kit.color('hot'), kit.color('field')];
  const push = kit.arrow('push', 0.12);
  return {
    draw(s, p, time) {
      const tall = HIGH * s.room;
      piston.position.y = 0.1 + tall;
      air.scale.y = tall;
      air.position.y = 0.1 + tall / 2;
      const now = color(s.warm);
      air.material.color.copy(now);
      coat.visible = p.open === 0;
      wall.material.color.setScalar(1);
      for (let i = 0; i < DOTS; i++) {
        const [turn, out] = [scatter(i, 1) * 2 * Math.PI, Math.sqrt(scatter(i, 2)) * (R - 0.05)];
        // Each dot trembles, the more the warmer it is.
        const shake = 0.012 * (s.warm / ROOM) ** 1.5;
        const [x, z] = [
          out * Math.cos(turn) + shake * Math.sin(time * 31 + i * 7),
          out * Math.sin(turn) + shake * Math.sin(time * 27 + i * 11),
        ];
        dots.put(i, x, 0.13 + scatter(i, 3) * (tall - 0.06), z);
        dots.color(i, now);
      }
      dots.show();
      heat.wipe();
      const much = p.open ? Math.max(-1, Math.min(1, (s.warm - ROOM) / 160)) : 0;
      if (Math.abs(much) > 0.02)
        for (let i = 0; i < 40; i++) {
          // Only on the far side, where the wall is.
          const turn = Math.PI + (Math.PI * ((i % 20) + 0.5)) / 20;
          const y = 0.1 + tall * (i < 20 ? 0.3 : 0.75);
          const flow = (((time * 0.9 * Math.sign(much) + scatter(i, 6)) % 1) + 1) % 1;
          const [from, long] = [R + 0.2 + flow * 0.4, 0.05 + 0.16 * Math.abs(much)];
          const [c, d] = [Math.cos(turn), Math.sin(turn)];
          heat.line(from * c, y, from * d, (from + long) * c, y, (from + long) * d, much > 0 ? hot : cold);
        }
      heat.show();
      // What it pushes more than the air outside, or less.
      const more = s.pressure - 1;
      push.set(0.4, 0.1 + tall + (more > 0 ? 0.14 : 0.2 - more * 0.25), 0.3, 0, more, 0, more > 0 ? 0.13 : 0.25);
    },
  };
};
export default idea;
