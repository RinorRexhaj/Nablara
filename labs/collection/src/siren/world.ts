import type { SceneMaker } from '@nablara/lab/kit';
import type { Plants } from '@nablara/scene/land';
import { person } from '@nablara/scene/pieces';
import { type PassParams, type PassState, SIREN, SOUND } from '@nablara/sim/sound';
import { type BufferGeometry, Color, OrthographicCamera, type PointsMaterial, Vector3 } from 'three';
import { closer } from '../shared/closer.ts';
import type { Cars } from './cars.ts';
import { FAR, KERB, NEAR, ROAD, street } from './street.ts';
import { van } from './van.ts';

/** One scene unit is 7 m. */
const UNIT = 7;
/** Every tenth wave is drawn. */
const SOME = 10 / SIREN;
const [WAVES, ROUND] = [9, 96];
/** The waves are the only pale lines on the ground. */
const PALE = '#dce9ff';
/** How far the camera stands at least in 3D, and how close it comes to the ambulance when one zooms in. */
const [START, CLOSEST] = [3.76, 1.5];
/** How far from the middle of the picture something may be, as a share of its distance, and the room left beside each end. */
const [WIDE, ROOM] = [0.425, 1];

export const world =
  (shape: BufferGeometry | null, cars: Cars | null, trees: Plants | null): SceneMaker<PassParams, PassState> =>
  (kit) => {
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
      gone: 40,
    });
    // The lamps make the light of this street, and they cast none of these shadows.
    sun.castShadow = false;
    kit.shadows = false;
    // The stars are far beyond the haze.
    (kit.stars(350).material as PointsMaterial).fog = false;
    const town = street(kit, cars, trees);
    const ambulance = van(kit, shape, UNIT);
    const you = kit.solid({ ink: person({ hips: 0.972 }) }, { edge: null });
    you.scale.setScalar(0.26);
    // Dark clothes in the light of the lamps: a little of it comes back, so that the listener can be found.
    you.material.emissive.set('#171a21');
    you.material.color.set('#868e9c');
    you.rotation.y = Math.PI / 2;
    const waves = kit.strokes(WAVES * ROUND, new Color(PALE), 2.4, false, true);
    const turns = Array.from({ length: ROUND + 1 }, (_, i) => (i * 2 * Math.PI) / ROUND);
    const lead = closer(kit);
    // How far the learner has zoomed in, from 0 to 1.
    let close = 0;
    const [look, spot, way] = [new Vector3(), new Vector3(), new Vector3()];
    return {
      draw(s, p, time) {
        const x = s.x / UNIT;
        ambulance.group.position.x = x;
        const blink = 0.25 + 0.7 * Math.max(0, Math.cos(time * 34));
        ambulance.lamp.material.opacity = blink;
        const away = p.away / UNIT;
        you.position.set(0, away > ROAD ? KERB : 0, away);
        const { camera } = kit;
        spot.set(x, 0.2, 0);
        if (camera instanceof OrthographicCamera) {
          // The view from above stands still over the middle, and widens only when the ambulance would leave it.
          const back = Math.max(1, (Math.abs(x) + 0.5) / 5);
          kit.standBack(back, 1);
          // Zooming in makes the picture larger and goes to the ambulance.
          look.set(0, 0, 0.7).lerp(spot, Math.min(1, Math.max(0, (camera.zoom * back - 1) / 2)));
          kit.follow(look.x, look.y, look.z);
        } else {
          // The camera goes along with the ambulance and the listener, and comes close as they meet. It looks a little along the
          // street, so of the two the nearer one is drawn larger and may be further from the middle.
          camera.getWorldDirection(way);
          const flat = Math.max(1e-6, Math.hypot(way.x, way.z));
          const along = Math.max(-0.65, Math.min(0.65, -way.x / flat));
          const across = Math.max(0.7, Math.abs(way.z) / flat);
          // 1 seen from the listener's side of the road, -1 from behind, and in between as one turns.
          const side = Math.max(-1, Math.min(1, (-2 * way.z) / flat));
          // The share of the distance that the street may take, toward its left end and toward its right one.
          const [left, right] = [WIDE / (across - WIDE * along), WIDE / (across + WIDE * along)];
          // It looks between the road and the listener. From behind it looks at the road, which is then the nearer one.
          const z = 0.15 + ((0.1 + away * 0.4) * (1 + side)) / 2;
          // What stands off that line shows further left or right, because the look is slanting.
          const slant = (side * -along) / across;
          const seen = slant * (away - z);
          const ambulanceSeen = side < 0 ? x - slant * z : x;
          const [lo, hi] = [
            Math.min(x, ambulanceSeen, seen, 0) - ROOM / 2,
            Math.max(x, ambulanceSeen, seen, 0) + ROOM / 2,
          ];
          const distance = Math.max(START, (hi - lo) / (left + right));
          const back = distance / START;
          // A turned view comes and goes with the ambulance too. Who has zoomed in keeps their distance.
          kit.standBack(back, close > 0 ? 1 : 0);
          const middle = [(lo + distance * left + hi - distance * right) / 2, 0.22, z] as const;
          close = lead(middle, [[spot.x, spot.y, spot.z]], START * back, () => CLOSEST);
          look.set(...middle).lerp(spot, close ** 2);
        }
        town.look(look, ambulance.lamp.position.x + x, blink);
        // The drive is slowed, but the town lives at its own pace.
        town.live(time / 0.3);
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
            if (az > FAR && az < NEAR && bz > FAR && bz < NEAR && Math.abs(ax) < 14)
              waves.line(ax, 0.25, az, bx, 0.25, bz, strength);
          }
        }
        waves.done();
      },
    };
  };
