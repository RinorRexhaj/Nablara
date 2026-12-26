import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet } from '@nablara/scene/pieces';
import { type ChestParams, type ChestState, SIDE } from '@nablara/sim/ct';
import { BoxGeometry, Color, Group } from 'three';
import { scanner } from '../shared/patient.ts';

const [X, BIG] = [1.18, 2.5];
/** The picture shows what swallows between these two, on each cm. */
const [DARK, BRIGHT] = [0.02, 0.36];
/** Only the middle rows are needed: a chest is wider than it is high. */
const HIGH = 0.76;

const world: SceneMaker<ChestParams, ChestState> = (kit) => {
  kit.outdoors(-1.12, 6, { share: 0.22, light: [-2, 4, 5] });
  const machine = scanner(kit, { depth: 0.42, inside: 1.3, hole: 0.42 });
  machine.position.set(-1.45, -0.28, -0.6);
  machine.rotation.y = 0.5;
  // The lamp and the detector turn in the ring. The ring hides them in a real scanner.
  const turning = new Group();
  machine.add(turning);
  turning.position.z = 0.24;
  turning.add(
    kit.solid(
      {
        push: [new BoxGeometry(0.2, 0.14, 0.05).translate(0, 0.62, 0)],
        field: [new BoxGeometry(0.72, 0.09, 0.05).translate(0, -0.6, 0)],
      },
      { edge: null },
    ),
    kit.lines(
      Array.from({ length: 9 }, (_, i) => [[0, 0.55, 0] as const, [(i - 4) * 0.08, -0.55, 0] as const]).flat(),
      'push',
      0.8,
    ),
  );
  kit.solid({ shade: [new BoxGeometry(BIG + 0.08, BIG * HIGH + 0.08, 0.05).translate(X, 0, -0.04)] }, { edge: null });
  const rows = Math.round((SIDE * HIGH) / 2) * 2;
  const skip = (SIDE - rows) / 2;
  const picture = kit.add(new Sheet(SIDE, rows, BIG, BIG * HIGH));
  picture.position.set(X, 0, 0);
  kit.label('Slice of the chest', [X, (-BIG * HIGH) / 2 - 0.13, 0]);
  const grey = kit.range(new Color('#000000'), new Color('#ffffff'), 220);
  let shown = -1;
  let scan = '';
  return {
    draw(s, p) {
      turning.rotation.z = s.turn;
      const now = `${p.directions} ${p.dose}`;
      const taken = Math.floor(s.taken);
      if (taken === shown && now === scan) return;
      [shown, scan] = [taken, now];
      const part = Math.max(0.3, taken / p.directions);
      picture.show((i, j) => {
        const value = (s.picture[(j + skip) * SIDE + i] ?? 0) / part;
        return [grey((value - DARK) / (BRIGHT - DARK)), 1];
      });
    },
  };
};
export default world;
