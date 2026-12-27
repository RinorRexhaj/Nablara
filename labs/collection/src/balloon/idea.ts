import type { SceneMaker } from '@nablara/lab/kit';
import { type Point, person, scatter } from '@nablara/scene/pieces';
import { airAt, type HotAirParams, type HotAirState } from '@nablara/sim/hot-air';
import { CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';
import { warmth } from '../shared/shapes.ts';
import { PAPER } from './index.ts';

/** One scene unit is one metre. */
const R = Math.cbrt((3 * PAPER.volume) / (4 * Math.PI));
const CEILING = (PAPER.ceiling ?? 4) + 2 * R + 0.12;
/** One dot for this much air, kg. */
const DOT = 0.002;

const idea: SceneMaker<HotAirParams, HotAirState> = (kit) => {
  kit.bench(0, 2.5, 1.25, 0.5);
  const beams: Point[] = [];
  for (const x of [-2.5, 2.5]) for (const z of [-1.25, 1.25]) beams.push([x, 0, z], [x, CEILING, z]);
  for (const z of [-1.25, 1.25]) beams.push([-2.5, CEILING, z], [2.5, CEILING, z]);
  for (const x of [-2.5, -1.25, 0, 1.25, 2.5]) beams.push([x, CEILING, -1.25], [x, CEILING, 1.25]);
  kit.lines(beams, 'line');
  const figure = kit.solid({ shade: person({ right: [0.35, 1.2, 0.3] }) }, { edge: null });
  figure.position.set(-1.5, 0, -0.3);

  const balloon = kit.add(new Group());
  const skin = new Mesh(
    // Open at the bottom, where the flame is.
    new SphereGeometry(R, 40, 28, 0, 2 * Math.PI, 0, Math.PI * 0.87),
    new MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false, side: 2 }),
  );
  skin.position.y = R + 0.1;
  balloon.add(
    skin,
    kit.solid({ ink: [new CylinderGeometry(0.035, 0.045, 0.05, 14).translate(0, 0.03, 0)] }, { edge: null }),
  );
  const flame = kit.ball(0.035, 'hot', { lit: false });
  flame.position.y = 0.09;
  flame.scale.y = 1.7;
  balloon.add(flame);
  const load = kit.solid({ shade: [new CylinderGeometry(0.09, 0.09, 0.03, 4).rotateY(Math.PI / 4)] });
  balloon.add(load);
  const color = warmth(kit, 253, 293, 420);

  // Dots of air. Those in the balloon move with it, and leave when it gets warm.
  const around = kit.dots(700, 0.035, 'line');
  let count = 0;
  for (let i = 0; i < 700; i++) {
    const [x, y, z] = [scatter(i, 1) * 5 - 2.5, scatter(i, 2.3) * CEILING, scatter(i, 5.1) * 2.5 - 1.25];
    around.put(count++, x, y, z);
  }
  around.show(count);
  const most = Math.round((airAt(0, PAPER.outside) * PAPER.volume) / DOT);
  const inside = kit.dots(most, 0.05, 'shade');
  const places = Array.from({ length: most }, (_, i): Point => {
    const [up, turn, out] = [
      2 * scatter(i, 0.2) - 1,
      2 * Math.PI * scatter(i, 1.7),
      Math.cbrt(scatter(i, 3.1)) * R * 0.92,
    ];
    const flat = Math.sqrt(1 - up * up) * out;
    return [flat * Math.cos(turn), up * out, flat * Math.sin(turn)];
  });
  const push = kit.arrow('push', 0.11);
  const weight = kit.arrow('push', 0.11);
  return {
    draw(s, p) {
      balloon.position.y = s.height;
      (skin.material as MeshLambertMaterial).color.copy(color(s.inside));
      flame.visible = p.inside > PAPER.outside + 2;
      flame.scale.y = 1.2 + (p.inside - PAPER.outside) / 70;
      load.visible = p.load > 0.001;
      load.scale.setScalar(0.6 + p.load * 9);
      const middle = s.height + R + 0.1;
      const dots = Math.round((airAt(s.height, PAPER.outside) * PAPER.volume * PAPER.outside) / s.inside / DOT);
      for (const [i, [x, y, z]] of places.entries()) if (i < dots) inside.put(i, x, middle + y, z);
      inside.show(Math.min(most, dots));
      // Side by side, so that they can be compared.
      push.set(R + 0.24, middle, 0, 0, s.push, 0, 0.105);
      weight.set(R + 0.42, middle, 0, 0, -s.weight, 0, 0.105);
    },
  };
};
export default idea;
