import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import { type CardParams, onCard } from '@nablara/sim/mirrors';
import { BoxGeometry, type BufferGeometry, Group, Mesh, MeshLambertMaterial } from 'three';

/** Half the size of the card, and how far it is from the mirror, which stands at z = 0. */
const [W, H] = [0.95, 0.42];
const AWAY = 1.25;

/** The strokes of a letter, as boxes: middle and size, for a letter 0.5 high. */
const bar = (x: number, y: number, wide: number, high: number): BufferGeometry =>
  new BoxGeometry(wide, high, 0.05).translate(x, y, 0);
function word(): BufferGeometry[] {
  const [t, h, w] = [0.085, 0.5, 0.29];
  const post = (x: number) => bar(x, 0, t, h);
  const rung = (x: number, y: number, long = w) => bar(x + long / 2 - t / 2, y, long, t);
  const [top, low] = [h / 2 - t / 2, -h / 2 + t / 2];
  const [l, e, f, c] = [-0.78, -0.37, 0.05, 0.6];
  return [
    post(l),
    rung(l, low),
    post(e),
    rung(e, low),
    rung(e, 0, 0.24),
    rung(e, top),
    post(f),
    rung(f, 0, 0.24),
    rung(f, top),
    post(c),
    bar(c, top, 0.34, t),
  ];
}

const idea: SceneMaker<CardParams, CardParams> = (kit) => {
  kit.light([-2, 4, 4]);
  const make = () => {
    const card = new Group();
    const glass = new Mesh(
      new BoxGeometry(2 * W, 2 * H, 0.03),
      new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.22, depthWrite: false }),
    );
    card.add(kit.solid({ ink: word() }, { edge: null }), glass);
    card.position.z = AWAY;
    return card;
  };
  const card = kit.add(make());
  // The image is the same thing with near and far swapped.
  const image = kit.add(new Group());
  const copy = make();
  image.scale.z = -1;
  image.add(copy);
  const glass = new Mesh(
    new BoxGeometry(4.6, 2.7, 0.02),
    new MeshLambertMaterial({ color: kit.color('body'), transparent: true, opacity: 0.42, depthWrite: false }),
  );
  kit.add(glass);
  const frame = (x: number, y: number, wide: number, high: number) =>
    new BoxGeometry(wide, high, 0.1).translate(x, y, 0);
  kit.solid({
    shade: [
      frame(0, 1.38, 4.8, 0.09),
      frame(0, -1.38, 4.8, 0.09),
      frame(2.36, 0, 0.09, 2.7),
      frame(-2.36, 0, 0.09, 2.7),
    ],
  });
  const threads = kit.moving(4, 'push');
  const dots = kit.dots(8, 0.1, 'push');
  const corners: Point[] = [
    [-W, H, 0],
    [W, H, 0],
    [W, -H, 0],
    [-W, -H, 0],
  ];
  return {
    draw(s) {
      for (const thing of [card, copy]) thing.rotation.set(s.over, s.turn, 0, 'YXZ');
      threads.wipe();
      for (const [i, corner] of corners.entries()) {
        const [x, y, z] = onCard([...corner], s);
        threads.line(x, y, AWAY + z, x, y, -AWAY - z);
        dots.put(i * 2, x, y, AWAY + z);
        dots.put(i * 2 + 1, x, y, -AWAY - z);
      }
      threads.show();
      dots.show();
    },
  };
};
export default idea;
