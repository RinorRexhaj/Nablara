import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { type Clothes, type Figure, FigureModel } from '@nablara/scene/figure';
import { BALL, type FlightParams } from '@nablara/sim/ball-flight';
import { Color, Group, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PITCH } from '../src/freekick/index.ts';
import { Strike } from '../src/freekick/strike.ts';

const DEGREE = Math.PI / 180;
/** As the ball is drawn, half as big again as it is. */
const DRAWN = 1.5 * BALL.radius;
const MIDDLE = new Vector3(0, DRAWN, 0);

const file = readFileSync(new URL('../../../assets/figure/figure.glb', import.meta.url));
Object.assign(globalThis, { self: globalThis });
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer, '');
const pieces = ['shirt', 'shorts', 'socks', 'trim', 'skin', 'hair', 'shoes'];
const clothes = Object.fromEntries(pieces.map((piece) => [piece, new Color()])) as Clothes;
const figure = new FigureModel(scene).make(clothes);
new Group().add(figure);
const shapes = { l: figure.shape('foot_l'), r: figure.shape('foot_r') };

/** Both ends of all four sliders, and their middles. */
const kicks: FlightParams[] = [];
for (const up of [5, 14, 30])
  for (const speed of [60, 95, 130])
    for (const spin of [-10, -5, 0, 5, 10]) kicks.push({ up: up * DEGREE, speed: speed / 3.6, spin, aside: 0, air: 1 });
const name = ({ up, speed, spin }: FlightParams) =>
  `up ${Math.round(up / DEGREE)}, ${Math.round(speed * 3.6)} km/h, spin ${spin}`;

function stand(strike: Strike, time: number): Figure {
  const { at, facing, pose } = strike.at(time);
  figure.position.copy(at);
  figure.rotation.y = facing;
  return figure.pose(pose);
}
const joint = (which: Parameters<Figure['where']>[0]) => figure.where(which, new Vector3());
/** The points of a shoe, as the skin of the figure has them now. */
function shoe(side: 'l' | 'r'): Vector3[] {
  const bone = figure.skin.skeleton.bones.find((one) => one.name === `foot_${side}`);
  assert.ok(bone);
  figure.updateMatrixWorld(true);
  const { geometry, skeleton } = figure.skin;
  const which = skeleton.bones.indexOf(bone);
  const [bones, shares] = [geometry.getAttribute('skinIndex'), geometry.getAttribute('skinWeight')];
  return Array.from({ length: shares.count }, (_, i) => i)
    .filter((i) => [0, 1, 2, 3].some((k) => bones.getComponent(i, k) === which && shares.getComponent(i, k) > 0.95))
    .map((i) => figure.skin.localToWorld(figure.skin.getVertexPosition(i, new Vector3())));
}
const look = { shoe: shapes.r, ball: DRAWN };
const gap = () => Math.min(...shoe('r').map((at) => at.distanceTo(MIDDLE))) - DRAWN;

test('the shoe touches the ball at the moment of the kick, not before, and moves along the aim', () => {
  const sides: Record<number, number> = {};
  for (const params of kicks) {
    const strike = new Strike(params, PITCH.runUp, look);
    stand(strike, 0);
    assert.ok(Math.abs(gap()) < 0.004, `${name(params)}: ${gap()} m apart`);
    const nearest = shoe('r').reduce((a, b) => (a.distanceTo(MIDDLE) < b.distanceTo(MIDDLE) ? a : b));
    sides[params.spin] = nearest.x;
    assert.ok(nearest.z < -0.08, `${name(params)}: it is hit from behind`);
    for (let time = -0.4; time < -0.004; time += 0.004) {
      stand(strike, time);
      assert.ok(gap() > -0.004, `${name(params)}: ${gap()} m at ${time} s`);
    }
    const [before, after] = [-0.006, 0.006].map((time) => {
      stand(strike, time);
      return joint('foot_r');
    }) as [Vector3, Vector3];
    const way = after.sub(before).normalize();
    assert.ok(way.z > 0.93, `${name(params)}: it moves along ${way.toArray()}`);
  }
  // Hit right of its middle, the ball turns to the left, and the other way round.
  assert.ok((sides[10] ?? 0) < -0.02 && (sides[-10] ?? 0) > 0.02, JSON.stringify(sides));
});

test('no foot slides or sinks, and no leg is torn from it', () => {
  /** The point furthest forward on each shoe. */
  const tip = (points: readonly number[]) =>
    Array.from({ length: points.length / 3 }, (_, i) => i).reduce((a, b) =>
      (points[3 * a + 2] ?? 0) > (points[3 * b + 2] ?? 0) ? a : b,
    );
  const tips = { l: tip(shapes.l), r: tip(shapes.r) };
  const slides = { l: false, r: false };
  for (const params of kicks) {
    const strike = new Strike(params, PITCH.runUp, look);
    const before: Partial<Record<'l' | 'r', Vector3>> = {};
    for (let time = -PITCH.runUp; time < 1.4; time += 0.01) {
      stand(strike, time);
      for (const side of ['l', 'r'] as const) {
        const when = `${name(params)}, ${side}, ${time.toFixed(2)} s`;
        const off = joint(`foot_${side}`).distanceTo(strike.foot(side, time).ankle);
        assert.ok(off < 0.03, `${when}: the foot is ${off} m off its leg`);
        const points = shoe(side);
        const low = Math.min(...points.map(({ y }) => y));
        assert.ok(low > -0.012, `${when}: the shoe is ${low} m deep`);
        // While a shoe is on the grass, its front stays there. In the air the front goes along.
        const front = points[tips[side]] as Vector3;
        const last = before[side];
        // The foot that kicks skims the grass, and isn't on it.
        const kicking = side === 'r' && Math.abs(time) < 0.1;
        if (!kicking && last && last.y < 0.035 && front.y < 0.035) {
          const slid = Math.hypot(front.x - last.x, front.z - last.z);
          // Only for one moment, just as it lands or leaves.
          assert.ok(slid < 0.012 || !slides[side], `${when}: the shoe slides ${slid} m`);
          slides[side] = slid >= 0.012;
        } else slides[side] = false;
        before[side] = front;
      }
    }
  }
});
