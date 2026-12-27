import type { SceneMaker } from '@nablara/lab/kit';
import { Dummies, type DummyModel } from '@nablara/scene/dummy';
import type { FigureModel } from '@nablara/scene/figure';
import type { Land, LandModel } from '@nablara/scene/land';
import { type Point, trees } from '@nablara/scene/pieces';
import { AROUND, BALL, type FlightParams, type FlightState } from '@nablara/sim/ball-flight';
import { Color, Group, Quaternion, Vector3 } from 'three';
import { clearSky } from '../air.ts';
import { matchBall } from './ball.ts';
import { frame, lawn, stand, valley, wood } from './ground.ts';
import { MOMENT, PITCH } from './index.ts';
import { Kicker } from './kicker.ts';
import { Net } from './net.ts';
import { STEP } from './netting.ts';

/** One scene unit is 8 m, and the ball lies at START. */
const UNIT = 8;
const START = -1.2;
/** Drawn larger than it is, or it would be a dot by the time it reaches the goal. */
const RADIUS = (1.5 * BALL.radius) / UNIT;
/** Where the sun is, seen from the ball. */
const SUN: Point = [-4.4, 4.2, 4.6];
/** Easy to tell apart, and none is a colour of the arrows: the wall, and the dummy in the goal. */
const [WALL, GUARD] = [new Color('#9382c0'), new Color('#e2e2dc')];

export const world =
  (
    model: FigureModel | null,
    dummy: DummyModel | null,
    land: LandModel | null,
  ): SceneMaker<FlightParams, FlightState> =>
  (kit) => {
    const [clear, gone] = land ? [14, 80] : [10, 55];
    // A warm afternoon sun, and much light from the sky.
    kit.daylight({
      sun: SUN,
      high: clearSky(SUN, kit.color('ground')),
      middle: [START + 1.6, 0, 0],
      reach: 2.3,
      clear,
      gone,
      exposure: 1.05,
      shine: 4.1,
      sunlight: 0xffeccb,
      fill: 1.6,
      above: 0xc9deff,
      below: 0x8f8d6c,
    });
    // Everything that is measured in metres.
    const pitch = kit.add(new Group());
    pitch.scale.setScalar(1 / UNIT);
    pitch.position.x = START;
    const net = new Net();
    // Set up by hand, so none of them looks quite straight ahead. The one in the goal comes first.
    const dummies = new Dummies(dummy, [
      { x: PITCH.guard[0], z: PITCH.guard[1], turn: -Math.PI / 2, color: GUARD },
      ...PITCH.wall.map(([x, z], i) => ({ x, z, turn: -Math.PI / 2 + 0.05 * Math.sin(5 * i + 1), color: WALL })),
    ]);
    const kicker = new Kicker(kit, model, RADIUS * UNIT);
    const behind = stand();
    const grass = lawn(!land);
    pitch.add(grass, behind, frame(), net, dummies, kicker);
    let hills: Land | null = null;
    if (land) {
      hills = valley(land, UNIT);
      hills.position.x += START;
      kit.add(hills);
    } else pitch.add(trees(wood()));

    const ball = matchBall(kit, RADIUS);
    ball.castShadow = true;
    const path = kit.path('plus', { spacing: 0.02 });
    const below = kit.path('ink', { width: 2, spacing: 0.02 });
    const push = kit.arrow('push', 0.02);
    const at = (s: FlightState) =>
      [START + (s.at[0] ?? 0) / UNIT, (s.at[1] ?? 0) / UNIT, (s.at[2] ?? 0) / UNIT] as const;

    const facing = new Quaternion();
    const turn = new Quaternion();
    const axle = new Vector3();
    const eye = new Vector3();
    const [near, mark] = [new Vector3(), new Vector3()];
    let steps = 0;
    /** How far to the right the ball was when it went in, m. */
    let wentIn = 0;
    return {
      begin(_, p) {
        kicker.begin(p);
        path.restart();
        below.restart();
        facing.identity();
        steps = 0;
        net.calm();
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
        if (s.since === 0) wentIn = s.at[2] ?? 0;
        if (++steps % (500 * STEP) === 0) net.step(s.at, RADIUS * UNIT, s.inside > 0.5);
      },
      draw(s, _, time) {
        hills?.flow(time);
        const [bx, by, bz] = at(s);
        ball.position.set(bx, Math.max(by, RADIUS), bz); // larger than it is, it would sink into the grass
        ball.quaternion.copy(facing);
        if (!s.touched) {
          path.reach(bx, by, bz);
          below.reach(bx, 0.004, bz);
        }
        const [a = 0, , c = 0] = s.side;
        push.set(bx, by, bz, a, 0, c, s.touched ? 0 : 0.22, RADIUS);
        if (s.since >= 0) {
          // From the side that the ball went in on, so that the dummy in the goal doesn't stand in front of it.
          const side = wentIn < -0.4 ? -1 : 1;
          near.set(START + (PITCH.goal - 5.2) / UNIT, 1.75 / UNIT, (side * 2.4) / UNIT);
          mark.set(START + (PITCH.goal + 1.6) / UNIT, 0.95 / UNIT, (0.8 * wentIn) / UNIT);
          kit.approach(Math.min(s.since / 0.26, (MOMENT - s.since) / 0.4), near, mark);
        }
        // In the close-up the kicker and the wall are behind the camera, and so are their shadows.
        const past = kit.close && kit.camera.position.x > START + ((PITCH.wall[0]?.[0] ?? 0) + 3) / UNIT;
        kicker.visible = !past;
        dummies.count = past ? 1 : s.lean.length;
        // Turned round by hand, the camera would end up among the people there.
        behind.visible = kit.camera.position.x < START + (PITCH.goal + AROUND.boards) / UNIT;
        net.show(eye.copy(kit.camera.position).sub(pitch.position).multiplyScalar(UNIT));
        for (const [i, lean] of s.lean.entries()) dummies.lean((i + 1) % s.lean.length, lean);
        kicker.show(time - PITCH.runUp, s.since);
      },
    };
  };
