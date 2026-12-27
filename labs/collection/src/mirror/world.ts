import type { SceneMaker } from '@nablara/lab/kit';
import { limb, type Point, person } from '@nablara/scene/pieces';
import { images, type MirrorParams, type MirrorState, wayOfLight } from '@nablara/sim/mirrors';
import { BoxGeometry, type BufferGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** You stand this far from the corner, and look at it. The mirrors meet at the middle, and open toward +z. */
const AWAY = 1.45;
const LONG = 2.3;
const MOST = 7;
const EYE: [number, number, number] = [0, 1.62, AWAY - 0.12];

const world: SceneMaker<MirrorParams, MirrorState> = (kit) => {
  kit.outdoors(0, 4.6, { share: 0.36, light: [2, 4, 4] });
  /** You, with the ball in your right hand. Turned so that you look toward the corner. */
  const hand = (raised: number): Point => [
    0.1 + 0.18 * Math.sin(Math.PI * raised),
    0.85 + 1.02 * raised,
    0.27 + 0.06 * raised,
  ];
  const body = (raised: number): BufferGeometry => {
    const parts = [...person({ right: hand(raised) }), limb([0.1, 1.68, 0], [0.13, 1.68, 0], 0.03)].map((part) => {
      const flat = part.index ? part.toNonIndexed() : part;
      flat.deleteAttribute('uv');
      return flat;
    });
    const all = mergeGeometries(parts).rotateY(Math.PI / 2);
    for (const part of parts) part.dispose();
    return all;
  };
  const you = kit.mold('ink');
  const ball = kit.add(
    new Mesh(new SphereGeometry(0.09, 20, 14), new MeshLambertMaterial({ color: kit.color('plus') })),
  );
  const glove = kit.color('plus').multiplyScalar(0.35);
  ball.material.emissive.copy(glove);
  const others = Array.from({ length: MOST }, () => {
    const group = kit.add(new Group());
    const [figure, round] = [
      new Mesh(you.geometry, new MeshLambertMaterial({ color: kit.color('soft') })),
      new Mesh(ball.geometry, ball.material),
    ];
    group.add(figure, round);
    group.matrixAutoUpdate = false;
    return { group, figure, round };
  });
  const mirrors = [0, 1].map(() => {
    const turn = kit.add(new Group());
    turn.add(
      new Mesh(
        new BoxGeometry(LONG, 2.1, 0.02).translate(LONG / 2, 1.08, 0),
        new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.2, depthWrite: false }),
      ),
      kit.solid(
        {
          line: [
            new BoxGeometry(LONG, 0.05, 0.05).translate(LONG / 2, 0.03, 0),
            new BoxGeometry(LONG, 0.05, 0.05).translate(LONG / 2, 2.13, 0),
            new BoxGeometry(0.05, 2.1, 0.05).translate(LONG, 1.08, 0),
          ],
        },
        { edge: null },
      ),
    );
    return turn;
  });
  const light = kit.moving(12, 'push');
  const [total, once] = [new Matrix4(), new Matrix4()];
  let shown = -1;
  return {
    draw(s) {
      if (shown !== s.raised) {
        shown = s.raised;
        you.take(body(s.raised));
        for (const { figure } of others) figure.geometry = you.geometry;
      }
      you.position.set(0, 0, AWAY);
      const [hx, hy, hz] = hand(s.raised);
      // A quarter turn puts +x at −z, and +z at +x.
      const held: [number, number, number] = [hz + 0.02, hy + 0.06, AWAY - hx];
      ball.position.set(...held);
      const [first, second] = [Math.PI / 2 - s.wedge / 2, Math.PI / 2 + s.wedge / 2];
      mirrors[0]?.rotation.set(0, -first, 0);
      mirrors[1]?.rotation.set(0, -second, 0);
      const all = images(first, second);
      for (const [i, { group, figure, round }] of others.entries()) {
        const by = all[i];
        group.visible = by !== undefined;
        if (!by) continue;
        total.identity();
        for (const along of by) {
          const [c, d] = [Math.cos(2 * along), Math.sin(2 * along)];
          total.premultiply(once.set(c, 0, d, 0, 0, 1, 0, 0, d, 0, -c, 0, 0, 0, 0, 1));
        }
        group.matrix.copy(total);
        figure.position.copy(you.position);
        round.position.copy(ball.position);
      }
      light.wipe();
      const way = wayOfLight(held, EYE, all.at(-1) ?? []);
      if (way)
        for (let i = 1; i < way.length; i++) {
          const [a, b] = [way[i - 1] as readonly number[], way[i] as readonly number[]];
          light.line(a[0] ?? 0, a[1] ?? 0, a[2] ?? 0, b[0] ?? 0, b[1] ?? 0, b[2] ?? 0);
        }
      light.show();
    },
  };
};
export default world;
