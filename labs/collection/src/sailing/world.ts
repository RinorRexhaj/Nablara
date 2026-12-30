import type { SceneMaker } from '@nablara/lab/kit';
import { Orb, type Point, scatter } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import { GUST, GUSTS_AGAIN, gustAt, type SailParams, type SailState } from '@nablara/sim/sail';
import { Color, Vector3 } from 'three';
import { clearSky, sunlightFrom } from '../air.ts';
import { Mark } from './buoy.ts';
import { asClock, BUOY, PACE } from './index.ts';
import { BOAT, ROUGH, UNIT, WAVES } from './size.ts';
import { sloop } from './sloop.ts';
import { Wake } from './wake.ts';

/** The buoy lies toward −z, and so does the wind. The start and the buoy are as far from the middle. */
const MIDDLE = 110 / UNIT;
/** Late in the afternoon the sun is 15° high, so one sees it over the water. */
const SUN: Point = [-4.2, 1.16, -1.1];
const DEGREE = Math.PI / 180;
/** Lines in the air round the boat, each of so many pieces, and how large that piece of air is. */
const [LINES, PIECES] = [30, 8];
const AIR = { wide: 3.4, long: 4.4, high: 0.62 };

/** How far a place lies outside a stretch from −half to half. */
const beyond = (v: number, half: number) => Math.sign(v) * Math.max(0, Math.abs(v) - half);

const world: SceneMaker<SailParams, SailState> = (kit) => {
  const haze = kit.color('ground');
  const sky = clearSky(SUN, haze, { whole: true });
  const sunlight = sunlightFrom(SUN);
  const lamp = kit.daylight({
    sun: SUN,
    high: sky,
    reach: 0.62,
    clear: 40,
    gone: 160,
    exposure: 1.05,
    shine: 4,
    sunlight: sunlight.getHex(),
    fill: 1.7,
    above: 0xc9deff,
    below: 0x3f6a8c,
  });
  const toSun = lamp.position.clone().sub(lamp.target.position);
  const sea = kit.add(
    new Sea({
      unit: UNIT,
      waves: WAVES.map(({ ky, ...wave }) => ({ ...wave, kz: -ky })),
      roughness: ROUGH,
      sun: SUN,
      heaven: sky,
      haze,
      sunlight: sunlight.clone().multiplyScalar(3.2),
      gusts: { at: (x, z) => gustAt(x, UNIT * MIDDLE - z), again: GUSTS_AGAIN },
    }),
  );
  const orb = kit.add(new Orb());
  // It is so bright that eye and film see it nearly white.
  const face = sunlight.clone().lerp(new Color(0xffffff), 0.6);
  const toOrb = new Vector3(...SUN).normalize();
  const boat = sloop();
  boat.whole.scale.setScalar(BOAT);
  const buoy = new Mark();
  buoy.position.set(BUOY[0] / UNIT, 0, -BUOY[1] / UNIT + MIDDLE);
  const wake = new Wake();
  kit.add(boat.whole, buoy, wake);
  const home = buoy.position.clone();
  const name = kit.label('Buoy', [buoy.position.x, 0.5, buoy.position.z], true);

  const ring: Point[] = [];
  for (let i = 0; i < 40; i++)
    for (const n of [i, i + 0.6]) {
      const turn = (n * Math.PI) / 20;
      const wide = BUOY[2] / UNIT;
      ring.push([home.x + wide * Math.cos(turn), 0.016, home.z + wide * Math.sin(turn)]);
    }
  kit.lines(ring, 'lit');
  const path = kit.path('plus', { spacing: 0.04 });
  const air = kit.strokes(LINES * PIECES, 'field', 2.2, false, true);
  const edge = air.twin(new Color(0xffffff), 4.4, { life: 1, opacity: 0.55 });
  edge.renderOrder = 1;
  air.renderOrder = 2;
  kit.add(edge);

  // Its length is how strong the wind is where the boat is.
  const blows = kit.arrow('field', 0.024);
  const word = kit.label('Wind', [0, 0, 0]);

  const place = (s: SailState): Point => [s.x / UNIT, 0.018, -s.y / UNIT + MIDDLE];
  const speed = (s: SailState) => Math.min(1, Math.max(0, s.ahead) / 1.8);
  const [here, seen] = [new Vector3(), new Vector3()];
  return {
    begin() {
      path.restart();
      wake.restart();
    },
    step(s) {
      const [x, y, z] = place(s);
      path.grow(x, y, z);
      wake.leave(x, z, speed(s));
    },
    draw(s, p, time) {
      const [x, y, z] = place(s);
      // Waves keep their real speed. As fast as the boat, they would only flicker.
      const clock = time / PACE;
      const water = kit.calm ? 0 : clock;
      sea.flow(water, [0, s.carried]);

      // Seen from above, the whole way stays in the picture. Only who comes closer there gets to the boat.
      let near = 1;
      if (kit.view === 1) {
        seen.set(here.x, here.y, here.z);
        const away = kit.camera.position.distanceTo(seen);
        near = kit.camera.type === 'OrthographicCamera' ? 0 : 1 - Math.min(1, Math.max(0, (away - 2) / 3));
      }
      here.set(x * near, 0, z * near);
      // Far out, the view goes along so far that the boat stays in it.
      if (near === 0) here.set(beyond(x, 1.35), 0, beyond(z, 1.1));
      kit.follow(here.x, 0, here.z);
      orb.show(kit.camera.position, toOrb, face, 14 * DEGREE, 0.9);

      const [ahead, aside] = [
        [Math.sin(s.heading), -Math.cos(s.heading)],
        [Math.cos(s.heading), Math.sin(s.heading)],
      ] as const;
      const [up, sx, sz] = sea.at(x, z, water);
      let turn = p.heading - s.heading;
      if (Math.abs(turn) > Math.PI) turn -= 2 * Math.PI * Math.sign(turn);
      boat.set(s, turn, clock);
      const { whole } = boat;
      whole.position.set(x, up, z);
      whole.rotation.y = -s.heading;
      // It is longer than the waves, so it tilts less than the water does.
      whole.rotation.x = 0.4 * (sx * ahead[0] + sz * ahead[1]);
      whole.rotation.z += 0.4 * (sx * aside[0] + sz * aside[1]);
      sea.mirror(boat.corners(), [0.82, 0.82, 0.7, 0.7], whole.position, 1);
      lamp.target.position.copy(whole.position);
      lamp.position.copy(whole.position).add(toSun);
      lamp.target.updateMatrixWorld();

      // The boat pushes it to the side where it sails past.
      const [ox, oz] = [home.x - x, home.z - z];
      const [front, beside] = [ox * ahead[0] + oz * ahead[1], ox * aside[0] + oz * aside[1]];
      const room = 0.17 * Math.sqrt(Math.max(0, 1 - (front / 0.36) ** 2));
      const move = Math.max(0, room - Math.abs(beside)) * (beside < 0 ? -1 : 1);
      buoy.position.set(home.x + move * aside[0], 0, home.z + move * aside[1]);
      const [high, bx, bz] = sea.at(buoy.position.x, buoy.position.z, water);
      buoy.position.y = high;
      // The lamp comes on and fades every two seconds of the viewer's time. It never goes out, and with less motion it stays on.
      const lit = s.there === 1;
      buoy.light(lit ? (kit.calm ? 1 : 0.8 + 0.2 * Math.cos(Math.PI * clock)) : 0);
      kit.names.rename(name, lit ? `Buoy, reached in ${asClock(s.arrived)}` : 'Buoy');
      name.x = buoy.position.x;
      // From above, the name stands beside it, not on it.
      name.z = buoy.position.z + (kit.view === 1 ? 0.32 : 0);
      buoy.rotation.set(-0.7 * bz, 0, 0.7 * bx);
      const [wx, wy, wz] = [x - 0.5, 0.3, z - 0.42];
      blows.set(wx, wy, wz, 0, 0, s.wind, 0.075);
      word.set(wx, wy + 0.05, wz);
      path.reach(x, y, z);
      wake.draw(x, z, s.heading, speed(s), BOAT, (a, b) => sea.at(a, b, water)[0]);

      // The lines go with the air, and so with the gusts. A line is as long as the way of its air in one moment.
      air.wipe();
      const wrap = (v: number, all: number) => (((v % all) + 1.5 * all) % all) - all / 2;
      for (let i = 0; i < LINES; i++) {
        const ax = here.x + wrap(scatter(i, 3) * AIR.wide - here.x, AIR.wide);
        const az = here.z + wrap(scatter(i, 5) * AIR.long + s.carried / UNIT - here.z, AIR.long);
        const ay = 0.09 + AIR.high * scatter(i, 4);
        const local = 1 + GUST * (p.gusts ? gustAt(ax * UNIT, UNIT * (MIDDLE - az) + s.carried) : 0);
        const long = 0.075 * p.wind * local;
        const edges = Math.min(
          1,
          (AIR.long / 2 - Math.abs(az - here.z)) / 0.5,
          (AIR.wide / 2 - Math.abs(ax - here.x)) / 0.3,
        );
        const sway = (q: number) => 0.012 * Math.sin(5 * q + 6.3 * scatter(i, 6));
        for (let k = 0; k < PIECES; k++) {
          const [a, b] = [k / PIECES, (k + 1) / PIECES].map((share) => az + (share - 0.5) * long) as [number, number];
          const share = (k + 0.5) / PIECES;
          air.line(
            ax + sway(a),
            ay,
            a,
            ax + sway(b),
            ay,
            b,
            Math.max(0, 0.95 * edges * Math.min(share ** 1.3 * 1.15, (1 - share) * 9)),
          );
        }
      }
      air.done();
    },
  };
};
export default world;
