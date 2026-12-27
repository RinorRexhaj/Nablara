import type { SceneMaker } from '@nablara/lab/kit';
import type { FigureModel } from '@nablara/scene/figure';
import type { LandModel } from '@nablara/scene/land';
import type { Point } from '@nablara/scene/pieces';
import { CAR, type DriveParams, type DriveState } from '@nablara/sim/magnets';
import { CatmullRomCurve3, Color, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clearSky } from '../air.ts';
import { painted, pipe } from '../shared/shapes.ts';
import { AXLE, type CarMaker, type Side, under } from './car.ts';
import { Country } from './country.ts';
import { MOTOR, Motor } from './drive.ts';
import { Driver } from './driver.ts';
import { CLOSE, SLOWER } from './index.ts';
import { Street } from './street.ts';

/** The whole car has to be in the picture to be pressed, or no place would be left to turn the view. This far from it, it is. */
const WHOLE = 3.6;
/** One warm sun, 35° above the horizon, from the left and a little from behind the viewer. */
const SUN: Point = [-3.1, 2.85, 2.6];
/** Its light, and that of the sky and the ground. */
const LIGHT = { shine: 4.1, sunlight: 0xffeccb, fill: 1.1, above: 0xc9deff, below: 0x8f8d6c };
const lamp = (color: number, strength: number) => new Color(color).multiplyScalar(strength);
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
  (model: FigureModel | null, land: LandModel | null, make: CarMaker): SceneMaker<DriveParams, DriveState> =>
  (kit) => {
    const haze = kit.color('ground');
    const heaven = clearSky(SUN, haze);
    kit.daylight({
      sun: SUN,
      high: heaven,
      middle: [0.35, 0.6, -0.3],
      reach: 3.4,
      soft: 3,
      exposure: 1.05,
      ...LIGHT,
      ...(land ? { clear: 28, gone: 98 } : { clear: 45, gone: 230 }),
    });
    // Without the files from Blender it is a simple street.
    const road = kit.add(land ? new Country(land, SUN) : new Street());
    const car = make({
      sun: new Vector3(...SUN),
      shine: lamp(LIGHT.sunlight, LIGHT.shine),
      above: lamp(LIGHT.above, LIGHT.fill),
      below: lamp(LIGHT.below, LIGHT.fill),
      low: haze,
      high: heaven(Math.PI / 2, 0),
      hills: new Color(0.075, 0.1, 0.055),
      ground: new Color(0.17, 0.175, 0.165),
    });
    const { body, floor, seats, solid } = car;
    kit.add(body);
    if (solid) kit.add(solid);
    if (car.glow) kit.add(car.glow);
    const driver = new Driver(model);
    kit.add(floor, seats, driver, under());
    const wheels = kit.add(car.wheels);
    const motor = kit.add(new Motor(kit));
    const cables = new Mesh(
      painted([
        ['#fff', [...CABLES.map((way) => pipe(way, 0.016, 0.08, 6)), ...LEADS.map((way) => pipe(way, 0.01, 0.02, 5))]],
      ]),
      new MeshLambertMaterial({ vertexColors: true }),
    );
    const box = new Mesh(
      new RoundedBoxGeometry(0.32, 0.11, 0.24, 2, 0.02).translate(MOTOR[0] + 0.01, 0.67, 0),
      new MeshLambertMaterial({ color: 0xaeb9c0 }),
    );
    kit.add(kit.keep(cables), box);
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
    // It is drawn after the clear doors, and in front of its cable.
    energy.material.depthWrite = false;
    energy.renderOrder = 5;
    const push = kit.arrow('push', 0.09);
    let [flow, last] = [0, 0];
    // The car stands still and the road moves, and a turning wheel throws the same shadow. So a new one is only needed when this changes.
    let shown = '';
    const [at, toEye] = [new Vector3(), new Vector3()];
    // The car is its own pedal: pressed it goes, pulled half a metre forward it gives all it has, and pulled back it brakes.
    kit.hold({
      shapes: [body, wheels],
      when: () => kit.view !== CLOSE && at.set(0, 0.78, 0).distanceTo(kit.camera.position) > WHOLE,
      line: [1, 0, 0],
      set: (pulled) => ({ pedal: 0.5 + pulled }),
      free: { pedal: 0 },
    });
    return {
      begin() {
        flow = last = 0;
      },
      draw(s, p, time) {
        const close = kit.view === CLOSE;
        const slower = close ? SLOWER : 1;
        road.pass(s.along / slower);
        road.look(kit.camera);
        if (road instanceof Country) road.flow(time);
        // Close by, what stands between the motor and the viewer is put away, from whichever side they look.
        const away: Side = !close ? 0 : kit.camera.position.z > 0 ? 1 : -1;
        const now = `${away} ${p.pedal}`;
        kit.shading = now !== shown;
        shown = now;
        body.open(away);
        seats.visible = driver.visible = !close;
        wheels.roll(s.along / slower / CAR.wheel, s.speed / slower / CAR.wheel / 60, away);
        motor.draw(s, close);
        // Like a real car, it lights its lamps when it slows by more than 1.3 m/s², also without its brakes.
        const braking = s.speed > 0.3 && s.current < -0.27 * CAR.most;
        car.brake(braking);
        if (car.glow) {
          car.glow.visible = !close;
          car.glow.look(kit.camera.position, braking);
        }
        driver.press(p.pedal);
        const strong = s.current / CAR.most;
        cables.material.color.copy(glow(Math.sqrt(Math.abs(strong))));
        flow += strong * Math.max(0, time - last) * 1.1;
        last = time;
        for (let i = 0; i < DOTS * 2; i++) {
          const share = ((((i % DOTS) / DOTS + flow) % 1) + 1) % 1;
          (ways[i < DOTS ? 0 : 1] as CatmullRomCurve3).getPointAt(share, at);
          at.addScaledVector(toEye.subVectors(kit.camera.position, at).normalize(), 0.035);
          energy.put(i, at.x, at.y, at.z);
        }
        energy.show(Math.abs(strong) > 0.01 ? DOTS * 2 : 0);
        push.set(-AXLE, 0.05, 0.98, strong * 1.05, 0, 0);
      },
    };
  };
