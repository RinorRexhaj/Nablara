import type { SceneMaker } from '@nablara/lab/kit';
import type { LandModel } from '@nablara/scene/land';
import { PAINT, person } from '@nablara/scene/pieces';
import { GUSTS_AGAIN, gust, type TurbineParams, type TurbineState } from '@nablara/sim/magnets';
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
import { around, country, MIST } from './land.ts';
import { PIECES_OF_AIR, Wind } from './wind.ts';

/** One scene unit is 40 m. The wind blows from the right, toward −x. */
const UNIT = 40;
const SPARKS = 26;

/** Without `model` a simpler land is drawn. */
export const world =
  (model: LandModel | null): SceneMaker<TurbineParams, TurbineState> =>
  (kit) => {
    const sun = kit.daylight({
      sun: [3, 5, 4],
      middle: [-0.5, 1.6, -0.4],
      reach: 4.2,
      clear: 9,
      gone: MIST,
      low: new Color('#9fcbe4'),
      high: new Color('#3d82c4'),
    });
    // Only the blades move, and nobody sees that their shadow does so in every second picture.
    sun.shadow.autoUpdate = false;
    let odd = false;
    kit.add(around());
    // Everything that is measured in metres.
    const place = kit.add(new Group());
    place.scale.setScalar(1 / UNIT);
    const { all, land, river, houses, height, way } = country(model);
    const figure = kit.solid({ ink: person() }, { edge: null });
    figure.position.set(11, height(11, 14), 14);
    place.add(all, figure);
    const wire = kit.curve(48, new Color('#33393f'), 1.5);
    const points = way.getSpacedPoints(48).flatMap((p) => p.divideScalar(UNIT).toArray());
    wire.through(points);
    const sparks = kit.dots(SPARKS, 0.08, new Color('#ffd257'));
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

    const wind = new Wind(kit.strokes(PIECES_OF_AIR, new Color(0xffffff), 2.8, false, true), UNIT);
    let [last, run] = [0, 0];
    return {
      begin() {
        last = run = 0;
        wind.begin();
      },
      draw(s, p, time) {
        const long = p.blade / UNIT;
        const high = long + 0.62;
        tower.scale.y = high;
        head.position.y = high;
        wheel.rotation.x = -s.angle;
        blades.scale.set(1, long, long);
        odd = !odd;
        if (odd) sun.shadow.needsUpdate = true;
        const passed = Math.max(0, time - last);
        last = time;
        wind.draw(s, p, high);
        river.flow(time);
        // The gust that the grass and the trees show is the one that the blades will feel.
        land?.shine(p.gusts ? 2.6 * Math.min(1, p.wind / 8) : 0, s.passed / GUSTS_AGAIN);
        const push = Math.min(1, p.wind / 16);
        land?.bend((x, z) => {
          const strong = p.gusts ? 1 + 0.9 * gust(s.passed + x) : 1;
          return -push * strong * (0.13 + 0.035 * Math.sin(1.4 * time + 0.09 * x + 0.23 * z));
        });
        houses.light(s.power / WINDOW);
        // The more power, the more of it is on its way.
        const many = Math.min(SPARKS, Math.ceil((s.power / 8e6) * SPARKS));
        run += passed * 0.018;
        for (let i = 0; i < many; i++) {
          way.getPointAt((i / many + run) % 1, spot).divideScalar(UNIT);
          sparks.put(i, spot.x, spot.y, spot.z);
        }
        sparks.show(many);
      },
    };
  };
