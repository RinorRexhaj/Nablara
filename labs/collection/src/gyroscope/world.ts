import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { earthBelow } from '@nablara/lab/orbit';
import type { Point } from '@nablara/scene/pieces';
import type { StationParams, StationState } from '@nablara/sim/gyro';
import { EARTH_TURN } from '@nablara/sim/pendulum';
import { Group, Vector3 } from 'three';
import type { StationMaker } from './station.ts';
import { Wheels } from './wheels.ts';

/** How high it flies, km, and the place that it flies over in the picture: the sea south of Italy. */
const HEIGHT = 420;
const OVER = [17, 34] as [number, number];

/** Its path leans this far from the equator, and one round takes this long, s. */
const LEAN = (51.6 * Math.PI) / 180;
const ROUND = 92.9 * 60;
/** The number of the view from far away. */
const FAR = 2;

/** The space station from its file, or a simpler one without it. One unit is 20 m. */
export const world =
  (make: StationMaker): SceneMaker<StationParams, StationState> =>
  (kit) => {
    kit.stars(900);
    const sun: Point = [-3, 5, 4];
    kit.light(sun);
    const { earth: below, follow } = earthBelow(kit, HEIGHT, OVER, new Vector3(...sun));
    const near = kit.add(new Group());
    const station = new Group();
    const { hull, wheels: shapes, rooms, front } = make(kit);
    const wheels = new Wheels(kit, shapes);
    station.add(hull, wheels);

    // A circle to read the turn from, with a mark at each quarter.
    const circle: Point[] = [];
    const around = (angle: number, r: number): Point => [r * Math.sin(angle), rooms, r * Math.cos(angle)];
    for (let i = 0; i < 120; i++)
      circle.push(around((i * Math.PI) / 60, 2.95), around(((i + 0.6) * Math.PI) / 60, 2.95));
    for (let i = 0; i < 24; i++)
      circle.push(around((i * Math.PI) / 12, 2.95), around((i * Math.PI) / 12, i % 6 ? 2.88 : 2.75));
    near.add(
      below,
      station,
      kit.lines(circle, 'ink', 0.7),
      kit.lines([around(0, 1.7), around(0, 2.2), around(0, 2.35), around(0, 2.95)], 'ink'),
    );
    const nose = kit.lines(
      [
        [0, rooms, front],
        [0, rooms, 2.95],
      ],
      'ink',
    );
    station.add(nose);

    // From far away: all of Earth, the station's path and a dot. Even the dot is far too big.
    const away = kit.add(new Group());
    away.position.y = 0.35;
    away.scale.setScalar(1.62);
    const globe = earth(kit, { facing: 17, sun: null });
    const path: Point[] = [];
    const fly = (share: number): Point => {
      const [x, z] = [Math.sin(2 * Math.PI * share), Math.cos(2 * Math.PI * share)].map((v) => v * (1 + HEIGHT / 6371));
      return [x ?? 0, (z ?? 0) * Math.sin(LEAN), (z ?? 0) * Math.cos(LEAN)];
    };
    for (let i = 0; i < 180; i++) path.push(fly(i / 180), fly((i + 1) / 180));
    const dot = kit.ball(0.02, 'going', { lit: false });
    dot.add(kit.shine(0.3, kit.color('going'), 0.8));
    away.add(globe, kit.lines(path, 'ink', 0.6), dot);
    return {
      draw(s, _, time) {
        near.visible = kit.view < FAR;
        away.visible = !near.visible;
        follow();
        globe.rotation.y = EARTH_TURN * time;
        dot.position.set(...fly(time / ROUND - 0.08));
        station.rotation.y = s.turned;
        wheels.put(s.tilt, time * 0.012);
      },
    };
  };
