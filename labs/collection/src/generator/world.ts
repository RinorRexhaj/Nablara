import type { SceneMaker } from '@nablara/lab/kit';
import type { LandModel } from '@nablara/scene/land';
import { PAINT, person, scatter } from '@nablara/scene/pieces';
import type { TurbineParams, TurbineState } from '@nablara/sim/magnets';
import {
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plate } from '../shared/shapes.ts';
import { WINDOW } from './index.ts';
import { around, land } from './land.ts';

/** One scene unit is 40 m. The wind blows from the right, toward −x. */
const UNIT = 40;
const AIR = 260;
const SPARKS = 26;

/** Without `model` a simpler land is drawn. */
export const world =
  (model: LandModel | null): SceneMaker<TurbineParams, TurbineState> =>
  (kit) => {
    kit.daylight({
      sun: [3, 5, 4],
      middle: [-0.5, 1.6, -0.4],
      reach: 4.2,
      clear: 60,
      gone: 90,
      low: new Color('#9fcbe4'),
      high: new Color('#3d82c4'),
    });
    kit.add(around());
    // Everything that is measured in metres.
    const place = kit.add(new Group());
    place.scale.setScalar(1 / UNIT);
    const { all, houses, height, way } = land(model);
    const figure = kit.solid({ ink: person() }, { edge: null });
    figure.position.set(11, height(11, 14), 14);
    place.add(all, figure);
    // Where the power runs under the ground.
    const sparks = kit.dots(SPARKS, 0.1, new Color('#ffd257'));
    const spot = new Vector3();

    const white = new MeshLambertMaterial({ color: PAINT });
    const grey = new MeshLambertMaterial({ color: 0xcfd6da });
    const tower = kit.add(new Mesh(new CylinderGeometry(0.036, 0.064, 1, 28).translate(0, 0.5, 0), white));
    const head = kit.add(new Group());
    head.add(new Mesh(new CapsuleGeometry(0.055, 0.2, 6, 18).rotateZ(Math.PI / 2).translate(-0.04, 0, 0), grey));
    const wheel = new Group();
    wheel.position.x = 0.16;
    head.add(wheel);
    // One blade, one unit long: thick at its root and slim at its tip.
    const blade = (turn: number) =>
      plate(
        [
          [-0.018, 0],
          [-0.03, 0.12],
          [-0.02, 0.5],
          [-0.004, 1],
          [0.006, 1],
          [0.02, 0.5],
          [0.045, 0.16],
          [0.018, 0],
        ],
        0.012,
      )
        .rotateY(Math.PI / 2 - 0.25)
        .rotateX(turn);
    const three = [0, 1, 2].map((i) => blade((i * 2 * Math.PI) / 3));
    const blades = new Mesh(mergeGeometries(three), white);
    for (const shape of three) shape.dispose();
    wheel.add(blades, new Mesh(new SphereGeometry(0.05, 20, 14), grey));
    for (const part of [tower, ...head.children, ...wheel.children]) part.castShadow = part.receiveShadow = true;

    const air = kit.strokes(AIR, new Color(0xffffff), 1.5, false);
    /** For each puff of air: how far along it is, as time at the speed of the wind, and where in the stream. */
    const puffs = Array.from({ length: AIR }, (_, i) => ({
      from: scatter(i, 1) * 9,
      r: Math.sqrt(scatter(i, 2)),
      turn: scatter(i, 5) * 2 * Math.PI,
    }));
    let [gone, last, run] = [0, 0, 0];
    return {
      begin() {
        gone = last = run = 0;
      },
      draw(s, p, time) {
        const long = p.blade / UNIT;
        const high = long + 0.62;
        tower.scale.y = high;
        head.position.y = high;
        wheel.rotation.x = -s.angle;
        blades.scale.set(1, long, long);
        const passed = Math.max(0, time - last);
        last = time;
        gone += (passed * p.wind) / UNIT / 3;
        // The stream gets slower and wider as it passes the wheel: speed 1, 1 − a, 1 − 2a, and always as much air.
        air.wipe();
        for (const { from, r, turn } of puffs) {
          const x = 4.2 - ((from + gone) % 9);
          const near = 0.5 * (1 - Math.tanh((x - 0.16) / (0.9 * long)));
          const speed = 1 - 2 * s.slowed * near;
          const wide = long * Math.sqrt((1 - s.slowed) / speed) * r;
          const [y, z] = [high + wide * Math.cos(turn), wide * Math.sin(turn)];
          const streak = p.wind * speed * 0.03;
          if (streak > 0 && y > 0.12) air.line(x, y, z, x - streak, y, z);
        }
        air.done();
        houses.light(s.power / WINDOW);
        // The more power, the more of it is on its way.
        const many = Math.min(SPARKS, Math.ceil((s.power / 8e6) * SPARKS));
        run += passed * 0.018;
        for (let i = 0; i < many; i++) {
          way.getPointAt((i / many + run) % 1, spot).divideScalar(UNIT);
          sparks.put(i, spot.x, spot.y, spot.z + 0.05);
        }
        sparks.show(many);
      },
    };
  };
