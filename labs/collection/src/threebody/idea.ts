import type { SceneMaker } from '@nablara/lab/kit';
import { STARTS, type ThreeParams, type ThreeState } from '@nablara/sim/three-bodies';
import type { MeshLambertMaterial } from 'three';

/** Scene units for one unit of distance: the starts are not equally wide. */
const WIDE = [1.7, 1.3, 0.52];
/** How many steps back the paths go. */
const BACK = 480;
const ROLES = ['plus', 'field', 'minus'] as const;

const idea: SceneMaker<ThreeParams, ThreeState> = (kit) => {
  kit.bench(-0.14, 3.2, 2.4, 0.4);
  const stars = ROLES.map((role) => kit.ball(1, role, { detail: 28 }));
  const twins = ROLES.map((role) => {
    const ball = kit.ball(1, role, { detail: 28 });
    Object.assign(ball.material as MeshLambertMaterial, { transparent: true, opacity: 0.32, depthWrite: false });
    return ball;
  });
  const paths = ROLES.map((role) => kit.curve(BACK, role, 2.6));
  const pale = kit.moving(BACK * 3, 'soft', 0.55);
  const colors = ROLES.map((role) => kit.color(role));
  /** Where the three stars of both sets were: x, 0, z after each step. */
  const been: number[][] = Array.from({ length: 6 }, () => []);
  return {
    begin() {
      for (const list of been) list.length = 0;
    },
    step(s, p) {
      const wide = WIDE[p.start] ?? 1;
      for (let i = 0; i < 6; i++) {
        const [from, k] = i < 3 ? [s.at, i] : [s.twin, i - 3];
        const list = been[i] ?? [];
        list.push((from[k * 2] ?? 0) * wide, 0, -(from[k * 2 + 1] ?? 0) * wide);
        if (list.length > BACK * 3) list.splice(0, 3);
      }
    },
    draw(s, p) {
      const wide = WIDE[p.start] ?? 1;
      const masses = STARTS[p.start]?.masses ?? [1, 1, 1];
      pale.wipe();
      for (let k = 0; k < 3; k++) {
        const size = 0.06 * Math.cbrt(masses[k] ?? 1) + (p.start === 2 ? 0 : 0.025);
        stars[k]?.position.set((s.at[k * 2] ?? 0) * wide, 0, -(s.at[k * 2 + 1] ?? 0) * wide);
        stars[k]?.scale.setScalar(size);
        paths[k]?.through([...(been[k] ?? []), ...(stars[k]?.position.toArray() ?? [])]);
        const twin = twins[k];
        if (!twin) continue;
        twin.visible = p.nudge > 0;
        twin.position.set((s.twin[k * 2] ?? 0) * wide, 0, -(s.twin[k * 2 + 1] ?? 0) * wide);
        twin.scale.setScalar(size * 1.02);
        if (p.nudge > 0) pale.through(been[k + 3] ?? [], colors[k]);
      }
      pale.show();
    },
  };
};
export default idea;
