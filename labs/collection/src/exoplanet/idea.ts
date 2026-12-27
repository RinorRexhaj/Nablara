import type { SceneMaker } from '@nablara/lab/kit';
import type { TransitParams, TransitState } from '@nablara/sim/transit';
import { CircleGeometry, Color, Mesh, MeshBasicMaterial } from 'three';

const SUN = 6.957e8;
/** Radius of the star in the scene, and where its middle is. */
const [STAR, X] = [0.108, -1.0];
/** The star as it looks from here. */
const BOARD = { x: 1.72, y: 0.5, size: 0.66, star: 0.49 };

const idea: SceneMaker<TransitParams, TransitState> = (kit) => {
  kit.bench(-0.75, 3.2, 2.4, 0.4);
  const gold = new Color('#f0a81c');
  const bright = new Color('#ffd27a');
  const star = kit.ball(STAR, gold, { lit: false });
  star.position.x = X;
  const planet = kit.ball(1, 'ink', { detail: 24 });
  const way = kit.moving(120, 'shade');
  const sight = kit.moving(14, 'field');
  const board = new Mesh(new CircleGeometry(BOARD.size, 80), new MeshBasicMaterial({ color: kit.color('ink') }));
  const disc = new Mesh(new CircleGeometry(BOARD.star, 80), new MeshBasicMaterial({ color: bright }));
  const spot = new Mesh(new CircleGeometry(1, 48), new MeshBasicMaterial({ color: kit.color('ink') }));
  board.position.set(BOARD.x, BOARD.y, 0);
  board.add(disc, spot);
  disc.position.z = 0.012;
  kit.add(board);
  kit.label('From Earth', [BOARD.x - 0.95, BOARD.y + 0.5, 0]);
  return {
    draw(s, p) {
      board.quaternion.copy(kit.camera.quaternion);
      const far = p.far / SUN;
      const at = (turn: number) =>
        [
          X + STAR * far * Math.sin(turn),
          -STAR * far * Math.cos(turn) * Math.sin(p.lean),
          STAR * far * Math.cos(turn) * Math.cos(p.lean),
        ] as const;
      way.wipe();
      for (let i = 0; i < 120; i++) way.line(...at((i * Math.PI) / 60), ...at(((i + 1) * Math.PI) / 60));
      way.show();
      planet.position.set(...at(s.turn));
      planet.scale.setScalar(0.03 + (0.6 * STAR * p.size) / SUN);
      sight.wipe();
      for (let i = 1; i < 14; i++) sight.line(X, 0, i * 0.17, X, 0, i * 0.17 + 0.09);
      sight.show();
      const [side = 0, above = 0, front = 0] = s.at;
      spot.visible = front > 0 && Math.hypot(side, above) < 1.2;
      spot.scale.setScalar((BOARD.star * p.size) / SUN);
      spot.position.set(BOARD.star * side, BOARD.star * above, 0.024);
    },
  };
};
export default idea;
