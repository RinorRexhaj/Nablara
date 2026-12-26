import type { SceneMaker } from '@nablara/lab/kit';
import type { FigureModel } from '@nablara/scene/figure';
import { lawn as blades, type LandModel } from '@nablara/scene/land';
import { trees } from '@nablara/scene/pieces';
import { AROUND, BALL, type FlightParams, type FlightState } from '@nablara/sim/ball-flight';
import { Group, Quaternion, Vector3 } from 'three';
import { football } from './football.ts';
import { frame, lawn, stand, valley, wood } from './ground.ts';
import { PITCH } from './index.ts';
import { Net } from './net.ts';
import { Players } from './players.ts';

/** One scene unit is 8 m, and the ball lies at START. */
const UNIT = 8;
const START = -1.2;
/** Drawn larger than it is, or it would be a dot by the time it reaches the goal. */
const RADIUS = (1.5 * BALL.radius) / UNIT;

export const world =
  (model: FigureModel | null, land: LandModel | null): SceneMaker<FlightParams, FlightState> =>
  (kit) => {
    const [clear, gone] = land ? [14, 80] : [10, 55];
    kit.daylight({ sun: [-4, 5, 5], middle: [START + 1.6, 0, 0], reach: 2.3, clear, gone });
    // Everything that is measured in metres.
    const pitch = kit.add(new Group());
    pitch.scale.setScalar(1 / UNIT);
    pitch.position.x = START;
    const net = new Net();
    const people = new Players(kit, model);
    const behind = stand();
    const grass = lawn(!land);
    pitch.add(land ? blades(grass, 0.3) : grass, behind, frame(), net, people);
    if (land) {
      const hills = valley(land, UNIT);
      hills.position.x += START;
      kit.add(hills);
    } else pitch.add(trees(wood()));

    const ball = football(kit, RADIUS);
    ball.castShadow = true;
    const path = kit.path('plus', { spacing: 0.02 });
    const below = kit.path('ink', { width: 2, spacing: 0.02 });
    const push = kit.arrow('push', 0.02);
    const at = (s: FlightState) =>
      [START + (s.at[0] ?? 0) / UNIT, (s.at[1] ?? 0) / UNIT, (s.at[2] ?? 0) / UNIT] as const;

    const facing = new Quaternion();
    const turn = new Quaternion();
    const axle = new Vector3();
    let goal = -1;
    return {
      begin() {
        path.restart();
        below.restart();
        facing.identity();
        goal = -1;
      },
      step(s) {
        const [bx, by, bz] = at(s);
        // The paths end where the ball first touches something. What comes after that has nothing to do with the air.
        if (!s.touched) {
          path.grow(bx, by, bz);
          below.grow(bx, 0.004, bz);
        }
        // It turns in the air four times slower than it does, or it would only flicker. On the grass it rolls.
        const [rx = 0, rz = 0] = s.roll;
        axle.set(rz / BALL.radius, (s.spin * 2 * Math.PI) / 4, -rx / BALL.radius);
        const fast = axle.length();
        if (fast) facing.premultiply(turn.setFromAxisAngle(axle.divideScalar(fast), fast / 500));
        if (s.end === 2) goal = goal < 0 ? 0 : goal + 1 / 500;
      },
      draw(s, p, time) {
        const [bx, by, bz] = at(s);
        ball.position.set(bx, Math.max(by, RADIUS), bz); // larger than it is, it would sink into the grass
        ball.quaternion.copy(facing);
        if (!s.touched) {
          path.reach(bx, by, bz);
          below.reach(bx, 0.004, bz);
        }
        const [a = 0, , c = 0] = s.side;
        push.set(bx, by, bz, a, 0, c, s.touched ? 0 : 0.22, RADIUS);
        // Turned round by hand, the camera would end up among the people there.
        behind.visible = kit.camera.position.x < START + (PITCH.goal + AROUND.boards) / UNIT;
        net.push(s.at, BALL.radius, s.inside > 0.5);
        people.show(s, p, time, goal);
      },
    };
  };
