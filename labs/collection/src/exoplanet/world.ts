import type { SceneMaker } from '@nablara/lab/kit';
import { dipOf, type FoldParams, type FoldState, farFrom, planetAt, SEVEN } from '@nablara/sim/transit';
import { Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';

/** How many days the board holds. */
const DAYS = 60;
const BOARD = { left: -2.45, right: 2.45, top: 0.12, bottom: -1.72 };
/** The star stands here, and this is the round of its farthest planet. */
const [HIGH, WIDE] = [1.12, 2.25];
const SCALE = WIDE / farFrom(18.772866);

const world: SceneMaker<FoldParams, FoldState> = (kit) => {
  kit.stars(900);
  kit.light([0, 2, 3]);
  const red = new Color('#ff7a4a');
  const star = kit.ball(0.1, red, { lit: false });
  star.position.y = HIGH;
  const glow = kit.shine(1.05, red, 0.75);
  glow.position.y = HIGH;
  const [wide, high] = [BOARD.right - BOARD.left, BOARD.top - BOARD.bottom];
  const board = new Mesh(
    new PlaneGeometry(wide + 0.12, high + 0.12),
    new MeshBasicMaterial({ color: kit.color('body') }),
  );
  board.position.set((BOARD.left + BOARD.right) / 2, (BOARD.top + BOARD.bottom) / 2, -0.02);
  kit.add(board);
  const lines = kit.moving(DAYS + 2, 'line', 0.7);
  // Every dip of 60 days is one mark.
  const dips = SEVEN.flatMap(({ days, size, late }, planet) =>
    Array.from({ length: Math.ceil(DAYS / days) + 1 }, (_, n) => ({
      planet,
      at: late + n * days,
      long: dipOf(days, size),
    })),
  ).filter(({ at }) => at < DAYS);
  const marks = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial(), dips.length);
  marks.frustumCulled = false;
  kit.add(marks);
  const [plain, column, done] = [kit.color('ink'), kit.color('push'), kit.color('field')];
  const rounds = kit.moving(7 * 72, 'field', 0.55);
  const planets = kit.dots(7, 0.2, 'ink');
  const names = SEVEN.map(({ name }) => kit.label(name, [0, -99, 0]));
  const matrix = new Matrix4();
  return {
    draw(s, p) {
      const rows = Math.ceil(DAYS / p.fold - 1e-9);
      const tall = high / rows;
      lines.wipe();
      for (let row = 0; row <= rows; row++)
        lines.line(BOARD.left, BOARD.top - row * tall, 0, BOARD.right, BOARD.top - row * tall, 0);
      lines.show();
      const now = planetAt(p.fold);
      for (const [i, { planet, at, long }] of dips.entries()) {
        const row = Math.floor(at / p.fold);
        const place = at / p.fold - row;
        const w = Math.max(0.016, (long / p.fold) * wide);
        matrix.makeScale(w, tall * 0.82, 1);
        matrix.setPosition(BOARD.left + place * wide, BOARD.top - (row + 0.5) * tall, 0.01);
        marks.setMatrixAt(i, matrix);
        marks.setColorAt(i, planet === now ? column : (s.found[planet] ?? 0) >= 1 ? done : plain);
      }
      marks.instanceMatrix.needsUpdate = true;
      if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
      // A planet appears beside its star once it has been found.
      rounds.wipe();
      let count = 0;
      for (const [i, { days, late }] of SEVEN.entries()) {
        const here = (s.found[i] ?? 0) >= 1;
        const r = farFrom(days) * SCALE;
        const turn = (2 * Math.PI * (s.time - late)) / days;
        const [x, z] = [r * Math.sin(turn), r * Math.cos(turn)];
        names[i]?.set(x, here ? HIGH + 0.14 : -99, z);
        if (!here) continue;
        planets.put(count++, x, HIGH, z);
        for (let k = 0; k < 72; k++) {
          const [a, b] = [(k * Math.PI) / 36, ((k + 1) * Math.PI) / 36];
          rounds.line(r * Math.sin(a), HIGH, r * Math.cos(a), r * Math.sin(b), HIGH, r * Math.cos(b));
        }
      }
      rounds.show();
      planets.show(count);
    },
  };
};
export default world;
