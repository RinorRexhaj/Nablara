import type { SceneMaker } from '@nablara/lab/kit';
import type { LandModel } from '@nablara/scene/land';
import type { Point } from '@nablara/scene/pieces';
import { DRONE, DRONE_DRAG, type DroneState, type FlightPlan } from '@nablara/sim/drone';
import { Color, Group } from 'three';
import { clearSky } from '../air.ts';
import { DRAWN } from './index.ts';
import { AXLE, type DroneMaker, ROUND } from './model.ts';
import { country, house, mat, UNIT, Windsock } from './place.ts';
import { PIECES_OF_AIR, Wind } from './wind.ts';

/** Where the sun is, seen from the drone. */
const SUN: Point = [-3.6, 4.2, 4.4];
/** How long an arrow is for each newton, and how high over the drone's middle all of them start, in units of the scene. */
const LONG = 0.025;
const FROM = ((AXLE + 0.045) * DRAWN) / UNIT;

export const world =
  (make: DroneMaker, valley: LandModel | null): SceneMaker<FlightPlan, DroneState> =>
  (kit) => {
    const haze = kit.color('ground');
    kit.daylight({
      sun: SUN,
      high: clearSky(SUN, haze),
      middle: [1.2, 0.3, 0],
      reach: 4.6,
      clear: 16,
      gone: 80,
      map: 2048,
      exposure: 1.05,
      shine: 4.1,
      sunlight: 0xffeccb,
      fill: 1.6,
      soft: 3,
      above: 0xc9deff,
      below: 0x8f8d6c,
    });
    const land = country(kit, valley, haze);
    // Everything that is measured in metres.
    const place = kit.add(new Group());
    place.scale.setScalar(1 / UNIT);
    const sock = new Windsock();
    sock.position.set(11, 0, -6);
    place.add(house(), mat(), sock);

    const drone = make();
    drone.body.scale.setScalar(DRAWN / UNIT);
    kit.add(drone.body);
    const path = kit.path('plus', { width: 2, spacing: 0.03 });
    const air = kit.strokes(PIECES_OF_AIR, 'field', 2.6, false, true);
    // A pale edge, as every line by day has, so that it stands out from the grass.
    const edge = air.twin(new Color(0xffffff), 5, { life: 1, opacity: 0.7 });
    edge.renderOrder = 1;
    air.renderOrder = 2;
    kit.add(edge);
    const wind = new Wind(air, UNIT);
    const push = kit.arrow('push', 0.024);
    const [up, ahead] = [kit.arrow('push', 0.016), kit.arrow('push', 0.016)];
    const against = kit.arrow('field', 0.016);
    // They close the rectangle, so that one sees that the two parts together are the whole push.
    const sides = kit.moving(2, 'push', 0.8);
    /** Its feet are where the physics says, and it is drawn larger, so its middle is higher. */
    const at = (s: DroneState) => [s.along / UNIT, (s.height + DRAWN * DRONE.feet) / UNIT] as const;
    let [last, passed] = [0, 0];
    return {
      begin() {
        path.restart();
        last = passed = 0;
      },
      step: (s) => path.grow(...at(s), 0),
      draw(s, p, time) {
        const seconds = Math.max(0, time - last);
        last = time;
        passed += p.wind * seconds;
        const [x, y] = at(s);
        kit.follow(x, y, 0);
        land?.flow(time);
        const bends = Math.min(1, p.wind / 16);
        land?.bend((a, b) => -bends * (0.13 + 0.03 * Math.sin(1.4 * time + 0.7 * a + 1.8 * b)));
        sock.blow(p.wind, time);
        const { body, propellers } = drone;
        body.position.set(x, y, 0);
        body.rotation.z = -s.lean;
        path.reach(x, y, 0);
        const broken = s.broken > 0.5;
        drone.blur(!broken);
        if (!broken)
          for (const [i, propeller] of propellers.entries()) propeller.rotation.y = -(ROUND[i] ?? 1) * time * 5;
        const all = s.on > 0.5 ? 0 : 2 * (s.front + s.back);
        const [sin, cos] = [Math.sin(s.lean), Math.cos(s.lean)];
        const [ax, ay] = [x + FROM * sin, y + FROM * cos];
        push.set(ax, ay, 0, all * sin, all * cos, 0, LONG);
        const leans = Math.abs(sin) > 0.02 ? 1 : 0;
        up.set(ax, ay, 0, 0, all * cos * leans, 0, LONG);
        ahead.set(ax, ay, 0, all * sin * leans, 0, 0, LONG);
        const through = s.speed + p.wind;
        const drag = s.on > 0.5 || broken ? 0 : DRONE_DRAG * Math.hypot(through, s.rise) * through;
        against.set(ax, ay, 0, Math.abs(drag) > 0.05 ? -drag : 0, 0, 0, LONG);
        sides.wipe();
        if (all && leans) {
          const [tx, ty] = [ax + all * sin * LONG, ay + all * cos * LONG];
          sides.line(ax, ty, 0, tx, ty, 0);
          sides.line(tx, ay, 0, tx, ty, 0);
        }
        sides.show();
        wind.draw(x, y, p.wind, passed, s.on > 0.5 || broken ? 0 : p.power);
      },
    };
  };
