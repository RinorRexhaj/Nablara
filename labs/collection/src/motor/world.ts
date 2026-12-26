import type { SceneMaker } from '@nablara/lab/kit';
import type { FigureModel } from '@nablara/scene/figure';
import { clouds, type Point, ridges } from '@nablara/scene/pieces';
import { CAR, type DriveParams, type DriveState } from '@nablara/sim/magnets';
import { CatmullRomCurve3, Color, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { painted, pipe } from '../shared/shapes.ts';
import { AXLE, Body, seats, Wheels } from './car.ts';
import { MOTOR, Motor } from './drive.ts';
import { Driver } from './driver.ts';
import { CLOSE, SLOWER } from './index.ts';
import { Street } from './street.ts';

const DOTS = 26;
const CABLE = new Color('#3f4a53');
/** The cables: from the battery along the floor to the box with the electronics, and down to the motor. */
const CABLES = [-0.045, 0.045].map((z): Point[] => [
  [0.86, 0.38, z],
  [-0.6, 0.38, z],
  [-0.86, 0.46, z],
  [MOTOR[0] + 0.03, 0.655, z],
]);
const LEADS = [-0.06, 0, 0.06].map((z): Point[] => [
  [MOTOR[0] - 0.02, 0.63, z],
  [MOTOR[0] - 0.02, MOTOR[1] + 0.15, z],
]);

/** One scene unit is one metre. */
export const world =
  (model: FigureModel | null): SceneMaker<DriveParams, DriveState> =>
  (kit) => {
    kit.daylight({ sun: [-2.2, 4, 3], middle: [0, 0.6, 0], reach: 3.2, clear: 45, gone: 230 });
    kit.add(
      ridges(
        [
          { out: 66, high: 12, color: new Color('#a4bfcb') },
          { out: 60, high: 8, color: new Color('#86a68c') },
        ],
        -1,
      ),
      clouds([
        [-34, 19, -50, 26],
        [8, 24, -56, 30],
        [44, 17, -40, 22],
        [-60, 20, 4, 26],
        [58, 22, 10, 26],
      ]),
    );
    const street = kit.add(new Street());
    const body = kit.add(new Body());
    const { cabin, bench } = seats();
    const driver = new Driver(model);
    kit.add(cabin, bench, driver);
    const wheels = kit.add(new Wheels());
    const motor = kit.add(new Motor(kit));
    const cables = new Mesh(
      painted([
        ['#fff', [...CABLES.map((way) => pipe(way, 0.016, 0.08, 8)), ...LEADS.map((way) => pipe(way, 0.01, 0.02, 6))]],
      ]),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    const box = new Mesh(
      new RoundedBoxGeometry(0.32, 0.11, 0.24, 2, 0.02).translate(MOTOR[0] + 0.01, 0.67, 0),
      new MeshLambertMaterial({ color: 0xaeb9c0 }),
    );
    kit.add(cables, box);
    const glow = kit.range(CABLE, new Color('#e9a21c'));
    // Energy runs along the cables: to the motor when it pulls, and back when it brakes.
    const ways = CABLES.map(
      (way) =>
        new CatmullRomCurve3(
          way.map((at) => new Vector3(...at)),
          false,
          'catmullrom',
          0.2,
        ),
    );
    const energy = kit.dots(DOTS * 2, 0.06, new Color('#ffcf3f'));
    // It shows through the cables and everything around them, as the car itself does.
    Object.assign(energy.material, { depthTest: false, depthWrite: false });
    energy.renderOrder = 5;
    const push = kit.arrow('push', 0.09);
    let [flow, last] = [0, 0];
    const at = new Vector3();
    return {
      begin() {
        flow = last = 0;
      },
      draw(s, p, time) {
        const close = kit.view === CLOSE;
        const slower = close ? SLOWER : 1;
        street.pass(s.along / slower);
        // What stands between the motor and the viewer is put away.
        body.open(close);
        bench.visible = !close;
        wheels.roll(s.along / slower / CAR.wheel, s.speed / slower / CAR.wheel / 60, !close);
        motor.draw(s, slower, close);
        driver.press(p.pedal);
        const strong = s.current / CAR.most;
        cables.material.color.copy(glow(Math.sqrt(Math.abs(strong))));
        flow += strong * Math.max(0, time - last) * 1.1;
        last = time;
        for (let i = 0; i < DOTS * 2; i++) {
          const share = ((((i % DOTS) / DOTS + flow) % 1) + 1) % 1;
          (ways[i < DOTS ? 0 : 1] as CatmullRomCurve3).getPointAt(share, at);
          energy.put(i, at.x, at.y, at.z);
        }
        energy.show(Math.abs(strong) > 0.01 ? DOTS * 2 : 0);
        push.set(-AXLE, 0.05, 0.98, strong * 1.05, 0, 0);
      },
    };
  };
