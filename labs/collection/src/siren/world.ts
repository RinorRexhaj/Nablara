import type { SceneMaker } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { type PassParams, type PassState, SIREN, SOUND } from '@nablara/sim/sound';
import { Color, OrthographicCamera, type PointsMaterial, Vector3 } from 'three';
import { closer } from '../shared/closer.ts';
import { FAR, KERB, NEAR, ROAD, street } from './street.ts';
import { van } from './van.ts';

/** One scene unit is 7 m. */
const UNIT = 7;
/** Every sixteenth wave is drawn. */
const SOME = 16 / SIREN;
const [WAVES, ROUND] = [9, 96];
/** The waves are the only pale lines on the ground. */
const PALE = '#dce9ff';
/** The camera looks here, until one zooms in: then it goes to the ambulance. */
const MIDDLE = [0, 0.3, 0.7] as const;
/** How far the camera stands at first in 3D, and how close it comes to the ambulance. */
const [START, CLOSEST] = [8.8, 1.7];

const world: SceneMaker<PassParams, PassState> = (kit) => {
  const night = new Color('#161c2c');
  const sun = kit.daylight({
    sun: [-2, 5, 3],
    low: night,
    high: new Color('#04060d'),
    shine: 0.7,
    sunlight: 0xaebfe8,
    fill: 1.25,
    above: 0x93a4cc,
    below: 0x3a3026,
    clear: 14,
    gone: 34,
  });
  // The lamps make the light of this street, and they cast none of these shadows.
  sun.castShadow = false;
  kit.shadows = false;
  // The stars are far beyond the haze.
  (kit.stars(350).material as PointsMaterial).fog = false;
  const town = street(kit);
  const ambulance = van(kit);
  const you = kit.solid({ ink: person() }, { edge: null });
  you.scale.setScalar(0.26);
  // The listener is easy to find in the dark.
  you.material.emissive.set('#6f7787');
  you.rotation.y = Math.PI / 2;
  const waves = kit.strokes(WAVES * ROUND, new Color(PALE), 2, false, true);
  const turns = Array.from({ length: ROUND + 1 }, (_, i) => (i * 2 * Math.PI) / ROUND);
  const lead = closer(kit);
  const [look, spot] = [new Vector3(), new Vector3()];
  return {
    draw(s, p, time) {
      const x = s.x / UNIT;
      ambulance.group.position.x = x;
      const blink = 0.25 + 0.7 * Math.max(0, Math.sin(time * 34));
      ambulance.lamp.material.opacity = blink;
      const away = p.away / UNIT;
      you.position.set(0, away > ROAD ? KERB : 0, away);
      // The picture widens while the ambulance is far away, so that it never leaves it.
      const back = Math.max(1, (Math.abs(x) + 0.5) / 5);
      kit.standBack(back, 1);
      // Who zooms in goes along with the ambulance.
      look.set(...MIDDLE);
      spot.set(x, 0.25, 0);
      const { camera } = kit;
      if (camera instanceof OrthographicCamera) {
        // Seen from above, zooming in makes the picture larger and brings the camera no closer.
        look.lerp(spot, Math.min(1, Math.max(0, (camera.zoom * back - 1) / 2)));
        kit.follow(look.x, look.y, look.z);
      } else look.lerp(spot, lead(MIDDLE, [[spot.x, spot.y, spot.z]], START * back, () => CLOSEST) ** 2);
      town.look(look, x, blink);
      waves.wipe();
      // As if a lamp flashed in time with the waves: you see others each time, a little further on.
      const drift = (time * 4) % 1;
      for (let i = 0; i < WAVES; i++) {
        const age = (i + drift) * SOME;
        const r = (age * SOUND) / UNIT;
        const middle = (s.x - p.speed * age) / UNIT;
        // Weaker the further it has gone.
        const strength = 1 - Math.min(0.75, r / 11);
        for (let k = 0; k < ROUND; k++) {
          const [a, b] = [turns[k] as number, turns[k + 1] as number];
          const [ax, az, bx, bz] = [
            middle + r * Math.cos(a),
            r * Math.sin(a),
            middle + r * Math.cos(b),
            r * Math.sin(b),
          ];
          // Up to the fronts of the houses.
          if (az > FAR && az < NEAR && bz > FAR && bz < NEAR && Math.abs(ax) < 10)
            waves.line(ax, 0.25, az, bx, 0.25, bz, strength);
        }
      }
      waves.done();
    },
  };
};
export default world;
